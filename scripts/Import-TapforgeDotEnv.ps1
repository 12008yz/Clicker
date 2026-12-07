function Import-TapforgeDotEnv {
  param([Parameter(Mandatory = $true)][string]$Path)

  if (-not (Test-Path -LiteralPath $Path)) {
    throw "Env file not found: $Path"
  }

  foreach ($raw in Get-Content -LiteralPath $Path) {
    $line = $raw.Trim()
    if ($line.Length -eq 0 -or $line.StartsWith('#')) {
      continue
    }
    $eq = $line.IndexOf('=')
    if ($eq -lt 1) {
      continue
    }
    $key = $line.Substring(0, $eq).Trim()
    $val = $line.Substring($eq + 1).Trim()
    if ($val.Length -ge 2) {
      $quote = $val[0]
      if (($quote -eq '"' -or $quote -eq "'") -and $val.EndsWith($quote)) {
        $val = $val.Substring(1, $val.Length - 2)
      }
    }
    if ($key.Length -gt 0) {
      Set-Item -Path "Env:$key" -Value $val
    }
  }
}