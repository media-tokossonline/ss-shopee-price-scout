$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$names=@('manifest.json','research.js','panel.js','page-scan.js','cloud-auth.js','cloud-login.html','content.js','service-worker.js','sidepanel.html','README.md','alibaba-bridge.ps1','qwen-bridge.ps1','Start-Alibaba-Bridge.cmd','Start-Qwen-Bridge.cmd')
# Run research tests, updater tests and Build.ps1 before promoting this release.
$manifest=Get-Content -Raw -LiteralPath (Join-Path $root 'manifest.json') | ConvertFrom-Json
$release=@{format=1;version=$manifest.version;files=@($names | ForEach-Object {@{path=$_;sha256=(Get-FileHash -LiteralPath (Join-Path $root $_) -Algorithm SHA256).Hash.ToLowerInvariant()}})}
[IO.File]::WriteAllText((Join-Path $root 'scout-release.json'),($release | ConvertTo-Json -Depth 6),[Text.UTF8Encoding]::new($false))
Write-Output ('Release index ready: '+$manifest.version)
