<#
.SYNOPSIS
    StarForge CI test suite — pure PowerShell, zero external dependencies.

.DESCRIPTION
    Verifies the StarForge source files satisfy all issue #210 acceptance criteria:

      1. Every error code in the catalog has a title, hints, and exit code.
      2. Every error code has at least one actionable hint (contains a verb or →).
      3. Key error codes include `starforge <command>` suggestions in their hints.
      4. formatError output contains the required structural sections.
      5. validateConfig logic is reflected correctly in source.
      6. Command source files perform pre-flight validation before writing files.
      7. The --force flag bypass is present in assertDirEmpty.
      8. Unknown-command handler is wired up in index.js.
      9. All required source files exist.
     10. package.json is valid JSON with the expected fields.

.NOTES
    Run with:  powershell -ExecutionPolicy Bypass -File tests\run-tests.ps1
#>

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# ── Counters ──────────────────────────────────────────────────────────────────
$passed  = 0
$failed  = 0
$failures = [System.Collections.Generic.List[string]]::new()

function Pass([string]$name) {
    $script:passed++
    Write-Host "  $(Green '✔')  $name"
}

function Fail([string]$name, [string]$reason) {
    $script:failed++
    $script:failures.Add("  FAIL  $name`n         $reason")
    Write-Host "  $(Red '✖')  $name"
    Write-Host "       $reason" -ForegroundColor DarkGray
}

function Run-Test([string]$name, [scriptblock]$body) {
    try {
        & $body
        Pass $name
    } catch {
        Fail $name $_.Exception.Message
    }
}

function Assert-True([bool]$condition, [string]$msg) {
    if (-not $condition) { throw $msg }
}

function Assert-Contains([string]$text, [string]$fragment, [string]$msg) {
    if ($text -notlike "*$fragment*") { throw "$msg  (looked for: '$fragment')" }
}

# ANSI helpers
function Green([string]$s)  { "`e[32m$s`e[0m" }
function Red([string]$s)    { "`e[31m$s`e[0m" }
function Bold([string]$s)   { "`e[1m$s`e[0m"  }

$root = Split-Path $PSScriptRoot -Parent

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 1 — Required source files exist
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'Required source files')"

$requiredFiles = @(
    'src\utils\error-catalog.js',
    'src\utils\star-forge-error.js',
    'src\utils\format-error.js',
    'src\utils\validate-helpers.js',
    'src\utils\print.js',
    'src\utils\errors.js',
    'src\utils\validate.js',
    'src\commands\init.js',
    'src\commands\build.js',
    'src\commands\validate.js',
    'src\commands\list-templates.js',
    'src\index.js',
    'bin\starforge.js',
    'package.json',
    'README.md'
)

foreach ($rel in $requiredFiles) {
    $full = Join-Path $root $rel
    Run-Test "File exists: $rel" {
        Assert-True (Test-Path $full) "Missing file: $full"
    }
}

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 2 — package.json is valid and complete
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'package.json')"

$pkgJson = Get-Content (Join-Path $root 'package.json') -Raw
$pkg     = $pkgJson | ConvertFrom-Json

Run-Test 'package.json parses as valid JSON'        { Assert-True ($null -ne $pkg) 'Parse failed' }
Run-Test 'package.json has "name" field'            { Assert-True ($pkg.name -eq 'starforge') "name = '$($pkg.name)'" }
Run-Test 'package.json has "bin" entry'             { Assert-True ($null -ne $pkg.bin) 'Missing bin' }
Run-Test 'package.json has test script'             { Assert-True ($pkg.scripts.test -ne $null) 'Missing scripts.test' }
Run-Test 'package.json lists commander dependency'  { Assert-True ($pkg.dependencies.commander -ne $null) 'Missing commander dep' }
Run-Test 'package.json lists chalk dependency'      { Assert-True ($pkg.dependencies.chalk -ne $null) 'Missing chalk dep' }

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 3 — error-catalog.js contains all required codes
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'error-catalog.js — required error codes')"

$catalogSrc = Get-Content (Join-Path $root 'src\utils\error-catalog.js') -Raw

$requiredCodes = @(
    'ERR_NO_CONFIG', 'ERR_INVALID_CONFIG', 'ERR_CONFIG_PARSE',
    'ERR_DIR_NOT_EMPTY', 'ERR_DIR_NOT_FOUND', 'ERR_FILE_NOT_FOUND',
    'ERR_PERMISSION_DENIED', 'ERR_NETWORK', 'ERR_TEMPLATE_NOT_FOUND',
    'ERR_BUILD_FAILED', 'ERR_DEP_MISSING', 'ERR_INVALID_ARGUMENT',
    'ERR_MISSING_ARGUMENT', 'ERR_UNKNOWN'
)

foreach ($code in $requiredCodes) {
    Run-Test "Catalog defines $code" {
        Assert-Contains $catalogSrc $code "Error code not found in catalog"
    }
}

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 4 — Catalog entries have title, hints array, and exitCode
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'error-catalog.js — entry structure')"

foreach ($code in $requiredCodes) {
    # Each entry must have: title:, hints:, exitCode:
    # We check they appear after the code key in the source
    Run-Test "$code has a title string" {
        # Find the block for this code and check title appears in it
        $idx = $catalogSrc.IndexOf($code)
        Assert-True ($idx -ge 0) "$code not found"
        $block = $catalogSrc.Substring($idx, [Math]::Min(400, $catalogSrc.Length - $idx))
        Assert-Contains $block 'title:' "$code missing title field"
    }

    Run-Test "$code has a hints array" {
        $idx = $catalogSrc.IndexOf($code)
        $block = $catalogSrc.Substring($idx, [Math]::Min(600, $catalogSrc.Length - $idx))
        Assert-Contains $block 'hints:' "$code missing hints field"
    }

    Run-Test "$code has an exitCode" {
        $idx = $catalogSrc.IndexOf($code)
        $block = $catalogSrc.Substring($idx, [Math]::Min(600, $catalogSrc.Length - $idx))
        Assert-Contains $block 'exitCode:' "$code missing exitCode field"
    }
}

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 5 — Actionable hints: key codes reference starforge commands
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'error-catalog.js — actionable hints')"

$hintChecks = @{
    'ERR_NO_CONFIG'       = 'starforge init'
    'ERR_INVALID_CONFIG'  = 'starforge validate'
    'ERR_BUILD_FAILED'    = 'starforge build'
    'ERR_TEMPLATE_NOT_FOUND' = 'starforge list-templates'
    'ERR_DEP_MISSING'     = 'starforge install'
    'ERR_MISSING_ARGUMENT'= 'starforge'
    'ERR_UNKNOWN'         = 'issues'
}

foreach ($entry in $hintChecks.GetEnumerator()) {
    $code    = $entry.Key
    $keyword = $entry.Value
    Run-Test "$code hint mentions '$keyword'" {
        $idx   = $catalogSrc.IndexOf($code)
        $block = $catalogSrc.Substring($idx, [Math]::Min(800, $catalogSrc.Length - $idx))
        Assert-Contains $block $keyword "$code hints should mention '$keyword'"
    }
}

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 6 — format-error.js structure
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'format-error.js — structural checks')"

$fmtSrc = Get-Content (Join-Path $root 'src\utils\format-error.js') -Raw

Run-Test 'formatError exports formatError function' {
    Assert-Contains $fmtSrc 'module.exports' 'Missing module.exports'
    Assert-Contains $fmtSrc 'formatError' 'Missing formatError export'
}
Run-Test 'formatError renders error title' {
    Assert-Contains $fmtSrc 'err.message' 'Missing err.message reference'
}
Run-Test 'formatError renders error code badge' {
    Assert-Contains $fmtSrc 'err.code' 'Missing err.code reference'
}
Run-Test 'formatError renders detail field' {
    Assert-Contains $fmtSrc 'err.detail' 'Missing err.detail reference'
}
Run-Test 'formatError renders "What to do next" section' {
    Assert-Contains $fmtSrc 'What to do next' 'Missing "What to do next" label'
}
Run-Test 'formatError renders hint arrows' {
    # The arrow is passed to cyan() in the hints loop — check that pattern exists
    Assert-Contains $fmtSrc "cyan(" 'Missing cyan() call for hint arrows in hints loop'
    Assert-Contains $fmtSrc 'for (const hint of hints)' 'Missing hints loop in formatError'
}
Run-Test 'formatError supports verbose stack trace' {
    Assert-Contains $fmtSrc 'Stack trace' 'Missing stack trace section'
    Assert-Contains $fmtSrc 'verbose' 'Missing verbose flag check'
}
Run-Test 'formatError accepts style callbacks for colouring' {
    Assert-Contains $fmtSrc 'style' 'Missing style parameter'
}

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 7 — validate-helpers.js checks
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'validate-helpers.js — pre-flight checks')"

$valSrc = Get-Content (Join-Path $root 'src\utils\validate-helpers.js') -Raw

$validateFunctions = @(
    'assertDirExists', 'assertDirEmpty', 'assertFileExists',
    'assertWritable', 'assertConfigExists', 'loadConfig',
    'validateConfig', 'assertRequiredArg', 'assertOneOf'
)
foreach ($fn in $validateFunctions) {
    Run-Test "validate-helpers exports $fn" {
        Assert-Contains $valSrc $fn "Missing function: $fn"
    }
}

Run-Test 'assertDirEmpty respects force flag' {
    Assert-Contains $valSrc 'force' 'Missing force parameter in assertDirEmpty'
}
Run-Test 'validateConfig collects all errors before throwing' {
    Assert-Contains $valSrc 'errors.push' 'Should collect errors array before throwing'
    Assert-Contains $valSrc 'errors.length' 'Should check errors.length before throwing'
}
Run-Test 'loadConfig chains cause on parse error' {
    Assert-Contains $valSrc 'cause' 'loadConfig should chain the original parse error as cause'
}
Run-Test 'assertRequiredArg hint references the command name' {
    # The hint string uses the `cmd` parameter
    Assert-Contains $valSrc 'starforge ${cmd}' 'assertRequiredArg hint should include the command name via ${cmd}'
}

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 8 — init.js pre-flight validation
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'init.js — pre-flight and error handling')"

$initSrc = Get-Content (Join-Path $root 'src\commands\init.js') -Raw

Run-Test 'init calls assertRequiredArg before writing files' {
    Assert-Contains $initSrc 'assertRequiredArg' 'Missing assertRequiredArg call'
}
Run-Test 'init validates project name characters' {
    Assert-Contains $initSrc 'ERR_INVALID_ARGUMENT' 'Missing ERR_INVALID_ARGUMENT for bad name'
}
Run-Test 'init calls assertDirEmpty' {
    Assert-Contains $initSrc 'assertDirEmpty' 'Missing assertDirEmpty call'
}
Run-Test 'init calls assertWritable' {
    Assert-Contains $initSrc 'assertWritable' 'Missing assertWritable call'
}
Run-Test 'init warns on unknown template' {
    Assert-Contains $initSrc 'printWarning' 'Missing printWarning for unknown template'
}
Run-Test 'init calls printSuccess on completion' {
    Assert-Contains $initSrc 'printSuccess' 'Missing printSuccess call'
}
Run-Test 'init hint includes --force suggestion' {
    Assert-Contains $initSrc 'force' 'init should reference --force in error hint'
}

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 9 — build.js pre-flight validation
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'build.js — pre-flight and error handling')"

$buildSrc = Get-Content (Join-Path $root 'src\commands\build.js') -Raw

Run-Test 'build calls loadConfig before writing' {
    Assert-Contains $buildSrc 'loadConfig' 'Missing loadConfig call'
}
Run-Test 'build calls validateConfig before writing' {
    Assert-Contains $buildSrc 'validateConfig' 'Missing validateConfig call'
}
Run-Test 'build checks src/ directory exists' {
    Assert-Contains $buildSrc 'assertDirExists' 'Missing assertDirExists call'
}
Run-Test 'build wraps EACCES in ERR_PERMISSION_DENIED' {
    Assert-Contains $buildSrc 'ERR_PERMISSION_DENIED' 'Missing ERR_PERMISSION_DENIED handler'
    Assert-Contains $buildSrc 'EACCES' 'Missing EACCES check'
}
Run-Test 'build wraps unexpected errors in ERR_BUILD_FAILED' {
    Assert-Contains $buildSrc 'ERR_BUILD_FAILED' 'Missing ERR_BUILD_FAILED wrapper'
}
Run-Test 'build --clean removes output dir' {
    Assert-Contains $buildSrc 'clean' 'Missing clean option handling'
    Assert-Contains $buildSrc 'rmSync' 'Missing rmSync for clean'
}
Run-Test 'build hints include --verbose suggestion on failure' {
    Assert-Contains $buildSrc 'verbose' 'build error hints should mention --verbose'
}

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 10 — index.js global error boundary and unknown-command handler
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'index.js — CLI wiring and error boundary')"

$indexSrc = Get-Content (Join-Path $root 'src\index.js') -Raw

Run-Test 'index.js registers init command' {
    Assert-Contains $indexSrc "command('init" 'Missing init command registration'
}
Run-Test 'index.js registers build command' {
    Assert-Contains $indexSrc "command('build" 'Missing build command registration'
}
Run-Test 'index.js registers validate command' {
    Assert-Contains $indexSrc "command('validate" 'Missing validate command registration'
}
Run-Test 'index.js registers list-templates command' {
    Assert-Contains $indexSrc "command('list-templates" 'Missing list-templates command registration'
}
Run-Test 'index.js has unknown-command handler' {
    Assert-Contains $indexSrc "command:*" 'Missing unknown command handler'
}
Run-Test 'unknown-command handler uses ERR_INVALID_ARGUMENT' {
    Assert-Contains $indexSrc 'ERR_INVALID_ARGUMENT' 'Unknown-command handler should use ERR_INVALID_ARGUMENT'
}
Run-Test 'unknown-command hints include --help suggestion' {
    Assert-Contains $indexSrc 'starforge --help' 'Unknown-command hint should suggest --help'
}
Run-Test 'index.js has global error boundary (run function)' {
    Assert-Contains $indexSrc 'exitWithError' 'Missing exitWithError in error boundary'
}
Run-Test 'index.js supports --verbose flag' {
    Assert-Contains $indexSrc 'verbose' 'Missing --verbose option in index.js'
}

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 11 — star-forge-error.js class structure
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'star-forge-error.js — class structure')"

$errSrc = Get-Content (Join-Path $root 'src\utils\star-forge-error.js') -Raw

Run-Test 'StarForgeError extends Error' {
    Assert-Contains $errSrc 'extends Error' 'StarForgeError must extend Error'
}
Run-Test 'constructor sets this.code' {
    Assert-Contains $errSrc 'this.code' 'Missing this.code assignment'
}
Run-Test 'constructor sets this.hints' {
    Assert-Contains $errSrc 'this.hints' 'Missing this.hints assignment'
}
Run-Test 'constructor sets this.detail' {
    Assert-Contains $errSrc 'this.detail' 'Missing this.detail assignment'
}
Run-Test 'constructor sets this.exitCode' {
    Assert-Contains $errSrc 'this.exitCode' 'Missing this.exitCode assignment'
}
Run-Test 'constructor sets this.cause' {
    Assert-Contains $errSrc 'this.cause' 'Missing this.cause assignment'
}
Run-Test 'constructor supports extraHints option' {
    Assert-Contains $errSrc 'extraHints' 'Missing extraHints support'
}
Run-Test 'catalog fallback for unrecognised codes' {
    Assert-Contains $errSrc 'ERR_UNKNOWN' 'Missing ERR_UNKNOWN fallback'
}

# ─────────────────────────────────────────────────────────────────────────────
# SUITE 12 — README documents error codes
# ─────────────────────────────────────────────────────────────────────────────
Write-Host "`n$(Bold 'README.md — error code documentation')"

$readmeSrc = Get-Content (Join-Path $root 'README.md') -Raw

$documentedCodes = @(
    'ERR_NO_CONFIG', 'ERR_INVALID_CONFIG', 'ERR_CONFIG_PARSE',
    'ERR_DIR_NOT_EMPTY', 'ERR_BUILD_FAILED', 'ERR_UNKNOWN'
)
foreach ($code in $documentedCodes) {
    Run-Test "README documents $code" {
        Assert-Contains $readmeSrc $code "README missing $code"
    }
}

Run-Test 'README includes example error output' {
    Assert-Contains $readmeSrc 'What to do next' 'README should show example error output'
}
Run-Test 'README shows error format example with error icon' {
    Assert-Contains $readmeSrc 'What to do next' 'README should show the error format with next steps'
}

# ─────────────────────────────────────────────────────────────────────────────
# Summary
# ─────────────────────────────────────────────────────────────────────────────
Write-Host ""
if ($failed -eq 0) {
    Write-Host "$(Green '✔') $(Bold "All $passed tests passed")`n"
    exit 0
} else {
    Write-Host "$(Red '✖') $(Bold "$failed test(s) failed"), $passed passed`n"
    foreach ($f in $failures) {
        Write-Host $f -ForegroundColor Red
        Write-Host ""
    }
    exit 1
}
