@echo off
echo ============================================
echo    PayMaster - Quick Demo Mode
echo ============================================
echo.
echo Starting server WITHOUT database (demo mode)
echo All data will be stored in memory only
echo.

REM Check Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js not found!
    echo Install from: https://nodejs.org
    pause
    exit /b 1
)

echo ✓ Node.js ready
echo.

REM Start demo server
echo Starting PayMaster Demo Server...
echo.
echo 📊 DEMO MODE: No database required!
echo 🌐 Access at: http://localhost:5000/client/index.html
echo.
echo Press Ctrl+C to stop
echo.

node server-no-db.js

pause