# Mass send from your PC (api.telegram.org via your internet/VPN).
# Same audience as Mini App "Всем" — users in DB, not banned.
#
# --- Recipients ---
# A) From API (after deploy with /me/admin/messaging/recipients):
#    -ApiBase "https://novayaglava.space" -JwtToken "eyJ..."
# B) From file (one telegram id per line):
#    -RecipientsFile .\recipients.txt
#
# --- Examples ---
#   .\scripts\send-bot-broadcast.ps1 -Text "Привет всем" -EnvFile .\.env -RecipientsFile .\recipients.txt -WhatIf
#   .\scripts\send-bot-broadcast.ps1 -Text "<b>Новость</b>" -Html -EnvFile .\.env -RecipientsFile .\recipients.txt
#
# JwtToken: Mini App -> F12 -> Application -> Local Storage -> tapforge_token

param(
  [Parameter(Mandatory = $true)]
  [string]$Text,
  [switch]$Html,
  [string]$EnvFile = '',
  [string]$BotToken = '',
  [string]$RecipientsFile = '',
  [string]$ApiBase = '',
  [string]$JwtToken = '',
  [int]$DelayMs = 50,
  [switch]$WhatIf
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

function Invoke-TelegramSend {
  param([string]$ChatId, [string]$Message)
  $uri = 'https://api.telegram.org/bot' + $env:BOT_TOKEN + '/sendMessage'
  $body = @{ chat_id = $ChatId; text = $Message }
  if ($Html) { $body.parse_mode = 'HTML' }
  $json = $body | ConvertTo-Json -Compress
  return Invoke-RestMethod -Method Post -Uri $uri -ContentType 'application/json; charset=utf-8' -Body $json
}

if ($BotToken -ne '') {
  $env:BOT_TOKEN = Normalize-BotToken -Value $BotToken
}
elseif ($EnvFile -ne '') {
  Import-TapforgeDotEnv -Path (Resolve-Path $EnvFile).Path
}
elseif (Test-Path (Join-Path $PSScriptRoot '..\.env')) {
  Import-TapforgeDotEnv -Path (Resolve-Path (Join-Path $PSScriptRoot '..\.env')).Path
}

if (-not $env:BOT_TOKEN) {
  throw 'BOT_TOKEN missing'
}

$tokenPattern = '^\d+:[A-Za-z0-9_-]{30,}$'
if ($env:BOT_TOKEN -notmatch $tokenPattern) {
  throw 'BOT_TOKEN format invalid'
}

$ids = @()
if ($RecipientsFile -ne '') {
  $ids = Get-Content -LiteralPath (Resolve-Path $RecipientsFile).Path |
    ForEach-Object { $_.Trim() } |
    Where-Object { $_ -match '^\d+$' }
}
elseif ($ApiBase -ne '' -and $JwtToken -ne '') {
  $base = $ApiBase.TrimEnd('/')
  $headers = @{ Authorization = 'Bearer ' + $JwtToken }
  $res = Invoke-RestMethod -Uri ($base + '/me/admin/messaging/recipients') -Headers $headers
  $ids = @($res.telegramIds)
}
else {
  throw 'Pass -RecipientsFile or (-ApiBase + -JwtToken)'
}

$ids = $ids | Select-Object -Unique
$total = $ids.Count
if ($total -eq 0) {
  throw 'No recipient ids'
}

Write-Host ('Recipients: ' + $total)
if ($WhatIf) {
  Write-Host 'WhatIf: no messages sent'
  exit 0
}

$meUri = 'https://api.telegram.org/bot' + $env:BOT_TOKEN + '/getMe'
$me = Invoke-RestMethod -Uri $meUri -Method Get
if (-not $me.ok) {
  throw 'getMe failed'
}
Write-Host ('Bot: ' + $me.result.username)

$sent = 0
$failed = 0
$n = 0
foreach ($id in $ids) {
  $n++
  try {
    $r = Invoke-TelegramSend -ChatId $id -Message $Text
    if ($r.ok) {
      $sent++
    }
    else {
      $failed++
      Write-Host ('FAIL ' + $id + ': ' + ($r | ConvertTo-Json -Compress))
    }
  }
  catch {
    $failed++
    Write-Host ('FAIL ' + $id + ': ' + $_.Exception.Message)
  }
  if ($n -lt $total -and $DelayMs -gt 0) {
    Start-Sleep -Milliseconds $DelayMs
  }
  if ($n % 25 -eq 0) {
    Write-Host ('Progress ' + $n + '/' + $total + ' sent=' + $sent + ' failed=' + $failed)
  }
}

Write-Host ('Done. sent=' + $sent + ' failed=' + $failed + ' of ' + $total)
if ($failed -gt 0) { exit 1 }