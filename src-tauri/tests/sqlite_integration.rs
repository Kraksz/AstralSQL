use astral_sql::db::{pool::DatabasePool, sqlite, ConnectionConfig, Driver};
use serde_json::{json, Value};
use tokio_util::sync::CancellationToken;

fn config(database: &str) -> ConnectionConfig {
    ConnectionConfig {
        id: "test".into(),
        name: "Test".into(),
        driver: Driver::Sqlite,
        host: String::new(),
        port: None,
        database: database.into(),
        username: String::new(),
        password: None,
        remember_password: false,
        ssl_mode: None,
    }
}

async fn memory() -> DatabasePool {
    DatabasePool::Sqlite(sqlite::connect(&config(":memory:")).await.unwrap())
}

#[tokio::test]
async fn file_database_persists_after_disconnect_and_reopen() {
    let directory = tempfile::tempdir().unwrap();
    let file = directory.path().join("Astral persistence.db");
    std::fs::File::create(&file).unwrap();
    let settings = config(file.to_str().unwrap());
    let pool = DatabasePool::Sqlite(sqlite::connect(&settings).await.unwrap());
    pool.execute(
        "CREATE TABLE saved(id INTEGER PRIMARY KEY, note TEXT)",
        10,
        CancellationToken::new(),
    )
    .await
    .unwrap();
    pool.execute(
        "INSERT INTO saved VALUES(1, 'Здравей 🌌')",
        10,
        CancellationToken::new(),
    )
    .await
    .unwrap();
    pool.close().await;
    let reopened = DatabasePool::Sqlite(sqlite::connect(&settings).await.unwrap());
    let result = reopened
        .execute(
            "SELECT note FROM saved WHERE id=1",
            10,
            CancellationToken::new(),
        )
        .await
        .unwrap();
    assert_eq!(result.rows[0][0], json!("Здравей 🌌"));
    reopened.close().await;
}

#[tokio::test]
async fn sql_script_import_handles_transactions_and_trigger_bodies() {
    let pool = memory().await;
    astral_sql::db::script::execute(&pool, "BEGIN; CREATE TABLE imported(id INT, note TEXT); CREATE TABLE audit(id INT); CREATE TRIGGER tr AFTER INSERT ON imported BEGIN INSERT INTO audit VALUES(new.id); END; INSERT INTO imported VALUES(1, 'hello; world'),(2, '🌌'); COMMIT;", CancellationToken::new()).await.unwrap();
    let result = pool
        .execute("SELECT COUNT(*) FROM audit", 10, CancellationToken::new())
        .await
        .unwrap();
    assert_eq!(result.rows[0][0], json!(2));
    pool.close().await;
}

#[tokio::test]
async fn script_failure_rolls_back_open_transaction_and_preserves_connection() {
    let pool = memory().await;
    assert!(astral_sql::db::script::execute(
        &pool,
        "BEGIN; CREATE TABLE pending(id INT); INSERT INTO missing VALUES(1); COMMIT;",
        CancellationToken::new()
    )
    .await
    .is_err());
    let result = pool
        .execute(
            "SELECT name FROM sqlite_master WHERE name='pending'",
            10,
            CancellationToken::new(),
        )
        .await
        .unwrap();
    assert!(result.rows.is_empty());
    assert!(astral_sql::db::script::execute(
        &pool,
        "BEGIN; CREATE TABLE uncommitted(id INT);",
        CancellationToken::new()
    )
    .await
    .is_err());
    pool.close().await;
}

#[tokio::test]
async fn typed_results_preserve_null_binary_unicode_and_large_integers() {
    let pool = memory().await;
    let result = pool.execute("SELECT NULL AS missing, 9223372036854775807 AS big, -3 AS small, 1.25 AS real, 'Здравей 🌌' AS text, X'0001ff' AS bytes", 100, CancellationToken::new()).await.unwrap();
    assert_eq!(result.columns.len(), 6);
    assert_eq!(
        result.rows,
        vec![vec![
            Value::Null,
            json!("9223372036854775807"),
            json!(-3),
            json!(1.25),
            json!("Здравей 🌌"),
            json!("0x0001ff")
        ]]
    );
    pool.close().await;
}

#[tokio::test]
async fn caps_rows_without_losing_command_affected_count() {
    let pool = memory().await;
    pool.execute(
        "CREATE TABLE t(id INTEGER PRIMARY KEY, note TEXT)",
        100,
        CancellationToken::new(),
    )
    .await
    .unwrap();
    let insert = pool
        .execute(
            "INSERT INTO t VALUES (1, 'one'), (2, 'two'), (3, 'three')",
            100,
            CancellationToken::new(),
        )
        .await
        .unwrap();
    assert_eq!(insert.rows_affected, 3);
    let result = pool
        .execute("SELECT * FROM t ORDER BY id", 2, CancellationToken::new())
        .await
        .unwrap();
    assert_eq!(result.rows.len(), 2);
    assert!(result.truncated);
    assert_eq!(result.rows_affected, 0);
    let empty = pool
        .execute(
            "SELECT id,note FROM t WHERE 1=0",
            100,
            CancellationToken::new(),
        )
        .await
        .unwrap();
    assert_eq!(empty.columns.len(), 2);
    assert!(empty.rows.is_empty());
    pool.close().await;
}

#[tokio::test]
async fn schema_checks_out_one_connection_for_all_tables() {
    use std::sync::{
        atomic::{AtomicUsize, Ordering},
        Arc,
    };

    let checkouts = Arc::new(AtomicUsize::new(0));
    let counter = checkouts.clone();
    let pool = sqlx::sqlite::SqlitePoolOptions::new()
        .max_connections(1)
        .before_acquire(move |_, _| {
            counter.fetch_add(1, Ordering::SeqCst);
            Box::pin(async { Ok(true) })
        })
        .connect("sqlite::memory:")
        .await
        .unwrap();
    sqlx::raw_sql(
        "CREATE TABLE parent(id INTEGER PRIMARY KEY);
         CREATE TABLE child(parent_id INTEGER REFERENCES parent(id));
         CREATE VIEW children AS SELECT parent_id FROM child;",
    )
    .execute(&pool)
    .await
    .unwrap();
    checkouts.store(0, Ordering::SeqCst);

    let tables = sqlite::schema(&pool).await.unwrap();
    assert_eq!(checkouts.load(Ordering::SeqCst), 1);
    assert_eq!(tables.len(), 3);
    assert_eq!(tables[0].foreign_keys[0].referenced_table, "parent");
    assert_eq!(tables[1].columns[0].name, "parent_id");
    assert!(tables[2].columns[0].primary_key);
    pool.close().await;
}

#[tokio::test]
async fn metadata_handles_quoted_names_and_foreign_keys() {
    let pool = memory().await;
    pool.execute(
        "CREATE TABLE parent(id INTEGER PRIMARY KEY)",
        100,
        CancellationToken::new(),
    )
    .await
    .unwrap();
    pool.execute("CREATE TABLE \"child'; DROP TABLE parent; --\"(id INTEGER PRIMARY KEY, parent_id INTEGER REFERENCES parent(id), note TEXT NOT NULL)", 100, CancellationToken::new()).await.unwrap();
    let tables = pool.schema().await.unwrap();
    assert_eq!(tables.len(), 2);
    let child = tables.iter().find(|t| t.name.starts_with("child")).unwrap();
    assert_eq!(child.foreign_keys[0].column, "parent_id");
    assert_eq!(child.foreign_keys[0].referenced_table, "parent");
    assert!(
        !child
            .columns
            .iter()
            .find(|c| c.name == "note")
            .unwrap()
            .nullable
    );
    assert!(child.columns[0].primary_key);
    pool.close().await;
}

#[tokio::test]
async fn metadata_preserves_column_and_composite_key_order() {
    let db = sqlite::connect(&config(":memory:")).await.unwrap();
    sqlx::raw_sql(
        "CREATE TABLE parent(z INT, a INT, PRIMARY KEY(z, a));
         CREATE TABLE child(y INT, b INT, total INT AS (y + b),
                            FOREIGN KEY(y, b) REFERENCES parent(z, a));
         CREATE TABLE target(id INTEGER PRIMARY KEY);
         CREATE TABLE other(id INT REFERENCES target);
         CREATE TEMP TABLE child(shadow TEXT);",
    )
    .execute(&db)
    .await
    .unwrap();
    let tables = sqlite::schema(&db).await.unwrap();
    let child = &tables[0];
    assert_eq!(child.name, "child");
    assert_eq!(
        child
            .columns
            .iter()
            .map(|c| c.name.as_str())
            .collect::<Vec<_>>(),
        ["y", "b", "total"]
    );
    assert_eq!(
        child
            .foreign_keys
            .iter()
            .map(|k| (k.column.as_str(), k.referenced_column.as_str()))
            .collect::<Vec<_>>(),
        [("y", "z"), ("b", "a")]
    );
    assert_eq!(tables[1].foreign_keys[0].referenced_column, "PRIMARY KEY");
    assert!(tables[2].columns.iter().all(|c| c.primary_key));
    db.close().await;
}

#[tokio::test]
async fn schema_rejects_too_many_tables_before_reading_columns() {
    let db = sqlite::connect(&config(":memory:")).await.unwrap();
    // Reading the broken view's columns would fail if inspection skipped the limit.
    let mut setup = String::from("CREATE VIEW broken AS SELECT * FROM missing;");
    for i in 0..1000 {
        setup.push_str(&format!("CREATE TABLE t{i}(id INTEGER);"));
    }
    sqlx::raw_sql(&setup).execute(&db).await.unwrap();
    let error = sqlite::schema(&db).await.unwrap_err();
    assert!(error.contains("1,000 tables"), "{error}");
    db.close().await;
}

#[tokio::test]
async fn rejects_multi_statement_before_any_side_effect() {
    let pool = memory().await;
    assert!(pool
        .execute(
            "CREATE TABLE forbidden(id INT); SELECT 1",
            100,
            CancellationToken::new()
        )
        .await
        .is_err());
    assert!(pool.schema().await.unwrap().is_empty());
    pool.close().await;
}

#[tokio::test]
async fn cancel_stops_recursive_query_and_preserves_connection() {
    let pool = memory().await;
    pool.execute(
        "CREATE TABLE marker(id INTEGER)",
        100,
        CancellationToken::new(),
    )
    .await
    .unwrap();
    let cancel = CancellationToken::new();
    let signal = cancel.clone();
    let query_pool = pool.clone();
    let task = tokio::spawn(async move {
        query_pool.execute("WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<1000000000) SELECT SUM(x) FROM n", 100, cancel).await
    });
    tokio::time::sleep(std::time::Duration::from_millis(30)).await;
    signal.cancel();
    let result = tokio::time::timeout(std::time::Duration::from_secs(7), task)
        .await
        .unwrap()
        .unwrap();
    assert!(result.is_err());
    assert_eq!(pool.schema().await.unwrap()[0].name, "marker");
    assert_eq!(
        pool.execute("SELECT 42", 100, CancellationToken::new())
            .await
            .unwrap()
            .rows[0][0],
        42
    );
    pool.close().await;
}

#[tokio::test]
async fn playground_examples_run_on_the_native_demo() {
    let mut settings = config(":astral-demo:");
    settings.id = "demo".into();
    let db = sqlite::connect(&settings).await.unwrap();
    sqlx::query("PRAGMA query_only = ON")
        .execute(&db)
        .await
        .unwrap();
    let pool = DatabasePool::Sqlite(db);
    let directory = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../examples/playground");
    let mut checked = 0;
    for entry in std::fs::read_dir(directory).unwrap() {
        let path = entry.unwrap().path();
        if path.extension().and_then(|ext| ext.to_str()) != Some("sql") {
            continue;
        }
        let sql = std::fs::read_to_string(&path).unwrap();
        let result = pool
            .execute(&sql, 1000, CancellationToken::new())
            .await
            .unwrap_or_else(|error| panic!("{}: {error}", path.display()));
        assert!(!result.rows.is_empty(), "{}", path.display());
        assert!(!result.truncated, "{}", path.display());
        assert_eq!(result.rows_affected, 0, "{}", path.display());
        checked += 1;
    }
    assert!(checked > 0);
    pool.close().await;
}

#[tokio::test]
async fn explicit_demo_has_all_expected_tables_and_rows() {
    let mut demo_config = config(":astral-demo:");
    demo_config.id = "demo".into();
    let pool = DatabasePool::Sqlite(sqlite::connect(&demo_config).await.unwrap());
    assert_eq!(pool.schema().await.unwrap().len(), 4);
    let counts = pool
        .execute(
            "SELECT (SELECT COUNT(*) FROM users), (SELECT COUNT(*) FROM products),
                (SELECT COUNT(*) FROM orders), (SELECT COUNT(*) FROM order_items),
                (SELECT COUNT(*) FROM orders o
                 JOIN order_items i ON i.order_id = o.id
                 JOIN products p ON p.id = i.product_id
                 WHERE i.unit_price = p.price AND o.total = i.quantity * i.unit_price)",
            1,
            CancellationToken::new(),
        )
        .await
        .unwrap();
    assert_eq!(
        counts.rows[0],
        vec![json!(100), json!(12), json!(100), json!(100), json!(100)]
    );
    pool.close().await;
}
