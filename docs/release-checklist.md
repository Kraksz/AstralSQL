# Release verification

## 0.2.0 installer checks

This regular GitHub release ships without trusted publisher signing. The checks
below run on hosted runners. Record the results and remaining gaps in the release notes.

- Windows x64 opens the NSIS wizard, tests a fresh install and an upgrade from 0.1.9, checks the app window and uninstalls.
- Ubuntu 24.04 x64 exercises the wizard, cancellation, update, conflict protection, launch and removal. It installs and removes the separate Debian package.
- macOS builds a universal Installer package, checks the wizard resources, installs into Applications, verifies both CPU slices and launches on the runner architecture.
- For every published file, compare the SHA-256 digest after downloading it again. Test the extracted browser ZIP with a fresh profile.

## 0.1.9 scope

- Browser checks cover all six examples, command search by SQL clause, empty results and export counts. [Verify a SQLite backup](handbook/querying.md#save-and-verify-a-browser-sqlite-backup) before moving data between profiles.
- The [native measurements](https://github.com/Kraksz/AstralSQL/pull/18) cover SQLite and local PostgreSQL and MariaDB instances. Test hosted services separately.
- The [Windows workflow](../.github/workflows/release.yml) checks silent installation, a responsive window and removal on a hosted runner. Check upgrades and WebView2 setup on clean Windows 10 and 11 machines before a stable release. The beta is unsigned.

The records below describe earlier builds.

## 0.1.8 playground examples

- 70 frontend tests and 26 Rust tests passed locally on Windows. The new tests execute the shared SQL files on both demo databases with SQLite writes disabled.
- Headless Chromium ran all four examples in the production browser build. Checked keyboard search, the empty search state, a 375 px viewport, filter isolation between tabs and hiding examples on a separate SQLite file.
- Native demo checks cover the database core. The 0.1.8 installer and clean-machine upgrade have not been verified. Manual checks recorded for older versions below remain historical.

## Earlier automated checks

- Frontend: real SQLite behavior, SQL import rollback, credential/profile
  allowlisting, export safety, worker handling, pointer mapping, frame-rate
  independent damping, and visible-canvas animation.
- Native: parser guards, remote-host validation, temporary connection tests,
  real SQLite types, schemas, imports, cancellation, and connection survival.
- Disposable network integration: MySQL 8.4.11, MariaDB 11.4.10, and PostgreSQL
  17.11. Tests cover connection, script session state, Unicode, row limits,
  schema/foreign keys, inserts/updates, and disconnects. They use loopback and
  do not validate a user's public endpoint, firewall, SSH setup, or TLS chain.
- Frontend and website production builds; Windows NSIS build and executable launch.
- npm production dependency advisory checks for both projects.
- Version consistency and clean source archive contents.

## Earlier manual workflow checks

- [x] Landing-page aurora starts automatically; the pause toggle and stored preference were removed.
- [x] Cursor sweep visibly changes ribbon deformation. Offscreen/hidden rendering suspension remains.
- [x] Tutorial SSH/direct/hosting choices, copy feedback, and return navigation.
- [x] Browser SQL execution, result filtering/clearing, saved queries, script review/import, imported data, editor context menu, and guide dialog.
- [x] Phone landing/guide layouts and navigation at 390px and 320px; no horizontal overflow.
- [ ] Browser download completion: CSV serialization tests pass and the UI dispatches export, but the in-app browser download event could not be confirmed. Verify file saving in Chrome/Edge and the installed desktop app.
- [x] Final Windows NSIS installer built; packaged executable launched and remained responsive with no stderr output. Clean-machine installer testing remains pending.
- [x] Clean source checkout install and website build without private hosting metadata.

Earlier database validation on September 10–11, 2026: 59 frontend tests and 15 native core/SQLite tests passed. Separate live MySQL, MariaDB, and PostgreSQL integration checks passed. Both npm production dependency audits reported zero known vulnerabilities. Native OS-vault tests were run in an earlier beta, not repeated for this UI-only release.

## Outstanding platform and production checks

- [ ] Trusted Windows publisher signing and installer verification.
- [ ] Clean-machine installation, upgrade, and uninstall checks on supported Windows versions.
- [ ] Developer ID signing and notarization, physical Intel and Apple silicon Macs, and additional Linux distributions.
- [ ] Measured startup, frame rate, and total process-tree memory on named hardware.
- [ ] External TLS, SSH tunnel, and real hosting configuration validation by the server owner.
- [x] First GitHub Actions runs in the published repository (commit `614bfb6`: frontend/site, native Windows/Linux, and all three disposable database jobs passed).

Built-in SSH management, interactive transactions, and in-grid editing other than
deleting a row by its primary key are not implemented. SQL script execution is not
cross-engine dump conversion.
The 0.2.0 release changes the previous beta-only publication policy. These open checks still limit production qualification.

## 0.1.5 UI and docs verification

- Historical frontend total of 115 included archived source copies. The isolated current suite has 56 tests, all passing on September 11, 2026; `vitest.config.ts` now excludes archives from discovery.
- Windows NSIS package built successfully.
- Docs search, FAQ disclosures, connection-error disclosures, wrapped command blocks, and phone documentation navigation checked in browser.
- Website and platform source-build instructions do not claim verified Linux/macOS/iOS installers.
- GitBook Markdown handbook is prepared for Git Sync; no GitBook workspace has been connected.

## 0.1.6 database tools verification

- MySQL/MariaDB schema inspection loads tables, columns and foreign keys in three queries instead of two per table, so a remote MariaDB with hundreds of tables no longer hits the 30-second limit.
- New: drop one table or all tables, whole-database `.sql` export and import for MySQL/MariaDB, and deleting a result row by its primary key.
- Checks on September 12, 2026: 25 native tests (including dump statement splitting, literal encoding and generated-column detection) and 64 frontend tests passed; TypeScript, frontend, and Windows NSIS/MSI release builds succeeded.
- Export, import and row delete have not yet been verified against a live MySQL/MariaDB server or in the installed app. Test them on a copy of the data first.

## 0.1.7 PostgreSQL schema verification

- PostgreSQL schema inspection now loads tables, columns, primary keys and foreign keys in four queries for the whole database instead of two queries per table, matching the MySQL/MariaDB change in 0.1.6.
- The per-column `EXISTS` primary-key subquery was replaced with a single `pg_constraint` query, so wide schemas no longer pay for it per column.
- Checks on September 12, 2026: 25 native tests and 64 frontend tests passed; TypeScript, frontend, and Windows release builds succeeded.
- The new PostgreSQL queries were not run against a live server on the release machine. The disposable database workflow exercises PostgreSQL 17.11 on each push.
