@echo off
title AuctionHub - MERN Application
cd /d "%~dp0"
echo Starting AuctionHub Backend and Frontend...
echo Frontend will be at http://localhost:5173
echo Backend API will be at http://localhost:5000
echo.
node start.js
pause
