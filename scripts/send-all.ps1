# Рассылка ВСЕМ с ноутбука — один запуск.
#
# Первый раз:
#   1) В корне проекта .env с BOT_TOKEN=...
#   2) copy scripts\broadcast-laptop.config.ps1.example scripts\broadcast-laptop.config.ps1
#      и вставь Jwt (tapforge_token) ИЛИ положи recipients.txt в корень проекта
#
# Запуск:
#   .\scripts\send-all.ps1
#   .\scripts\send-all.ps1 -Text "Привет всем"
#   .\scripts\razoslka.cmd

param(
  [string]$Text = '',
  [switch]$Html,
  [switch]$WhatIf
)

$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$configPath = Join-Path $PSScriptRoot 'broadcast-laptop.config.ps1'
$envPath = Join-Path $root '.env'
$defaultRecipients = Join-Path $root 'recipients.txt'

if (-not (Test-Path -LiteralPath $envPath)) {
  Write-Host 'Нет .env в корне проекта. Добавь BOT_TOKEN=... (без кавычек).'
  exit 1
}

$apiBase = ''
$jwt = ''
$recipientsFile = ''
$delayMs = 50

if (Test-Path -LiteralPath $configPath) {
  . $configPath
  if ($script:BroadcastApiBase) { $apiBase = $script:BroadcastApiBase.Trim() }
  if ($script:BroadcastJwt) { $jwt = $script:BroadcastJwt.Trim() }
  if ($script:BroadcastRecipientsFile) { $recipientsFile = $script:BroadcastRecipientsFile.Trim() }
  if ($script:BroadcastDelayMs) { $delayMs = [int]$script:BroadcastDelayMs }
}

if ($recipientsFile -eq '' -and (Test-Path -LiteralPath $defaultRecipients)) {
  $recipientsFile = $defaultRecipients
}

if ($Text -eq '') {
  Write-Host 'Текст сообщения (Enter = отмена):'
  $Text = Read-Host
  if ([string]::IsNullOrWhiteSpace($Text)) {
    Write-Host 'Отмена.'
    exit 0
  }
}

$broadcastArgs = @{
  Text     = $Text
  EnvFile  = $envPath
  DelayMs  = $delayMs
  WhatIf   = $WhatIf
}
if ($Html) { $broadcastArgs['Html'] = $true }

if ($jwt -ne '' -and $apiBase -ne '') {
  $broadcastArgs['ApiBase'] = $apiBase
  $broadcastArgs['JwtToken'] = $jwt
}
elseif ($recipientsFile -ne '' -and (Test-Path -LiteralPath $recipientsFile)) {
  $broadcastArgs['RecipientsFile'] = $recipientsFile
}
else {
  Write-Host @'

Не настроено, откуда брать список игроков:

  A) JWT (рекомендуется после deploy API):
     copy scripts\broadcast-laptop.config.ps1.example scripts\broadcast-laptop.config.ps1
     BroadcastApiBase + BroadcastJwt (tapforge_token из Mini App)

  B) Файл recipients.txt в корне проекта (один telegram id на строку).
     На VPS: cd /opt/tapforge && bash scripts/export-broadcast-recipients.sh > recipients.txt

'@
  exit 1
}

if (-not $WhatIf) {
  Write-Host ''
  Write-Host 'Текст:' $Text
  Write-Host 'Продолжить? (y/n)'
  $ans = Read-Host
  if ($ans -ne 'y' -and $ans -ne 'Y' -and $ans -ne 'д' -and $ans -ne 'Д') {
    Write-Host 'Отмена.'
    exit 0
  }
}

& (Join-Path $PSScriptRoot 'send-bot-broadcast.ps1') @broadcastArgs