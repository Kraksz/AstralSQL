use super::{
    binary, collect_query, decode_error, float, integer, safe_json, unsigned_integer,
    ConnectionConfig, DbResult, ForeignKey, QueryResult, SchemaColumn, TableSchema,
};
use chrono::{NaiveDate, NaiveDateTime};
use serde_json::Value;
use sqlx::{
    mysql::{types::MySqlTime, MySqlConnectOptions, MySqlPoolOptions, MySqlRow, MySqlSslMode},
    types::{BigDecimal, Json},
    Column, ConnectOptions, Executor, MySqlPool, Row, TypeInfo, ValueRef,
};
use std::time::Duration;
use tokio_util::sync::CancellationToken;

pub(super) fn options(config: &ConnectionConfig, password: &str) -> DbResult<MySqlConnectOptions> {
    let ssl = match config.ssl_mode.as_deref().unwrap_or("verify-full") {
        "disable" => MySqlSslMode::Disabled,
        "require" => MySqlSslMode::Required,
        "verify-ca" => MySqlSslMode::VerifyCa,
        "verify-full" => MySqlSslMode::VerifyIdentity,
        _ => {
            return Err(
                "MySQL SSL mode must be disable, require, verify-ca, or verify-full.".into(),
            )
        }
    };
    Ok(MySqlConnectOptions::new()
        .host(&config.host)
        .port(config.port.unwrap_or(3306))
        .database(&config.database)
        .username(&config.username)
        .password(password)
        .ssl_mode(ssl)
        .charset("utf8mb4")
        .statement_cache_capacity(32)
        .disable_statement_logging())
}

pub async fn connect(config: &ConnectionConfig, password: &str) -> DbResult<MySqlPool> {
    let options = options(config, password)?;
    let pool = MySqlPoolOptions::new()
        .max_connections(3)
        .min_connections(0)
        .acquire_timeout(Duration::from_secs(5))
        .idle_timeout(Duration::from_secs(60))
        .max_lifetime(Duration::from_secs(600))
        .connect_with(options)
        .await;
    super::pool::finish_connect(config, pool).await
}

pub async fn query(
    pool: &MySqlPool,
    sql: &str,
    max_rows: usize,
    cancel: CancellationToken,
) -> DbResult<QueryResult> {
    let mut connection = tokio::select! {
        biased;
        _ = cancel.cancelled() => return Err("Query cancelled.".into()),
        result = pool.acquire() => result.map_err(|e| e.to_string())?,
    };
    // MySQL can reprepare a cached query after ALTER TABLE without refreshing
    // SQLx's cached column list. Describe it afresh, including empty results.
    let result = collect_query!(connection, sql, max_rows, cancel, describe, decode_row);
    if result.is_err() {
        connection.close_on_drop();
    }
    result
}

fn decode_row(row: &MySqlRow) -> DbResult<Vec<Value>> {
    row.columns()
        .iter()
        .enumerate()
        .map(|(i, column)| {
            let raw = row.try_get_raw(i).map_err(|e| e.to_string())?;
            if raw.is_null() {
                return Ok(Value::Null);
            }
            let kind = column.type_info().name();
            macro_rules! text {
                ($t:ty) => {
                    row.try_get::<$t, _>(i)
                        .map(|v| Value::String(v.to_string()))
                };
            }
            let result: Result<Value, sqlx::Error> = match kind {
                "BOOLEAN" => row.try_get::<bool, _>(i).map(Value::Bool),
                "TINYINT" | "SMALLINT" | "MEDIUMINT" | "INT" | "BIGINT" => {
                    row.try_get::<i64, _>(i).map(integer)
                }
                "TINYINT UNSIGNED" | "SMALLINT UNSIGNED" | "MEDIUMINT UNSIGNED"
                | "INT UNSIGNED" | "BIGINT UNSIGNED" | "YEAR" => {
                    row.try_get::<u64, _>(i).map(unsigned_integer)
                }
                "FLOAT" => row.try_get::<f32, _>(i).map(|v| float(v.into())),
                "DOUBLE" => row.try_get::<f64, _>(i).map(float),
                "DECIMAL" => text!(BigDecimal),
                "CHAR" | "VARCHAR" | "TEXT" | "TINYTEXT" | "MEDIUMTEXT" | "LONGTEXT" | "ENUM"
                | "SET" => row.try_get::<String, _>(i).map(Value::String),
                "BINARY" | "VARBINARY" | "BLOB" | "TINYBLOB" | "MEDIUMBLOB" | "LONGBLOB" => {
                    row.try_get::<Vec<u8>, _>(i).map(|v| binary(&v))
                }
                "JSON" => row.try_get::<Json<Value>, _>(i).map(|v| safe_json(v.0)),
                "DATE" => text!(NaiveDate),
                "TIME" => text!(MySqlTime),
                "DATETIME" | "TIMESTAMP" => text!(NaiveDateTime),
                _ => {
                    return Err(decode_error(
                        column.name(),
                        kind,
                        "this MySQL type is not supported yet",
                    ))
                }
            };
            result.map_err(|e| decode_error(column.name(), kind, e))
        })
        .collect()
}

pub async fn schema(pool: &MySqlPool) -> DbResult<Vec<TableSchema>> {
    // Static catalog SQL uses the simple protocol on one checked-out session.
    // Preparing each one-off query costs another round trip on a cold connection.
    let mut connection = pool.acquire().await.map_err(|e| e.to_string())?;
    let tables = (&mut *connection).fetch_all("SELECT CAST(TABLE_SCHEMA AS CHAR CHARACTER SET utf8mb4) AS table_schema, CAST(TABLE_NAME AS CHAR CHARACTER SET utf8mb4) AS table_name FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME LIMIT 1001")
        .await.map_err(|e| e.to_string())?;
    if tables.len() > 1000 {
        return Err("Schema contains more than 1,000 tables. Narrow the database permissions before inspection.".into());
    }
    let Some(first) = tables.first() else {
        return Ok(Vec::new());
    };
    let database: String = first.try_get("table_schema").map_err(|e| e.to_string())?;
    let mut result = Vec::with_capacity(tables.len());
    let mut index = std::collections::HashMap::with_capacity(tables.len());
    for table in tables {
        let name: String = table.try_get("table_name").map_err(|e| e.to_string())?;
        index.insert(name.clone(), result.len());
        result.push(TableSchema {
            name,
            schema: Some(database.clone()),
            columns: Vec::new(),
            foreign_keys: Vec::new(),
        });
    }
    // Fetch columns and keys for the whole database at once, not per table: remote
    // servers with hundreds of tables otherwise exceed the timeout on round trips alone.
    // MySQL 8 can expose schema identifiers and attributes as binary metadata.
    // Request UTF-8 for every textual projection, including on case-sensitive Linux hosts.
    let columns = (&mut *connection).fetch_all("SELECT CAST(TABLE_NAME AS CHAR CHARACTER SET utf8mb4) AS table_name, CAST(COLUMN_NAME AS CHAR CHARACTER SET utf8mb4) AS column_name, CAST(COLUMN_TYPE AS CHAR CHARACTER SET utf8mb4) AS data_type, CAST(IS_NULLABLE AS CHAR CHARACTER SET utf8mb4) AS is_nullable, CAST(COLUMN_KEY AS CHAR CHARACTER SET utf8mb4) AS column_key FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME, ORDINAL_POSITION")
        .await.map_err(|e| e.to_string())?;
    let decode_column = |row: &MySqlRow| -> Result<(String, SchemaColumn), sqlx::Error> {
        Ok((
            row.try_get("table_name")?,
            SchemaColumn {
                name: row.try_get("column_name")?,
                data_type: row.try_get("data_type")?,
                nullable: row.try_get::<String, _>("is_nullable")? == "YES",
                primary_key: row.try_get::<String, _>("column_key")? == "PRI",
            },
        ))
    };
    for row in &columns {
        let (table, column) = decode_column(row).map_err(|e| e.to_string())?;
        // A table created after the table listing is skipped until the next refresh.
        if let Some(&i) = index.get(&table) {
            result[i].columns.push(column);
        }
    }
    let keys = (&mut *connection).fetch_all("SELECT CAST(TABLE_NAME AS CHAR CHARACTER SET utf8mb4) AS table_name, CAST(COLUMN_NAME AS CHAR CHARACTER SET utf8mb4) AS column_name, CAST(REFERENCED_TABLE_SCHEMA AS CHAR CHARACTER SET utf8mb4) AS referenced_schema, CAST(REFERENCED_TABLE_NAME AS CHAR CHARACTER SET utf8mb4) AS referenced_table, CAST(REFERENCED_COLUMN_NAME AS CHAR CHARACTER SET utf8mb4) AS referenced_column FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL ORDER BY TABLE_NAME, CONSTRAINT_NAME, ORDINAL_POSITION")
        .await.map_err(|e| e.to_string())?;
    let decode_key = |row: &MySqlRow| -> Result<(String, ForeignKey), sqlx::Error> {
        let target_schema: String = row.try_get("referenced_schema")?;
        let target: String = row.try_get("referenced_table")?;
        Ok((
            row.try_get("table_name")?,
            ForeignKey {
                column: row.try_get("column_name")?,
                referenced_table: if target_schema == database {
                    target
                } else {
                    format!("{target_schema}.{target}")
                },
                referenced_column: row.try_get("referenced_column")?,
            },
        ))
    };
    for row in &keys {
        let (table, key) = decode_key(row).map_err(|e| e.to_string())?;
        if let Some(&i) = index.get(&table) {
            result[i].foreign_keys.push(key);
        }
    }
    Ok(result)
}
