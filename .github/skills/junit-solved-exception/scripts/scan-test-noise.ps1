<#
.SYNOPSIS
    Read-only scan of a saved `mvn clean test package` log for test noise
    (ERROR/WARN log lines, stack traces, exception headers) per test class.
.DESCRIPTION
    Does not run Maven or tests. Lines are attributed to the Surefire block
    "Running <class>" ... "Tests run: ..., Time elapsed" they appear in.
    Exit code: 0 = no noise and no failures, 1 = noise or failures found.
.EXAMPLE
    mvn clean test package 2>&1 | Out-File -FilePath $env:TEMP\junit-noise.log -Encoding utf8
    & .github/skills/junit-solved-exception/scripts/scan-test-noise.ps1 -LogPath $env:TEMP\junit-noise.log
#>
param(
    [Parameter(Mandatory = $true)][string]$LogPath,
    [int]$Top = 40,
    [int]$TopMessages = 25
)

if (-not (Test-Path -LiteralPath $LogPath)) {
    throw "Log not found: $LogPath"
}

$runningPattern = '^Running (\S+)\s*$'
$classSummaryPattern = '^Tests run: \d+, Failures: \d+, Errors: \d+, Skipped: \d+, Time elapsed'
$totalSummaryPattern = '^Tests run: (\d+), Failures: (\d+), Errors: (\d+), Skipped: (\d+)\s*$'
$logLinePattern = '^\d{2}:\d{2}:\d{2}[.,]\d{3} \[[^\]]+\] (ERROR|WARN|FATAL)\s+(.*)$'
$framePattern = '^\s+at [\w$.<>]+\(.*\)\s*$'
$exceptionPattern = '^(Caused by: )?([\w$]+\.)+[\w$]*(Exception|Error|Throwable)(:.*)?$'
$failureMarkerPattern = '<<< (FAILURE|ERROR)!'
$mavenErrorPattern = '^\[ERROR\]'

$rows = @{}
$messages = @{}
$currentClass = $null
$totals = $null
$failureMarkers = 0
$mavenErrors = 0

function Get-Row([string]$name) {
    if (-not $rows.ContainsKey($name)) {
        $rows[$name] = [pscustomobject]@{ Class = $name; Total = 0; Log = 0; Exceptions = 0; Frames = 0 }
    }
    return $rows[$name]
}

foreach ($line in (Get-Content -LiteralPath $LogPath -Encoding UTF8)) {
    if ($line -match $runningPattern) {
        $currentClass = $Matches[1]
        continue
    }
    if ($line -match $totalSummaryPattern) {
        $totals = $Matches
        $currentClass = $null
        continue
    }
    if ($line -match $classSummaryPattern) {
        if ($line -match $failureMarkerPattern) { $failureMarkers++ }
        $currentClass = $null
        continue
    }
    if ($line -match $failureMarkerPattern) { $failureMarkers++ }
    if ($line -match $mavenErrorPattern) { $mavenErrors++ }
    if ($null -eq $currentClass) { continue }

    if ($line -match $logLinePattern) {
        $row = Get-Row $currentClass
        $row.Log++; $row.Total++
        $key = $Matches[1] + ' ' + $Matches[2]
        if ($messages.ContainsKey($key)) { $messages[$key].Count++ }
        else { $messages[$key] = [pscustomobject]@{ Count = 1; Class = $currentClass; Message = $key } }
    }
    elseif ($line -match $framePattern) {
        $row = Get-Row $currentClass
        $row.Frames++; $row.Total++
    }
    elseif ($line -match $exceptionPattern) {
        $row = Get-Row $currentClass
        $row.Exceptions++; $row.Total++
    }
}

$noiseLines = 0
foreach ($row in $rows.Values) { $noiseLines += $row.Total }

"Log: $LogPath"
if ($null -ne $totals) {
    "Surefire total: run=$($totals[1]) failures=$($totals[2]) errors=$($totals[3]) skipped=$($totals[4])"
} else {
    "Surefire total: not found (build may have failed before tests finished)"
}
"Failure markers: $failureMarkers; Maven [ERROR] lines: $mavenErrors"
"Noisy classes: $($rows.Count); noise lines: $noiseLines"
""
if ($rows.Count -gt 0) {
    "Noise per test class (top $Top):"
    $rows.Values | Sort-Object Total -Descending | Select-Object -First $Top |
        Format-Table Class, Total, Log, Exceptions, Frames -AutoSize | Out-String -Width 300
    "Most frequent ERROR/WARN messages (top $TopMessages; first class that emitted each):"
    $messages.Values | Sort-Object Count -Descending | Select-Object -First $TopMessages |
        Format-Table Count, Class, Message -AutoSize | Out-String -Width 300
}

$failed = ($noiseLines -gt 0) -or ($failureMarkers -gt 0) -or ($mavenErrors -gt 0) -or
    ($null -eq $totals) -or ([int]$totals[2] -gt 0) -or ([int]$totals[3] -gt 0)
if ($failed) { exit 1 }
exit 0
