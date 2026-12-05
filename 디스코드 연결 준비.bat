@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 디스코드 연결 준비
node scripts\connect-setup.js
echo.
pause
