use astral_sql::db::{
    pool::{normalize_server_host, test_connection},
    validate_sql, ConnectionConfig, Driver,
};
use serde_json::json;

#[test]
fn remote_hosts_and_ipv6_are_supported_but_web_urls_are_not() {
    for host in ["localhost", "10.0.0.5", "db.example.com", "2001:db8::1"] {
        assert_eq!(normalize_server_host(host).unwrap(), host);
    }
    assert_eq!(
        normalize_server_host(" [2001:db8::1] ").unwrap(),
        "2001:db8::1"
    );
    for host in [
        "https://host/phpmyadmin",
        "host:3306",
        "bad host",
        "user@host",
        "",
        "::invalid",
    ] {
        assert!(normalize_server_host(host).is_err());
    }
}

#[test]
fn mariadb_round_trips_and_uses_mysql_identifiers() {
    let driver: Driver = serde_json::from_value(json!("mariadb")).unwrap();
    assert_eq!(driver, Driver::MariaDb);
    assert_eq!(serde_json::to_value(driver).unwrap(), json!("mariadb"));
    assert!(validate_sql("SELECT `name` FROM `users` LIMIT 1", driver).is_ok());
}

#[tokio::test]
async fn connection_test_does_not_require_or_write_keychain_credentials() {
    let config: ConnectionConfig = serde_json::from_value(json!({
        "id": "test", "name": "Temporary", "driver": "sqlite", "database": ":memory:",
        "rememberPassword": true
    }))
    .unwrap();
    test_connection(config).await.unwrap();
}

#[tokio::test]
async fn refused_port_is_reported_before_authentication() {
    let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
    let port = listener.local_addr().unwrap().port();
    drop(listener);
    let config: ConnectionConfig = serde_json::from_value(json!({
        "id": "refused", "name": "Refused fixture", "driver": "mariadb",
        "host": "127.0.0.1", "port": port, "database": "astral_test", "username": "test"
    }))
    .unwrap();
    let error = test_connection(config).await.unwrap_err();
    assert!(error.contains("refused the TCP connection"), "{error}");
}

fn local(id: &str) -> ConnectionConfig {
    serde_json::from_value(json!({
        "id": id, "name": "Temporary", "driver": "sqlite", "database": ":memory:"
    }))
    .unwrap()
}

#[tokio::test]
async fn stalled_handshake_reserves_only_its_own_slot_and_abort_releases_it() {
    use astral_sql::db::pool::DatabaseState;
    use std::{sync::Arc, time::Duration};
    use tokio::time::timeout;

    let state = Arc::new(DatabaseState::default());
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let config = serde_json::from_value(json!({
        "id": "stalled", "name": "Waiting for server", "driver": "mysql",
        "host": "127.0.0.1", "port": listener.local_addr().unwrap().port(),
        "database": "astral_test", "username": "test", "sslMode": "disable"
    }))
    .unwrap();
    let task = {
        let state = state.clone();
        tokio::spawn(async move { state.connect(config).await })
    };
    // Deliberately hold the socket open without sending a server greeting.
    let (_socket, _) = timeout(Duration::from_secs(2), listener.accept())
        .await
        .unwrap()
        .unwrap();
    timeout(Duration::from_secs(2), async {
        assert!(state
            .connect(local("stalled"))
            .await
            .unwrap_err()
            .contains("opening"));
        assert!(state.disconnect("stalled").await.is_err());
        state.connect(local("local")).await.unwrap();
        assert_eq!(
            state
                .execute("local", "SELECT 42", 1, "q")
                .await
                .unwrap()
                .rows[0][0],
            json!(42)
        );
        state.disconnect("local").await.unwrap();
    })
    .await
    .expect("unrelated profiles waited for the stalled login");
    task.abort();
    assert!(task.await.unwrap_err().is_cancelled());
    state.connect(local("stalled")).await.unwrap();
    state.disconnect("stalled").await.unwrap();
}

#[tokio::test]
async fn failed_opens_and_duplicate_ids_do_not_consume_slots() {
    use astral_sql::db::pool::DatabaseState;
    let state = DatabaseState::default();
    let mut missing = local("retry");
    let dir = tempfile::tempdir().unwrap();
    missing.database = dir.path().join("missing.db").to_string_lossy().into_owned();
    assert!(state.connect(missing).await.is_err());
    state.connect(local("retry")).await.unwrap();
    assert!(state
        .connect(local("retry"))
        .await
        .unwrap_err()
        .contains("already open"));
    for id in 1..16 {
        state.connect(local(&id.to_string())).await.unwrap();
    }
    assert!(state
        .connect(local("extra"))
        .await
        .unwrap_err()
        .contains("16 connection limit"));
    state.disconnect("retry").await.unwrap();
    state.connect(local("extra")).await.unwrap();
    for id in 1..16 {
        state.disconnect(&id.to_string()).await.unwrap();
    }
    state.disconnect("extra").await.unwrap();
}

#[tokio::test]
async fn reads_skip_catalog_work_but_ddl_and_scripts_request_refresh() {
    use astral_sql::db::pool::DatabaseState;
    let state = DatabaseState::default();
    state.connect(local("ddl")).await.unwrap();
    let create = state
        .execute("ddl", "CREATE TABLE items (id INT)", 1, "create")
        .await
        .unwrap();
    assert!(!create.skip_schema_refresh);
    let select = state
        .execute("ddl", "/* read */ SELECT id FROM items", 1, "select")
        .await
        .unwrap();
    assert!(select.skip_schema_refresh);
    assert_eq!(select.columns[0].name, "id");
    assert!(select.rows.is_empty());
    let script = state
        .import_script("ddl", "ALTER TABLE items ADD COLUMN label TEXT;", "script")
        .await
        .unwrap();
    assert!(!script.skip_schema_refresh);
    assert_eq!(state.schema("ddl").await.unwrap()[0].columns.len(), 2);
    state.disconnect("ddl").await.unwrap();
}
