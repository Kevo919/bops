#requires -Version 5.1
<#
.SYNOPSIS
Installs the Bops setup file this checkout just built, opens the installed app, looks at it, closes it, installs over
it, uninstalls it and installs it again, checking each time that the data stays and nothing is left running.
.NOTES
For a throwaway Windows (GitHub's, a test user): it refuses where Bops is already installed or running, or where the
checkout already has data. Makes no account and needs no key. Its own marker file stands in for a user's data.
.EXAMPLE
powershell -NoProfile -File scripts/check-windows-install.ps1 -Pictures C:\Temp\pictures
#>
[CmdletBinding()]
param(
    [string]$RepoRoot = (Split-Path -Parent $PSScriptRoot),
    [string]$Pictures = (Join-Path $env:TEMP 'bops-pictures')
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$failed = 0
function Check([string]$Name, [bool]$Ok, [string]$Detail = '') {
    if (-not $Ok) { $script:failed++ }
    Write-Host ("{0}  {1}{2}" -f $(if ($Ok) { 'PASS' } else { 'FAIL' }), $Name, $(if ($Detail) { "  ($Detail)" } else { '' }))
}
function Bops-Running { Get-CimInstance Win32_Process | Where-Object { $_.Name -ieq 'Bops.exe' } }

$installDir = Join-Path $env:LOCALAPPDATA 'Programs\bops'
$exe = Join-Path $installDir 'Bops.exe'
$startLink = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Bops.lnk'
$desktopLink = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Bops.lnk'
$data = Join-Path $RepoRoot '.data'
if (Test-Path -LiteralPath $exe) { throw 'Bops is already installed for this user. This check is for a throwaway Windows.' }
if (@(Bops-Running).Count) { throw 'Bops is running. Quit it from its tray first.' }
if (Test-Path -LiteralPath $data) { throw 'This checkout already has data. This check is for a throwaway checkout.' }
$setup = @(Get-ChildItem -LiteralPath (Join-Path $RepoRoot 'dist-desktop') -Filter 'Bops-Setup-*-x64.exe')
if ($setup.Count -ne 1) { throw "Expected one setup file in dist-desktop, found $($setup.Count)." }
$setup = $setup[0].FullName
Write-Host ("Setup file: {0}, {1:N0} MB" -f (Split-Path -Leaf $setup), ((Get-Item -LiteralPath $setup).Length / 1MB))
[void](New-Item -ItemType Directory -Force -Path $Pictures)

function Install([string]$Step) {
    $p = Start-Process -FilePath $setup -ArgumentList '/S' -PassThru
    if (-not $p.WaitForExit(180000)) { $p.Kill(); Check "$Step`: the setup file finishes" $false 'over 3 minutes'; return }
    Check "$Step`: the setup file finishes" ($p.ExitCode -eq 0) "exit $($p.ExitCode)"
    Check "$Step`: Bops.exe is in place" (Test-Path -LiteralPath $exe)
    Check "$Step`: it doesn't start by itself" (@(Bops-Running).Count -eq 0)
    foreach ($link in @(@('Start menu', $startLink), @('desktop', $desktopLink))) {
        $target = if (Test-Path -LiteralPath $link[1]) { (New-Object -ComObject WScript.Shell).CreateShortcut($link[1]).TargetPath } else { '' }
        Check "$Step`: the $($link[0]) shortcut opens the installed app" ($target -ieq $exe) $target
    }
    $entries = @(Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' -ErrorAction SilentlyContinue | Where-Object { $_.PSObject.Properties['DisplayName'] -and $_.DisplayName -like 'Bops*' })
    Check "$Step`: it's in Installed apps once" ($entries.Count -eq 1) "$($entries.Count)"
}

function Take-Picture([string]$Name) {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $image = New-Object System.Drawing.Bitmap $b.Width, $b.Height
    $g = [System.Drawing.Graphics]::FromImage($image)
    try {
        $g.CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
        $image.Save((Join-Path $Pictures "$Name.png"), [System.Drawing.Imaging.ImageFormat]::Png)
        # A window that drew something has more than a few colors in it.
        $colors = @{}
        for ($x = 0; $x -lt $b.Width; $x += 16) { for ($y = 0; $y -lt $b.Height; $y += 16) { $colors[$image.GetPixel($x, $y).ToArgb()] = 1 } }
        return $colors.Count
    } finally { $g.Dispose(); $image.Dispose() }
}

# The words on the app's own page as a screen reader hears them (its window's menu and buttons don't count).
function Read-Words([IntPtr]$Window) {
    Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
    $root = [System.Windows.Automation.AutomationElement]::FromHandle($Window)
    $words = @()
    $frame = @('Bops', 'File', 'Edit', 'View', 'Window', 'Help', 'Minimize', 'Maximize', 'Restore', 'Close', 'System', 'Application')
    for ($i = 0; $i -lt 15 -and $words.Count -lt 5; $i++) {
        if ($i) { Start-Sleep -Seconds 2 }
        $all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
        $words = @($all | ForEach-Object { try { $_.Current.Name } catch { } } | Where-Object { $_ -and $_.Trim() -and $frame -notcontains $_.Trim() } | Select-Object -Unique)
    }
    return $words
}

function Open-AndLook([string]$Step, [string]$Picture) {
    $app = Start-Process -FilePath $exe -ArgumentList '--force-renderer-accessibility' -PassThru
    try {
        $build = (Get-Content -LiteralPath (Join-Path $RepoRoot '.next\BUILD_ID') -Raw).Trim()
        $began = Get-Date
        $ready = $false
        while (((Get-Date) - $began).TotalSeconds -lt 120 -and -not $ready) {
            Start-Sleep -Milliseconds 500
            try { $h = Invoke-RestMethod -UseBasicParsing -TimeoutSec 5 'http://127.0.0.1:3210/api/health'; $ready = $h.bops -eq $true -and $h.build -eq $build } catch { }
        }
        Check "$Step`: it opens and answers" $ready ("{0:N0} seconds" -f ((Get-Date) - $began).TotalSeconds)
        $titled = $null
        for ($i = 0; $i -lt 60 -and -not $titled; $i++) {
            Start-Sleep -Milliseconds 500
            $titled = Get-Process -Name Bops -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
        }
        Check "$Step`: its window shows" ([bool]$titled) $(if ($titled) { $titled.MainWindowTitle })
        Start-Sleep -Seconds 12
        $colors = Take-Picture $Picture
        $words = @(if ($titled) { Read-Words $titled.MainWindowHandle })
        Check "$Step`: its page says something" ($words.Count -ge 5) "$($words.Count) different texts"
        Write-Host ("      It says: " + (($words | Select-Object -First 40 | ForEach-Object { $_.Substring(0, [Math]::Min(90, $_.Length)) }) -join ' | '))
        Check "$Step`: the screen isn't blank" ($colors -gt 12) "$colors colors"
    } finally {
        # Only the app this check started, with what it started.
        & taskkill.exe /PID $app.Id /T /F | Out-Null
        Start-Sleep -Seconds 3
    }
    Check "$Step`: nothing of it is left running" (@(Bops-Running).Count -eq 0)
}

$marker = Join-Path $data 'kept-by-the-install-check.txt'
Install 'First install'
# The packaged app's own check: started hidden, a phone's code taken and refused, saved, closed as a tree.
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'smoke-windows.ps1') -RepoRoot $RepoRoot -ExePath $exe
Check 'First install: the app smoke test' ($LASTEXITCODE -eq 0) "exit $LASTEXITCODE"
Open-AndLook 'First install' '1-first-open'
[void](New-Item -ItemType Directory -Force -Path $data)
Set-Content -LiteralPath $marker -Value 'kept'
$profileDir = Join-Path $env:APPDATA 'Bops'
Check 'First install: it made its own settings folder' (Test-Path -LiteralPath $profileDir)

Install 'Install over it'
Check 'Install over it: the data is still there' (Test-Path -LiteralPath $marker)
Open-AndLook 'Install over it' '2-after-update'

$remove = @(Get-ChildItem -LiteralPath $installDir -Filter 'Uninstall*.exe')
Check 'Uninstall: there is an uninstaller' ($remove.Count -eq 1)
if ($remove.Count -eq 1) {
    # (_?= keeps it in place, so it can be waited for.)
    $p = Start-Process -FilePath $remove[0].FullName -ArgumentList '/S', "_?=$installDir" -PassThru
    Check 'Uninstall: it finishes' ($p.WaitForExit(180000))
    Check 'Uninstall: the app is gone' (-not (Test-Path -LiteralPath $exe))
    Check 'Uninstall: both shortcuts are gone' (-not (Test-Path -LiteralPath $startLink) -and -not (Test-Path -LiteralPath $desktopLink))
    Check 'Uninstall: the data stays' ((Test-Path -LiteralPath $marker) -and (Test-Path -LiteralPath $profileDir))
}
Install 'Install again'
Check 'Install again: the data is still there' (Test-Path -LiteralPath $marker)
Open-AndLook 'Install again' '3-installed-again'

if ($failed) { Write-Host "`n$failed checks failed"; exit 1 }
Write-Host "`nEvery check passed"
exit 0
