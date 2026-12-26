# SETUP

[CmdletBinding()]
param(
    [string]$ProjectDir = (Split-Path -Parent $PSScriptRoot),
    [string[]]$SourceFiles = @("backend/src/core/rank_estimator.py", "backend/src/core/match_generator.py"),
    [string]$HandlerFile = "backend/src/handlers/lambda_handler.py",
    [string]$RequirementsFile = "requirements-lambda.txt",
    [string]$OutputZip = "lambda_function.zip"
)

$buildDir = Join-Path $ProjectDir "/lambda_build"
$sourceDir = Join-Path $buildDir "/backend/src/core"
$handlerPath = Join-Path $ProjectDir $HandlerFile
$reqPath = Join-Path $ProjectDir $RequirementsFile
$zipPath = Join-Path $ProjectDir $OutputZip

# DELETE EXISTING FILES

if (Test-Path -LiteralPath $buildDir) {
    Write-Output "Found existing build. Clearing..."
    Remove-Item -LiteralPath $buildDir -Recurse -Force
    Write-Output "Successfully cleared previous build."
}

if (Test-Path -LiteralPath $zipPath) {
    Write-Output "Found existing package. Clearing..."
    Remove-Item -LiteralPath $zipPath -Force
    Write-Output "Successfully cleared previous package."
}

# CREATING THE ZIP STRUCTURE

Write-Output "`r`nCreating build directory..."
New-Item -ItemType Directory -Path $buildDir | Out-Null
Write-Output "Successfully created a new build directory."

Write-Output "Installing project dependencies..."
& pip install -r $reqPath -t $buildDir --platform "manylinux_2_28_x86_64" --platform "manylinux2014_x86_64" --python-version "3.13" --only-binary=:all:
Write-Output "Successfully installed project dependencies."

Write-Output "Creating source file directory..."
New-Item -ItemType Directory -Path $sourceDir | Out-Null
Write-Output "Successfully created project source file directory."

Write-Output "Copying project source files..."
foreach ($file in $SourceFiles) {
    $srcFile = Join-Path $ProjectDir $file
    Copy-Item -LiteralPath $srcFile -Destination $sourceDir -Force
}

Copy-Item -LiteralPath $handlerPath -Destination $buildDir -Force
Write-Output "Successfully copied project source files."

Write-Output "Creating Lambda package..."
Compress-Archive -Path (Join-Path $buildDir "*") -DestinationPath $zipPath -Force
Write-Output "Created $zipPath"