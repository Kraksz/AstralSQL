<h1 align="center">
  <img src="docs/images/astral-sql.svg" alt="Astral SQL" width="100%">
</h1>

<p align="center">
  <strong>Write SQL, explore schemas and export results in one workspace.</strong><br>
  Run SQLite in your browser. The desktop app adds PostgreSQL, MySQL and MariaDB.
</p>

<p align="center">
  <a href="https://github.com/Kraksz/AstralSQL/releases/tag/v0.1.8"><strong>Download the browser beta</strong></a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick start</a> &nbsp;·&nbsp;
  <a href="docs/handbook/README.md">Handbook</a> &nbsp;·&nbsp;
  <a href="https://github.com/Kraksz/AstralSQL/wiki">Wiki</a> &nbsp;·&nbsp;
  <a href="ROADMAP.md">Roadmap</a> &nbsp;·&nbsp;
  <a href="#run-the-workspace">Build from source</a> &nbsp;·&nbsp;
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

<p align="center">
  <a href="https://github.com/Kraksz/AstralSQL/actions/workflows/frontend.yml?query=branch%3Amain"><img alt="Frontend and website checks on main" src="https://github.com/Kraksz/AstralSQL/actions/workflows/frontend.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/Kraksz/AstralSQL/actions/workflows/native.yml?query=branch%3Amain"><img alt="Rust checks on Windows and Linux" src="https://github.com/Kraksz/AstralSQL/actions/workflows/native.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/Kraksz/AstralSQL/actions/workflows/databases.yml?query=branch%3Amain"><img alt="MySQL, MariaDB and PostgreSQL integration checks" src="https://github.com/Kraksz/AstralSQL/actions/workflows/databases.yml/badge.svg?branch=main"></a>
</p>

[![Query Studio showing the orders table in the schema explorer, SQL in the editor and three order counts in the results grid](docs/images/playground.png)](docs/images/playground.png)

## Quick start

Explore 100 sample orders with the built-in SQLite engine. You need **Node.js 24** to serve the browser app locally. The ZIP includes the app, fonts and database engine.

1. Download the [browser playground ZIP](https://github.com/Kraksz/AstralSQL/releases/download/v0.1.8/astral-sql-playground-0.1.8.zip) from [v0.1.8 beta](https://github.com/Kraksz/AstralSQL/releases/tag/v0.1.8). The release also includes [SHA-256 checksums](https://github.com/Kraksz/AstralSQL/releases/download/v0.1.8/SHA256SUMS.txt).
2. Extract the whole archive. Open a terminal in the folder containing `start.mjs` and run `node start.mjs`.
3. Open [127.0.0.1:1420](http://127.0.0.1:1420/) and select **Astral playground**. To stop the local server later, press **Ctrl+C** in the terminal.

## Try a query

Choose **Examples → Orders by status**. The query opens in a new tab. Select **Run query** to execute it.

```sql
SELECT status, COUNT(*) AS order_count
FROM orders
GROUP BY status
ORDER BY order_count DESC, status;
```

A fresh browser playground returns **50 completed**, **25 processing** and **25 shipped** orders. Try adding `WHERE status = 'shipped'` before `GROUP BY`. Run the full query again and you should see just one row with a count of **25**.

| Try next | SQL technique | What to look for in the browser demo |
| --- | --- | --- |
| [Low stock](examples/playground/low-stock.sql) | `WHERE` and `ORDER BY` | Change the threshold from 50 to 40. Two products remain. |
| [Top products](examples/playground/units-sold.sql) | `JOIN` and `SUM` | Two products tie at 24 units each. Compare units sold with order lines. |
| [Running sales](examples/playground/running-sales.sql) | Window functions | The last day adds 1,461 to bring the running total to 7,791. |

The [v0.1.8 browser package](https://github.com/Kraksz/AstralSQL/releases/tag/v0.1.8) includes the four queries above. [Running from source](#run-the-workspace) adds two more [playground examples](examples/playground/README.md).

- [Unsold products](examples/playground/unsold-products.sql) uses `NOT EXISTS` to find six products that have never appeared in a completed order.
- [Inventory by category](examples/playground/inventory-by-category.sql) uses `HAVING` to show the stock value of categories with at least two products.

These results use the sample data in the browser. The desktop demo uses different data.

## Browser or desktop?

| | Browser playground | Desktop app |
| --- | --- | --- |
| **SQLite** | Explore the sample data or import a copy of a file up to 128 MiB. | Open a database file directly on disk. |
| **Server connections** | SQLite only. | Connect directly to PostgreSQL, MySQL or MariaDB. [Configure a connection](docs/handbook/connections.md). |
| **Storage** | Changes stay in this browser profile and site origin. Export a backup to keep a file. | Writes go to the selected database. Saved passwords use the OS credential vault when requested. |
| **Getting started** | [Use the ZIP](#quick-start) or [run the source](#run-the-workspace). | Review [platform requirements](docs/handbook/installation.md) and [build the desktop app](#run-the-native-desktop-app). |

**Beta status** · The GitHub download above is the browser package. Windows beta installers are unsigned. See the [release checklist](docs/release-checklist.md) for platform testing and known gaps.

## Features

- **Write and reuse SQL.** Get completion, syntax highlighting and formatting in the editor. Run a selection, save queries to the library or revisit the last 100 executions.
- **Explore a schema.** Inspect columns, primary keys and foreign keys. Open the **Relations** view to follow connections between tables.
- **Compare results.** Keep separate filters for each tab and connection. Switch between side-by-side and stacked layouts, sort loaded rows and copy individual cells.
- **Move data.** Export result sets as CSV or JSON, save a SQLite backup or [review a SQL script](docs/handbook/querying.md#sql-files) before importing it.

> [!TIP]
> The grid filter only changes what you see. **CSV and JSON include all returned rows**, even hidden ones. In the source build, open **Export** to check how many rows the file will contain. To export a subset, add a `WHERE` clause and run the query again.

| Action | Windows and Linux | macOS |
| --- | --- | --- |
| Run the selection or current query | <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | <kbd>⌘</kbd> + <kbd>Enter</kbd> |
| Find a command or example | <kbd>Ctrl</kbd> + <kbd>K</kbd> | <kbd>⌘</kbd> + <kbd>K</kbd> |
| Save the query | <kbd>Ctrl</kbd> + <kbd>S</kbd> | <kbd>⌘</kbd> + <kbd>S</kbd> |

## Query and storage behavior

The browser runs SQLite in a Web Worker. The desktop app uses Rust and SQLx to connect directly to the chosen database. Astral SQL has no cloud query relay or analytics service. Saved queries and history can contain sensitive text. Keep credentials out of SQL.

**Run query** executes one statement in auto-commit mode. Writes can take effect immediately. Cancelling a native operation may leave writes committed. Check the target database before retrying. Back up your data before importing scripts.

The grid returns up to 1,000 rows by default. You can raise the limit to 10,000. See [query limits and file formats](docs/handbook/querying.md#query-limits) for timeouts, import sizes and unsupported formats.

## Run the workspace

For browser development, install Git, Node.js 24 and npm. From a terminal, run the following commands.

```sh
git clone https://github.com/Kraksz/AstralSQL.git
cd AstralSQL
npm ci
npm run dev
```

Open [the local workspace](http://127.0.0.1:1420/). Stop the development server before starting the desktop app on the same port.

### Run the native desktop app

From the same checkout, install [Rust and the Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your platform. Use a stable Rust toolchain supporting 1.88 or later.

```sh
npm run desktop
```

Use `npm run desktop:build` for a local package. Read the [native backend guide](docs/backend.md) for driver behavior, TLS and credential storage.

### Verification

Run the browser checks from the repository root.

```sh
npm test
npm run build
npm run release:check
```

The [development guide](docs/development.md) covers Rust checks, the website and isolated database tests. The [release guide](docs/github-release.md) covers beta packaging and publication.

## Contribute

Check the [task board](https://github.com/users/Kraksz/projects/1/views/1) for work in progress. The [issue list](https://github.com/users/Kraksz/projects/1/views/3) shows labels and linked pull requests.

A good first change is a [read-only SQL example](CONTRIBUTING.md#add-a-playground-example) with a result someone else can reproduce. Browser work needs no database server or Rust installation.

[Find a first issue](https://github.com/Kraksz/AstralSQL/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22) · [Report a bug](https://github.com/Kraksz/AstralSQL/issues/new/choose) · [Report a vulnerability privately](SECURITY.md) · [Read the FAQ](docs/handbook/faq.md)

Astral SQL is available under the [MIT License](LICENSE). Bundled dependencies and fonts retain their [own licenses](THIRD_PARTY_NOTICES.md).
