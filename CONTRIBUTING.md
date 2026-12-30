# Contributing to Astral SQL

## Start with the browser

Pick an [open starter task](https://github.com/Kraksz/AstralSQL/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22good%20first%20issue%22) or describe a problem you can reproduce with the demo data. Check the [issue list](https://github.com/users/Kraksz/projects/1/views/3) for linked pull requests. If someone has started the same fix, try their reproduction steps and share what you find on the existing pull request. For a substantial change, discuss the approach before implementing it.

Fork the project on GitHub, then replace `YOUR-USERNAME` with your GitHub login. The browser workspace needs Git, Node.js 24 LTS and npm. SQLite runs locally in the browser.

```sh
git clone https://github.com/YOUR-USERNAME/AstralSQL.git
cd AstralSQL
git switch -c improve-playground
npm ci
npm run dev
```

Open http://127.0.0.1:1420 and choose **Examples** in **Astral playground**. Run **Orders by status** and look for 50 completed orders on the fresh browser database. Stop the development server with Ctrl+C.

## Add a playground example

1. Put a single read-only SQLite statement in a new `.sql` file under [examples/playground](examples/playground). Use the existing synthetic tables and a deterministic order, including a tie-breaker when using `LIMIT`.
2. Import the file with `?raw` and give it a short title and searchable description in [playgroundExamples.ts](src/lib/playgroundExamples.ts). The editor and tests share the same SQL.
3. Add a check for an expected result in [tests/data.test.ts](tests/data.test.ts) and describe the question and result in the [examples guide](examples/playground/README.md).
4. Run `npm test -- tests/data.test.ts`. Check the example opens in a new tab and runs only after you choose **Run query**.

The native test suite also runs the SQL files against its own read-only demo. The two datasets have the same tables but different sample values. Avoid assumptions about product names or plan capitalization.

## Checks for your change

For browser code or SQL examples, run the following checks from the repository root.

```sh
npm test
npm run build
npm run release:check
```

For Markdown changes, check links and run any commands you changed. For desktop
development, install a stable Rust toolchain supporting Rust 1.88 or newer and
the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).
Use `npm run desktop` to launch it. Run the native checks when changing Rust.

```sh
cargo fmt --all -- --check
cargo test --workspace --no-default-features --locked
```

For native changes also run `cargo check --workspace --all-targets --locked` after
building the frontend. For site changes run `npm run website:sync`, then
`npm ci` and `npm run build` inside `website/`.

Keep the aurora and connection guide source in `src/components/`. The sync
script copies those shared files into the website. Avoid animating editor
text or grid rows during typing and selection.

## Open a pull request

Push your branch to your fork and open a pull request against `Kraksz/AstralSQL:main`.
Link the relevant issue, show the behavior before and after the change, and list
the checks you ran. Call out any checks you left for CI. Prefer a single focused
change that a reviewer can reproduce. For security concerns, follow [SECURITY.md](SECURITY.md).

The protected `main` branch requires the `frontend`, `native (ubuntu-latest)`
and `native (windows-latest)` checks. Open the **Checks** tab on the pull
request to see logs. The [development guide](docs/development.md) explains
how to reproduce the tests locally.

If GitHub shows **Workflows awaiting approval** on a contribution from a fork,
a maintainer needs to review the changes before the checks can run. You can
share local test results on the original pull request while you wait.

Use only disposable databases for integration tests. `network_integration` creates
and drops tables in a database named `astral_test`. Never use a real customer or
production database. Document behavior changes, test results, and limitations in
your pull request. Do not include passwords, database dumps, connection history,
private hostnames, or screenshots containing private data.
