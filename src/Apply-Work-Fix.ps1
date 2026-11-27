
param(
    [string]$ProjectRoot = (Get-Location).Path
)

$ErrorActionPreference = "Stop"

$ProjectRoot = (Resolve-Path -LiteralPath $ProjectRoot).Path
$src = Join-Path $ProjectRoot "src"
$patchRoot = $PSScriptRoot

# Verify frontend root
if (-not (Test-Path (Join-Path $src "App.tsx"))) {
    throw "Invalid frontend root. src/App.tsx not found."
}

# Only Work Management files
$files = @(
    "pages\work\ProjectScreens.tsx",
    "pages\work\workUi.tsx",
    "pages\ProjectSetupPage.tsx"
)

# Support either extracted ZIP structure
$candidates = @(
    (Join-Path $patchRoot "patch_files\src"),
    (Join-Path $patchRoot "src")
)

$patchSrc = $null

foreach ($candidate in $candidates) {
    $allFound = $true

    foreach ($relative in $files) {
        if (-not (Test-Path -LiteralPath (
            Join-Path $candidate $relative
        ) -PathType Leaf)) {
            $allFound = $false
            break
        }
    }

    if ($allFound) {
        $patchSrc = $candidate
        break
    }
}

if (-not $patchSrc) {
    throw "Patch files missing. Extract the complete Work Management ZIP."
}

# Backup directory
$stamp = Get-Date -Format "yyyyMMdd_HHmmss"

$backupRoot = Join-Path $ProjectRoot (
    "_peoplehub_work_backup_$stamp"
)

New-Item -ItemType Directory `
    -Path $backupRoot -Force | Out-Null

$applied = @()

try {
    foreach ($relative in $files) {

        $source = Join-Path $patchSrc $relative
        $destination = Join-Path $src $relative

        $backup = Join-Path $backupRoot $relative

        $existed = Test-Path -LiteralPath $destination

        if ($existed) {
            New-Item -ItemType Directory `
                -Path (Split-Path $backup -Parent) `
                -Force | Out-Null

            Copy-Item -LiteralPath $destination `
                -Destination $backup -Force
        }

        $applied += @{
            Destination = $destination
            Backup = $backup
            Existed = $existed
        }

        New-Item -ItemType Directory `
            -Path (Split-Path $destination -Parent) `
            -Force | Out-Null

        Copy-Item -LiteralPath $source `
            -Destination $destination -Force

        Write-Host "Updated: $relative" -ForegroundColor Green
    }
}
catch {
    # Roll back files applied during this run
    foreach ($item in $applied) {
        if ($item.Existed -and
            (Test-Path -LiteralPath $item.Backup)) {

            Copy-Item -LiteralPath $item.Backup `
                -Destination $item.Destination -Force
        }
        elseif (-not $item.Existed) {
            Remove-Item -LiteralPath $item.Destination `
                -Force -ErrorAction SilentlyContinue
        }
    }

    throw
}

Write-Host ""
Write-Host "PeopleHub Work Management files updated." `
    -ForegroundColor Green

Write-Host "Backup folder: $backupRoot"

Write-Host ""
Write-Host "Now run:"
Write-Host "npx tsc -b"
Write-Host "npm run build"
