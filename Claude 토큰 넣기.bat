@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Claude 토큰 넣기
echo [1/2] 브라우저가 열려요. Claude에 로그인하고 허용을 누르면, 이 창에 긴 토큰(sk-ant-oat...)이 나와요.
echo.
call claude setup-token
echo.
echo [2/2] 토큰을 복사하면 제가 읽어서 넣어요. 붙여 넣을 필요는 없어요.
node scripts\set-claude-token.js
echo.
pause
