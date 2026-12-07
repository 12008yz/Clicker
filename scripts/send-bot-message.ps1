# Send text from TapForge bot. Run on Windows PC (api.telegram.org reachable).
#
# 1) Put BOT_TOKEN in .env  OR  pass -BotToken "123:AAE..."
# 2) Open bot chat and press /start
# 3) Run:
#    .\scripts\verify-bot-token.ps1 -EnvFile .\.env
#    .\scripts\send-bot-message.ps1 -ChatId "1109824687" -Text "Hello" -EnvFile .\.env

param(
  [Parameter(Mandatory = $true)]
  [string]$ChatId,
  [Parameter(Mandatory = $true)]
  [string]$Text,
  [switch]$Html,
  [string]$EnvFile = '',
  [string]$BotToken = ''
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'Import-TapforgeDotEnv.ps1')

function Invoke-TelegramApi {
  param(
    [Parameter(Mandatory = $true)][string]$Method,
    [hashtable]$Body = @{}
  )

  $uri = 'https://api.telegram.org/bot' + $env:BOT_TOKEN + '/' + $Method
  try {
    if ($Body.Count -eq 0) {
      return Invoke-RestMethod -Method Get -Uri $uri
    }
    $json = $Body | ConvertTo-Json -Compress
    return Invoke-RestMethod -Method Post -Uri $uri -ContentType 'application/json; charset=utf-8' -Body $json
  }
  catch {
    $detail = $_.ErrorDetails.Message
    if ($detail -and $detail.Contains('401')) {
      throw 'BOT_TOKEN invalid or revoked (401). BotFather -> API Token -> Revoke -> paste into .env (no quotes).'
    }
    throw
  }
}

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
  throw 'BOT_TOKEN missing. Set in .env or pass -BotToken'
}

$tokenPattern = '^\d+:[A-Za-z0-9_-]{30,}$'
if ($env:BOT_TOKEN -notmatch $tokenPattern) {
  throw 'BOT_TOKEN format looks wrong (expect 123456789:AAE...). Check quotes/spaces in .env'
}

$me = Invoke-TelegramApi -Method 'getMe'
if (-not $me.ok) {
  throw ($me | ConvertTo-Json -Depth 4)
}
Write-Host ('Bot username: ' + $me.result.username)

$body = @{
  chat_id = $ChatId
  text    = $Text
}
if ($Html) {
  $body.parse_mode = 'HTML'
}

$r = Invoke-TelegramApi -Method 'sendMessage' -Body $body
if (-not $r.ok) {
  throw ($r | ConvertTo-Json -Depth 4)
}
Write-Host ('OK message_id: ' + $r.result.message_id)