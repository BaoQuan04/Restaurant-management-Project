@echo off
title Viet Green Restaurant

echo ============================================
echo   Viet Green Restaurant - Dev Server
echo ============================================
echo.

:: Kiem tra thu muc backend
if not exist "%~dp0restaurant\pom.xml" (
    echo [ERROR] Khong tim thay restaurant\pom.xml
    pause
    exit /b 1
)

:: Kiem tra thu muc frontend
if not exist "%~dp0test_anti\package.json" (
    echo [ERROR] Khong tim thay test_anti\package.json
    pause
    exit /b 1
)

echo [BE] Khoi dong Spring Boot...
start "Backend :8080" cmd /k "cd /d %~dp0restaurant && mvnw.cmd spring-boot:run"

:: Doi toi da 90 giay de BE lang nghe port 8080 truoc khi khoi dong FE.
:: Spring Boot co the mat hon 5 giay neu can ket noi database/compile lai.
echo [BE] Dang doi http://localhost:8080 ...
set /a BE_WAIT=0
:wait_backend
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 http://localhost:8080/products; if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>nul
if %ERRORLEVEL% EQU 0 goto backend_ready

set /a BE_WAIT+=2
if %BE_WAIT% GEQ 90 (
    echo [WARN] BE chua san sang sau 90 giay. Van khoi dong FE, nhung proxy co the bao ECONNREFUSED.
    goto start_frontend
)
timeout /t 2 /nobreak >nul
goto wait_backend

:backend_ready
echo [BE] San sang.

:start_frontend
echo [FE] Khoi dong Vite dev server...
start "Frontend :5173" cmd /k "cd /d %~dp0test_anti && npm run dev"

echo.
echo ============================================
echo   BE : http://localhost:8080
echo   FE : http://localhost:5173
echo ============================================
echo.
echo Dong cua so nay khong dung cac server.
echo De dung: dong cua so "Backend" va "Frontend".
