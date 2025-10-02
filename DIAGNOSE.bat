@echo off
echo ============================================
echo    PayMaster - System Diagnostics
echo ============================================
echo.

echo Checking system requirements...
echo.

REM Check Node.js
echo [1/4] Checking Node.js...
node --version >nul 2>&1
if %errorlevel% equ 0 (
    echo ✓ Node.js is installed
    for /f "tokens=*" %%i in ('node --version') do echo   Version: %%i
) else (
    echo ✗ Node.js is NOT installed
    echo   Please install from: https://nodejs.org
)

echo.

REM Check npm
echo [2/4] Checking npm...
npm --version >nul 2>&1
if %errorlevel% equ 0 (
    echo ✓ npm is installed
    for /f "tokens=*" %%i in ('npm --version') do echo   Version: %%i
) else (
    echo ✗ npm is NOT installed
)

echo.

REM Check MongoDB
echo [3/4] Checking MongoDB connection...
netstat -ano | findstr :27017 >nul 2>&1
if %errorlevel% equ 0 (
    echo ✓ MongoDB appears to be running on port 27017
) else (
    echo ✗ MongoDB is NOT running or not on port 27017
    echo   Make sure MongoDB is installed and running
)

echo.

REM Check if server is running
echo [4/4] Checking if PayMaster server is running...
netstat -ano | findstr :5000 >nul 2>&1
if %errorlevel% equ 0 (
    echo ✓ PayMaster server appears to be running on port 5000
    echo   Access it at: http://localhost:5000/client/index.html
) else (
    echo ✗ PayMaster server is NOT running
    echo   Run QUICK_START.bat to start the server
)

echo.
echo ============================================
echo    Diagnostics Complete
echo ============================================
echo.

if exist ".env" (
    echo ✓ Configuration file (.env) exists
) else (
    echo ✗ Configuration file (.env) is missing
    echo   Copy .env.example to .env and configure your settings
)

echo.
echo Press any key to continue...
pause > nul