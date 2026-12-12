@echo off
title ACCREDO - Institutional Quality and Evidence Tracking System
echo =======================================================================
echo          Starting ACCREDO System (Institutional Quality Tracking)
echo =======================================================================
echo.
echo 1. Starting Backend API Server (Port 5000)...
start "ACCREDO Backend Server" cmd /k "cd /d %~dp0backend && npm start"

timeout /t 3 /nobreak > nul

echo 2. Starting Frontend Portal (Port 3000)...
start "ACCREDO Frontend Web App" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo Both servers are launching.
echo Backend API: http://localhost:5000
echo Frontend Portal: http://localhost:3000
echo.
echo Opening browser in 3 seconds...
timeout /t 3 /nobreak > nul
start http://localhost:3000
echo.
echo Done!
