param(
  [string]$Version = "1.0.1",
  [string]$Notes = "UI & feature OTA update"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $Root "frontend"
$DistDir = Join-Path $FrontendDir "dist"
$OtaDir = Join-Path $Root "backend\ota_bundles"

Write-Host "1. Building frontend production bundle..." -ForegroundColor Cyan
Push-Location $FrontendDir
& npm.cmd run build
Pop-Location
if ($LASTEXITCODE -ne 0) { exit 1 }

New-Item -ItemType Directory -Force -Path $OtaDir | Out-Null
$ZipPath = Join-Path $OtaDir "dist.zip"
if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }

Write-Host "2. Packaging OTA zip..." -ForegroundColor Cyan
$ProgressPreference = 'SilentlyContinue'
Compress-Archive -Path "$DistDir\*" -DestinationPath $ZipPath -Force

$Manifest = @{
  version = $Version
  notes = $Notes
  updated_at = (Get-Date).ToString("o")
} | ConvertTo-Json
[System.IO.File]::WriteAllText((Join-Path $OtaDir "manifest.json"), $Manifest, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "OTA bundle v$Version ready at $ZipPath!" -ForegroundColor Green
