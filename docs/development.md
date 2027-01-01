# Develop and test Astral SQL

Start with the [browser setup](../README.md#run-the-workspace) or [fork the project](../CONTRIBUTING.md#start-with-the-browser). Run commands from the repository root unless a step changes directories.

## Where to make a change

| Area | Source | First check |
| --- | --- | --- |
| React editor and result grid | [Components](../src/components) and [workspace state](../src/App.tsx) | Run a query, switch tabs and return to the first result. |
| Browser SQLite | [Worker](../src/lib/sqlite.worker.ts) and [engine](../src/lib/sqliteEngine.ts) | Run `npm test -- tests/data.test.ts`. |
| Playground examples | [SQL files](../examples/playground) and [example list](../src/lib/playgroundExamples.ts) | Follow the [example checklist](../CONTRIBUTING.md#add-a-playground-example). |
| Desktop drivers | [Rust database module](../src-tauri/src/db) | Run the core tests and any relevant [server checks](#disposable-databases). |
| Website and handbook | [Website](../website) and [Markdown guide](handbook/README.md) | Build the website and check the changed pages. |

## Browser and desktop checks

```sh
npm test
npm run build
npm run release:check
```

Vitest runs the current [tests](../tests) against the bundled SQLite engine. Coverage includes integer precision, failed writes, foreign keys, import rollback, exports and the worker lifecycle. The release check compares the package versions, website download version and required release files.

For desktop changes, install [the native prerequisites](backend.md#build-and-validation), build the frontend and run the checks below. The last command needs the full desktop toolchain.

```sh
cargo fmt --all -- --check
cargo test --workspace --no-default-features --locked
cargo check --workspace --all-targets --locked
```

The optional credential-vault test writes, reads and removes a temporary credential in the local OS vault. Use a disposable test profile.

```sh
cargo test --locked --no-default-features --test keychain_integration -- --ignored
```

## Disposable databases

> [!WARNING]
> The network tests create and drop tables, exercise failed logins and run writes. Use only a disposable database named `astral_test` with dedicated test credentials. Keep passwords and private endpoints out of reports.

The [database workflow](../.github/workflows/databases.yml) provisions MySQL, MariaDB and PostgreSQL on isolated runners. To reproduce a run locally, configure the following environment variables for one disposable server and run both suites.

| Variable | Value |
| --- | --- |
| `ASTRAL_TEST_DRIVER` | `mysql`, `mariadb` or `postgres` |
| `ASTRAL_TEST_HOST` and `ASTRAL_TEST_PORT` | Host and port of the test instance |
| `ASTRAL_TEST_USER` and `ASTRAL_TEST_PASSWORD` | Credentials for the disposable database |
| `ASTRAL_TEST_SSL_MODE` | TLS mode. The `disable` default is for isolated fixtures only. |
| `ASTRAL_TEST_UNTRUSTED_TLS` | Set to `1` only for a deliberately untrusted certificate to test rejection. |

```sh
cargo test --locked --no-default-features --test network_integration --test network_acceptance -- --ignored --nocapture
```

### Windows test harness

The [PowerShell harness](../scripts/test-databases-windows.ps1) expects portable vendor binaries under `mysql-8.4.11-winx64/bin`, `mariadb-11.4.10-winx64/bin` and `pgsql/bin` (PostgreSQL 17.11). It uses the OpenSSL executable from Git for Windows at the path specified in the script. Finish other Cargo builds first to avoid executable locks. Replace the sample path with the folder containing those three directories.

```powershell
.\scripts\test-databases-windows.ps1 -BinaryRoot 'C:\portable-databases'
```

The harness generates credentials and test certificates and starts disposable loopback servers. It checks both `localhost` and `127.0.0.1` with TLS disabled and required. Each server stops after its tests. The script prints the temporary JSON manifest path and retains fixture files and logs there for inspection. Keep those files private. See the [earlier validation report](final-database-validation.md) for the scope of the Windows runs.

## Website

Use Node.js 24 for the website. Wrangler requires at least 22.19. The [release links](../website/lib/release.mjs) are shared by the homepage and installation guide. When preparing a new release, update the version there and check the matching README links with `npm run release:check`.

Run `npm audit` in the root and in `website/` after changing dependencies. The website overrides two transitive versions. Check `npm ls fflate ws` after updating Satori or the Cloudflare tools, then remove the overrides once the parent packages resolve patched versions on their own.

The website includes a copy of the browser app at `/playground/index.html`. Edit the shared connection guide and aurora in [the app components](../src/components), then sync from the repository root. The sync command replaces the generated browser bundle and shared site components.

```sh
npm run build
npm run website:sync
cd website
npm ci
npm run build
npm run dev
```

The website has its own build and deployment. Publishing a [GitHub release](github-release.md) does not update the live site. The offline **Learn** guide corresponds to the website's `/docs/connections` page.
