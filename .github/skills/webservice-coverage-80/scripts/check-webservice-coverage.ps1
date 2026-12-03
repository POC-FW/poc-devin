[CmdletBinding()]
param (
    [string]$ReportPath = (Join-Path $PSScriptRoot '../../../../target/site/jacoco/jacoco.xml'),
    [ValidatePattern('^[A-Za-z_$][A-Za-z0-9_$]*(\.[A-Za-z_$][A-Za-z0-9_$]*)*$')]
    [string]$Package = 'com.sbn.sss.webservice'
)

$ErrorActionPreference = 'Stop'
$script:PackageXPath = '/report/package'
$script:LineXPath = 'counter[@type="LINE"]'
$script:CoveredAttribute = 'covered'
$script:MissedAttribute = 'missed'
$script:PackageSeparator = '/'
$script:TargetNumerator = 4L
$script:TargetDenominator = 5L
$script:PercentFactor = 100.0
$script:DisplayDigits = 2
$script:PassStatus = 'PASS'
$script:BelowStatus = 'BELOW_TARGET'
$script:EmptyStatus = 'NO_EXECUTABLE_LINES'
$script:SuccessExitCode = 0
$script:BelowTargetExitCode = 1

function Read-CoverageDocument {
    param ([string]$LiteralPath)

    $settings = New-Object System.Xml.XmlReaderSettings
    # Ignore JaCoCo's DTD declaration without resolving external XML resources.
    $settings.DtdProcessing = [System.Xml.DtdProcessing]::Ignore
    $settings.XmlResolver = $null
    $reader = [System.Xml.XmlReader]::Create($LiteralPath, $settings)
    $document = New-Object System.Xml.XmlDocument
    $document.XmlResolver = $null
    try {
        $document.Load($reader)
    } finally {
        $reader.Dispose()
    }
    return $document
}

function Get-PackageLineCoverage {
    param ([System.Xml.XmlNode]$PackageNode)

    $counter = $PackageNode.SelectSingleNode($script:LineXPath)
    if ($null -eq $counter) {
        throw "Missing LINE counter for package $($PackageNode.name)."
    }
    $covered = [long]$counter.GetAttribute($script:CoveredAttribute)
    $missed = [long]$counter.GetAttribute($script:MissedAttribute)
    if ($covered -lt 0 -or $missed -lt 0) {
        throw "Invalid negative LINE counters for package $($PackageNode.name)."
    }
    $total = $covered + $missed
    $status = $script:EmptyStatus
    $percentage = $null
    $remaining = $null
    if ($total -gt 0) {
        $passes = $script:TargetDenominator * $covered -gt $script:TargetNumerator * $total
        $status = if ($passes) { $script:PassStatus } else { $script:BelowStatus }
        $percentage = [math]::Round($script:PercentFactor * $covered / $total, $script:DisplayDigits)
        $remaining = [math]::Max(0, [math]::Floor($script:TargetNumerator * $total / $script:TargetDenominator) + 1 - $covered)
    }
    return [pscustomobject]@{
        Package = $PackageNode.name.Replace($script:PackageSeparator, '.')
        Covered = $covered
        Missed = $missed
        Total = $total
        LinePercent = $percentage
        AdditionalLines = $remaining
        Status = $status
    }
}

$reportFile = Get-Item -LiteralPath $ReportPath
$document = Read-CoverageDocument -LiteralPath $reportFile.FullName
$packagePath = $Package.Replace('.', $script:PackageSeparator)
$packagePrefix = $packagePath + $script:PackageSeparator
$matchingPackages = @($document.SelectNodes($script:PackageXPath) | Where-Object {
    $_.name -eq $packagePath -or $_.name.StartsWith($packagePrefix, [System.StringComparison]::Ordinal)
})
if ($matchingPackages.Count -eq 0) {
    throw "No matching packages in report for $Package. Coverage is unmeasured."
}
$coverage = @($matchingPackages | ForEach-Object { Get-PackageLineCoverage -PackageNode $_ })
$belowTarget = @($coverage | Where-Object { $_.Status -eq $script:BelowStatus })
$executablePackages = @($coverage | Where-Object { $_.Total -gt 0 })
Write-Output "Report: $($reportFile.FullName)"
Write-Output "Modified: $($reportFile.LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss'))"
$coverage | Sort-Object Package | Format-Table Package, Covered, Missed, Total, LinePercent, AdditionalLines, Status -AutoSize | Out-String -Width 200 | Write-Output
if ($executablePackages.Count -eq 0) {
    throw "No executable package LINE counters for $Package. Goal is not measurable."
}
Write-Output "Packages above 80% LINE: $($executablePackages.Count - $belowTarget.Count)/$($executablePackages.Count)"
Write-Output 'Existing report only: test success, full-suite scope, and freshness relative to source edits are not verified by this checker.'
if ($belowTarget.Count -gt 0) {
    exit $script:BelowTargetExitCode
}
exit $script:SuccessExitCode