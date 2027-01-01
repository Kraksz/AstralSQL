import { checksums, playgroundZip, windowsInstaller, macInstaller, linuxInstaller, linuxDeb } from "@/lib/release.mjs";
import DocArticle from "@/components/docs/DocArticle";
export default function InstallPage() {
  return <DocArticle title="Make yourself at home." description="Choose the right setup for your computer. Compare your download with the release checksums before opening setup." sections={[{ id: "browser", title: "Browser" }, { id: "windows", title: "Windows" }, { id: "linux", title: "Linux" }, { id: "macos", title: "macOS" }, { id: "ios", title: "iPhone & iPad" }]} previous={{ href: "/docs", title: "Welcome to Astral" }} next={{ href: "/docs/querying", title: "Your first query" }}>
    <section id="browser">
      <h2>Browser playground</h2>
      <p>Open the <a href="/playground/index.html">SQLite playground</a> or <a href={playgroundZip}>download the browser ZIP</a> to run it locally. For the ZIP, extract the whole folder and run <code>node start.mjs</code> with Node.js 24. Visit <code>http://127.0.0.1:1420/</code> while the terminal stays open.</p>
      <p>The website and local server store separate browser copies. Save a SQLite backup before switching between them.</p>
    </section>
    <section id="windows">
      <h2>Windows <span className="docs-status">X64</span></h2>
      <p>Use Windows 10 or 11 with Microsoft WebView2. Quit Astral SQL before upgrading. Run the wizard, review the license and choose an installation folder.</p>
      <a className="cta-primary" href={windowsInstaller}>Download Windows setup</a>
      <p>The installer is unsigned. Read the <a href="/docs/faq">publisher FAQ</a> and check the <a href={checksums}>SHA-256 checksums for all platforms</a>.</p>
    </section>
    <section id="linux">
      <h2>Linux <span className="docs-status">X64</span></h2>
      <p>On Ubuntu 24.04, extract the archive and run <code>./setup</code> in its folder as your regular user. The wizard needs Python 3, PyGObject, GTK 3 and WebKitGTK 4.1. Review the destination, choose Apply and launch Astral SQL.</p>
      <a className="cta-primary" href={linuxInstaller}>Download Linux setup</a>
      <p>Run a newer wizard to upgrade. To remove the app, use <code>~/.local/opt/astral-sql/setup --uninstall</code>.</p>
      <p>For system-wide installation, use the <a href={linuxDeb}>amd64 Debian package</a> instead. In its download folder run <code>sudo apt install ./Astral-SQL-*-linux-amd64.deb</code> with only one version present.</p>
    </section>
    <section id="macos">
      <h2>macOS <span className="docs-status">UNIVERSAL</span></h2>
      <p>For Intel and Apple silicon Macs running macOS 12 or later. Close Astral SQL, open the package and follow Installer. Use an administrator account to install into Applications.</p>
      <a className="cta-primary" href={macInstaller}>Download Mac setup</a>
      <p>The package is unsigned and the app has not been notarized. macOS may block it. Keep protections enabled and follow the <a href="https://github.com/Kraksz/AstralSQL/blob/main/docs/handbook/installation.md#macos">local build guide</a> if needed.</p>
    </section>
    <section id="ios"><h2>iPhone & iPad</h2><p>The website and documentation are available on phones. Astral does not currently provide an iOS app, App Store download, or remote database client for iPhone/iPad. macOS is the desktop Mac platform; its build cannot be installed on iOS.</p></section>
  </DocArticle>;
}
