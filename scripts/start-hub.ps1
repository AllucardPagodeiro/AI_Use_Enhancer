<#
.SYNOPSIS
  Starts (or reuses) the AI_Use_Enhancer Central Control Hub in the background and opens your browser,
  or stops a running Hub instance cleanly with -Stop.
.EXAMPLE
  .\hub
  .\hub -Stop
  .\hub -Demo -Port 49391
  .\hub -Foreground
#>
param(
  [int]$Port = 49390,
  [switch]$Demo,
  [switch]$NoBrowser,
  [switch]$Foreground,
  [switch]$Stop
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if ($Stop) {
  $pids = @(Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique)
  $stopped = 0
  foreach ($procId in $pids) {
    $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($p -and $p.ProcessName -eq "node") {
      Stop-Process -Id $procId -Force
      Write-Host "Control Hub stopped (PID $procId, port $Port)." -ForegroundColor Yellow
      $stopped++
    }
  }
  if ($stopped -eq 0) { Write-Host "No Control Hub running on port $Port." -ForegroundColor DarkGray }
  exit 0
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$hubServer = Join-Path $repoRoot "hub\server.mjs"
if (-not (Test-Path -LiteralPath $hubServer)) {
  throw "Hub server not found at: $hubServer"
}

$url = "http://127.0.0.1:$Port"

function Test-HubReady([string]$TargetUrl) {
  try {
    $resp = Invoke-WebRequest -Uri "$TargetUrl/" -UseBasicParsing -TimeoutSec 2
    return $resp.StatusCode -eq 200
  } catch {
    return $false
  }
}

$nodeArgs = @($hubServer, "--port", "$Port")
if ($Demo) { $nodeArgs += "--demo" }

if (Test-HubReady $url) {
  Write-Host "Control Hub is already running at $url" -ForegroundColor Green
  if (-not $NoBrowser) { Start-Process $url }
  exit 0
}

if ($Foreground) {
  Write-Host "Starting Control Hub in foreground ($url)..." -ForegroundColor Cyan
  if (-not $NoBrowser) { Start-Process $url }
  & node @nodeArgs
  exit $LASTEXITCODE
}

$proc = Start-Process -FilePath "node" -ArgumentList $nodeArgs -WindowStyle Hidden -PassThru
$ready = $false
for ($i = 0; $i -lt 25; $i++) {
  Start-Sleep -Milliseconds 200
  if (Test-HubReady $url) { $ready = $true; break }
}
if (-not $ready) {
  throw "Control Hub (PID $($proc.Id)) did not respond at $url within 5s."
}

Write-Host "Control Hub running in background (PID $($proc.Id)): $url" -ForegroundColor Green
if (-not $NoBrowser) { Start-Process $url }
