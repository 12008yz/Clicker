# Usage (never commit token):
#   $env:BOT_TOKEN = "..."
#   $env:PUBLIC_API_URL = "https://api.example.com"
#   $env:BOT_SECRET_TOKEN = "..."
#   .\scripts\set-webhook.ps1

$ErrorActionPreference = "Stop"
if (-not $env:BOT_TOKEN) { throw "Set BOT_TOKEN" }
if (-not $env:PUBLIC_API_URL) { throw "Set PUBLIC_API_URL" }

$path = if ($env:TELEGRAM_WEBHOOK_PATH) { $env:TELEGRAM_WEBHOOK_PATH } else { "/webhook/telegram" }
$url = "$($env:PUBLIC_API_URL.TrimEnd('/'))$path"

$body = @{ url = $url; drop_pending_updates = $true }
if ($env:BOT_SECRET_TOKEN) { $body.secret_token = $env:BOT_SECRET_TOKEN }

$json = $body | ConvertTo-Json -Compress
$api = "https://api.telegram.org/bot$($env:BOT_TOKEN)/setWebhook"

$r = Invoke-RestMethod -Uri $api -Method Post -ContentType "application/json" -Body $json
if (-not $r.ok) { throw ($r | ConvertTo-Json) }
Write-Host "Webhook set:" $url
Invoke-RestMethod "https://api.telegram.org/bot$($env:BOT_TOKEN)/getWebhookInfo" | ConvertTo-Json -Depth 4