@echo off
setlocal
cd /d "%~dp0"
py -3 collector.py --refresh
if errorlevel 1 echo Some records may be cached. Check source errors above.
py -3 collector.py
if errorlevel 1 goto finish
if exist "node_modules\.bin\vite.cmd" call npm run build
:finish
pause
