# Check BOT_TOKEN (getMe). Prefer PC, not RU VPS without proxy.
#   .\scripts\verify-bot-token.ps1 -EnvFile .\.env
#   .\scripts\verify-bot-token.ps1 -BotToken "123456789:AAE..."

param(
  [string]$EnvFile = '',
  [string]$BotToken = ''
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Import-TapforgeDotEnv.ps1')

function Normalize-BotToken {
  param([string]$Value)
  if (-not $Value) { return '' }
  $v = $Value.Trim()
  if ($v.Length -ge 2) {
    $first = $v.Substring(0, 1)
    $last = $v.Substring($v.Length - 1, 1)
    if (($first -eq '"' -or $first -eq "'") -and $first -eq $last) {
      $v = $v.Substring(1, $v.Length - 2).Trim()
    }
  }
  return $v
}

$resolvedEnv = $null
if ($BotToken -ne '') {
  $env:BOT_TOKEN = Normalize-BotToken -Value $BotToken
}
elseif ($EnvFile -ne '') {
  $resolvedEnv = (Resolve-Path $EnvFile).Path
  Import-TapforgeDotEnv -Path $resolvedEnv
}
elseif (Test-Path (Join-Path $PSScriptRoot '..\.env')) {
  $resolvedEnv = (Resolve-Path (Join-Path $PSScriptRoot '..\.env')).Path
  Import-TapforgeDotEnv -Path $resolvedEnv
}

if (-not $env:BOT_TOKEN) {
  Write-Host ('BOT_TOKEN empty. File: ' + $resolvedEnv)
  exit 1
}

$t = $env:BOT_TOKEN
$tokenPattern = '^\d+:[A-Za-z0-9_-]{30,}$'
if ($t -notmatch $tokenPattern) {
  Write-Host ('Bad token format (expect 123456789:AAE...). File: ' + $resolvedEnv)
  Write-Host ('Length=' + $t.Length)
  exit 1
}

Write-Host ('getMe using env file: ' + $resolvedEnv)
$uri = 'https://api.telegram.org/bot' + $t + '/getMe'
try {
  $r = Invoke-RestMethod -Uri $uri -Method Get
}
catch {
  if ($_.ErrorDetails.Message -and $_.ErrorDetails.Message.Contains('401')) {
    Write-Host 'FAIL 401: wrong or revoked token. BotFather -> Revoke -> new token in .env'
    exit 1
  }
  throw
}

if ($r.ok) {
  Write-Host ('OK ' + '@' + $r.result.username + ' id=' + $r.result.id)
}
else {
  Write-Host ($r | ConvertTo-Json)
  exit 1
}