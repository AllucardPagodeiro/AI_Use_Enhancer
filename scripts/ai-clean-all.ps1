# ai-clean-all.ps1 — Zero-AI-First Disk Cleanup & Distill-Before-Delete Gate (Windows)
# Inspired by dnlmlr/cargo-clean-all (--keep-days, --keep-size, dry-run first) and
# akitaonrails' "A limpeza da casa na era do AI coding", integrated with ai-memory.
#
# Usage:
#   Read-only inventory (default, 0 AI tokens):
#     pwsh -NoProfile -File .\scripts\ai-clean-all.ps1
#     pwsh -NoProfile -File .\scripts\ai-clean-all.ps1 -KeepDays 14 -MinMB 5 -Json
#   Safe Tier A routine maintenance (0 AI tokens, preserves all transcripts & .md artifacts):
#     pwsh -NoProfile -File .\scripts\ai-clean-all.ps1 -RoutineTierA -KeepDays 14
#   Explicit approved path cleanup (multi-path safe via ; or -SelectPathsFile):
#     pwsh -NoProfile -File .\scripts\ai-clean-all.ps1 -Apply -SelectPaths "C:\path\a;C:\path\b"
#     pwsh -NoProfile -File .\scripts\ai-clean-all.ps1 -Apply -SelectPathsFile .\approved-paths.txt
#   Opt-in weekly Windows Scheduled Task (Tier A ONLY, Sundays 10:00, 0 AI tokens):
#     pwsh -NoProfile -File .\scripts\ai-clean-all.ps1 -InstallScheduledTask
#     pwsh -NoProfile -File .\scripts\ai-clean-all.ps1 -UninstallScheduledTask

[CmdletBinding()]
param(
    [string[]]$DevRoots = @("$HOME\Dev", "$HOME\Projects"),
    [int]$KeepDays = 14,
    [double]$MinMB = 5,
    [switch]$Apply,
    [switch]$RoutineTierA,
    [string[]]$SelectPaths = @(),
    [string]$SelectPathsFile = "",
    [switch]$CleanIdeCaches,
    [switch]$PrunePackageCaches,
    [switch]$CleanBrainTemp,
    [switch]$AllowUnarchivedBrain,
    [string]$ActiveConversationId = "",
    [switch]$Json,
    [switch]$InstallScheduledTask,
    [switch]$UninstallScheduledTask,
    [string]$BrainRoot = "$HOME\.gemini\antigravity\brain",
    [string]$AiMemoryWiki = "$env:LOCALAPPDATA\ai-memory\wiki"
)

$ErrorActionPreference = 'Continue'
$taskName = 'AI_Use_Enhancer_TierA_Cleanup'

# --- Opt-in Windows Scheduled Task (Tier A ONLY, 0 AI tokens) ---
if ($UninstallScheduledTask) {
    if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
        Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
        Write-Output "Removed scheduled task: $taskName"
    } else {
        Write-Output "Scheduled task not found: $taskName"
    }
    exit 0
}

if ($InstallScheduledTask) {
    $scriptPath = [IO.Path]::GetFullPath($PSCommandPath)
    $pwshExe = (Get-Command pwsh -ErrorAction SilentlyContinue).Source
    if (-not $pwshExe) { $pwshExe = (Get-Command powershell).Source }
    $logDir = Join-Path $env:LOCALAPPDATA 'AI_Use_Enhancer'
    New-Item -ItemType Directory -Force -Path $logDir | Out-Null
    $logFile = Join-Path $logDir 'last-cleanup.log'

    $cmd = "& '$scriptPath' -RoutineTierA -KeepDays $KeepDays *>&1 | Out-File -FilePath '$logFile' -Encoding utf8"
    $action = New-ScheduledTaskAction -Execute $pwshExe -Argument "-NoProfile -WindowStyle Hidden -Command `"$cmd`""
    $trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At 10:00am
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
    Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Description 'Weekly Tier-A-only cache & agent temp cleanup (0 AI tokens, never deletes undistilled sessions).' -Force | Out-Null
    Write-Output "Registered weekly Tier A scheduled task '$taskName' (Sundays 10:00, KeepDays=$KeepDays). Log: $logFile"
    exit 0
}

if ($RoutineTierA) {
    $Apply = $true
    $CleanIdeCaches = $true
    $PrunePackageCaches = $true
    $CleanBrainTemp = $true
}

$now = Get-Date
$cutoff = $now.AddDays(-$KeepDays)
$recentFloor = $now.AddHours(-1)
$homeNorm = [IO.Path]::GetFullPath($HOME).TrimEnd('\').ToLowerInvariant()
$brainRootNorm = [IO.Path]::GetFullPath($BrainRoot).TrimEnd('\').ToLowerInvariant()
$uuidRegex = '\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b'
$heuristicMarker = '_Synthesised by ai-memory (M3, no-LLM heuristic)._'

# Protected roots this script will NEVER delete even if passed to -SelectPaths.
$protectedRoots = @(
    (Join-Path $HOME '.gemini\config'),
    (Join-Path $HOME '.claude'),
    (Join-Path $env:LOCALAPPDATA 'ai-memory')
) | ForEach-Object { [IO.Path]::GetFullPath($_).TrimEnd('\').ToLowerInvariant() }

# Index ai-memory wiki into Distilled vs RawStub (heuristic no-LLM stubs do NOT unlock brain deletion).
$distilledSessions = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
$rawStubSessions = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)

if (Test-Path -LiteralPath $AiMemoryWiki) {
    Get-ChildItem -LiteralPath $AiMemoryWiki -Recurse -Filter '*.md' -File -ErrorAction SilentlyContinue | ForEach-Object {
        $txt = [IO.File]::ReadAllText($_.FullName, [Text.UTF8Encoding]::new($false))
        if ($_.Directory.Name -eq 'sessions') {
            if ($_.BaseName -match '^[0-9a-f-]{36}$') {
                if ($txt -and $txt.Contains($heuristicMarker)) {
                    [void]$rawStubSessions.Add($_.BaseName)
                } elseif ($txt -and $txt.Trim().Length -gt 0) {
                    [void]$distilledSessions.Add($_.BaseName)
                }
            }
        } elseif ($_.Name -notmatch '^log-\d{4}-\d{2}\.md$' -and $_.Name -ne '_meta.md') {
            if ($txt) {
                foreach ($m in [regex]::Matches($txt, $uuidRegex)) {
                    [void]$distilledSessions.Add($m.Value)
                }
            }
        }
    }
}

function Get-MemoryStatus([string]$sessionId) {
    if ($distilledSessions.Contains($sessionId)) { return 'Distilled' }
    if ($rawStubSessions.Contains($sessionId)) { return 'RawStub' }
    return 'None'
}

function Get-BrainSessionMeta([string]$sessionDir) {
    $transcript = Join-Path $sessionDir '.system_generated\logs\transcript.jsonl'
    if (-not (Test-Path -LiteralPath $transcript)) {
        return [PSCustomObject]@{ Kind = 'Unknown'; ParentId = '' }
    }
    $hasUserInput = $false
    $isWorkflowWorker = $false
    $parentId = ''
    $lineCount = 0
    $sr = $null
    try {
        # Explicit StreamReader + Dispose prevents Windows file locks on early break.
        $sr = [IO.StreamReader]::new($transcript, [Text.UTF8Encoding]::new($false))
        while ($lineCount -lt 12 -and ($null -ne ($line = $sr.ReadLine()))) {
            $lineCount++
            if ($line.Contains('"type":"USER_INPUT"')) {
                $hasUserInput = $true
                if ($line.Contains('When you are done, call the finish tool with your result.')) {
                    $isWorkflowWorker = $true
                }
                break
            }
            if (-not $parentId -and $line -match 'sender=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})') {
                $parentId = $Matches[1]
            }
        }
    } catch {
        return [PSCustomObject]@{ Kind = 'Unknown'; ParentId = '' }
    } finally {
        if ($sr) { $sr.Dispose() }
    }
    if ($isWorkflowWorker) { return [PSCustomObject]@{ Kind = 'WorkflowWorker'; ParentId = '' } }
    if ($hasUserInput) { return [PSCustomObject]@{ Kind = 'User'; ParentId = '' } }
    if ($parentId) { return [PSCustomObject]@{ Kind = 'Subagent'; ParentId = $parentId } }
    return [PSCustomObject]@{ Kind = 'Unknown'; ParentId = '' }
}

function Test-IsProtected([string]$targetPath) {
    $norm = [IO.Path]::GetFullPath($targetPath).TrimEnd('\').ToLowerInvariant()
    if ($norm -eq $homeNorm -or $norm -eq $brainRootNorm) { return $true }
    if ($norm -match '\\\.git(\\|$)' -or $norm -match '\\\.env') { return $true }
    if ($ActiveConversationId -and $norm -match [regex]::Escape($ActiveConversationId.ToLowerInvariant())) { return $true }
    foreach ($p in $protectedRoots) {
        if ($norm -eq $p -or $norm.StartsWith($p + '\')) { return $true }
    }
    return $false
}

function Get-SessionLastActivity([string]$sessionDir) {
    $t = Join-Path $sessionDir '.system_generated\logs\transcript.jsonl'
    if (Test-Path -LiteralPath $t) { return (Get-Item -LiteralPath $t -ErrorAction SilentlyContinue).LastWriteTime }
    return (Get-Item -LiteralPath $sessionDir -ErrorAction SilentlyContinue).LastWriteTime
}

function Get-BrainDeletionBlockReason([string]$targetPath) {
    $norm = [IO.Path]::GetFullPath($targetPath).TrimEnd('\').ToLowerInvariant()
    if (-not $norm.StartsWith($brainRootNorm + '\')) { return '' }
    $rel = $norm.Substring($brainRootNorm.Length + 1)
    if ($rel -notmatch '^[0-9a-f-]{36}$') { return '' }

    $lastAct = Get-SessionLastActivity $targetPath
    if ($lastAct -and $lastAct -gt $recentFloor) {
        return 'transcript modified within the last hour (likely active session)'
    }

    $status = Get-MemoryStatus $rel
    if ($status -eq 'Distilled') { return '' }

    $meta = Get-BrainSessionMeta $targetPath
    if ($meta.Kind -eq 'WorkflowWorker') {
        if ($lastAct -and $lastAct -lt $cutoff) { return '' }
        return "WorkflowWorker is newer than KeepDays ($KeepDays d); wait or pass -AllowUnarchivedBrain"
    }
    if ($meta.Kind -eq 'Subagent' -and $meta.ParentId -and (Get-MemoryStatus $meta.ParentId) -eq 'Distilled') {
        return ''
    }
    if ($meta.Kind -eq 'Subagent' -and $meta.ParentId) {
        return "Subagent session whose parent ($($meta.ParentId)) is not Distilled yet (status=$status)"
    }
    return "MemoryStatus=$status (only 'Distilled' unlocks root brain deletion; raw auto-captured stubs are insufficient)"
}

function Resolve-SelectPaths([string[]]$rawPaths, [string]$pathsFile) {
    $resolved = [System.Collections.Generic.List[string]]::new()
    foreach ($entry in $rawPaths) {
        if ([string]::IsNullOrWhiteSpace($entry)) { continue }
        $trimmed = $entry.Trim()
        if (Test-Path -LiteralPath $trimmed) {
            $resolved.Add($trimmed)
            continue
        }
        $parts = $trimmed -split '[;\r\n]+'
        foreach ($p in $parts) {
            $clean = $p.Trim().Trim('"').Trim("'")
            if ($clean) { $resolved.Add($clean) }
        }
    }
    if ($pathsFile -and (Test-Path -LiteralPath $pathsFile)) {
        foreach ($line in [IO.File]::ReadLines($pathsFile, [Text.UTF8Encoding]::new($false))) {
            $clean = $line.Trim().Trim('"').Trim("'")
            if ($clean -and -not $clean.StartsWith('#')) { $resolved.Add($clean) }
        }
    }
    return $resolved
}

function Get-DirSizeMB([string]$dir) {
    if (-not (Test-Path -LiteralPath $dir)) { return 0.0 }
    $sum = (Get-ChildItem -LiteralPath $dir -Recurse -Force -File -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
    if (-not $sum) { return 0.0 }
    return [math]::Round($sum / 1MB, 2)
}

function Get-ProjectLastActivity([string]$projectDir) {
    $newest = (Get-Item -LiteralPath $projectDir -Force -ErrorAction SilentlyContinue).LastWriteTime
    $files = Get-ChildItem -LiteralPath $projectDir -Force -File -ErrorAction SilentlyContinue
    foreach ($f in $files) {
        if ($f.LastWriteTime -gt $newest) { $newest = $f.LastWriteTime }
    }
    return $newest
}

$artifactNames = @(
    'node_modules', '.venv', 'venv', '__pycache__', '.ruff_cache', '.pytest_cache',
    '.mypy_cache', 'dist', 'build', '.next', '.nuxt', '.svelte-kit', '.turbo',
    '.parcel-cache', 'coverage', '.hallmark', 'unslop-story', '.worktrees', '.clonedeps', 'target'
)

# --- 1. Stale Project Artifacts (Tier A: Pure Regenerable) ---
$projectArtifacts = [System.Collections.Generic.List[object]]::new()
$seenRoots = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)
foreach ($root in $DevRoots) {
    if (-not (Test-Path -LiteralPath $root)) { continue }
    $fullRoot = [IO.Path]::GetFullPath($root)
    if (-not $seenRoots.Add($fullRoot)) { continue }
    $dirs = Get-ChildItem -LiteralPath $fullRoot -Recurse -Directory -Force -ErrorAction SilentlyContinue | Where-Object {
        $artifactNames -contains $_.Name -and $_.FullName -notmatch '\\(node_modules|\.venv|venv|\.git)\\.*\\'
    }
    foreach ($d in $dirs) {
        $mb = Get-DirSizeMB $d.FullName
        if ($mb -lt $MinMB) { continue }
        $projActivity = Get-ProjectLastActivity $d.Parent.FullName
        $ageDays = [math]::Max(0.0, [math]::Round(($now - $projActivity).TotalDays, 1))
        $projectArtifacts.Add([PSCustomObject]@{
            Tier    = 'Regenerable'
            MB      = $mb
            AgeDays = $ageDays
            Stale   = ($projActivity -lt $cutoff)
            Path    = $d.FullName
        })
    }
}

# --- 2. Package Manager & AI Model Caches (Tier A: Regenerable) ---
$cacheTargets = @(
    @{ Name = 'uv cache';           Path = "$env:LOCALAPPDATA\uv\cache";         Cmd = 'uv cache prune' },
    @{ Name = 'pip cache';          Path = "$env:LOCALAPPDATA\pip\cache";        Cmd = 'pip cache purge' },
    @{ Name = 'pnpm store';         Path = "$env:LOCALAPPDATA\pnpm\store";       Cmd = 'pnpm store prune' },
    @{ Name = 'npm cache';          Path = "$env:LOCALAPPDATA\npm-cache";        Cmd = 'npm cache clean --force + _npx' },
    @{ Name = 'npm roaming cache';  Path = "$env:APPDATA\npm-cache";             Cmd = 'npm cache clean --force + _npx' },
    @{ Name = 'HuggingFace cache';  Path = "$HOME\.cache\huggingface";           Cmd = 'manual model review' },
    @{ Name = 'Playwright cache';   Path = "$env:LOCALAPPDATA\ms-playwright";    Cmd = 'remove unused browsers' },
    @{ Name = 'Puppeteer cache';    Path = "$HOME\.cache\puppeteer";             Cmd = 'remove unused browsers' }
)
$pkgRows = @(foreach ($c in $cacheTargets) {
    if (Test-Path -LiteralPath $c.Path) {
        $mb = Get-DirSizeMB $c.Path
        if ($mb -ge 0.5) {
            [PSCustomObject]@{ Cache = $c.Name; MB = $mb; SafeCommand = $c.Cmd; Path = $c.Path }
        }
    }
})

# --- 3. Regenerable IDE & Agent Caches (Tier A: Regenerable) ---
$ideCachePaths = @(
    "$env:APPDATA\Antigravity IDE\Cache",
    "$env:APPDATA\Antigravity IDE\Code Cache",
    "$env:APPDATA\Antigravity IDE\GPUCache",
    "$env:APPDATA\Antigravity IDE\DawnGraphiteCache",
    "$env:APPDATA\Antigravity IDE\DawnWebGPUCache",
    "$env:APPDATA\Antigravity IDE\GrShaderCache",
    "$env:APPDATA\Antigravity IDE\ShaderCache",
    "$env:APPDATA\Antigravity IDE\logs",
    "$env:APPDATA\Antigravity\Cache",
    "$env:APPDATA\Antigravity\Code Cache",
    "$env:APPDATA\Antigravity\GPUCache",
    "$env:APPDATA\Claude\Cache",
    "$env:APPDATA\Claude\Code Cache",
    "$env:APPDATA\Claude\GPUCache",
    "$env:APPDATA\Claude\logs",
    "$HOME\.gemini\antigravity\cache",
    "$HOME\.gemini\antigravity\crashes",
    "$HOME\.gemini\antigravity\log",
    "$HOME\.impeccable\hook-claims"
)
$ideRows = @(foreach ($p in $ideCachePaths) {
    if (Test-Path -LiteralPath $p) {
        $mb = Get-DirSizeMB $p
        if ($mb -ge 0.5) {
            [PSCustomObject]@{ Target = $p.Replace($HOME, '~'); MB = $mb; FullPath = $p }
        }
    }
})

# --- 4. Context-Bearing Agent Sessions (Tier B: Distill-Before-Delete Gate) ---
$allBrainSessions = @()
if (Test-Path -LiteralPath $BrainRoot) {
    $allBrainSessions = @(Get-ChildItem -LiteralPath $BrainRoot -Directory -ErrorAction SilentlyContinue | Where-Object {
        $_.Name -match '^[0-9a-f-]{36}$'
    } | ForEach-Object {
        $totalMB = Get-DirSizeMB $_.FullName
        $tempMB = [math]::Round((Get-DirSizeMB (Join-Path $_.FullName 'scratch')) + (Get-DirSizeMB (Join-Path $_.FullName 'browser_sandbox')), 2)
        $logsMB = Get-DirSizeMB (Join-Path $_.FullName '.system_generated')
        $topFilesSum = (Get-ChildItem -LiteralPath $_.FullName -File -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
        $artifactsKB = [math]::Round((($topFilesSum + 0) / 1KB), 1)
        $lastAct = Get-SessionLastActivity $_.FullName
        $age = [math]::Max(0.0, [math]::Round(($now - $lastAct).TotalDays, 1))
        $meta = Get-BrainSessionMeta $_.FullName
        $memStatus = Get-MemoryStatus $_.Name
        $parentDistilled = ($meta.ParentId -and (Get-MemoryStatus $meta.ParentId) -eq 'Distilled')
        [PSCustomObject]@{
            SessionId       = $_.Name
            Kind            = $meta.Kind
            ParentId        = $meta.ParentId
            ParentDistilled = [bool]$parentDistilled
            TotalMB         = $totalMB
            TempMB          = $tempMB
            LogsMB          = $logsMB
            ArtifactsKB     = $artifactsKB
            AgeDays         = $age
            MemoryStatus    = $memStatus
            Path            = $_.FullName
        }
    })
}
$brainRows = @($allBrainSessions | Where-Object { $_.TotalMB -ge $MinMB } | Sort-Object TotalMB -Descending | Select-Object -First 15)
$pendingDistillCount = @($allBrainSessions | Where-Object {
    $_.Kind -eq 'User' -and $_.MemoryStatus -ne 'Distilled' -and $_.SessionId -ne $ActiveConversationId -and $_.AgeDays -ge 1.0
}).Count

$cDrive = Get-PSDrive C
$totalIdeMB = [math]::Round((($ideRows | Measure-Object -Property MB -Sum).Sum + 0), 1)
$totalPkgMB = [math]::Round((($pkgRows | Measure-Object -Property MB -Sum).Sum + 0), 1)
$totalProjMB = [math]::Round((($projectArtifacts | Where-Object { $_.Stale } | Measure-Object -Property MB -Sum).Sum + 0), 1)
$totalBrainMB = [math]::Round((($allBrainSessions | Measure-Object -Property TotalMB -Sum).Sum + 0), 1)
$totalBrainTempStaleMB = [math]::Round((($allBrainSessions | Where-Object { $_.AgeDays -ge $KeepDays -and $_.SessionId -ne $ActiveConversationId } | Measure-Object -Property TempMB -Sum).Sum + 0), 1)

if (-not $Json) {
    Write-Output "=== AI-CLEAN-ALL ($(if ($Apply) { 'APPLY MODE' } else { 'READ-ONLY INVENTORY' })) ==="
    Write-Output ("C:\ Free: {0} GB | Filters: KeepDays={1}, MinMB={2} | ai-memory: {3} Distilled, {4} RawStub" -f [math]::Round($cDrive.Free / 1GB, 2), $KeepDays, $MinMB, $distilledSessions.Count, $rawStubSessions.Count)

    Write-Output "`n--- 1. Project Build / Dependency Artifacts [Tier A: Regenerable] ---"
    if ($projectArtifacts.Count -gt 0) { $projectArtifacts | Sort-Object MB -Descending | Format-Table -AutoSize } else { Write-Output "(none >= ${MinMB} MB)" }

    Write-Output "`n--- 2. Package Manager & AI Model Caches [Tier A: Regenerable] ---"
    if ($pkgRows.Count -gt 0) { $pkgRows | Sort-Object MB -Descending | Format-Table -AutoSize } else { Write-Output "(all below 0.5 MB)" }

    Write-Output "`n--- 3. Regenerable IDE & Agent Caches [Tier A: Regenerable] ---"
    if ($ideRows.Count -gt 0) { $ideRows | Sort-Object MB -Descending | Select-Object Target, MB | Format-Table -AutoSize } else { Write-Output "(none >= 0.5 MB)" }

    Write-Output "`n--- 4. Agent Brain Sessions >= ${MinMB} MB [Tier B: Distill-Before-Delete Gate] ---"
    if ($brainRows.Count -gt 0) {
        $brainRows | Select-Object SessionId, Kind, TotalMB, TempMB, LogsMB, ArtifactsKB, AgeDays, MemoryStatus | Format-Table -AutoSize
    } else {
        Write-Output "(none >= ${MinMB} MB)"
    }

    Write-Output ("`nSummary -> Stale project artifacts: {0:N1} MB | Package caches: {1:N1} MB | IDE caches: {2:N1} MB | Stale brain temp: {3:N1} MB | All brain sessions ({4}): {5:N1} MB | User sessions pending distill: {6}" -f $totalProjMB, $totalPkgMB, $totalIdeMB, $totalBrainTempStaleMB, $allBrainSessions.Count, $totalBrainMB, $pendingDistillCount)
}

if (-not $Apply) {
    if ($Json) {
        [PSCustomObject]@{
            mode             = 'dry-run'
            freeGB           = [math]::Round($cDrive.Free / 1GB, 2)
            keepDays         = $KeepDays
            minMB            = $MinMB
            aiMemory         = @{ distilled = $distilledSessions.Count; rawStub = $rawStubSessions.Count }
            summary          = @{
                staleProjectMB     = $totalProjMB
                packageCacheMB     = $totalPkgMB
                ideCacheMB         = $totalIdeMB
                staleBrainTempMB   = $totalBrainTempStaleMB
                allBrainMB         = $totalBrainMB
                brainSessionCount  = $allBrainSessions.Count
                pendingUserDistill = $pendingDistillCount
            }
            projectArtifacts = @($projectArtifacts | Sort-Object MB -Descending)
            packageCaches    = @($pkgRows | Sort-Object MB -Descending)
            ideCaches        = @($ideRows | Sort-Object MB -Descending | Select-Object Target, MB)
            brainSessions    = @($brainRows)
        } | ConvertTo-Json -Depth 5
    } else {
        Write-Output "`nDry-run complete (zero files deleted). Only MemoryStatus='Distilled' (or Subagent with Distilled parent) unlocks root brain deletion."
    }
    exit 0
}

# --- APPLY MODE (strict explicit targets + hardened Distill-Before-Delete gate) ---
$reclaimed = 0.0
$actions = [System.Collections.Generic.List[object]]::new()
$resolvedPaths = Resolve-SelectPaths -rawPaths $SelectPaths -pathsFile $SelectPathsFile

foreach ($target in $resolvedPaths) {
    if (-not (Test-Path -LiteralPath $target)) {
        $actions.Add([PSCustomObject]@{ action = 'skip_missing'; path = $target; mb = 0 })
        if (-not $Json) { Write-Output "Skip missing: $target" }
        continue
    }
    if (Test-IsProtected $target) {
        $actions.Add([PSCustomObject]@{ action = 'refused_protected'; path = $target; mb = 0 })
        if (-not $Json) { Write-Warning "REFUSED protected path: $target" }
        continue
    }
    $blockReason = Get-BrainDeletionBlockReason $target
    if ($blockReason -and (-not $AllowUnarchivedBrain)) {
        $actions.Add([PSCustomObject]@{ action = 'refused_gate'; path = $target; mb = 0; reason = $blockReason })
        if (-not $Json) { Write-Warning "REFUSED brain root: $target -- $blockReason. Run extract-session-digest.mjs + fast-tier distill first, clean only scratch/, or pass -AllowUnarchivedBrain." }
        continue
    }
    $beforeMB = Get-DirSizeMB $target
    Remove-Item -LiteralPath $target -Recurse -Force -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $target) {
        $afterMB = Get-DirSizeMB $target
        $delta = [math]::Max(0.0, [math]::Round($beforeMB - $afterMB, 2))
        $reclaimed += $delta
        $actions.Add([PSCustomObject]@{ action = 'delete_partial_locked'; path = $target; mb = $delta })
        if (-not $Json) { Write-Warning ("Partially locked: {0} (~{1:N1} MB reclaimed, remaining {2:N1} MB)" -f $target, $delta, $afterMB) }
    } else {
        $reclaimed += $beforeMB
        $actions.Add([PSCustomObject]@{ action = 'deleted'; path = $target; mb = $beforeMB })
        if (-not $Json) { Write-Output ("Deleted {0} (~{1:N1} MB)" -f $target, $beforeMB) }
    }
}

if ($CleanBrainTemp) {
    $tempFloorDays = [math]::Max($KeepDays, 1)
    foreach ($s in $allBrainSessions) {
        if ($s.SessionId -eq $ActiveConversationId) { continue }
        if ($s.AgeDays -lt $tempFloorDays) { continue }
        foreach ($sub in @('scratch', 'browser_sandbox')) {
            $subPath = Join-Path $s.Path $sub
            if (-not (Test-Path -LiteralPath $subPath)) { continue }
            $mb = Get-DirSizeMB $subPath
            Remove-Item -LiteralPath $subPath -Recurse -Force -ErrorAction SilentlyContinue
            $reclaimed += $mb
            $actions.Add([PSCustomObject]@{ action = 'cleaned_brain_temp'; path = $subPath; mb = $mb })
            if (-not $Json) { Write-Output ("Cleaned brain temp: {0}/{1} (~{2:N1} MB)" -f $s.SessionId, $sub, $mb) }
        }
    }
}

if ($CleanIdeCaches) {
    foreach ($row in $ideRows) {
        if (Test-IsProtected $row.FullPath) { continue }
        $beforeMB = Get-DirSizeMB $row.FullPath
        Get-ChildItem -LiteralPath $row.FullPath -Force -ErrorAction SilentlyContinue | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
        $afterMB = Get-DirSizeMB $row.FullPath
        $delta = [math]::Max(0.0, [math]::Round($beforeMB - $afterMB, 2))
        $reclaimed += $delta
        $actions.Add([PSCustomObject]@{ action = 'cleaned_ide_cache'; path = $row.Target; mb = $delta })
        if (-not $Json) { Write-Output ("Cleaned cache contents: {0} (~{1:N1} MB reclaimed)" -f $row.Target, $delta) }
    }
}

if ($PrunePackageCaches) {
    $pkgBeforeMB = ($pkgRows | Measure-Object -Property MB -Sum).Sum + 0.0
    $pkgCmds = @(
        @{ Tool = 'uv';        Args = @('cache', 'prune');            Label = 'uv cache prune' },
        @{ Tool = 'pnpm';      Args = @('store', 'prune');            Label = 'pnpm store prune' },
        @{ Tool = 'pip';       Args = @('cache', 'purge');            Label = 'pip cache purge' },
        @{ Tool = 'npm';       Args = @('cache', 'clean', '--force'); Label = 'npm cache clean --force' },
        @{ Tool = 'ai-memory'; Args = @('compact', '--confirm');      Label = 'ai-memory compact --confirm' }
    )
    foreach ($pc in $pkgCmds) {
        if (Get-Command $pc.Tool -ErrorAction SilentlyContinue) {
            if (-not $Json) { Write-Output "Running: $($pc.Label)" }
            $out = & $pc.Tool @($pc.Args) 2>&1
            $actions.Add([PSCustomObject]@{ action = 'ran_pruner'; command = $pc.Label; exitCode = $LASTEXITCODE })
            if (-not $Json -and $out) { $out | Select-Object -First 3 | ForEach-Object { Write-Output "  $_" } }
        }
    }
    foreach ($npxDir in @("$env:LOCALAPPDATA\npm-cache\_npx", "$env:APPDATA\npm-cache\_npx")) {
        if (Test-Path -LiteralPath $npxDir) {
            $npxMB = Get-DirSizeMB $npxDir
            Remove-Item -LiteralPath $npxDir -Recurse -Force -ErrorAction SilentlyContinue
            if (-not $Json) { Write-Output ("Cleaned npx cache: {0} (~{1:N1} MB)" -f $npxDir, $npxMB) }
            $actions.Add([PSCustomObject]@{ action = 'cleaned_npx_cache'; path = $npxDir; mb = $npxMB })
        }
    }
    $pkgAfterMB = 0.0
    foreach ($r in $pkgRows) { $pkgAfterMB += Get-DirSizeMB $r.Path }
    $reclaimed += [math]::Max(0.0, [math]::Round($pkgBeforeMB - $pkgAfterMB, 2))
}

$cAfter = Get-PSDrive C
if ($Json) {
    [PSCustomObject]@{
        mode                 = 'apply'
        estimatedReclaimedMB = [math]::Round($reclaimed, 2)
        freeGB               = [math]::Round($cAfter.Free / 1GB, 2)
        pendingUserDistill   = $pendingDistillCount
        actions              = @($actions)
    } | ConvertTo-Json -Depth 5
} else {
    Write-Output ("`nCleanup complete. Estimated reclaimed: ~{0:N1} MB | C:\ Free now: {1} GB | User sessions pending distill: {2}" -f $reclaimed, [math]::Round($cAfter.Free / 1GB, 2), $pendingDistillCount)
}
