# Stars payments readiness (bot, health, catalog).
# Usage: .\scripts\check-stars-payments.ps1 -EnvFile ..\.env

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

$root = Split-Path $PSScriptRoot -Parent
if ($EnvFile -ne "") {
  Import-DotEnv (Resolve-Path $EnvFile).Path
} elseif (Test-Path (Join-Path $root ".env")) {
  Import-DotEnv (Join-Path $root ".env")
}

$port = if ($env:PORT) { $env:PORT } else { "3000" }
$apiBase = "http://127.0.0.1:$port"

Write-Host "=== Stars payments check ===" -ForegroundColor Cyan

if (-not $env:BOT_TOKEN) {
  Write-Host "FAIL: BOT_TOKEN is not set in .env" -ForegroundColor Red
  exit 1
}
Write-Host "OK: BOT_TOKEN is set"

try {
  $me = Invoke-RestMethod "https://api.telegram.org/bot$($env:BOT_TOKEN)/getMe"
  if (-not $me.ok) { throw "getMe not ok" }
  Write-Host ("OK: Bot @" + $me.result.username)
} catch {
  Write-Host "FAIL: getMe - check token or TELEGRAM_PROXY on API host" -ForegroundColor Red
  Write-Host $_.Exception.Message
  exit 1
}

try {
  $health = Invoke-RestMethod "$apiBase/health"
  $p = $health.payments
  if ($null -eq $p) {
    Write-Host "WARN: /health has no payments block (old API build?)" -ForegroundColor Yellow
  } else {
    if (-not $p.starsReady) {
      Write-Host "FAIL: payments.starsReady is false" -ForegroundColor Red
      exit 1
    }
    Write-Host ("OK: payments.starsReady, activeSkus=" + $p.activeSkus)
    if ($null -ne $p.telegramProxy -and -not $p.telegramProxy) {
      Write-Host "WARN: TELEGRAM_PROXY not set (outbound to Telegram may fail on RU VPS)" -ForegroundColor Yellow
    }
    if ($null -ne $p.telegramApiOk) {
      if ($p.telegramApiOk) {
        Write-Host ("OK: payments.telegramApiOk bot=" + $p.telegramBot)
      } else {
        Write-Host "FAIL: payments.telegramApiOk is false" -ForegroundColor Red
        if ($p.telegramError) { Write-Host $p.telegramError }
        exit 1
      }
    }
  }
} catch {
  Write-Host "FAIL: API not reachable at $apiBase - start pnpm dev:api" -ForegroundColor Red
  exit 1
}

try {
  $shop = Invoke-RestMethod "$apiBase/shop"
  $gold = @($shop | Where-Object { $_.coinsGrant })
  $boosts = @($shop | Where-Object { -not $_.coinsGrant })
  Write-Host ("OK: /shop - " + $gold.Count + " gold pack(s), " + $boosts.Count + " boost(s)")
} catch {
  Write-Host "FAIL: GET /shop" -ForegroundColor Red
  exit 1
}

if ($env:USE_POLLING -eq "1") {
  Write-Host "INFO: USE_POLLING=1 - dev mode; API must run grammY polling"
} else {
  Write-Host "INFO: USE_POLLING=0 - ensure webhook (scripts/set-webhook.ps1)"
}

Write-Host "Done. Test purchase in Telegram Mini App -> Popolnit." -ForegroundColor Green