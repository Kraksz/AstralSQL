#!/usr/bin/env bash
# Build a native Installer distribution from the universal Tauri bundle.
set -euo pipefail
version=$(node -p "require('./package.json').version")
source_app="target/universal-apple-darwin/release/bundle/macos/Astral SQL.app"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p packages "$stage/resources" "$stage/root"
app="$stage/root/Astral SQL.app"
ditto "$source_app" "$app"
test "$(plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist")" = "$version"
lipo "$app/Contents/MacOS/astral-sql" -verify_arch arm64 x86_64
# Keep any existing distribution signature. Otherwise seal the universal app locally.
if ! codesign --verify --deep --strict "$app" 2>/dev/null; then
  codesign --force --sign - "$app"
fi
codesign --verify --deep --strict "$app"
pkgbuild --analyze --root "$stage/root" "$stage/components.plist"
plutil -replace 0.BundleIsRelocatable -bool NO "$stage/components.plist"
plutil -replace 0.BundleOverwriteAction -string upgrade "$stage/components.plist"
pkgbuild --root "$stage/root" --component-plist "$stage/components.plist" \
  --install-location /Applications --identifier dev.astralsql.desktop.pkg \
  --version "$version" "$stage/desktop.pkg"
cp LICENSE "$stage/resources/License.txt"
cat > "$stage/resources/Welcome.txt" <<TXT
Welcome to Astral SQL $version

This installer adds Astral SQL to Applications for all users on this Mac.
Quit any running copy before continuing. Your saved connections and database files stay in place.

The app supports Apple silicon and Intel Macs running macOS 12 or later.
TXT
cat > "$stage/resources/Finish.txt" <<TXT
You can now open Astral SQL from Applications.

Select Astral playground and choose Examples to run your first query. You can also open a SQLite file or connect to a PostgreSQL, MySQL or MariaDB server.
TXT
cat > "$stage/distribution.xml" <<XML
<?xml version="1.0" encoding="utf-8"?>
<installer-gui-script minSpecVersion="2">
  <title>Astral SQL $version</title>
  <welcome file="Welcome.txt"/>
  <license file="License.txt"/>
  <conclusion file="Finish.txt"/>
  <options customize="never" require-scripts="false" hostArchitectures="arm64,x86_64"/>
  <domains enable_localSystem="true" enable_currentUserHome="false" enable_anywhere="false"/>
  <volume-check><allowed-os-versions><os-version min="12.0"/></allowed-os-versions></volume-check>
  <choices-outline><line choice="desktop"/></choices-outline>
  <choice id="desktop" visible="false" title="Astral SQL">
    <pkg-ref id="dev.astralsql.desktop.pkg"/>
  </choice>
  <pkg-ref id="dev.astralsql.desktop.pkg" version="$version">desktop.pkg</pkg-ref>
</installer-gui-script>
XML
productbuild --distribution "$stage/distribution.xml" --resources "$stage/resources" \
  --package-path "$stage" "packages/Astral-SQL-$version-macos-universal.pkg"
