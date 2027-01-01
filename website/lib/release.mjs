// The website can be built independently of the desktop workspace.
export const releaseVersion = "0.2.0";
const base = `https://github.com/Kraksz/AstralSQL/releases/download/v${releaseVersion}`;
export const windowsInstaller = `${base}/Astral-SQL-${releaseVersion}-windows-x64-setup.exe`;
export const macInstaller = `${base}/Astral-SQL-${releaseVersion}-macos-universal.pkg`;
export const linuxInstaller = `${base}/Astral-SQL-${releaseVersion}-linux-x64-setup.tar.gz`;
export const linuxDeb = `${base}/Astral-SQL-${releaseVersion}-linux-amd64.deb`;
export const playgroundZip = `${base}/astral-sql-playground-${releaseVersion}.zip`;
export const checksums = `${base}/SHA256SUMS.txt`;
