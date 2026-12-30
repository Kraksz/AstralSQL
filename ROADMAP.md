# Astral SQL roadmap

[Task board](https://github.com/users/Kraksz/projects/1/views/1) · [Review calendar](https://github.com/users/Kraksz/projects/1/views/2) · [Issue list](https://github.com/users/Kraksz/projects/1/views/3) · [Wiki](https://github.com/Kraksz/AstralSQL/wiki)

The next round of work focuses on two questions. Can someone learning SQL find a useful example by the clause they remember? Can they tell exactly what a query returned and what they are about to save?

## What you can try today

| Where | What to try |
| --- | --- |
| [Browser beta 0.1.8](https://github.com/Kraksz/AstralSQL/releases/tag/v0.1.8) | Open **Astral playground → Examples**. Four queries cover grouping, low stock, joins and running totals. Each tab keeps its own result filter. |
| [Source build](README.md#run-the-workspace) | Find six [unsold products](examples/playground/unsold-products.sql) with `NOT EXISTS`. Filter a result, then open **Export** to check how many rows the file will contain. [Compact layouts](https://github.com/Kraksz/AstralSQL/pull/8) keep SQL and export actions within reach. |
| [Desktop build](README.md#run-the-native-desktop-app) | Open a SQLite file or [connect directly](docs/handbook/connections.md) to PostgreSQL, MySQL or MariaDB. The browser package runs SQLite only. |

## Priorities for the next beta

| Area | How to tell the change works | Track it |
| --- | --- | --- |
| Result filters | A query returning zero rows keeps its empty result message. A filter that hides every row explains why the grid is empty. | [#9](https://github.com/Kraksz/AstralSQL/issues/9) |
| SQLite backups | A reader can save a complete browser database and verify the copy against all 100 sample orders. | [#12](https://github.com/Kraksz/AstralSQL/issues/12) |
| Learning SQL | A new inventory example shows how changing a `HAVING` threshold changes which categories qualify. | [#10](https://github.com/Kraksz/AstralSQL/issues/10) |
| Finding examples | Searching for `GROUP BY` in the command palette finds **Orders by status**. Only bundled examples supply SQL for this search. | [#11](https://github.com/Kraksz/AstralSQL/issues/11) |

Check the [issue list](https://github.com/users/Kraksz/projects/1/views/3) for current status and linked pull requests before starting work. **Review date** is a tentative checkpoint for discussing progress. Release dates and included changes are confirmed in [published releases](https://github.com/Kraksz/AstralSQL/releases).

## Before a stable desktop release

- **Installation.** Verify publisher signing on Windows and test installation, upgrade and removal on a clean machine. Build and exercise the Linux and macOS packages on their target platforms.
- **Database connections.** Complement the isolated CI tests with owner-authorized checks of hosted endpoints, TLS and external SSH tunnels. Keep real credentials and customer data out of reports.
- **Everyday use.** Verify downloaded files in supported browsers and the desktop app. Measure startup time, frame rate and memory use on documented hardware.

The [release checklist](docs/release-checklist.md#gates-before-a-stable-release) tracks verification. To help, [choose a starter issue](CONTRIBUTING.md#start-with-the-browser) or [report a reproducible problem](https://github.com/Kraksz/AstralSQL/issues/new/choose) with sample data.
