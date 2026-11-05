$ErrorActionPreference='Stop'
Import-Module (Join-Path $PSScriptRoot 'Engine.psm1') -Force
$root=Join-Path ([IO.Path]::GetTempPath()) ('scout-test-'+[guid]::NewGuid().ToString('N'))
$target=Join-Path $root 'target';$stage=Join-Path $root 'stage';$homeDir=Join-Path $root 'home'
foreach($dir in @($target,$stage,$homeDir)){New-Item -ItemType Directory -Path $dir -Force | Out-Null}
$names=@('manifest.json','research.js','panel.js','page-scan.js','cloud-auth.js','cloud-login.html','content.js','service-worker.js','sidepanel.html','README.md','alibaba-bridge.ps1','qwen-bridge.ps1','Start-Alibaba-Bridge.cmd','Start-Qwen-Bridge.cmd')
foreach($name in $names){[IO.File]::WriteAllText((Join-Path $target $name),'old');[IO.File]::WriteAllText((Join-Path $stage $name),'new')}
$old=@{version='0.5.2';permissions=@('storage');host_permissions=@('https://shopee.co.id/*')}
$new=@{version='0.5.3';permissions=@('storage');host_permissions=@('https://shopee.co.id/*')}
$old | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $target 'manifest.json')
$new | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stage 'manifest.json')
$baseline=@{files=@($names | ForEach-Object {@{path=$_;sha256=Get-ScoutHash (Join-Path $target $_)}})}
$baseline | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $homeDir 'installed.json')
$release=@{format=1;version='0.5.3';files=@($names | ForEach-Object {@{path=$_;sha256=Get-ScoutHash (Join-Path $stage $_)}})}
function Save-Release {$release | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $stage 'scout-release.json')}
function Expect-Blocked([string]$Reason) {
  $blocked=$false
  try {Install-ScoutPackage $target $stage $homeDir | Out-Null} catch {$blocked=$true}
  if(-not $blocked){throw ('Expected rejection: '+$Reason)}
  if((Get-Content -Raw (Join-Path $target 'manifest.json') | ConvertFrom-Json).version -ne '0.5.2'){throw 'Target changed on rejected update'}
  Write-Output ('PASS blocked '+$Reason)
}
Save-Release
[IO.File]::WriteAllText((Join-Path $target 'panel.js'),'local edit')
Expect-Blocked 'local edits'
[IO.File]::WriteAllText((Join-Path $target 'panel.js'),'old')
[IO.File]::WriteAllText((Join-Path $stage 'panel.js'),'tampered')
Expect-Blocked 'bad hash'
[IO.File]::WriteAllText((Join-Path $stage 'panel.js'),'new')
$release.files[0].path='../manifest.json';Save-Release
Expect-Blocked 'path traversal'
$release.files[0].path='manifest.json';Save-Release
$new.permissions=@('storage','tabs');$new | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stage 'manifest.json')
$release.files | Where-Object path -eq 'manifest.json' | ForEach-Object {$_.sha256=Get-ScoutHash (Join-Path $stage 'manifest.json')};Save-Release
Expect-Blocked 'new permissions'
$new.permissions=@('storage');$new | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stage 'manifest.json')
$release.files | Where-Object path -eq 'manifest.json' | ForEach-Object {$_.sha256=Get-ScoutHash (Join-Path $stage 'manifest.json')};Save-Release
$result=Install-ScoutPackage $target $stage $homeDir
if($result -ne 'Updated to 0.5.3'){throw 'Upgrade failed'}
if(-not (Get-Content -Raw (Join-Path $target '.scout-ready.json') | ConvertFrom-Json).ready){throw 'Missing completion marker'}
if((Get-Content -Raw (Join-Path $target 'panel.js')) -ne 'new'){throw 'Missing file'}
if((Install-ScoutPackage $target $stage $homeDir) -ne 'Already current'){throw 'Idempotency failed'}
Write-Output 'PASS upgrade, complete marker, backups and idempotency'
Write-Output ('Test fixtures: '+$root)
