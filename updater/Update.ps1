$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
Import-Module (Join-Path $PSScriptRoot 'Engine.psm1') -Force
$homeDir=$PSScriptRoot
$lock=$null
try {
  $lock=[IO.File]::Open((Join-Path $homeDir 'update.lock'),[IO.FileMode]::OpenOrCreate,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
  $cfg=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $homeDir 'config.json') | ConvertFrom-Json
  if($cfg.repo -ne 'media-tokossonline/ss-shopee-price-scout' -or $cfg.branch -ne 'codex/price-scout-0.5.0') {throw 'Unexpected repo/channel'}
  $gh=Join-Path $homeDir 'bin/gh.exe'
  function Read-Api([string]$Endpoint) {
    $response=& $gh api --hostname github.com $Endpoint 2>$null
    if($LASTEXITCODE -ne 0) {throw 'GitHub request failed; check login/network'}
    return ($response -join [Environment]::NewLine | ConvertFrom-Json)
  }
  $ref=[Uri]::EscapeDataString($cfg.branch)
  $branch=Read-Api ('repos/'+$cfg.repo+'/commits/'+$ref)
  $sha=$branch.sha
  if($sha -notmatch '^[a-f0-9]{40}$') {throw 'Invalid commit'}
  $stage=Join-Path $homeDir ('staging/'+[guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $stage -Force | Out-Null
  function Download-File([string]$Name) {
    $item=Read-Api ('repos/'+$cfg.repo+'/contents/'+$Name+'?ref='+$sha)
    if($item.encoding -ne 'base64') {throw 'Unsupported GitHub encoding'}
    [IO.File]::WriteAllBytes((Join-Path $stage $Name),[Convert]::FromBase64String($item.content))
  }
  Download-File 'scout-release.json'
  $release=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $stage 'scout-release.json') | ConvertFrom-Json
  $current=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $cfg.target 'manifest.json') | ConvertFrom-Json
  if([version]$release.version -le [version]$current.version) {
    [IO.File]::WriteAllText((Join-Path $homeDir 'status.txt'),([DateTime]::Now.ToString('s')+' Already current '+$current.version),[Text.UTF8Encoding]::new($false)); exit 0
  }
  $allow=@('manifest.json','research.js','panel.js','page-scan.js','cloud-auth.js','cloud-login.html','content.js','service-worker.js','sidepanel.html','README.md','alibaba-bridge.ps1','qwen-bridge.ps1','Start-Alibaba-Bridge.cmd','Start-Qwen-Bridge.cmd')
  foreach($entry in $release.files) {if($entry.path -cnotin $allow) {throw 'Unexpected path'}; Download-File $entry.path}
  $result=Install-ScoutPackage -Target $cfg.target -Stage $stage -HomeDir $homeDir
  [IO.File]::WriteAllText((Join-Path $homeDir 'status.txt'),([DateTime]::Now.ToString('s')+' '+$result),[Text.UTF8Encoding]::new($false))
} catch {
  [IO.File]::WriteAllText((Join-Path $homeDir 'status.txt'),([DateTime]::Now.ToString('s')+' BLOCKED: '+$_.Exception.Message),[Text.UTF8Encoding]::new($false))
  exit 1
} finally {if($lock) {$lock.Dispose()}}
