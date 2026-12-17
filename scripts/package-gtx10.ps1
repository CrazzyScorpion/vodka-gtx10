<#
.SYNOPSIS
Packages a GTX 10 release: VODKA-GTX10.exe, vodka-gtx10-win64.zip and SHA256SUMS.txt.
.DESCRIPTION
The engine is not rebuilt. Every entry of the engine zip of an earlier GTX 10 release is copied
into the new zip with the same bytes, except the READMEs and CHANGELOG.md, which come from this
checkout. The launcher is built from this checkout with a fresh build ID (commit + time),
renamed VODKA-GTX10.exe, added to the zip and placed beside it.

The script refuses an engine zip whose SHA-256 is not the expected one, a checkout with
uncommitted changes, and versions that disagree between the launcher manifests. After packing,
it checks that the new zip's vodka.exe has the same SHA-256 as the old zip's.
.PARAMETER EngineZip
The vodka-gtx10-win64.zip of the release whose engine is reused.
.PARAMETER ExpectedEngineSha256
The SHA-256 that zip must have.
.PARAMETER TargetDir
Cargo output directory for the launcher. Defaults to CARGO_TARGET_DIR, then
launcher\src-tauri\target.
.PARAMETER AllowDirty
Packages a checkout with uncommitted changes to tracked files (test builds only).
.EXAMPLE
.\scripts\package-gtx10.ps1 -EngineZip D:\rel\vodka-gtx10-win64.zip -ExpectedEngineSha256 0b445bab313e8a2f9f767f9200e137da714e0457abc64fa75cb6fa093691c800
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$EngineZip,
    [Parameter(Mandatory = $true)][string]$ExpectedEngineSha256,
    [string]$TargetDir = $env:CARGO_TARGET_DIR,
    [switch]$AllowDirty
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

$zipName = 'vodka-gtx10-win64.zip'
$launcherName = 'VODKA-GTX10.exe'

function Get-Sha256([string]$Path) {
    (Get-FileHash -Algorithm SHA256 -LiteralPath $Path).Hash.ToLowerInvariant()
}

# SHA-256 of the uncompressed bytes of one zip entry.
function Get-EntrySha256([string]$Zip, [string]$Name) {
    $archive = [IO.Compression.ZipFile]::OpenRead($Zip)
    try {
        $entry = $archive.GetEntry($Name)
        if (-not $entry) { throw "$Name is not in '$Zip'." }
        $stream = $entry.Open()
        $sha = [Security.Cryptography.SHA256]::Create()
        try {
            ([BitConverter]::ToString($sha.ComputeHash($stream)) -replace '-', '').ToLowerInvariant()
        } finally {
            $sha.Dispose()
            $stream.Dispose()
        }
    } finally {
        $archive.Dispose()
    }
}

# The build IDs (`VODKA-BUILD-ID:<commit12>-<yyyyMMddHHmmss>;`) found in an executable's bytes.
function Get-BuildIds([byte[]]$Bytes) {
    $text = [Text.Encoding]::GetEncoding(28591).GetString($Bytes)
    @([regex]::Matches($text, 'VODKA-BUILD-ID:([0-9a-f]{12}-\d{14});') | ForEach-Object { $_.Groups[1].Value } |
        Select-Object -Unique)
}

# Runs a native command in a folder with extra environment variables, restoring them after.
function Invoke-Build([string]$Dir, [hashtable]$Env, [scriptblock]$Command) {
    $previous = @{}
    foreach ($name in $Env.Keys) {
        $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
        [Environment]::SetEnvironmentVariable($name, $Env[$name], 'Process')
    }
    Push-Location -LiteralPath $Dir
    # cargo and pnpm report progress on stderr; Windows PowerShell turns each line into an
    # error record, so failure is judged by the exit code alone.
    $ErrorActionPreference = 'Continue'
    try {
        & $Command
        if ($LASTEXITCODE -ne 0) { throw "Build step in '$Dir' failed with exit code $LASTEXITCODE." }
    } finally {
        Pop-Location
        foreach ($name in $previous.Keys) {
            [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process')
        }
    }
}

# Adds a file on disk to an open zip, under $Name.
function Add-ZipFile([IO.Compression.ZipArchive]$Archive, [string]$Path, [string]$Name) {
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($Archive, $Path, $Name,
        [IO.Compression.CompressionLevel]::Optimal)
}

$repo = (Get-Item -LiteralPath (Join-Path $PSScriptRoot '..')).FullName
$launcherDir = Join-Path $repo 'launcher'
if (-not $TargetDir) { $TargetDir = Join-Path $launcherDir 'src-tauri\target' }
$TargetDir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($TargetDir)
$EngineZip = (Get-Item -LiteralPath $EngineZip).FullName
$outDir = Join-Path $repo 'dist\gtx10'

# 1. The engine is the one released before, byte for byte.
$engineSha = Get-Sha256 $EngineZip
if ($engineSha -ne $ExpectedEngineSha256.ToLowerInvariant()) {
    throw "'$EngineZip' has SHA-256 $engineSha, expected $ExpectedEngineSha256."
}

# 2. A clean checkout, so the launcher matches a commit, and one version everywhere.
$commit = (& git -C $repo rev-parse HEAD).Trim()
if ($LASTEXITCODE -ne 0 -or $commit -notmatch '^[0-9a-f]{40}$') { throw 'Could not read the checkout commit.' }
$dirty = & git -C $repo status --porcelain --untracked-files=no
if ($dirty -and -not $AllowDirty) {
    throw "The checkout has uncommitted changes:`n$($dirty -join "`n")`nCommit them or pass -AllowDirty."
}
$version = ([regex]::Match((Get-Content -Raw (Join-Path $launcherDir 'src-tauri\Cargo.toml')),
    '(?m)^version\s*=\s*"([^"]+)"')).Groups[1].Value
$versions = [ordered]@{
    'launcher/src-tauri/Cargo.toml' = $version
    'launcher/src-tauri/tauri.conf.json' = (Get-Content -Raw (Join-Path $launcherDir 'src-tauri\tauri.conf.json') | ConvertFrom-Json).version
    'launcher/package.json' = (Get-Content -Raw (Join-Path $launcherDir 'package.json') | ConvertFrom-Json).version
}
if (-not $version -or @($versions.Values | Select-Object -Unique).Count -ne 1) {
    throw "Versions disagree: $(($versions.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join ', ')."
}
$changelogHead = [regex]::Match((Get-Content -Raw -Encoding UTF8 (Join-Path $repo 'CHANGELOG.md')), '(?m)^## .*$').Value
if (-not $changelogHead.Contains($version)) {
    throw "CHANGELOG.md starts with '$changelogHead', which does not name $version."
}

# 3. The launcher: web UI, then the Tauri program that embeds it.
$buildId = $commit.Substring(0, 12) + '-' + (Get-Date).ToUniversalTime().ToString('yyyyMMddHHmmss')
$pnpm = @(if (Get-Command pnpm -ErrorAction SilentlyContinue) { 'pnpm' } else { 'corepack', 'pnpm' })
$pnpmArgs = @($pnpm | Select-Object -Skip 1)
# pnpm 10+ fails an install whose dependencies have build scripts it did not run (esbuild's
# postinstall, which the build does not need): allow that here instead of approving the script.
Invoke-Build $launcherDir @{} { & $pnpm[0] @pnpmArgs install --frozen-lockfile --config.strict-dep-builds=false }
Invoke-Build $launcherDir @{} { & $pnpm[0] @pnpmArgs build }
Invoke-Build (Join-Path $launcherDir 'src-tauri') @{
    RUSTFLAGS = $null
    CARGO_ENCODED_RUSTFLAGS = $null
    CARGO_TARGET_DIR = $TargetDir
    VODKA_BUILD_ID = $buildId
} { cargo build --release --locked }

$launcherExe = Join-Path $TargetDir 'release\larp-launcher.exe'
$ids = @(Get-BuildIds ([IO.File]::ReadAllBytes($launcherExe)))
if ($ids.Count -ne 1 -or $ids[0] -ne $buildId) {
    throw "'$launcherExe' has build ID $($ids -join ', '), expected $buildId. Refusing to package a stale build."
}

# 4-5. The zip and the launcher beside it.
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$outZip = Join-Path $outDir $zipName
$outExe = Join-Path $outDir $launcherName
$outSums = Join-Path $outDir 'SHA256SUMS.txt'
foreach ($path in @($outZip, $outExe, $outSums)) {
    if (Test-Path -LiteralPath $path) { Remove-Item -LiteralPath $path -Force }
}
Copy-Item -LiteralPath $launcherExe -Destination $outExe

$fromCheckout = @(Get-ChildItem -LiteralPath $repo -File | Where-Object { $_.Name -match '^README.*\.md$' -or $_.Name -eq 'CHANGELOG.md' })
$source = [IO.Compression.ZipFile]::OpenRead($EngineZip)
$target = [IO.Compression.ZipFile]::Open($outZip, [IO.Compression.ZipArchiveMode]::Create)
try {
    Add-ZipFile $target $outExe $launcherName
    foreach ($entry in $source.Entries) {
        $name = $entry.FullName
        if ($name -match '^README[^/]*\.md$' -or $name -eq 'CHANGELOG.md' -or $name -eq $launcherName) { continue }
        $copy = $target.CreateEntry($name, [IO.Compression.CompressionLevel]::Optimal)
        $copy.LastWriteTime = $entry.LastWriteTime
        if ($name.EndsWith('/')) { continue }
        $in = $entry.Open()
        $out = $copy.Open()
        try { $in.CopyTo($out) } finally { $out.Dispose(); $in.Dispose() }
    }
    foreach ($file in $fromCheckout) { Add-ZipFile $target $file.FullName $file.Name }
} finally {
    $target.Dispose()
    $source.Dispose()
}

# 6. Checksums, in the format the launcher reads: "<sha256>  <name>".
$zipSha = Get-Sha256 $outZip
$exeSha = Get-Sha256 $outExe
$sums = "$zipSha  $zipName`n$exeSha  $launcherName`n"
[IO.File]::WriteAllText($outSums, $sums, (New-Object Text.UTF8Encoding($false)))

# 7. The engine inside the new zip is still the released one.
$oldEngine = Get-EntrySha256 $EngineZip 'vodka.exe'
$newEngine = Get-EntrySha256 $outZip 'vodka.exe'
if ($oldEngine -ne $newEngine) {
    throw "vodka.exe changed while packing: $oldEngine in '$EngineZip', $newEngine in '$outZip'."
}

Write-Host "Packaged $version (launcher build $buildId) in $outDir"
Write-Host "  $zipSha  $zipName"
Write-Host "  $exeSha  $launcherName"
Write-Host "  vodka.exe unchanged: $newEngine"
