# Пост в канал: картинка + подпись + кнопка web_app (как у рекламных карточек).
#
# Usage:
#   .\scripts\post-channel.ps1 -Channel "@mychannel" -BannerPath ".\assets\share-banner.jpg"
#   .\scripts\post-channel.ps1 -Channel "-1001234567890" -StartParam "launch" -EnvFile ..\.env
#
# Бот должен быть админом канала. WEBAPP_URL — HTTPS. Баннер — JPG/PNG.

param(
  [Parameter(Mandatory = $true)]
  [string]$Channel,
  [Parameter(Mandatory = $true)]
  [string]$BannerPath,
  [string]$StartParam = "channel_launch",
  [string]$ButtonText = "Играть",
  [string]$Caption = "",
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

if (-not $env:BOT_TOKEN) { throw "Set BOT_TOKEN (or -EnvFile)" }
if (-not $env:WEBAPP_URL) { throw "Set WEBAPP_URL" }
if (-not (Test-Path $BannerPath)) { throw "Banner not found: $BannerPath" }

$webAppUrl = $env:WEBAPP_URL.TrimEnd("/")
if ($StartParam) {
  $sep = if ($webAppUrl.Contains("?")) { "&" } else { "?" }
  $webAppUrl = "$webAppUrl$sep" + "tgWebAppStartParam=" + [uri]::EscapeDataString($StartParam)
}

if ([string]::IsNullOrWhiteSpace($Caption)) {
  $Caption = @"
🎁 TapForge — кликай, качай уровень и получай награды за активность.
Квесты, сундук недели, сезон.
👇 Жми «$ButtonText»
"@
}

$replyMarkup = @{
  inline_keyboard = @(
    @(
      @{
        text         = $ButtonText
        web_app      = @{ url = $webAppUrl }
      }
    )
  )
} | ConvertTo-Json -Compress -Depth 5

$uri = "https://api.telegram.org/bot$($env:BOT_TOKEN)/sendPhoto"

$captionFile = [System.IO.Path]::GetTempFileName()
try {
  $utf8NoBom = New-Object System.Text.UTF8Encoding $false
  [System.IO.File]::WriteAllText($captionFile, $Caption, $utf8NoBom)

  # multipart: curl надёжнее Invoke-RestMethod на Windows; caption из файла — без поломки переносов строк
  $bannerResolved = (Resolve-Path $BannerPath).Path
  $curlArgs = @(
    "-s", "-S", "-X", "POST", $uri,
    "-F", "chat_id=$Channel",
    "-F", "photo=@$bannerResolved",
    "-F", "caption=<$captionFile;type=text/plain",
    "-F", "reply_markup=$replyMarkup"
  )

  $raw = & curl.exe @curlArgs
  if ($LASTEXITCODE -ne 0) { throw "curl failed: $raw" }
  $r = $raw | ConvertFrom-Json
  if (-not $r.ok) { throw ($r | ConvertTo-Json -Depth 4) }

  Write-Host "Posted to channel $Channel, message_id:" $r.result.message_id
} finally {
  Remove-Item -LiteralPath $captionFile -ErrorAction SilentlyContinue
}