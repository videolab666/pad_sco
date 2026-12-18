@echo off
chcp 65001 >nul
REM Остановка Padel Venue Gateway (MediaMTX)
tasklist /FI "IMAGENAME eq mediamtx.exe" 2>nul | find /I "mediamtx.exe" >nul
if %errorlevel%==0 (
  taskkill /IM mediamtx.exe /F
  echo [stop-gateway] MediaMTX остановлен.
) else (
  echo [stop-gateway] MediaMTX не запущен.
)
ping -n 3 127.0.0.1 >nul
