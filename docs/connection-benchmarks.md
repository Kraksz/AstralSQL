# Connecting and loading a schema

How long does it take to open a database and get its table list, columns and keys?
This comparison measures the Rust backend on `main` against [v0.2.0](https://github.com/Kraksz/AstralSQL/releases/tag/v0.2.0).
It excludes UI rendering and uses fresh sessions in both versions.

| Operation | PostgreSQL 18.7 | MariaDB 11.8.9 |
| --- | ---: | ---: |
| Login only | 139 → 139 ms | 56 → 56 ms |
| Login and load 200 tables | 411 → 321 ms | 274 → 167 ms |
| **Test connection** including `SELECT 1` and close | 284 → 158 ms | 153 → 77 ms |
| Query returning two columns and no rows | 154 → 66 ms | 98 → 98 ms |

The largest savings when opening a workspace came from fewer round trips
to inspect the schema. A successful login used one TCP connection instead of
two. **Test connection** now runs a single short-lived session. PostgreSQL
also skips extra checks for column nullability that the result grid does
not use. MySQL and MariaDB still fetch fresh result metadata to handle
changes to a table between queries.

## Measurement method

- Use local disposable servers and debug builds of the Rust backend. Route
  database traffic through a loopback relay that waits 10 ms before forwarding
  each chunk in either direction. This approximates network delay. Actual
  round-trip time depends on how packets are grouped.
- Create 200 tables with two columns each, a primary key and a foreign key
  referencing the first table. Time `DatabaseState::connect` and `schema`
  together. Verify the tables, columns and keys on each pass.
- After 70 ms idle, time `SELECT id, ref FROM t1 WHERE id=123` on the open
  connection. Verify that both headers are returned on the empty result.
  Measure the standalone **Test connection** action in a separate run.
- Run seven trials of v0.2.0, fourteen of the new code and seven more of
  v0.2.0 per engine. Each cell reports the two independent medians of 14
  observations, rounded to the nearest millisecond.

These numbers describe one workload. Server load, latency, encryption and
schema size can change the results. MySQL performance was not measured.
