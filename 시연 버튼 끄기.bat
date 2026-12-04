@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 시연 버튼 끄기
node scripts\live-setup.js off
echo.
pause
