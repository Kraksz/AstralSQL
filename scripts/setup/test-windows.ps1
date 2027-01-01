$ErrorActionPreference = 'Stop'
$setups = @(Get-ChildItem target/release/bundle/nsis/*-setup.exe)
if ($setups.Count -ne 1) { throw 'Expected one NSIS setup file' }
$setup = $setups[0].FullName
$dir = Join-Path $env:RUNNER_TEMP 'AstralInstall'
$exe = Join-Path $dir 'astral-sql.exe'
$version = (Get-Content package.json -Raw | ConvertFrom-Json).version

function Install-AstralSql([string]$path, [string]$expected) {
  $install = Start-Process $path -ArgumentList "/S /D=$dir" -Wait -PassThru
  if ($install.ExitCode -ne 0 -or !(Test-Path $exe)) { throw "Setup failed for $expected" }
  $actual = (Get-Item $exe).VersionInfo.ProductVersion
  if ($actual -ne $expected -and $actual -ne "$expected.0") { throw "Unexpected version $actual" }
  Write-Host "Installed Astral SQL $actual"
}

function Test-AstralWindow([string]$path) {
  $app = Start-Process $path -PassThru
  try {
    for ($i = 0; $i -lt 30; $i++) {
      Start-Sleep 1
      $app.Refresh()
      if ($app.HasExited) { throw "Process exited before showing a window for $path" }
      if ($app.MainWindowHandle -ne [IntPtr]::Zero) { break }
    }
    Start-Sleep 5
    $app.Refresh()
    if ($app.HasExited -or !$app.Responding -or $app.MainWindowHandle -eq [IntPtr]::Zero) {
      throw "No responsive window for $path"
    }
    Write-Host "Window ready: $($app.MainWindowTitle)"
  } finally {
    if (!$app.HasExited) { $app.Kill($true); $app.WaitForExit() }
  }
}

function Remove-AstralSql {
  $remove = Start-Process (Join-Path $dir 'uninstall.exe') -ArgumentList '/S' -Wait -PassThru
  if ($remove.ExitCode -ne 0 -or (Test-Path $exe)) { throw 'Removal failed' }
}

Test-AstralWindow $setup
Install-AstralSql $setup $version
Test-AstralWindow $exe
Remove-AstralSql

$previous = Join-Path $env:RUNNER_TEMP 'astral-previous.exe'
Invoke-WebRequest 'https://github.com/Kraksz/AstralSQL/releases/download/v0.1.9/Astral-SQL-0.1.9-windows-x64-setup.exe' -OutFile $previous
if ((Get-FileHash $previous -Algorithm SHA256).Hash -ne 'a5cd9aafd3e9303ab149b582f00da6f1bd31ebb8a75dc4411b3293688dfa8053') {
  throw 'Unexpected previous installer checksum'
}
Install-AstralSql $previous '0.1.9'
Install-AstralSql $setup $version
Test-AstralWindow $exe
Remove-AstralSql

New-Item -ItemType Directory -Force packages | Out-Null
Copy-Item $setup "packages/Astral-SQL-$version-windows-x64-setup.exe"
