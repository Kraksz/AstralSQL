use super::{
    mysql, postgres, sqlite, ConnectionConfig, ConnectionInfo, DbResult, Driver, QueryResult,
    TableSchema,
};
use crate::keychain;
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio_util::sync::CancellationToken;
use zeroize::Zeroizing;

#[derive(Clone)]
pub enum DatabasePool {
    Sqlite(sqlx::SqlitePool),
    Postgres(sqlx::PgPool),
    Mysql(sqlx::MySqlPool),
}

impl DatabasePool {
    pub fn driver(&self) -> Driver {
        match self {
            Self::Sqlite(_) => Driver::Sqlite,
            Self::Postgres(_) => Driver::Postgres,
            Self::Mysql(_) => Driver::Mysql,
        }
    }
    pub async fn close(&self) {
        match self {
            Self::Sqlite(p) => p.close().await,
            Self::Postgres(p) => p.close().await,
            Self::Mysql(p) => p.close().await,
        }
    }
    pub async fn execute(
        &self,
        sql: &str,
        max_rows: usize,
        cancel: CancellationToken,
    ) -> DbResult<QueryResult> {
        let effects = super::statement_effects(sql, self.driver())?;
        let max_rows = max_rows.clamp(1, super::MAX_ROWS);
        let mut result = match self {
            Self::Sqlite(p) => sqlite::query(p, sql, max_rows, cancel).await,
            Self::Postgres(p) => postgres::query(p, sql, max_rows, cancel).await,
            Self::Mysql(p) => mysql::query(p, sql, max_rows, cancel).await,
        }?;
        // SQLite's changes() retains the preceding write count even after SELECT.
        // Command tags from read-only statements must not report that stale value.
        result.skip_schema_refresh = effects.skip_schema_refresh;
        if !effects.changes_rows {
            result.rows_affected = 0;
        }
        Ok(result)
    }
    pub async fn schema(&self) -> DbResult<Vec<TableSchema>> {
        let result = tokio::time::timeout(super::QUERY_TIMEOUT, async {
            match self {
                Self::Sqlite(p) => sqlite::schema(p).await,
                Self::Postgres(p) => postgres::schema(p).await,
                Self::Mysql(p) => mysql::schema(p).await,
            }
        })
        .await;
        result.unwrap_or_else(|_| Err("Schema inspection exceeded the 30-second limit.".into()))
    }
}

struct ActiveQuery {
    connection_id: String,
    cancel: CancellationToken,
}

#[derive(Default)]
pub struct DatabaseState {
    connections: Mutex<HashMap<String, Option<DatabasePool>>>,
    active: Arc<Mutex<HashMap<String, ActiveQuery>>>,
    progress: Arc<Mutex<HashMap<String, super::dump::DumpProgress>>>,
}

struct ProgressEntry {
    id: String,
    progress: Arc<Mutex<HashMap<String, super::dump::DumpProgress>>>,
}
impl Drop for ProgressEntry {
    fn drop(&mut self) {
        if let Ok(mut progress) = self.progress.lock() {
            progress.remove(&self.id);
        }
    }
}

struct QueryRegistration {
    id: String,
    active: Arc<Mutex<HashMap<String, ActiveQuery>>>,
}
impl Drop for QueryRegistration {
    fn drop(&mut self) {
        if let Ok(mut active) = self.active.lock() {
            active.remove(&self.id);
        }
    }
}

pub fn validate_id(id: &str) -> DbResult<()> {
    if id.is_empty()
        || id.len() > 128
        || !id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
    {
        return Err("Connection and query IDs must contain 1-128 letters, digits, dots, underscores, or hyphens.".into());
    }
    Ok(())
}

pub fn normalize_server_host(value: &str) -> DbResult<String> {
    let value = value.trim();
    let host = value
        .strip_prefix('[')
        .and_then(|v| v.strip_suffix(']'))
        .unwrap_or(value);
    let valid = if host.contains(':') {
        host.parse::<std::net::Ipv6Addr>().is_ok()
    } else {
        host.bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
    };
    if host.is_empty() || host.len() > 255 || !valid {
        return Err("Enter a database hostname or IP address, not a URL or phpMyAdmin path. Set the port separately.".into());
    }
    Ok(host.to_owned())
}

// A None slot reserves the ID and counts toward the limit during an open or close.
// The guard releases it on error or dropped futures, without blocking other hosts.
struct ConnectionChange<'a> {
    state: &'a DatabaseState,
    id: &'a str,
    committed: bool,
}

impl Drop for ConnectionChange<'_> {
    fn drop(&mut self) {
        if !self.committed {
            if let Ok(mut connections) = self.state.connections.lock() {
                connections.remove(self.id);
            }
        }
    }
}

fn validate_config(config: &mut ConnectionConfig) -> DbResult<()> {
    validate_id(&config.id)?;
    if config.name.trim().is_empty() || config.name.len() > 128 || config.database.trim().is_empty()
    {
        return Err("Provide a connection name and database or SQLite file path.".into());
    }
    if config.host.len() > 255 || config.username.len() > 256 || config.database.len() > 4096 {
        return Err("Connection details exceed the supported length.".into());
    }
    if config.driver != Driver::Sqlite
        && (config.host.trim().is_empty() || config.username.trim().is_empty())
    {
        return Err("Provide a database host and username.".into());
    }
    if config.driver != Driver::Sqlite {
        config.host = normalize_server_host(&config.host)?;
        if config.port == Some(0) {
            return Err("Port must be between 1 and 65535.".into());
        }
    }
    Ok(())
}

fn endpoint(config: &ConnectionConfig) -> (&str, u16) {
    (
        &config.host,
        config.port.unwrap_or(if config.driver == Driver::Postgres {
            5432
        } else {
            3306
        }),
    )
}

fn server_error(config: &ConnectionConfig, error: sqlx::Error) -> String {
    let (host, port) = endpoint(config);
    let driver = if config.driver == Driver::Postgres {
        "PostgreSQL"
    } else {
        "MySQL"
    };
    match error {
        sqlx::Error::Io(e) if e.kind() == std::io::ErrorKind::ConnectionRefused =>
            format!("{host}:{port} refused the TCP connection. Check the database listener, port, firewall, IP allowlist or SSH tunnel. Authentication has not started."),
        sqlx::Error::PoolTimedOut => format!("Connection to {host}:{port} timed out. Check the database listener, network access, TLS settings or SSH tunnel."),
        other => format!("{driver} connection failed: {other}"),
    }
}

pub(super) async fn finish_connect<T>(
    config: &ConnectionConfig,
    result: Result<T, sqlx::Error>,
) -> DbResult<T> {
    // SQLx retries refused sockets until the pool deadline and returns PoolTimedOut.
    // Probe only that failure to distinguish refusal from a stalled handshake.
    if matches!(result, Err(sqlx::Error::PoolTimedOut)) {
        if let Ok(Err(error)) = tokio::time::timeout(
            Duration::from_millis(750),
            tokio::net::TcpStream::connect(endpoint(config)),
        )
        .await
        {
            if error.kind() == std::io::ErrorKind::ConnectionRefused {
                return Err(server_error(config, sqlx::Error::Io(error)));
            }
        }
    }
    result.map_err(|error| server_error(config, error))
}

/// Test network logins with a single short-lived session and no vault access.
pub async fn test_connection(mut config: ConnectionConfig) -> DbResult<u64> {
    use sqlx::{ConnectOptions, Connection, Executor};
    validate_config(&mut config)?;
    let password = Zeroizing::new(config.password.take().unwrap_or_default());
    let started = std::time::Instant::now();
    macro_rules! check {
        ($options:expr) => {{
            let mut connection = $options
                .connect()
                .await
                .map_err(|e| server_error(&config, e))?;
            let result = connection.execute("SELECT 1").await;
            let closed = connection.close().await;
            result.and(closed).map_err(|e| server_error(&config, e))
        }};
    }
    tokio::time::timeout(Duration::from_secs(12), async {
        match config.driver {
            Driver::Postgres => check!(postgres::options(&config, &password)?),
            Driver::Mysql | Driver::MariaDb => check!(mysql::options(&config, &password)?),
            Driver::Sqlite => {
                let pool = sqlite::connect(&config).await?;
                let result = pool.execute("SELECT 1").await;
                pool.close().await;
                result.map(|_| ()).map_err(|e| e.to_string())
            }
        }
    })
    .await
    .map_err(|_| "Connection test timed out after 12 seconds.")??;
    Ok(started.elapsed().as_millis() as u64)
}

impl DatabaseState {
    fn begin_change<'a>(
        &'a self,
        id: &'a str,
        opening: bool,
    ) -> DbResult<(ConnectionChange<'a>, Option<DatabasePool>)> {
        let mut connections = self
            .connections
            .lock()
            .map_err(|_| "Connection registry is unavailable.")?;
        let pool = match connections.get(id) {
            Some(None) => return Err("This connection is already opening or closing.".into()),
            Some(Some(_)) if opening => {
                return Err(
                    "This connection is already open. Disconnect before changing its settings."
                        .into(),
                )
            }
            None if !opening => return Err("Connection is not open.".into()),
            None if connections.len() >= 16 => {
                return Err("Disconnect a database first (16 connection limit).".into())
            }
            _ => connections.insert(id.to_owned(), None).flatten(),
        };
        Ok((
            ConnectionChange {
                state: self,
                id,
                committed: false,
            },
            pool,
        ))
    }

    pub async fn connect(&self, mut config: ConnectionConfig) -> DbResult<ConnectionInfo> {
        validate_config(&mut config)?;
        let (mut change, _) = self.begin_change(&config.id, true)?;
        let mut password = Zeroizing::new(config.password.take().unwrap_or_default());
        let supplied_password = !password.is_empty();
        if !supplied_password && config.remember_password && config.driver != Driver::Sqlite {
            let id = config.id.clone();
            let identity = keychain::Identity::from(&config);
            if let Some(saved) = tokio::task::spawn_blocking(move || keychain::read(&id, &identity))
                .await
                .map_err(|_| "Credential vault task failed.")??
            {
                *password = saved;
            }
        }
        let pool = tokio::time::timeout(Duration::from_secs(12), async {
            match config.driver {
                Driver::Sqlite => sqlite::connect(&config).await.map(DatabasePool::Sqlite),
                Driver::Postgres => postgres::connect(&config, &password)
                    .await
                    .map(DatabasePool::Postgres),
                Driver::Mysql | Driver::MariaDb => mysql::connect(&config, &password)
                    .await
                    .map(DatabasePool::Mysql),
            }
        })
        .await
        .map_err(|_| "Connection timed out after 12 seconds.")??;
        if config.remember_password && config.driver != Driver::Sqlite && supplied_password {
            let id = config.id.clone();
            let identity = keychain::Identity::from(&config);
            let secret = password.to_string();
            let saved =
                tokio::task::spawn_blocking(move || keychain::save(&id, identity, secret)).await;
            match saved {
                Ok(Ok(())) => (),
                Ok(Err(error)) => {
                    pool.close().await;
                    return Err(error);
                }
                Err(_) => {
                    pool.close().await;
                    return Err("Credential vault task failed.".into());
                }
            }
        }
        let info = ConnectionInfo {
            id: config.id.clone(),
            name: config.name.clone(),
            driver: config.driver,
            database: config.database.clone(),
            host: (!config.host.is_empty()).then(|| config.host.clone()),
            connected: true,
        };
        self.connections
            .lock()
            .map_err(|_| "Connection registry is unavailable.")?
            .insert(config.id.clone(), Some(pool));
        change.committed = true;
        Ok(info)
    }

    pub async fn disconnect(&self, id: &str) -> DbResult<()> {
        let (_change, pool) = self.begin_change(id, false)?;
        let pool = pool.ok_or("Connection is not open.")?;
        {
            let active = self
                .active
                .lock()
                .map_err(|_| "Query registry is unavailable.")?;
            for query in active.values().filter(|q| q.connection_id == id) {
                query.cancel.cancel();
            }
        }
        tokio::time::timeout(Duration::from_secs(5), pool.close())
            .await
            .map_err(|_| "Connection removed; background operations are still shutting down.")?;
        Ok(())
    }

    pub async fn execute(
        &self,
        connection_id: &str,
        sql: &str,
        max_rows: usize,
        query_id: &str,
    ) -> DbResult<QueryResult> {
        self.execute_operation(connection_id, sql, max_rows, query_id, false)
            .await
    }

    pub async fn import_script(
        &self,
        connection_id: &str,
        sql: &str,
        query_id: &str,
    ) -> DbResult<QueryResult> {
        self.execute_operation(connection_id, sql, 1, query_id, true)
            .await
    }

    async fn execute_operation(
        &self,
        connection_id: &str,
        sql: &str,
        max_rows: usize,
        query_id: &str,
        script: bool,
    ) -> DbResult<QueryResult> {
        self.operation(connection_id, query_id, |pool, cancel| async move {
            if script {
                super::script::execute(&pool, sql, cancel).await
            } else {
                pool.execute(sql, max_rows, cancel).await
            }
        })
        .await
    }

    pub async fn export_dump(
        &self,
        connection_id: &str,
        query_id: &str,
        path: std::path::PathBuf,
    ) -> DbResult<super::dump::DumpSummary> {
        self.operation(connection_id, query_id, |pool, cancel| async move {
            let (_entry, report) = self.track_progress(query_id);
            super::dump::export(&pool, &path, &cancel, &report).await
        })
        .await
    }

    pub async fn import_dump(
        &self,
        connection_id: &str,
        query_id: &str,
        path: std::path::PathBuf,
    ) -> DbResult<super::dump::DumpSummary> {
        self.operation(connection_id, query_id, |pool, cancel| async move {
            let (_entry, report) = self.track_progress(query_id);
            super::dump::import(&pool, &path, &cancel, &report).await
        })
        .await
    }

    pub fn dump_progress(&self, query_id: &str) -> Option<super::dump::DumpProgress> {
        self.progress.lock().ok()?.get(query_id).cloned()
    }

    /// Publishes a running dump's progress for `dump_progress` until the entry drops.
    fn track_progress(
        &self,
        query_id: &str,
    ) -> (
        ProgressEntry,
        impl Fn(u64, u64, &str) + Send + Sync + 'static,
    ) {
        let entry = ProgressEntry {
            id: query_id.to_owned(),
            progress: self.progress.clone(),
        };
        let progress = self.progress.clone();
        let id = query_id.to_owned();
        let report = move |done: u64, total: u64, label: &str| {
            if let Ok(mut progress) = progress.lock() {
                progress.insert(
                    id.clone(),
                    super::dump::DumpProgress {
                        done,
                        total,
                        label: label.to_owned(),
                    },
                );
            }
        };
        (entry, report)
    }

    /// Runs one operation on an open connection, cancellable through `cancel(query_id)`.
    async fn operation<T, F, Fut>(&self, connection_id: &str, query_id: &str, run: F) -> DbResult<T>
    where
        F: FnOnce(DatabasePool, CancellationToken) -> Fut,
        Fut: std::future::Future<Output = DbResult<T>>,
    {
        validate_id(query_id)?;
        // Keep the registry locked until registration so disconnect cannot miss this query.
        let (pool, cancel) = {
            let connections = self
                .connections
                .lock()
                .map_err(|_| "Connection registry is unavailable.")?;
            let pool = connections
                .get(connection_id)
                .and_then(Option::as_ref)
                .cloned()
                .ok_or("Connection is not open.")?;
            let cancel = CancellationToken::new();
            {
                let mut active = self
                    .active
                    .lock()
                    .map_err(|_| "Query registry is unavailable.")?;
                if active.contains_key(query_id) {
                    return Err("This query ID is already running.".into());
                }
                if active.len() >= 32 {
                    return Err(
                        "Too many queries are running. Wait or cancel a query first.".into(),
                    );
                }
                active.insert(
                    query_id.to_owned(),
                    ActiveQuery {
                        connection_id: connection_id.to_owned(),
                        cancel: cancel.clone(),
                    },
                );
            }
            (pool, cancel)
        };
        let _registration = QueryRegistration {
            id: query_id.to_owned(),
            active: self.active.clone(),
        };
        run(pool, cancel).await
    }

    pub fn cancel(&self, query_id: &str) -> DbResult<()> {
        let active = self
            .active
            .lock()
            .map_err(|_| "Query registry is unavailable.")?;
        if let Some(query) = active.get(query_id) {
            query.cancel.cancel();
        }
        Ok(()) // Idempotent: a completed query is already stopped.
    }

    pub async fn schema(&self, id: &str) -> DbResult<Vec<TableSchema>> {
        let pool = self
            .connections
            .lock()
            .map_err(|_| "Connection registry is unavailable.")?
            .get(id)
            .and_then(Option::as_ref)
            .cloned()
            .ok_or("Connection is not open.")?;
        pool.schema().await
    }
}
