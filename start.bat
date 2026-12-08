@echo off
setlocal
cd /d "%~dp0"

set "PY="
where python >nul 2>nul
if not errorlevel 1 set "PY=python"

if not defined PY (
  where py >nul 2>nul
  if not errorlevel 1 set "PY=py"
)

if not defined PY (
  echo Python was not found.
  echo Install Python, or run: npx serve .
  pause
  exit /b 1
)

echo Serving Chess Helper at http://localhost:8080
start "Chess Helper server" cmd /c "%PY% -m http.server 8080 --bind 127.0.0.1"
timeout /t 1 /nobreak >nul
start "" "http://localhost:8080"
