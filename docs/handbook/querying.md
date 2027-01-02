# Your first query

## Try the built-in database

Select **Astral playground** and click **Examples** in the query tab bar.
Choose **Orders by status**, then **Run query**. A new browser playground
returns 50 completed, 25 processing and 25 shipped orders. The desktop app
has its own sample data. To find the examples from the keyboard, press
Ctrl+K (Cmd+K on Mac) and search for `example` or a clause such as `GROUP BY`.

Try **Low stock** next. Change `stock < 50` to `stock < 40` and run it again.
You should see two products in a fresh browser playground. See the
[SQLite examples](https://github.com/Kraksz/AstralSQL/tree/main/examples/playground)
for joins and running totals. Opening an example leaves your existing tabs intact.

## Save and verify a browser SQLite backup

1. Open the browser playground in a fresh browser profile. Check that the **Active connection** selector above the editor shows **Astral playground**. This exercise uses only the built-in sample data.
2. In **Results**, choose **Export → Backup SQLite file** and save the downloaded `.sqlite` file.
3. Choose **Open SQLite file** in the sidebar and select the file you just saved. Check that **Active connection** now shows the filename (for example, `astral_demo.sqlite`).
4. Open a new query, paste the following SQL and choose **Run query**.

```sql
SELECT COUNT(*) AS order_count FROM orders;
```

On a fresh playground, the copy returns one row with **order_count = 100**.
The browser imports a copy into local storage. Edits there leave the file on
disk unchanged. Export another backup to keep later changes.

A SQLite backup contains the whole database, including its tables, data and
indexes. A `.sql` script contains statements to run. CSV and JSON exports
contain only the rows returned by one query, subject to the result limit.

## Use your own database

Open a SQLite `.db`, `.sqlite`, or `.sqlite3` database, or create a desktop server
connection with its hostname, port, database, and database credentials.

```sql
SELECT 1 AS connected;
```

Choose Run query, or Ctrl+Enter (Cmd+Enter on Mac). Selected SQL runs as a selection.
Use separate query tabs and save useful queries in your library.

## Preview a column

In the source build, click **Find tables or columns** in the sidebar or press
`/` when the cursor is outside a text field. Try `users.email` in the playground.
Choose the **email** column to open and run a query for up to 100 values.
Choose the table name for all columns. Your previous tabs and results stay open.

With multiple PostgreSQL schemas, use **All schemas** to filter the explorer
or search for a full path such as `reports.users.email`. This filter changes
only what the sidebar shows. Generated queries include the schema name.
For handwritten SQL, qualify the table when names repeat across schemas.
The selected table in **Structure** follows the first top-level `FROM` target.
If Astral SQL cannot identify a unique table, open one from the sidebar.

## Find a previous query

In the source build, open **Query history** to search the last 100 executions
by SQL, connection name or error message. Combine **This connection** and
**Failed only** to revisit a problem. **Clear filters** restores the list when
nothing matches. Older entries without a connection appear as **Earlier session**.
In **Saved queries**, search by name or SQL.

Selecting a result opens the SQL in a new tab and keeps your current connection.
Check the destination before choosing **Run query**. Use the × button to
remove an individual entry from the local list.

Ordinary reads skip the automatic schema reload. Use **Refresh schema** if
another client or a function called from a query changes the tables.

## SQL files

Use **Open SQL file** for a UTF-8 script up to 16 MiB. Choose **Open in editor**
to read it without running it. For SQL already in the editor, use **Run SQL script**.
Review the target connection, schema names and statements before selecting
**Import into database**. Refresh the schema and query an imported table to
check the outcome.

Use a script written for the destination engine. The browser accepts SQLite
SQL only. It applies the script to a staged copy and preserves the original
if execution or storage fails. For MySQL or MariaDB, use plain SQL without
`DELIMITER` directives. For PostgreSQL, use `INSERT` statements in place of
`COPY FROM STDIN` streams or psql commands.

Back up the target first. Native imports can commit some changes before a
failure or cancellation, particularly MySQL and MariaDB DDL. Desktop SQLite
rolls back an unclosed transaction and restores foreign-key enforcement.

## Query limits

| Operation | Limit and behavior |
| --- | --- |
| Run query | One statement per run in auto-commit mode. Use the script review dialog for multiple statements. |
| Results | 1,000 rows by default, up to 10,000. Use SQL `LIMIT` to bound the query itself. |
| Desktop results | 30-second query timeout and a 16 MiB budget for retained values. Large individual values may need extra memory while decoding. |
| Desktop schema | Up to 1,000 tables in the active database. |
| Desktop SQL scripts | 120 seconds overall. PostgreSQL also applies a 30-second timeout per statement. |
| Browser database files | Import up to 128 MiB. The browser saves a copy in IndexedDB. Export a SQLite backup to keep the changed file on disk. |

Desktop drivers can continue reading a result after the grid fills. Cancelling
a write does not guarantee a rollback. Check the database before retrying.
Browser storage depends on available space, site origin and browser profile.
Private windows or clearing site data can remove saved work.

## Results

Each connection and tab has its own result filter. Running a successful query
clears the filter for that result. CSV and JSON include all returned rows by default.
For example, filter **Orders by status** by `shipped`. The grid shows one row.
Open **Export** to check how many rows the file will contain.

The footer shows **1 of 3 rows**. Check **Matching rows only** to save the one shipped row. The option appears when a filter hides rows. With no matches, checking it disables CSV and JSON. Closing the menu resets the choice.

Both formats use the original query order. Sorting the grid leaves that order
unchanged. Only loaded rows can be exported. Increase the row limit and rerun
the query if needed. A SQLite backup always includes the full database.

Browser downloads can require permission. Interactive transactions are not
implemented; use SQL for data changes other than deleting a row.

To delete one row, run a `SELECT` on a single table with its primary key in the
result, then choose the row's trash button (or right-click the row). The app
shows the exact `DELETE` statement before it runs.

## Manage tables and databases

Hover a table in the sidebar and choose its trash button to drop it; the trash
button beside the table count drops every table and view. Both ask you to type
the table or database name first, and neither can be undone.

For MySQL and MariaDB in the desktop app, the export button writes every table's
structure and rows, plus views, into one `.sql` file. The import button runs a
`.sql` dump of up to 1 GiB statement by statement, with progress and a stop
button. Stored routines, triggers and events are not exported. If an import
statement fails, the statements before it stay applied, so export a backup first.
