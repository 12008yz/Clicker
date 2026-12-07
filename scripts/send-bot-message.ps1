# Текст в личку от бота. Запускай с ПК (Telegram не заблокирован на исходящие).
#
#   .\scripts\send-bot-message.ps1 -ChatId "123456789" -Text "Привет"
#   .\scripts\send-bot-message.ps1 -ChatId "123456789" -Text "<b>Жирный</b>" -Html -EnvFile ..\.env
#
# ChatId — твой id (Узнать: @userinfobot) или @channel. Сначала /start у бота.

param(
  [Parameter(Mandatory = $true)]
  [string]$ChatId,
  [Parameter(Mandatory = $true)]
  [string]$Text,
  [switch]$Html,
  [string]$EnvFile = ""
)

$ErrorActionPreference = "Stop"

function Import-DotEnv([string]$path) {
  if (-not (Test-Path $path)) { throw "Env file not found: $path" }
  Get-Content $path | ForEach-Object {
    $line = $_.Trim()
    if ($line -eq "" -or $line.StartsWith("#")) { return }
    $i = $line.IndexOf("=")
    if ($i -lt 1) { return }
    $name = $line.Substring(0, $i).Trim()
    $value = $line.Substring($i + 1).Trim()
    if ($name) { Set-Item -Path "Env:$name" -Value $value }
  }
}

if ($EnvFile -ne "") {
  Import-DotEnv (Resolve-Path $EnvFile).Path
} elseif (Test-Path (Join-Path $PSScriptRoot "..\.env")) {
  Import-DotEnv (Resolve-Path (Join-Path $PSScriptRoot "..\.env")).Path
}

if (-not $env:BOT_TOKEN) { throw "Set BOT_TOKEN in .env or -EnvFile" }

$body = @{
  chat_id = $ChatId
  text    = $Text
}
if ($Html) { $body.parse_mode = "HTML" }

$uri = "https://api.telegram.org/bot$($env:BOT_TOKEN)/sendMessage"
$r = Invoke-RestMethod -Method Post -Uri $uri -ContentType "application/json; charset=utf-8" -Body ($body | ConvertTo-Json -Compress)

if (-not $r.ok) { throw ($r | ConvertTo-Json -Depth 4) }
Write-Host "OK message_id:" $r.result.message_id