# Astral SQL roadmap

[Task board](https://github.com/users/Kraksz/projects/1/views/1) · [Review calendar](https://github.com/users/Kraksz/projects/1/views/2) · [Issue list](https://github.com/users/Kraksz/projects/1/views/3) · [Wiki](https://github.com/Kraksz/AstralSQL/wiki)

Version 0.2.0 adds guided installers, matching-only exports and faster text sorting. Platform testing and signing remain priorities for the desktop app.

## What you can try today

| Where | What to try |
| --- | --- |
| [Browser 0.2.0](https://github.com/Kraksz/AstralSQL/releases/tag/v0.2.0) | Open **Astral playground → Examples**. Search the six queries by SQL clause with **Ctrl+K**. Each tab keeps its own result filter. |
| [Playground exercises](examples/playground/README.md) | Find six [unsold products](examples/playground/unsold-products.sql) with `NOT EXISTS`. Filter a result, then open **Export** to check how many rows the file will contain. [Compact layouts](https://github.com/Kraksz/AstralSQL/pull/8) keep SQL and export actions within reach. |
| [Desktop setup](README.md#quick-start) | Open a SQLite file or [connect directly](docs/handbook/connections.md) to PostgreSQL, MySQL or MariaDB. The browser package runs SQLite only. |

## Changes in 0.1.9

| Area | How to tell the change works | Track it |
| --- | --- | --- |
| Result filters | A query returning zero rows keeps its empty result message. A filter that hides every row explains why the grid is empty. | [#9](https://github.com/Kraksz/AstralSQL/issues/9) |
| SQLite backups | A reader can save a complete browser database and verify the copy against all 100 sample orders. | [#12](https://github.com/Kraksz/AstralSQL/issues/12) |
| Learning SQL | A new inventory example shows how changing a `HAVING` threshold changes which categories qualify. | [#10](https://github.com/Kraksz/AstralSQL/issues/10) |
| Finding examples | Searching for `GROUP BY` in the command palette finds **Orders by status**. Only bundled examples supply SQL for this search. | [#11](https://github.com/Kraksz/AstralSQL/issues/11) |

Check the [issue list](https://github.com/users/Kraksz/projects/1/views/3) for current status and linked pull requests before starting work. **Review date** is a tentative checkpoint for discussing progress. Release dates and included changes are confirmed in [published releases](https://github.com/Kraksz/AstralSQL/releases).

## Desktop verification still needed

- **Installation.** Verify publisher signing on Windows and test installation, upgrade and removal on a clean machine. Sign and notarize the Mac package. Test Linux desktops beyond Ubuntu 24.04.
- **Database connections.** Complement the isolated CI tests with owner-authorized checks of hosted endpoints, TLS and external SSH tunnels. Keep real credentials and customer data out of reports.
- **Everyday use.** Verify downloaded files in supported browsers and the desktop app. Measure startup time, frame rate and memory use on documented hardware.

The [release checklist](docs/release-checklist.md#outstanding-platform-and-production-checks) tracks verification. To help, [choose a starter issue](CONTRIBUTING.md#start-with-the-browser) or [report a reproducible problem](https://github.com/Kraksz/AstralSQL/issues/new/choose) with sample data.
