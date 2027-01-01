"""Exercise the actual GTK wizard with a disposable user profile under Xvfb."""
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import traceback
import gi

gi.require_version("Gtk", "3.0")
from gi.repository import GLib, Gtk


def buttons(window):
    found = {}

    def visit(widget):
        if isinstance(widget, Gtk.Button) and widget.get_visible():
            found[widget.get_label()] = widget
        if isinstance(widget, Gtk.Container):
            widget.forall(visit)

    visit(window)
    return found


def run_setup(actions):
    errors = []

    def drive():
        try:
            window = next(w for w in Gtk.Window.list_toplevels() if isinstance(w, Gtk.Assistant))
            for action in actions:
                button = buttons(window)[action]
                assert button.is_sensitive()
                button.clicked()
        except Exception:
            errors.append(traceback.format_exc())
            Gtk.main_quit()
        return False

    GLib.idle_add(drive)
    app["wizard"](False)
    assert not errors, errors


with tempfile.TemporaryDirectory() as tmp:
    os.environ.update(HOME=tmp + "/Test User", XDG_DATA_HOME=tmp + "/menu")
    setup = Path(sys.argv[1]).resolve()
    app = runpy.run_path(str(setup))
    dest, menu = app["DEST"], app["MENU"]
    run_setup(["_Next", "_Back", "_Cancel"])
    assert not dest.exists() and not menu.exists()
    run_setup(["_Next", "_Apply", "Launch Astral SQL when setup closes", "_Close"])
    assert (dest / "astral-sql").read_bytes() == (setup.parent / "astral-sql").read_bytes()
    subprocess.run(["desktop-file-validate", menu], check=True)

    (dest / "VERSION").write_text("0.0.1")
    subprocess.run([setup, "--yes"], check=True)
    assert (dest / "VERSION").read_text().strip() == app["VERSION"]
    keep = dest / "unrelated.db"
    keep.write_text("test data")
    assert subprocess.run([setup, "--yes", "--uninstall"]).returncode != 0
    assert keep.read_text() == "test data"
    keep.unlink()
    run_setup(["Remove the installed copy instead", "_Next", "_Apply", "_Close"])
    assert not dest.exists() and not menu.exists()
    menu.write_text("another launcher")
    assert subprocess.run([setup, "--yes"]).returncode != 0
    run_setup(["_Next", "_Apply", "_Close"])
    assert menu.read_text() == "another launcher" and not dest.exists()
    print("GTK setup, cancel, update, conflict protection and removal passed")
