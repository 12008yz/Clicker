# Usage:
#   .\scripts\set-webhook.ps1 -EnvFile ..\.env.local
# or:
#   $env:BOT_TOKEN = "..."; $env:PUBLIC_API_URL = "https://..."; .\scripts\set-webhook.ps1

param(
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
  $resolved = Resolve-Path $EnvFile
  Import-DotEnv $resolved.Path
} elseif (Test-Path (Join-Path $PSScriptRoot "..\.env.local")) {
  Import-DotEnv (Resolve-Path (Join-Path $PSScriptRoot "..\.env.local")).Path
}

if (-not $env:BOT_TOKEN) { throw "Set BOT_TOKEN or use -EnvFile ..\.env.local" }
if (-not $env:PUBLIC_API_URL) { throw "Set PUBLIC_API_URL" }

$path = if ($env:TELEGRAM_WEBHOOK_PATH) { $env:TELEGRAM_WEBHOOK_PATH } else { "/webhook/telegram" }
$url = "$($env:PUBLIC_API_URL.TrimEnd('/'))$path"

$body = @{
  url = $url
  drop_pending_updates = $true
  # Без явного списка Telegram сохраняет старый allowed_updates (часто без pre_checkout).
  allowed_updates = @("message", "pre_checkout_query", "callback_query")
}
if ($env:BOT_SECRET_TOKEN) { $body.secret_token = $env:BOT_SECRET_TOKEN }

$json = $body | ConvertTo-Json -Compress
$api = "https://api.telegram.org/bot$($env:BOT_TOKEN)/setWebhook"

$r = Invoke-RestMethod -Uri $api -Method Post -ContentType "application/json" -Body $json
if (-not $r.ok) { throw ($r | ConvertTo-Json) }
Write-Host "Webhook set:" $url
Invoke-RestMethod "https://api.telegram.org/bot$($env:BOT_TOKEN)/getWebhookInfo" | ConvertTo-Json -Depth 4