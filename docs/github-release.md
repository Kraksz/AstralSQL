# Publish an Astral SQL release

## Review the change

1. Prepare release changes on a branch and open a pull request against `main`. Keep the package, lockfile, Tauri and Cargo versions in sync. Check the website download version and review the [release checklist](release-checklist.md).
2. Run `npm run release:check` and the [checks for the affected components](development.md). Review documentation links, screenshots and the supported platforms for this version.
3. Wait for the required GitHub Actions checks — `frontend`, `native (ubuntu-latest)` and `native (windows-latest)`. Inspect the [database runs](../.github/workflows/databases.yml) as well. If a job name changes, update the [main branch rules](https://github.com/Kraksz/AstralSQL/rules) to match.
4. Merge the reviewed change. Tag the tested commit with `v` followed by the version in `package.json`. Check the tag and commit before pushing the tag.

## Choose the artifacts

- **Browser playground.** Serve the complete production build, including the SQLite worker, WASM and local fonts. For a portable browser ZIP, include a local launcher, usage instructions and third-party notices. Test the extracted ZIP with a fresh browser profile. Confirm **Orders by status** returns the [expected rows](../README.md#try-a-query).
- **Windows x64.** A version tag starts [Build desktop installers](../.github/workflows/release.yml). It also runs on pull requests changing the Tauri configuration or the workflow itself, and can run manually. Download the tested NSIS installer from Actions. Check installation, upgrade, launch and uninstall on a clean Windows machine before publishing an installer. Clearly identify unsigned builds.
- **Linux and macOS.** The [platform workflow](../.github/workflows/platforms.yml) runs with the Windows build or on demand. It tests a GTK wizard and .deb on Ubuntu 24.04 and builds a universal .pkg on macOS. Check both CPU architectures on real Macs. Disclose signing and notarization status.
- **Source.** GitHub supplies source snapshots for each tag. To prepare the website source ZIP, run `npm run source:zip` in a clean checkout. The [archive script](../scripts/source-zip.mjs) excludes build outputs, dependencies, databases and local hosting configuration. Inspect the archive for sensitive files before distribution.

## Publish and verify

Use a regular GitHub release for a numbered public version. Reserve the prerelease flag for previews. Publish only from the tested tree. List any outstanding platform checks in the notes. Attach only the packages you verified, include SHA-256 checksums and explain what is included, what requires a separate build and what remains untested. The packaging workflows upload temporary artifacts to Actions. They do not publish a release.

Download the published assets, verify their checksums and follow the instructions as a new user would. Update the [README](../README.md) and [installation guide](handbook/installation.md) when the downloads they reference change. Deploy the website separately. Keep deployment credentials, database files and private hosting identifiers out of the repository.

The [MIT license](../LICENSE) covers Astral SQL. Include the [third-party notices](../THIRD_PARTY_NOTICES.md) when redistributing bundled dependencies and fonts.
