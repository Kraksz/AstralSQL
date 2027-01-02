use super::{
    binary, collect_query, decode_error, float, integer, ConnectionConfig, DbResult, ForeignKey,
    QueryResult, SchemaColumn, TableSchema,
};
use serde_json::Value;
use sqlx::{
    sqlite::{SqliteConnectOptions, SqlitePoolOptions, SqliteRow},
    Column, ConnectOptions, Row, SqlitePool, TypeInfo, ValueRef,
};
use std::time::{Duration, Instant};
use tokio_util::sync::CancellationToken;

pub async fn connect(config: &ConnectionConfig) -> DbResult<SqlitePool> {
    let demo = config.id == "demo" && config.database == ":astral-demo:";
    let memory = demo || config.database == ":memory:";
    let options = if memory {
        SqliteConnectOptions::new()
            .in_memory(true)
            .shared_cache(true)
    } else {
        SqliteConnectOptions::new()
            .filename(&config.database)
            .create_if_missing(false)
    };
    let options = options
        .foreign_keys(true)
        .busy_timeout(Duration::from_secs(5))
        .statement_cache_capacity(32)
        .disable_statement_logging();
    let pool = SqlitePoolOptions::new()
        .max_connections(if memory { 1 } else { 3 })
        .min_connections(if memory { 1 } else { 0 })
        .acquire_timeout(Duration::from_secs(5))
        .idle_timeout(if memory {
            None
        } else {
            Some(Duration::from_secs(60))
        })
        .max_lifetime(None)
        .connect_with(options)
        .await
        .map_err(|e| format!("SQLite connection failed: {e}"))?;
    if demo {
        seed_demo(&pool).await?;
    }
    Ok(pool)
}

pub async fn query(
    pool: &SqlitePool,
    sql: &str,
    max_rows: usize,
    cancel: CancellationToken,
) -> DbResult<QueryResult> {
    let mut connection = tokio::select! {
        biased;
        _ = cancel.cancelled() => return Err("Query cancelled.".into()),
        result = pool.acquire() => result.map_err(|e| e.to_string())?,
    };
    let progress_cancel = cancel.clone();
    let deadline = Instant::now() + super::QUERY_TIMEOUT;
    connection
        .lock_handle()
        .await
        .map_err(|e| e.to_string())?
        .set_progress_handler(1000, move || {
            !progress_cancel.is_cancelled() && Instant::now() < deadline
        });
    let result = collect_query!(connection, sql, max_rows, cancel, describe, decode_row);
    if result.is_err() {
        cancel.cancel();
    }
    // The progress callback interrupts SQLite on its worker thread. Wait for
    // that worker before clearing the callback and returning the connection;
    // closing the sole in-memory connection would destroy the demo database.
    let restored =
        match tokio::time::timeout(Duration::from_secs(6), connection.lock_handle()).await {
            Ok(Ok(mut handle)) => {
                handle.remove_progress_handler();
                true
            }
            _ => false,
        };
    if !restored {
        connection.close_on_drop();
    }
    result
}

fn decode_row(row: &SqliteRow) -> DbResult<Vec<Value>> {
    row.columns()
        .iter()
        .enumerate()
        .map(|(i, column)| {
            let raw = row.try_get_raw(i).map_err(|e| e.to_string())?;
            if raw.is_null() {
                return Ok(Value::Null);
            }
            // SQLite has dynamic value types, which can differ from the declared column type.
            let kind = raw.type_info().name().to_owned();
            let result: Result<Value, sqlx::Error> = match kind.as_str() {
                "INTEGER" | "INT" => row.try_get::<i64, _>(i).map(integer),
                "REAL" | "FLOAT" => row.try_get::<f64, _>(i).map(float),
                "BOOLEAN" => row.try_get::<bool, _>(i).map(Value::Bool),
                "BLOB" => row.try_get::<Vec<u8>, _>(i).map(|v| binary(&v)),
                _ => row.try_get::<String, _>(i).map(Value::String),
            };
            result.map_err(|e| decode_error(column.name(), &kind, e))
        })
        .collect()
}

pub async fn schema(pool: &SqlitePool) -> DbResult<Vec<TableSchema>> {
    use futures_util::TryStreamExt;

    let mut connection = pool.acquire().await.map_err(|e| e.to_string())?;
    let names = sqlx::query_scalar::<_, String>(
        "SELECT name FROM main.sqlite_schema
         WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%'
         ORDER BY name LIMIT 1001",
    )
    .fetch_all(&mut *connection)
    .await
    .map_err(|e| e.to_string())?;
    if names.len() > 1000 {
        return Err(
            "Schema contains more than 1,000 tables. Narrow this database before inspection."
                .into(),
        );
    }

    let mut tables = Vec::with_capacity(names.len());
    let mut index = std::collections::HashMap::with_capacity(names.len());
    for name in names {
        index.insert(name.clone(), tables.len());
        tables.push(TableSchema {
            name,
            schema: Some("main".into()),
            columns: Vec::new(),
            foreign_keys: Vec::new(),
        });
    }

    // Stream two batches on the same connection instead of sending two commands
    // per table to the SQLite worker. Keep identifiers as data, even for quoted names.
    let mut columns = sqlx::query_as::<_, (String, String, String, i64, i64)>(
        r#"SELECT s.name, c.name, c.type, c."notnull", c.pk
           FROM main.sqlite_schema AS s
           JOIN pragma_table_xinfo(s.name, 'main') AS c
           WHERE s.type IN ('table', 'view') AND s.name NOT LIKE 'sqlite_%'
           ORDER BY s.name, c.cid"#,
    )
    .fetch(&mut *connection);
    while let Some((table, name, data_type, not_null, pk)) =
        columns.try_next().await.map_err(|e| e.to_string())?
    {
        if let Some(&i) = index.get(&table) {
            tables[i].columns.push(SchemaColumn {
                name,
                data_type,
                nullable: not_null == 0,
                primary_key: pk > 0,
            });
        }
    }
    drop(columns);

    let mut keys = sqlx::query_as::<_, (String, String, String, Option<String>)>(
        r#"SELECT s.name, f."from", f."table", f."to"
           FROM main.sqlite_schema AS s
           JOIN pragma_foreign_key_list(s.name, 'main') AS f
           WHERE s.type IN ('table', 'view') AND s.name NOT LIKE 'sqlite_%'
           ORDER BY s.name, f.id, f.seq"#,
    )
    .fetch(&mut *connection);
    while let Some((table, column, referenced_table, target)) =
        keys.try_next().await.map_err(|e| e.to_string())?
    {
        if let Some(&i) = index.get(&table) {
            tables[i].foreign_keys.push(ForeignKey {
                column,
                referenced_table,
                referenced_column: target.unwrap_or_else(|| "PRIMARY KEY".into()),
            });
        }
    }
    Ok(tables)
}

async fn seed_demo(pool: &SqlitePool) -> DbResult<()> {
    // This is an explicit disposable demonstration connection, never a user's database.
    sqlx::raw_sql(r#"
        CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, country TEXT NOT NULL, plan TEXT NOT NULL, created_at TEXT NOT NULL);
        CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, price REAL NOT NULL, stock INTEGER NOT NULL);
        CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), status TEXT NOT NULL, total REAL NOT NULL, created_at TEXT NOT NULL);
        CREATE TABLE order_items (id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER NOT NULL REFERENCES products(id), quantity INTEGER NOT NULL, unit_price REAL NOT NULL);
    "#).execute(pool).await.map_err(|e| e.to_string())?;
    let first = [
        "Olivia",
        "Liam",
        "Emma",
        "Noah",
        "Amelia",
        "Elijah",
        "Sophia",
        "James",
        "Charlotte",
        "Lucas",
    ];
    let last = [
        "Bennett", "Chen", "Morgan", "Park", "Rivera", "Anderson", "Kim", "Patel", "Wilson",
        "Hayes",
    ];
    let countries = [
        "United States",
        "United Kingdom",
        "Canada",
        "Germany",
        "Australia",
        "France",
        "Japan",
        "Netherlands",
    ];
    let plans = ["pro", "team", "free", "pro", "team"];
    // Populate the demo in four worker calls. The largest batch binds 600 values.
    let mut users =
        sqlx::QueryBuilder::new("INSERT INTO users (id,name,email,country,plan,created_at) ");
    users.push_values(1..=100i64, |mut row, i| {
        let n = i as usize - 1;
        let name = format!(
            "{} {}",
            first[n % first.len()],
            last[(n / 10 + n) % last.len()]
        );
        let email = format!(
            "{}.{}{}@example.com",
            first[n % first.len()].to_lowercase(),
            last[(n / 10 + n) % last.len()].to_lowercase(),
            i
        );
        let created = format!("2026-08-{:02} {:02}:{:02}:00", n % 28 + 1, n % 24, n % 60);
        row.push_bind(i)
            .push_bind(name)
            .push_bind(email)
            .push_bind(countries[n % countries.len()])
            .push_bind(plans[n % plans.len()])
            .push_bind(created);
    });
    let names = [
        "Orbit Keyboard",
        "Lunar Mouse",
        "Desk Mat",
        "Studio Headphones",
        "USB-C Hub",
        "Monitor Arm",
        "Webcam",
        "Light Bar",
        "Laptop Stand",
        "Cable Kit",
        "Microphone",
        "Travel Case",
    ];
    let mut products =
        sqlx::QueryBuilder::new("INSERT INTO products (id,name,category,price,stock) ");
    products.push_values(names.iter().enumerate(), |mut row, (i, name)| {
        row.push_bind(i as i64 + 1)
            .push_bind(*name)
            .push_bind(if i % 2 == 0 {
                "Accessories"
            } else {
                "Workspace"
            })
            .push_bind(29.0 + i as f64 * 15.0)
            .push_bind(25 + i as i64 * 7);
    });

    let sales = (1..=100i64).map(|i| {
        let product = (i - 1) % 12 + 1;
        let price = 29.0 + (product - 1) as f64 * 15.0;
        (i, product, (i % 3) + 1, price)
    });
    let mut orders =
        sqlx::QueryBuilder::new("INSERT INTO orders (id,user_id,status,total,created_at) ");
    orders.push_values(sales.clone(), |mut row, (i, _, quantity, price)| {
        row.push_bind(i)
            .push_bind(i)
            .push_bind(["completed", "pending", "processing", "completed"][(i % 4) as usize])
            .push_bind(price * quantity as f64)
            .push_bind(format!("2026-09-{:02} 12:00:00", (i - 1) % 6 + 1));
    });
    let mut items = sqlx::QueryBuilder::new(
        "INSERT INTO order_items (id,order_id,product_id,quantity,unit_price) ",
    );
    items.push_values(sales, |mut row, (i, product, quantity, price)| {
        row.push_bind(i)
            .push_bind(i)
            .push_bind(product)
            .push_bind(quantity)
            .push_bind(price);
    });

    let mut tx = pool.begin().await.map_err(|e| e.to_string())?;
    for mut batch in [users, products, orders, items] {
        batch
            .build()
            .persistent(false)
            .execute(&mut *tx)
            .await
            .map_err(|e| e.to_string())?;
    }
    tx.commit().await.map_err(|e| e.to_string())?;
    Ok(())
}
