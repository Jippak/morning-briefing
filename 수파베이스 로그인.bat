@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 수파베이스 로그인
echo 브라우저가 열리면 수파베이스에 로그인하고 허용해 주세요. 처음에는 준비에 1분쯤 걸려요.
echo.
call npx -y supabase@latest login
echo.
pause
