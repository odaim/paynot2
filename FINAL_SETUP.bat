@echo off
echo ============================================
echo    PayMaster - Final Setup
echo ============================================
echo.
echo This will setup everything automatically!
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed!
    echo.
    echo SOLUTION: Download and install Node.js from:
    echo https://nodejs.org/download
    echo.
    echo Then run this file again.
    pause
    exit /b 1
)

echo ✓ Node.js is installed
echo.

REM Install dependencies
echo Installing dependencies...
npm install
if %errorlevel% neq 0 (
    echo ERROR: Failed to install dependencies!
    pause
    exit /b 1
)

echo ✓ Dependencies installed
echo.

REM Setup automatic startup
echo Setting up automatic startup...
call add-to-startup.bat
echo ✓ Automatic startup configured
echo.

REM Final instructions
echo ============================================
echo    SETUP COMPLETE!
echo ============================================
echo.
echo WHAT HAPPENS NOW:
echo 1. The server will start automatically when you restart Windows
echo 2. For immediate testing, run: QUICK_START.bat
echo 3. Access the system at: http://localhost:5000/client/index.html
echo.
echo IMPORTANT NOTES:
echo - If MongoDB Atlas doesn't work, you need to allow your IP address
echo - Go to: https://cloud.mongodb.com → Network Access → Add IP Address
echo - Add your current IP or use 0.0.0.0/0 for testing
echo.
echo - To stop the server: STOP_SERVER.bat
echo - To diagnose issues: DIAGNOSE.bat
echo.
echo ============================================
echo    ENJOY PayMaster! 🎉
echo ============================================

pause