#!/usr/bin/env bash
set -euo pipefail
version=$(node -p "require('./package.json').version")
name="Astral-SQL-$version-linux-x64-setup"
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
mkdir -p packages "$stage/$name"
install -m 755 scripts/setup/linux.py "$stage/$name/setup"
install -m 755 target/release/astral-sql "$stage/$name/astral-sql"
cp src-tauri/icons/128x128.png "$stage/$name/icon.png"
cp LICENSE "$stage/$name"
printf '%s\n' "$version" > "$stage/$name/VERSION"
cat > "$stage/$name/README.txt" <<'GUIDE'
Astral SQL  |  Linux x86-64  |  Ubuntu 24.04

Extract this entire folder and run ./setup from a terminal as your desktop user.
You can also open setup with your file manager if it runs Python executables.
The app needs WebKitGTK 4.1 and a desktop session. The wizard needs Python 3,
python3-gi and gir1.2-gtk-3.0. For a terminal installation run ./setup --yes.

Choose one installation method. The separate .deb handles system dependencies.
The wizard installs to ~/.local/opt/astral-sql and creates a per-user launcher.
Close the app before upgrading or removing it. To upgrade, use the new wizard.
To remove, run ~/.local/opt/astral-sql/setup --uninstall.
Your databases, connections and settings are kept.
GUIDE
tar -C "$stage" -czf "packages/$name.tar.gz" "$name"
debs=(target/release/bundle/deb/*.deb)
test "${#debs[@]}" -eq 1
cp "${debs[0]}" "packages/Astral-SQL-$version-linux-amd64.deb"
