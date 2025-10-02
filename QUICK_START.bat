@echo off
echo ============================================
echo    PayMaster - Debt Management System
echo ============================================
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed!
    echo Please install Node.js from https://nodejs.org
    echo.
    pause
    exit /b 1
)

REM Check if MongoDB is running (basic check)
netstat -ano | findstr :27017 >nul 2>&1
if %errorlevel% neq 0 (
    echo WARNING: MongoDB might not be running on port 27017
    echo Make sure MongoDB is installed and running
    echo.
)

echo Starting PayMaster Server...
echo.
echo Server will be available at: http://localhost:5000
echo Press Ctrl+C to stop the server
echo.

cd /d "%~dp0"
npm start

pause