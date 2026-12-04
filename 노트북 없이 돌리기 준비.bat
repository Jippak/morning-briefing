@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 노트북 없이 돌리기 준비
echo [1/3] GitHub 로그인: 브라우저가 열리면 화면에 나온 코드를 넣고 허용해 주세요.
echo.
"C:\Program Files\GitHub CLI\gh.exe" auth login --hostname github.com --git-protocol https --web --scopes workflow
if errorlevel 1 goto fail
echo.
echo [2/3] 키를 GitHub 비밀 칸으로 옮기고, 기록을 잠가서 올려요.
echo.
node scripts\cloud-setup.js
if errorlevel 1 goto fail
echo.
echo [3/3] Claude 토큰을 만들어 넣어요.
echo.
call "Claude 토큰 넣기.bat"
goto end
:fail
echo.
echo 중간에 멈췄어요. 이 창의 글을 Claude에게 보여 주세요.
pause
:end
