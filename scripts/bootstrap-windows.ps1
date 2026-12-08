# bootstrap-windows.ps1 — Idempotent Windows CLI & Dev Toolchain Bootstrapper
# Installs fast deterministic tools that cut AI debugging loops and token waste.
# Safe to re-run. Contains zero secrets or user-specific paths.
#
# Usage:
#   pwsh -NoProfile -File .\scripts\bootstrap-windows.ps1
#   pwsh -NoProfile -File .\scripts\bootstrap-windows.ps1 -SkipIdeExtensions

[CmdletBinding()]
param(
    [switch]$SkipIdeExtensions
)

$ErrorActionPreference = 'Stop'

$wingetPackages = @(
    'Microsoft.PowerShell',
    'GitHub.cli',
    'BurntSushi.ripgrep.MSVC',
    'sharkdp.fd',
    'jqlang.jq',
    'junegunn.fzf',
    'dandavison.delta',
    'astral-sh.uv',
    'astral-sh.ruff',
    'pnpm.pnpm',
    'Schniz.fnm'
)

Write-Host '=== 1. Installing CLI, Web/TS, and Python toolchain via winget ==='
foreach ($id in $wingetPackages) {
    Write-Host " -> $id"
    winget install --exact --id $id --silent --accept-package-agreements --accept-source-agreements --disable-interactivity
}

if (Get-Command npm -ErrorAction SilentlyContinue) {
    Write-Host '=== 2. Installing @biomejs/biome globally ==='
    npm install -g @biomejs/biome
}

if (-not $SkipIdeExtensions) {
    $ideBin = Join-Path $env:LOCALAPPDATA 'Programs\Antigravity IDE\bin\antigravity-ide.cmd'
    if (Test-Path -LiteralPath $ideBin) {
        Write-Host '=== 3. Installing recommended Antigravity IDE extensions ==='
        $extensions = @(
            'charliermarsh.ruff',
            'biomejs.biome',
            'editorconfig.editorconfig',
            'tamasfe.even-better-toml',
            'usernamehw.errorlens',
            'ms-python.python',
            'ms-python.debugpy',
            'ms-vscode.powershell',
            'eamodio.gitlens'
        )
        foreach ($ext in $extensions) {
            & $ideBin --install-extension $ext --force
        }
    }
}

Write-Host '=== Done ==='
Write-Host 'Next: check skills/CATALOG.md for optional persistent memory (ai-memory) and curated skills.'
