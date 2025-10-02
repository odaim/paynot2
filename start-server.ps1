# PowerShell script to start the Debt Management System server
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $scriptPath

Write-Host "Starting Debt Management System Server..." -ForegroundColor Green
Write-Host "Working Directory: $scriptPath" -ForegroundColor Yellow

# Start the server in background
Start-Process -FilePath "cmd.exe" -ArgumentList "/c npm start" -NoNewWindow

Write-Host "Server started successfully!" -ForegroundColor Green
Start-Sleep -Seconds 2