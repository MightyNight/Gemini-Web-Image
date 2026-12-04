param(
    [string]$TargetDir = "$HOME\.gemini\config\skills\gemini-web-image"
)

$ErrorActionPreference = "Stop"
$RepoUrl = "https://github.com/MightyNight/Gemini-Web-Image.git"
$ZipUrl = "https://github.com/MightyNight/Gemini-Web-Image/archive/refs/heads/main.zip"

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "   Installing Gemini-Web-Image Skill" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "Target: $TargetDir" -ForegroundColor Gray

$parentDir = Split-Path -Parent $TargetDir
if (-not (Test-Path $parentDir)) {
    New-Item -ItemType Directory -Path $parentDir -Force | Out-Null
}

$gitCmd = Get-Command git -ErrorAction SilentlyContinue
if ($gitCmd) {
    if (Test-Path (Join-Path $TargetDir ".git")) {
        Write-Host "[1/2] Updating existing repository via git pull..." -ForegroundColor Yellow
        & git -C $TargetDir pull --ff-only
    } else {
        if (Test-Path $TargetDir) {
            $backup = "${TargetDir}.bak-$(Get-Date -Format 'yyyyMMddHHmmss')"
            Write-Host "[1/2] Backing up existing directory to $backup ..." -ForegroundColor Yellow
            Move-Item -Path $TargetDir -Destination $backup -Force
        }
        Write-Host "[1/2] Cloning repository..." -ForegroundColor Yellow
        & git clone $RepoUrl $TargetDir
    }
} else {
    Write-Host "[1/2] git not found, downloading archive from GitHub..." -ForegroundColor Yellow
    $tmpRoot = Join-Path $env:TEMP ("gwi-" + [Guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $tmpRoot -Force | Out-Null
    $zipFile = Join-Path $tmpRoot "main.zip"
    try {
        Invoke-WebRequest -Uri $ZipUrl -OutFile $zipFile -UseBasicParsing
        Expand-Archive -Path $zipFile -DestinationPath $tmpRoot -Force
        $extracted = Join-Path $tmpRoot "Gemini-Web-Image-main"
        if (-not (Test-Path $extracted)) {
            $fallback = Get-ChildItem -Path $tmpRoot -Directory | Select-Object -First 1
            if ($fallback) { $extracted = $fallback.FullName }
        }
        if (-not (Test-Path $extracted)) {
            throw "Extracted folder not found."
        }
        if (Test-Path $TargetDir) {
            Remove-Item -Path $TargetDir -Recurse -Force
        }
        Move-Item -Path $extracted -Destination $TargetDir -Force
    } finally {
        Remove-Item -Path $tmpRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
}

Write-Host "[2/2] Verifying installation..." -ForegroundColor Green
if (Test-Path (Join-Path $TargetDir "SKILL.md")) {
    Write-Host "✅ Installed successfully to: $TargetDir" -ForegroundColor Green
} else {
    throw "Installation verification failed: SKILL.md not found."
}
