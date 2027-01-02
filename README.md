<h1 align="center">
  <img src="docs/images/astral-sql.svg" alt="Astral SQL" width="100%">
</h1>

<p align="center">
  <strong>Write SQL, explore schemas and export results in one workspace.</strong><br>
  Run SQLite in your browser. The desktop app adds PostgreSQL, MySQL and MariaDB.
</p>

<p align="center">
  <a href="https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/Astral-SQL-0.2.0-windows-x64-setup.exe"><img alt="Download the Windows x64 setup" src="https://img.shields.io/badge/Windows_x64-0.2.0-1674ba?style=for-the-badge"></a>
  <a href="https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/Astral-SQL-0.2.0-macos-universal.pkg"><img alt="Download macOS universal setup" src="https://img.shields.io/badge/macOS-Universal-495567?style=for-the-badge"></a>
  <a href="https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/Astral-SQL-0.2.0-linux-x64-setup.tar.gz"><img alt="Download Linux x64 setup" src="https://img.shields.io/badge/Linux_x64-Setup-8b5a16?style=for-the-badge"></a>
  <a href="https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/astral-sql-playground-0.2.0.zip"><img alt="Download the browser playground ZIP" src="https://img.shields.io/badge/Browser_playground-ZIP-008375?style=for-the-badge"></a>
</p>

<p align="center">
  <a href="https://github.com/Kraksz/AstralSQL/releases/tag/v0.2.0"><strong>Release notes</strong></a> &nbsp;·&nbsp;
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

### Windows desktop

Download the [Windows x64 installer](https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/Astral-SQL-0.2.0-windows-x64-setup.exe) for Windows 10 or 11 with WebView2. The installer is **unsigned**. Compare the SHA-256 hash with the entry for the same filename in [SHA256SUMS.txt](https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/SHA256SUMS.txt). In PowerShell, run this from your downloads folder.

```powershell
Get-FileHash .\Astral-SQL-0.2.0-windows-x64-setup.exe -Algorithm SHA256
```

Run setup and choose the installation folder. Open Astral SQL and try **Astral playground**, open a SQLite file or [connect to a database server](docs/handbook/connections.md). The desktop app runs without Node.js.

### macOS desktop

Open the [universal Installer package](https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/Astral-SQL-0.2.0-macos-universal.pkg) on macOS 12 or later. Follow the prompts to install Astral SQL in **Applications**. The app includes Intel and Apple silicon binaries. The package is unsigned and the app is not notarized. macOS may block it. Keep system protections enabled and use the [source build](docs/handbook/installation.md#macos) if needed.

### Linux desktop

On Ubuntu 24.04 x64, download the [graphical setup archive](https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/Astral-SQL-0.2.0-linux-x64-setup.tar.gz). Extract it, then run the wizard as your desktop user. It needs Python 3, GTK 3 with PyGObject, and WebKitGTK 4.1.

```sh
tar -xzf Astral-SQL-0.2.0-linux-x64-setup.tar.gz
cd Astral-SQL-0.2.0-linux-x64-setup
./setup
```

For system-wide installation with dependency resolution, use the [Debian package](https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/Astral-SQL-0.2.0-linux-amd64.deb) instead. See [installation and removal](docs/handbook/installation.md#linux) for instructions.

### Browser playground

Explore 100 sample orders with the built-in SQLite engine. You need **Node.js 24** to serve the browser app locally. The ZIP includes the app, fonts and database engine.

1. Download the [browser playground ZIP](https://github.com/Kraksz/AstralSQL/releases/download/v0.2.0/astral-sql-playground-0.2.0.zip). Its hash is in the same checksum file as the Windows installer.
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
| [Unsold products](examples/playground/unsold-products.sql) | `NOT EXISTS` | Six products have never appeared in a completed order. |
| [Inventory by category](examples/playground/inventory-by-category.sql) | `HAVING` | Three categories have at least two products each. |

### Which categories hold the most stock value?

Press <kbd>Ctrl</kbd> + <kbd>K</kbd> (<kbd>⌘</kbd> + <kbd>K</kbd> on Mac), type `HAVING` and open **Inventory by category**. You can search all [six built-in examples](examples/playground/README.md) by SQL clause. The palette keeps the contents of your own queries out of this search.

Run the example. For each category, `SUM(stock * price)` adds up the value of the units on hand.

[![Browser demo stock value by category. Accessories 29,501, Audio 16,969, Lighting 8,223.](docs/images/inventory.svg)](examples/playground/inventory-by-category.sql)

Change `HAVING COUNT(*) >= 2` to `HAVING COUNT(*) >= 3` and run it again. Only **Accessories** remains. The other categories each have just two products. The desktop demo uses different data.

## Browser or desktop?

| | Browser playground | Desktop app |
| --- | --- | --- |
| **SQLite** | Explore the sample data or import a copy of a file up to 128 MiB. | Open a database file directly on disk. |
| **Server connections** | SQLite only. | Connect directly to PostgreSQL, MySQL or MariaDB. [Configure a connection](docs/handbook/connections.md). |
| **Storage** | Changes stay in this browser profile and site origin. Export a backup to keep a file. | Writes go to the selected database. Saved passwords use the OS credential vault when requested. |
| **Getting started** | [Use the ZIP](#quick-start) or [run the source](#run-the-workspace). | [Choose a desktop installer](#quick-start) or [build from source](#run-the-native-desktop-app). |

### Faster schema loading on desktop

The Rust backend now keeps one pooled connection while it loads a schema. For a SQLite database with 200 tables, that takes **3 metadata queries**, down from 401. The native playground also loads its 312 sample rows in four batches.

### New on main since v0.2.0

- **Preview one column.** Press <kbd>/</kbd> outside the editor and search for `users.email` in the playground. Choose **email** to run a [100-row preview](docs/handbook/querying.md#preview-a-column) in a new tab. In a PostgreSQL database with multiple schemas, use **All schemas** to narrow the list.
- **Open a database sooner.** The Rust backend uses one socket for a successful login. It now fetches PostgreSQL columns and keys in one exchange after checking the table count. In a [local benchmark](docs/connection-benchmarks.md) with simulated network delay, the median time to open a PostgreSQL database and load 200 tables fell from **318 to 254 ms** compared with PR #24.
- **Find a failed query.** In [Query history](docs/handbook/querying.md#find-a-previous-query), select **This connection** and **Failed only**, then search for part of the error. Open the SQL in a new tab to edit it before running it again.
- **Repeat a read with less work.** Ordinary `SELECT` queries skip the schema reload. The browser also avoids saving another copy of the SQLite database after a simple read.

These updates are available when you [build from source](#run-the-workspace). The v0.2.0 downloads predate them.

## Features

- **Write and reuse SQL.** Get completion, syntax highlighting and formatting in the editor. Run a selection, save queries to the library or revisit the last 100 executions.
- **Explore a schema.** Inspect columns, primary keys and foreign keys. Open the **Relations** view to follow connections between tables.
- **Compare results.** Keep separate filters for each tab and connection. Switch between side-by-side and stacked layouts, sort loaded rows and copy individual cells.
- **Move data.** Export result sets as CSV or JSON, save a SQLite backup or [review a SQL script](docs/handbook/querying.md#sql-files) before importing it.

> [!TIP]
> In **Orders by status**, filter by `shipped` and open **Export**. The default CSV or JSON contains all three rows. Check **Matching rows only** to save just the shipped row.

| Action | Windows and Linux | macOS |
| --- | --- | --- |
| Run the selection or current query | <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | <kbd>⌘</kbd> + <kbd>Enter</kbd> |
| Find a command or example | <kbd>Ctrl</kbd> + <kbd>K</kbd> | <kbd>⌘</kbd> + <kbd>K</kbd> |
| Save the query | <kbd>Ctrl</kbd> + <kbd>S</kbd> | <kbd>⌘</kbd> + <kbd>S</kbd> |

If the grid is empty, check the message in the grid. When a filter hides every row, clearing the filter brings the data back without running the query again.

## Query and storage behavior

The browser runs SQLite in a Web Worker. The desktop app uses Rust and SQLx to connect directly to the chosen database. Astral SQL has no cloud query relay or analytics service. Saved queries and history can contain sensitive text. Keep credentials out of SQL.

**Run query** executes one statement in auto-commit mode. Writes can take effect immediately. Cancelling a native operation may leave writes committed. Check the target database before retrying. Before importing scripts, [save and verify a SQLite backup](docs/handbook/querying.md#save-and-verify-a-browser-sqlite-backup).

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

The [development guide](docs/development.md) covers Rust checks, the website and isolated database tests. The [release guide](docs/github-release.md) covers installer packaging and publication.

## Contribute

Check the [task board](https://github.com/users/Kraksz/projects/1/views/1) for work in progress. The [issue list](https://github.com/users/Kraksz/projects/1/views/3) shows labels and linked pull requests.

A good first change is a [read-only SQL example](CONTRIBUTING.md#add-a-playground-example) with a result someone else can reproduce. Browser work needs no database server or Rust installation.

[Find a first issue](https://github.com/Kraksz/AstralSQL/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22) · [Report a bug](https://github.com/Kraksz/AstralSQL/issues/new/choose) · [Report a vulnerability privately](SECURITY.md) · [Read the FAQ](docs/handbook/faq.md)

Astral SQL is available under the [MIT License](LICENSE). Bundled dependencies and fonts retain their [own licenses](THIRD_PARTY_NOTICES.md).
