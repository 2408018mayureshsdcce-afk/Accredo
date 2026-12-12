# ACCREDO Launch Script for PowerShell
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host "         Starting ACCREDO System (Quality & Evidence Tracking)" -ForegroundColor White
Write-Host "=======================================================================" -ForegroundColor Cyan
Write-Host ""

$rootPath = $PSScriptRoot

Write-Host "1. Starting Backend API on http://localhost:5000..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$rootPath\backend'; npm start"

Start-Sleep -Seconds 3

Write-Host "2. Starting Frontend Web Application on http://localhost:3000..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$rootPath\frontend'; npm run dev"

Start-Sleep -Seconds 3

Write-Host "Launching web browser..." -ForegroundColor Green
Start-Process "http://localhost:3000"

Write-Host "ACCREDO is up and running!" -ForegroundColor Green
