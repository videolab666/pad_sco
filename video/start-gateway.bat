@echo off
chcp 65001 >nul
cd /d "%~dp0"

REM ── Padel Venue Gateway: приём видео с телефона (MediaMTX) ──
REM Запуск: двойной клик. Остановка: закрыть окно или stop-gateway.bat

REM Не плодим второй экземпляр
tasklist /FI "IMAGENAME eq mediamtx.exe" 2>nul | findstr /I "mediamtx.exe" >nul
if %errorlevel%==0 (
  echo [start-gateway] MediaMTX уже запущен — второй экземпляр не нужен.
  echo Остановить: video\stop-gateway.bat
  ping -n 6 127.0.0.1 >nul
  exit /b 0
)

if not exist mediamtx.exe (
  echo [start-gateway] ОШИБКА: mediamtx.exe не найден в %~dp0
  echo.
  echo Положите mediamtx.exe v1.20.0 рядом с этим батником:
  echo   - скопировать с основного ПК, ИЛИ
  echo   - скачать архив mediamtx_v1.20.0_windows_amd64.zip отсюда:
  echo     https://github.com/bluenviron/mediamtx/releases/tag/v1.20.0
  echo     и достать из него mediamtx.exe
  pause
  exit /b 1
)

echo ==============================================================
echo  Padel Venue Gateway — MediaMTX v1.20
echo  Приём видео с телефона:  SRT-порт 8890
echo  Просмотр:  http://localhost:8888/court-КОД/index.m3u8
echo  API:       http://localhost:9997
echo ==============================================================
echo IP этого ноутбука — указать в приложении телефона как Gateway:
ipconfig | findstr /R /C:"IPv4"
echo.
echo Телефон должен видеть этот IP. Проверка с телефона в браузере:
echo   http://IP-НОУТБУКА:9997/v3/paths/list
echo.
echo Окно НЕ закрывать — оно держит шлюз. Остановка: Ctrl+C или крестик.
echo --------------------------------------------------------------
mediamtx.exe mediamtx.yml
echo.
echo [start-gateway] Шлюз остановлен. Код выхода: %errorlevel%
pause
