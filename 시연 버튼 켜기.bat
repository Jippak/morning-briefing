@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 시연 버튼 켜기
echo GitHub에서 만든 토큰(github_pat_...)을 복사해 둔 상태에서 진행해요.
node scripts\live-setup.js
echo.
pause
