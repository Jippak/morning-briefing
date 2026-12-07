@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 카카오톡 연결을 다시 합니다. 곧 뜨는 주소로 로그인하고 "동의"를 눌러 주세요.
echo.
call npm run kakao-login
if errorlevel 1 goto fail
call npm run cloud-push
echo.
echo 끝났어요. Claude에게 "카카오 다시 로그인했어"라고 알려 주세요.
pause
exit /b
:fail
echo 로그인이 끝나지 않았어요. 이 창의 글을 Claude에게 보여 주세요.
pause
