# Compatibility shim for earlier prototype launchers.
& (Join-Path $PSScriptRoot 'alibaba-bridge.ps1') @args
exit $LASTEXITCODE
