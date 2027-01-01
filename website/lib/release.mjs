// The website can be built independently of the desktop workspace.
export const releaseVersion = "0.1.9";
const base = `https://github.com/Kraksz/AstralSQL/releases/download/v${releaseVersion}`;
export const windowsInstaller = `${base}/Astral-SQL-${releaseVersion}-windows-x64-setup.exe`;
export const playgroundZip = `${base}/astral-sql-playground-${releaseVersion}.zip`;
export const checksums = `${base}/SHA256SUMS.txt`;
