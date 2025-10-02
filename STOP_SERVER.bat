@echo off
echo Stopping PayMaster Server...
echo.

REM Find and kill Node.js processes running on port 5000
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :5000') do (
    taskkill /PID %%a /F >nul 2>&1
    if %errorlevel% equ 0 (
        echo Server stopped successfully (PID: %%a)
    )
)

REM Also try to kill any npm processes
taskkill /IM node.exe /F >nul 2>&1
taskkill /IM npm.cmd /F >nul 2>&1

echo.
echo All server processes have been terminated.
echo.

pause