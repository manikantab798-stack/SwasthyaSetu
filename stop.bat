@echo off
title Swasthya Setu - Stop All Servers
color 0C

echo =====================================================================
echo             STOPPING SWASTHYA SETU SERVERS
echo =====================================================================
echo.

echo Stopping Node.js server processes...
taskkill /F /IM node.exe >nul 2>&1
if %ERRORLEVEL% EQU 0 (
    echo [OK] Node.js backend and frontend servers stopped successfully.
) else (
    echo [i] No active Node.js server processes found.
)

echo.
echo =====================================================================
echo All Swasthya Setu application servers have been terminated.
echo =====================================================================
echo.
timeout /t 3 >nul
