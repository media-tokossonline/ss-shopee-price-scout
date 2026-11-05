Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
function Get-ScoutHash([string]$Path) { return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }
function Install-ScoutPackage([string]$Target,[string]$Stage,[string]$HomeDir) {
  $targetPath=[IO.Path]::GetFullPath($Target).TrimEnd('\')
  if(-not (Test-Path -LiteralPath (Join-Path $targetPath 'manifest.json'))) { throw 'Target is not an extension folder' }
  if((Get-Item -LiteralPath $targetPath).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Reparse target refused' }
  $release=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $Stage 'scout-release.json') | ConvertFrom-Json
  if($release.format -ne 1) {throw 'Unsupported release format'}
  $allowed=@('manifest.json','research.js','panel.js','page-scan.js','cloud-auth.js','cloud-login.html','content.js','service-worker.js','sidepanel.html','README.md','alibaba-bridge.ps1','qwen-bridge.ps1','Start-Alibaba-Bridge.cmd','Start-Qwen-Bridge.cmd')
  $names=@($release.files | ForEach-Object {$_.path})
  if($names.Count -ne $allowed.Count -or @($names | Select-Object -Unique).Count -ne $allowed.Count) {throw 'Invalid file list'}
  foreach($entry in $release.files) {
    if($entry.path -cnotin $allowed -or $entry.sha256 -notmatch '^[0-9a-f]{64}$') {throw 'Invalid release path/hash'}
    $source=Join-Path $Stage $entry.path
    if((Get-ScoutHash $source) -ne $entry.sha256) {throw ('Package hash mismatch: '+$entry.path)}
    $dest=Join-Path $targetPath $entry.path
    if((Test-Path -LiteralPath $dest) -and ((Get-Item -LiteralPath $dest).Attributes -band [IO.FileAttributes]::ReparsePoint)) {throw 'Reparse file refused'}
  }
  $old=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $targetPath 'manifest.json') | ConvertFrom-Json
  $new=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $Stage 'manifest.json') | ConvertFrom-Json
  if($new.version -ne $release.version) {throw 'Version mismatch'}
  if([version]$new.version -le [version]$old.version) {return 'Already current'}
  foreach($permission in @($new.permissions)) {if($permission -notin @($old.permissions)) {throw 'New permission requires manual installation'}}
  foreach($permission in @($new.host_permissions)) {if($permission -notin @($old.host_permissions)) {throw 'New host permission requires manual installation'}}
  $statePath=Join-Path $HomeDir 'installed.json'
  if(-not (Test-Path -LiteralPath $statePath)) {throw 'Missing baseline; install setup first'}
  $state=Get-Content -Raw -Encoding UTF8 -LiteralPath $statePath | ConvertFrom-Json
  foreach($entry in $state.files) {
    if($entry.path -cnotin $allowed) {throw 'Invalid baseline path'}
    $dest=Join-Path $targetPath $entry.path
    if(-not (Test-Path -LiteralPath $dest) -or (Get-ScoutHash $dest) -ne $entry.sha256) {throw ('Local modification: '+$entry.path)}
  }
  $backup=Join-Path $HomeDir ('backups/'+[DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffffff'))
  New-Item -ItemType Directory -Path $backup -Force | Out-Null
  foreach($name in $allowed) {if(Test-Path -LiteralPath (Join-Path $targetPath $name)) {Copy-Item -LiteralPath (Join-Path $targetPath $name) -Destination (Join-Path $backup $name)}}
  $marker=Join-Path $targetPath '.scout-ready.json'
  [IO.File]::WriteAllText($marker,'{"ready":false}',[Text.UTF8Encoding]::new($false))
  try {
    foreach($name in $allowed | Where-Object {$_ -ne 'manifest.json'}) {Copy-Item -LiteralPath (Join-Path $Stage $name) -Destination (Join-Path $targetPath $name) -Force}
    Copy-Item -LiteralPath (Join-Path $Stage 'manifest.json') -Destination (Join-Path $targetPath 'manifest.json') -Force
    foreach($entry in $release.files) {if((Get-ScoutHash (Join-Path $targetPath $entry.path)) -ne $entry.sha256) {throw 'Installed hash mismatch'}}
    [IO.File]::WriteAllText($statePath,($release | ConvertTo-Json -Depth 6),[Text.UTF8Encoding]::new($false))
    [IO.File]::WriteAllText($marker,(@{ready=$true;version=$new.version} | ConvertTo-Json),[Text.UTF8Encoding]::new($false))
  } catch {
    foreach($name in $allowed) {if(Test-Path -LiteralPath (Join-Path $backup $name)) {Copy-Item -LiteralPath (Join-Path $backup $name) -Destination (Join-Path $targetPath $name) -Force}}
    [IO.File]::WriteAllText($marker,'{"ready":false}',[Text.UTF8Encoding]::new($false))
    throw
  }
  return ('Updated to '+$new.version)
}
Export-ModuleMember -Function Get-ScoutHash,Install-ScoutPackage
