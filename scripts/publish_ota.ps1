param(
  [string]$Version = "1.0.1",
  [string]$Notes = "UI & feature OTA update"
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $Root "frontend"
$DistDir = Join-Path $FrontendDir "dist"
$OtaDir = Join-Path $Root "backend\ota_bundles"
$VenvPython = Join-Path $Root "backend\.venv\Scripts\python.exe"
$PythonBin = if (Test-Path $VenvPython) { $VenvPython } else { "python" }

Write-Host "1. Building frontend production bundle..." -ForegroundColor Cyan
Push-Location $FrontendDir
& npm.cmd run build
Pop-Location
if ($LASTEXITCODE -ne 0) { exit 1 }

New-Item -ItemType Directory -Force -Path $OtaDir | Out-Null
$ZipPath = Join-Path $OtaDir "dist.zip"
if (Test-Path $ZipPath) { Remove-Item $ZipPath -Force }

Write-Host "2. Packaging OTA zip (POSIX paths + modes, index.html first)..." -ForegroundColor Cyan
$env:OTA_DIST_DIR = $DistDir
$env:OTA_ZIP_PATH = $ZipPath
$env:OTA_MANIFEST_PATH = (Join-Path $OtaDir "manifest.json")
$env:OTA_VERSION = $Version
$env:OTA_NOTES = $Notes

& $PythonBin -c "
import json, os, pathlib, zipfile, stat, hashlib

dist = pathlib.Path(os.environ['OTA_DIST_DIR'])
zip_path = pathlib.Path(os.environ['OTA_ZIP_PATH'])
manifest_path = pathlib.Path(os.environ['OTA_MANIFEST_PATH'])

files = [p for p in dist.rglob('*') if p.is_file()]
files.sort(key=lambda p: (0 if p.relative_to(dist).as_posix() == 'index.html' else (1 if '/' not in p.relative_to(dist).as_posix() else 2), p.relative_to(dist).as_posix()))

with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
    for p in files:
        rel = p.relative_to(dist).as_posix()
        zi = zipfile.ZipInfo(rel)
        zi.compress_type = zipfile.ZIP_DEFLATED
        zi.create_system = 0
        zi.external_attr = (stat.S_IFREG | 0o666) << 16
        zf.writestr(zi, p.read_bytes())

sha = hashlib.sha256(zip_path.read_bytes()).hexdigest()
manifest = {
    'version': os.environ['OTA_VERSION'],
    'notes': os.environ['OTA_NOTES'],
}
manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
print(f'PACKED={len(files)} SIZE={zip_path.stat().st_size} SHA256={sha}')
"
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host "OTA bundle v$Version ready at $ZipPath!" -ForegroundColor Green
