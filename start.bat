@echo off
rem Double-click to install anything missing and run Allkind.
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js from https://nodejs.org first, then run this again. & pause & exit /b 1)
if not exist node_modules call npm install || (pause & exit /b 1)
echo.
echo When you see "API ready", open http://localhost:5173
echo Press Ctrl+C to stop.
echo.
call npm run dev
pause
