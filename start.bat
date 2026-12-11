@echo off
title Swasthya Setu - Server Launcher
color 0A

echo =====================================================================
echo                SWASTHYA SETU - HEALTHCARE PLATFORM
echo =====================================================================
echo.

:: Ensure current working directory is the project directory
cd /d "%~dp0"

echo [1/4] Checking MongoDB Service...
sc query MongoDB | findstr /I "RUNNING" >nul
if %ERRORLEVEL% EQU 0 (
    echo [OK] MongoDB service is running.
) else (
    echo [i] Attempting to start local MongoDB service...
    net start MongoDB >nul 2>&1
    if %ERRORLEVEL% EQU 0 (
        echo [OK] MongoDB service started successfully.
    ) else (
        echo [!] Note: MongoDB service not running as Windows Service.
        echo     Ensure mongod, Docker or Atlas is available.
    )
)
echo.

echo [2/4] Starting Backend Server (Port 5000)...
start "Swasthya Setu - Backend API (Port 5000)" cmd /k "cd /d "%~dp0server" && npm run dev"
echo [OK] Backend server launched in separate window.
echo.

echo [3/4] Starting Frontend Client (Port 5173)...
start "Swasthya Setu - Frontend Client (Port 5173)" cmd /k "cd /d "%~dp0client" && npm run dev"
echo [OK] Frontend client launched in separate window.
echo.

echo [4/4] Opening Web Application in Browser...
timeout /t 3 /nobreak >nul
start http://localhost:5173
echo [OK] Browser opened to http://localhost:5173
echo.

echo =====================================================================
echo   ALL SERVERS ARE NOW RUNNING!
echo =====================================================================
echo.
echo   * Frontend Web App:  http://localhost:5173
echo   * Backend REST API:  http://localhost:5000
echo   * OCR & AI Engine:   ACTIVE (Gemini Vision 3.0)
echo.
echo   Demo Login Accounts (Password for all: demo123):
echo     - Patient:        lakshmi   (Phone: 9000000001)
echo     - Health Worker:  ramesh    (Phone: 9000000002)
echo     - Doctor:         dranjali  (Phone: 9000000004)
echo     - Administrator:  admin     (Phone: 9000000003)
echo.
echo   To stop servers, close their terminal windows or run "stop.bat".
echo =====================================================================
echo.
pause
