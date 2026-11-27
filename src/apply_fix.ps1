param(
    [string]$ProjectRoot = (Get-Location).Path
)

$ErrorActionPreference = "Stop"

$ProjectRoot = (Resolve-Path $ProjectRoot).Path
$src = Join-Path $ProjectRoot "src"
$patchRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$replacement = Join-Path $patchRoot "patch_files\src\pages\ChangePasswordPage.tsx"

if (!(Test-Path (Join-Path $src "App.tsx"))) {
    throw "Not a frontend root: src/App.tsx is missing. Supply -ProjectRoot pointing to peoplehub-frontend."
}

if (!(Test-Path $replacement)) {
    throw "Patch file missing. Extract the whole patch ZIP first."
}

# Guard against deleting source files still required by a newer running App/Super Admin page.
foreach ($entry in @("App.tsx", "pages\SuperAdminPage.tsx")) {
    $path = Join-Path $src $entry

    if (Test-Path $path) {
        $contents = Get-Content $path -Raw

        foreach ($name in @(
            "CompanyConsolePage",
            "TenantModulePanel",
            "CompanyProfileFields",
            "TenantInvitePanel",
            "AccountScopeRoute"
        )) {
            if ($contents.Contains($name)) {
                throw "Your $entry still references $name. No files were changed. Apply the matching original HRMS restoration first."
            }
        }
    }
}

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"

$archive = Join-Path $ProjectRoot "_peoplehub_archived_company_console_$stamp"

New-Item -ItemType Directory -Path $archive -Force | Out-Null

$extras = @(
    "components\AccountScopeRoute.tsx",
    "components\CompanyProfileFields.tsx",
    "components\PlatformSidebar.tsx",
    "components\ScopedCompanySidebar.tsx",
    "components\TenantBrandingEditor.tsx",
    "components\TenantInvitePanel.tsx",
    "components\TenantModulePanel.tsx",
    "pages\CompanyConsolePage.tsx",
    "pages\CompanyPendingPage.tsx",
    "pages\PendingCompanyPage.tsx",
    "pages\SuperAdminLoginPage.tsx"
)

$moved = 0

foreach ($relative in $extras) {
    $old = Join-Path $src $relative

    if (Test-Path $old) {
        $destination = Join-Path $archive (Join-Path "src" $relative)

        New-Item -ItemType Directory `
            -Path (Split-Path -Parent $destination) `
            -Force | Out-Null

        Move-Item -LiteralPath $old -Destination $destination

        $moved++
    }
}

$pwd = Join-Path $src "pages\ChangePasswordPage.tsx"

if (!(Test-Path $pwd)) {
    throw "ChangePasswordPage.tsx missing; archived files are in $archive"
}

$pwdArchive = Join-Path $archive "src\pages\ChangePasswordPage.tsx"

New-Item -ItemType Directory `
    -Path (Split-Path -Parent $pwdArchive) `
    -Force | Out-Null

Copy-Item -LiteralPath $pwd -Destination $pwdArchive

Copy-Item -LiteralPath $replacement -Destination $pwd -Force

Write-Host "Archived $moved unused company-console source files, and backed up ChangePasswordPage." -ForegroundColor Green

Write-Host "Backup folder: $archive"

Write-Host "Now run: npx tsc -b"