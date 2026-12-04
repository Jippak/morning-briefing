@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Claude 토큰 넣기
echo [1/2] 브라우저가 열려요. Claude에 로그인하면 이 창에 긴 토큰(sk-ant-oat...)이 나와요.
echo.
call claude setup-token
echo.
echo [2/2] 위에 나온 토큰을 복사해서 아래에 붙여 넣고 Enter 를 눌러 주세요. 붙여 넣은 글자는 보이지 않아요.
"C:\Program Files\GitHub CLI\gh.exe" secret set CLAUDE_CODE_OAUTH_TOKEN -R Jippak/morning-briefing
echo.
pause
