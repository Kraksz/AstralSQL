#!/usr/bin/python3
"""Per-user setup for the extracted Astral SQL Linux distribution."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

SOURCE = Path(__file__).resolve().parent
VERSION = (SOURCE / "VERSION").read_text().strip()
HOME = Path.home()
DATA = Path(os.environ.get("XDG_DATA_HOME") or HOME / ".local/share")
if not DATA.is_absolute():
    DATA = HOME / ".local/share"
DEST = HOME / ".local/opt/astral-sql"
MENU = DATA / "applications/dev.astralsql.desktop"
MARK = "# Managed by Astral SQL Setup\n"
FILES = {"astral-sql", "icon.png", "VERSION", "LICENSE", "setup"}


def check_paths():
    if DEST.is_symlink() or MENU.is_symlink():
        raise ValueError("A setup destination is a symbolic link. Choose a regular directory.")
    if DEST.exists():
        marker = DEST / ".managed"
        if (not DEST.is_dir() or not marker.is_file() or marker.is_symlink()
                or marker.read_text() != MARK
                or any(p.name not in FILES | {".managed"} or p.is_symlink()
                       or not p.is_file() for p in DEST.iterdir())):
            raise ValueError(f"Unrecognized files in {DEST}. Move them before continuing.")
    if MENU.exists() and (not MENU.is_file() or not MENU.read_text().startswith(MARK)):
        raise ValueError(f"An unrelated launcher already exists at {MENU}.")


def launcher():
    root = str(DEST)
    if any(c in root for c in "\r\n"):
        raise ValueError("The home directory contains a line break.")
    # Desktop Entry values and Exec command arguments have separate escaping rules.
    icon = root.replace("\\", "\\\\")
    command = "".join("\\" + c if c in '\\$"' + chr(96) else c for c in root)
    command = command.replace("%", "%%").replace("\\", "\\\\")
    return MARK + f"""[Desktop Entry]
Type=Application
Name=Astral SQL
Comment=Explore databases and run SQL queries
Exec="{command}/astral-sql"
Icon={icon}/icon.png
Categories=Development;Database;
Terminal=false
StartupNotify=true
"""


def check_runtime():
    binary = SOURCE / "astral-sql"
    if not os.access(binary, os.X_OK):
        raise ValueError("Extract the entire setup archive with tar, including executable permissions.")
    result = subprocess.run(["ldd", binary], capture_output=True, text=True,
                            env=dict(os.environ, LC_ALL="C"), timeout=15)
    missing = [line.strip() for line in result.stdout.splitlines() if "not found" in line]
    if result.returncode or missing:
        detail = "\n".join(missing) or result.stderr.strip()
        raise ValueError("Install the WebKitGTK 4.1 runtime and missing libraries or "
                         "use the Ubuntu .deb package.\n" + detail)


def change(remove=False):
    check_paths()
    if not remove:
        check_runtime()
        DEST.parent.mkdir(parents=True, exist_ok=True)
        MENU.parent.mkdir(parents=True, exist_ok=True)
    elif not DEST.exists():
        raise ValueError("No per-user installation was found.")

    # Stage beside each destination. Keep the existing app until the menu update succeeds.
    with tempfile.TemporaryDirectory(dir=DEST.parent) as tmp:
        old, new = Path(tmp) / "old", Path(tmp) / "new"
        if not remove:
            new.mkdir()
            for name in FILES:
                shutil.copy2(SOURCE / name, new / name)
            (new / ".managed").write_text(MARK)
        if DEST.exists():
            DEST.rename(old)
        try:
            if remove:
                MENU.unlink(missing_ok=True)
            else:
                new.rename(DEST)
                with tempfile.TemporaryDirectory(dir=MENU.parent) as staging:
                    entry = Path(staging) / MENU.name
                    entry.write_text(launcher())
                    entry.replace(MENU)
        except Exception:
            if not remove and not new.exists():
                DEST.rename(new)
            if old.exists():
                old.rename(DEST)
            raise


def wizard(remove):
    try:
        import gi
        gi.require_version("Gtk", "3.0")
        from gi.repository import Gtk
    except (ImportError, ValueError):
        sys.exit("Install python3-gi and gir1.2-gtk-3.0, or run ./setup --yes in a terminal.")
    if not Gtk.init_check()[0]:
        sys.exit("No desktop display found. Run ./setup --yes for terminal setup.")

    ui = Gtk.Assistant()
    ui.set_title("Astral SQL Setup")
    ui.set_icon_from_file(str(SOURCE / "icon.png"))
    ui.set_default_size(580, 350)
    ui.set_position(Gtk.WindowPosition.CENTER)

    def label(text):
        item = Gtk.Label(label=text, xalign=0)
        item.set_line_wrap(True)
        item.set_max_width_chars(55)
        item.set_selectable(True)
        return item

    def page(title, kind):
        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=16)
        box.set_border_width(22)
        ui.append_page(box)
        ui.set_page_type(box, kind)
        ui.set_page_title(box, title)
        ui.set_page_complete(box, True)
        return box

    intro = page("Welcome", Gtk.AssistantPageType.INTRO)
    intro.add(Gtk.Image.new_from_file(str(SOURCE / "icon.png")))
    intro.add(label(f"Astral SQL {VERSION}\n\nSet up the SQL workspace for this account. "
                    "Close any running copy before continuing."))
    uninstall = Gtk.CheckButton(label="Remove the installed copy instead")
    uninstall.set_active(remove)
    if DEST.exists():
        intro.add(uninstall)
    review = page("Review", Gtk.AssistantPageType.CONFIRM)
    summary = label("")
    review.add(summary)
    review.add(label("Your databases, saved connections and preferences will be kept. "
                     "Choose Apply to continue or Cancel to leave everything unchanged."))
    finish = page("Finish", Gtk.AssistantPageType.SUMMARY)
    result = label("")
    finish.add(result)
    launch = Gtk.CheckButton(label="Launch Astral SQL when setup closes")
    finish.add(launch)

    def prepare(_, current):
        if current == review:
            action = "Remove" if uninstall.get_active() else "Update" if DEST.exists() else "Install"
            summary.set_text(f"{action} Astral SQL and its application menu entry\n\n{DEST}")

    def apply(_):
        removing = uninstall.get_active()
        try:
            change(removing)
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            ui.commit()
            launch.hide()
            result.set_text(f"Setup could not finish.\n\n{error}\n\nClose setup and try again.")
            return
        ui.commit()
        result.set_text("Astral SQL has been removed." if removing else
                        "Installation complete. Find Astral SQL in your applications menu. "
                        "Start with Astral playground or connect to a database.")
        launch.set_visible(not removing)
        launch.set_active(not removing)

    def close(_):
        if launch.get_active():
            subprocess.Popen([DEST / "astral-sql"], cwd=HOME, start_new_session=True)
        ui.destroy()

    ui.connect("prepare", prepare)
    ui.connect("apply", apply)
    ui.connect("close", close)
    ui.connect("cancel", lambda _: ui.destroy())
    ui.connect("destroy", lambda _: Gtk.main_quit())
    ui.show_all()
    Gtk.main()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--uninstall", action="store_true", help="remove the per-user app and launcher")
    parser.add_argument("--yes", action="store_true", help="apply immediately in the terminal")
    args = parser.parse_args()
    if args.uninstall and not DEST.exists():
        sys.exit("No per-user installation was found.")
    if args.yes:
        try:
            change(args.uninstall)
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            sys.exit(str(error))
        print("Removed Astral SQL" if args.uninstall else f"Installed Astral SQL {VERSION} in {DEST}")
    else:
        wizard(args.uninstall)
