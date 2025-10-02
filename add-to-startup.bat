@echo off
echo Adding Debt Management System to Windows Startup...
echo.

REM Create shortcut in Startup folder
set "STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "SCRIPT_DIR=%~dp0"
set "SCRIPT_PATH=%SCRIPT_DIR%start-server.bat"

REM Create a VBScript to create the shortcut
echo Set oWS = WScript.CreateObject("WScript.Shell") > "%TEMP%\CreateShortcut.vbs"
echo sLinkFile = "%STARTUP_DIR%\DebtManagementSystem.lnk" >> "%TEMP%\CreateShortcut.vbs"
echo Set oLink = oWS.CreateShortcut(sLinkFile) >> "%TEMP%\CreateShortcut.vbs"
echo oLink.TargetPath = "%SCRIPT_PATH%" >> "%TEMP%\CreateShortcut.vbs"
echo oLink.WorkingDirectory = "%SCRIPT_DIR%" >> "%TEMP%\CreateShortcut.vbs"
echo oLink.Description = "Debt Management System Server" >> "%TEMP%\CreateShortcut.vbs"
echo oLink.WindowStyle = 7 >> "%TEMP%\CreateShortcut.vbs"
echo oLink.Save >> "%TEMP%\CreateShortcut.vbs"

REM Execute the VBScript
cscript //nologo "%TEMP%\CreateShortcut.vbs"

REM Clean up
del "%TEMP%\CreateShortcut.vbs"

if exist "%STARTUP_DIR%\DebtManagementSystem.lnk" (
    echo.
    echo SUCCESS: Shortcut created in Startup folder!
    echo The server will now start automatically when Windows starts.
    echo.
    echo Shortcut location: %STARTUP_DIR%\DebtManagementSystem.lnk
    echo.
) else (
    echo.
    echo ERROR: Failed to create shortcut.
    echo Please try running this script as Administrator.
    echo.
)

echo Press any key to continue...
pause > nul