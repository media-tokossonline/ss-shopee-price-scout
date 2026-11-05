$ErrorActionPreference = 'Stop'
$bridgePath = Join-Path (Split-Path $PSScriptRoot -Parent) 'alibaba-bridge.ps1'
$source = Get-Content -LiteralPath $bridgePath -Raw
$tokens = $null
$parseErrors = $null
$ast = [System.Management.Automation.Language.Parser]::ParseInput($source, [ref]$tokens, [ref]$parseErrors)
if ($parseErrors.Count) { throw ($parseErrors | Out-String) }
$functionAst = $ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Resolve-BridgeOrigin' }, $true)
if (-not $functionAst) { throw 'Resolve-BridgeOrigin function is missing.' }
$OriginPattern = '^chrome-extension://[a-p]{32}$'
Invoke-Expression $functionAst.Extent.Text

function New-BridgeRequest {
  param([string]$Origin, [string]$ExtensionId, [string]$Site = 'none', [string]$Mode = 'cors', [string]$Dest = 'empty')
  $headers = New-Object System.Collections.Specialized.NameValueCollection
  if ($Origin) { $headers.Add('Origin', $Origin) }
  $headers.Add('Sec-Fetch-Site', $Site)
  $headers.Add('Sec-Fetch-Mode', $Mode)
  $headers.Add('Sec-Fetch-Dest', $Dest)
  $query = New-Object System.Collections.Specialized.NameValueCollection
  if ($ExtensionId) { $query.Add('extensionId', $ExtensionId) }
  return [pscustomobject]@{ Headers = $headers; QueryString = $query }
}

$id = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
$cases = @(
  @{ Name = 'valid explicit extension Origin'; Request = (New-BridgeRequest -Origin ('chrome-extension://' + $id) -ExtensionId $id); Expected = ('chrome-extension://' + $id) },
  @{ Name = 'Chromium headerless extension fetch'; Request = (New-BridgeRequest -ExtensionId $id); Expected = ('chrome-extension://' + $id) },
  @{ Name = 'web Origin remains rejected'; Request = (New-BridgeRequest -Origin 'https://attacker.example' -ExtensionId $id); Expected = $null },
  @{ Name = 'missing extension ID rejected'; Request = (New-BridgeRequest -ExtensionId ''); Expected = $null },
  @{ Name = 'cross-site metadata rejected'; Request = (New-BridgeRequest -ExtensionId $id -Site 'cross-site'); Expected = $null },
  @{ Name = 'wrong fetch mode rejected'; Request = (New-BridgeRequest -ExtensionId $id -Mode 'no-cors'); Expected = $null },
  @{ Name = 'wrong fetch destination rejected'; Request = (New-BridgeRequest -ExtensionId $id -Dest 'document'); Expected = $null }
)
foreach ($case in $cases) {
  $actual = Resolve-BridgeOrigin $case.Request
  if ($null -eq $case.Expected) {
    if ($null -ne $actual) { throw ($case.Name + ': expected rejection, got ' + $actual) }
  } elseif ($actual -cne $case.Expected) {
    throw ($case.Name + ': expected ' + $case.Expected + ', got ' + [string]$actual)
  }
}
Write-Output ('PASS ' + $cases.Count + ' bridge Origin checks; strict Origin and headerless extension metadata')
