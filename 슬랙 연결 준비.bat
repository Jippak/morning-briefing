@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 슬랙 연결 준비
node scripts\connect-setup.js
echo.
pause
