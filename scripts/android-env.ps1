# Prepares a Windows PowerShell session for native Android builds.
#
# Usage (from the project folder):   . .\scripts\android-env.ps1
#
# Requirements on Windows:
#   1. Long paths enabled (one-time, admin PowerShell):
#        New-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' `
#          -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force
#      React Native's C++ codegen object paths exceed 260 characters.
#   2. Android SDK CMake 4.1.2 (its ninja 1.12 is long-path aware). The default
#      CMake 3.22.1 ships ninja 1.10, which fails on long paths.
#      `npm run android` pins it via android/local.properties (cmake.dir).

$longPaths = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' -Name LongPathsEnabled -ErrorAction SilentlyContinue).LongPathsEnabled
if ($longPaths -ne 1) { Write-Warning 'Windows long paths are disabled. Native builds will fail. See the comment at the top of this script.' }

if (-not $env:JAVA_HOME) { $env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr' }
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk" }
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\emulator;$env:Path"

$cmake = Join-Path $env:ANDROID_HOME 'cmake\4.1.2'
if (-not (Test-Path $cmake)) { Write-Warning "CMake 4.1.2 not found. Install it: sdkmanager 'cmake;4.1.2'" }

Write-Host 'Android build environment ready.'
