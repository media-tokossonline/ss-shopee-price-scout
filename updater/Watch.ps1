$ErrorActionPreference='Continue'
$lock=$null
try {
  $lock=[IO.File]::Open((Join-Path $PSScriptRoot 'watch.lock'),[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
  while(-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'stop-updater'))){
    & (Join-Path $PSScriptRoot 'Update.ps1')
    Start-Sleep -Seconds 900
  }
} finally {if($lock){$lock.Dispose()}}