$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$files = @('manifest.json','research.js','panel.js','page-scan.js','content.js','service-worker.js','sidepanel.html','cloud-login.html','cloud-auth.js','README.md','alibaba-bridge.ps1','qwen-bridge.ps1','Start-Alibaba-Bridge.cmd','Start-Qwen-Bridge.cmd')
foreach ($file in $files) { if (-not (Test-Path -LiteralPath (Join-Path $root $file))) { throw "Missing: $file" } }
$errors = $null; $tokens = $null
[void][System.Management.Automation.Language.Parser]::ParseFile((Join-Path $root 'alibaba-bridge.ps1'),[ref]$tokens,[ref]$errors)
if ($errors.Count) { throw ($errors | Out-String) }
$out = Join-Path $root 'dist'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$version = (Get-Content -Raw (Join-Path $root 'manifest.json') | ConvertFrom-Json).version
$zip = Join-Path $out ("SS-Shopee-Price-Scout-v" + $version + ".zip")
if (Test-Path -LiteralPath $zip) { throw 'Build output already exists; refusing overwrite.' }
Compress-Archive -LiteralPath @($files | ForEach-Object { Join-Path $root $_ }) -DestinationPath $zip
Write-Output ("PASS package " + $zip)
