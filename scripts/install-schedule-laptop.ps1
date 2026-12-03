# 노트북 전용: 매일 9시 + 노트북을 켜고 로그인할 때 브리핑 실행기를 부른다.
# 공용 PC에서는 실행하지 않는다. 실행기는 9시 전이거나 오늘 이미 보냈으면 그냥 끝난다.
# 지우기: Unregister-ScheduledTask -TaskName "아침 브리핑" -Confirm:$false
$root = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute $node -Argument "src\run.js" -WorkingDirectory $root
$triggers = @(
  (New-ScheduledTaskTrigger -Daily -At 9:00am),
  (New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME)
)
# StartWhenAvailable: 9시에 꺼져 있었으면 켜진 뒤 바로 실행 (잠든 노트북을 깨우지는 않음)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 20)
Register-ScheduledTask -TaskName "아침 브리핑" -Action $action -Trigger $triggers -Settings $settings -Description "AI 모델·지원 정책 아침 브리핑" -Force
Write-Host "등록 완료: 매일 9시와 로그인할 때 실행돼요."
