@echo off
echo Setting up automatic startup for Debt Management System...
echo.

REM Create the scheduled task to run at startup
schtasks /create /tn "DebtManagementSystem" /tr "powershell.exe -ExecutionPolicy Bypass -File \"%~dp0start-server.ps1\"" /sc onstart /ru "%USERNAME%" /rl highest /f

if %errorlevel% equ 0 (
    echo.
    echo SUCCESS: Scheduled task created successfully!
    echo The server will now start automatically when Windows starts.
    echo.
    echo Task Details:
    echo - Task Name: DebtManagementSystem
    echo - Triggers: At system startup
    echo - Action: Run PowerShell script to start the server
    echo.
) else (
    echo.
    echo ERROR: Failed to create scheduled task.
    echo Please run this script as Administrator.
    echo.
)

echo Press any key to continue...
pause > nul