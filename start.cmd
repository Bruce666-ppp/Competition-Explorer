@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
 echo Install Node.js 22.12 or newer, then try again.
 pause
 exit /b 1
)
if not exist "dist\index.html" (
 if not exist "node_modules\.bin\vite.cmd" (
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto failed
 )
 call npm run build
 if errorlevel 1 goto failed
)
node serve.mjs
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. See the messages above.
pause
exit /b 1
