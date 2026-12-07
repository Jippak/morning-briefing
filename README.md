# 아침 브리핑 에이전트 (MVP)

매일 오전 9시에 두 가지 브리핑을 만들어 웹 페이지에 올리고, 디스코드 서버 채널로 알린다. 주인은 덤으로 카카오톡 "나에게 보내기"로도 받을 수 있다(`카카오 다시 로그인.bat`으로 한 번 연결했을 때만. 연결이 없거나 막혀도 브리핑은 그대로 나간다).

1. **AI 모델 브리핑**: 새로 나온 대화형 AI 모델의 가격(달러 + 원화)과 성능 점수를 표로 정리한다. Claude, GPT, Gemini를 맨 앞에 둔다.
2. **지원 정책 브리핑**: 전국, 경상북도, 구미시 정책 가운데 내 조건에 맞는 것을 모은다. 마감이 지난 공고는 빼고, 마감 3일 전에는 다시 알린다.

디스코드에는 세 줄 요약과 링크만 간다. 전체 표는 GitHub Pages(`docs` 폴더)에서 본다. 지난 브리핑은 날짜별 목록에 모두 남는다.

## 바로 시험하기 (키 없이)

```
npm run demo
```

이렇게 돌리면 다음처럼 동작한다.
- 디스코드로 보내는 대신 `outbox` 폴더에 메시지를 글로 남긴다.
- 정책은 [예시] 가짜 자료를 쓴다.
- 결과 페이지는 `docs\날짜\ai.html`, `docs\날짜\policy.html`에 생긴다.

## 노트북에서 실제로 켜기

1. `.env.example`을 복사해 `.env`로 바꾸고 아래 값을 넣는다.
   - `AI=claude` (이 PC에 Claude Code가 구독으로 로그인되어 있어야 한다. 따로 넣을 키는 없다)
   - AI 모델은 기본이 Opus 5.5다. `모델 바꾸기.bat`을 더블클릭하면 Opus, Sonnet, Haiku 가운데 고를 수 있다.
   - 디스코드 채널 웹후크 주소 (`DISCORD_WEBHOOK_URL`)
   - 공공데이터포털 키
   - GitHub Pages 주소
2. `profile.example.json`을 복사해 `profile.json`으로 바꾸고 내 조건을 적는다.
3. 디스코드 서버의 채널 설정에서 웹후크를 만들고 그 주소를 `.env`에 넣는다. 누구나 쓰는 "지원금 찾기"(`docs/find.html`)와 메신저는 로그인 없이 또는 디스코드 로그인만으로 쓴다.
4. GitHub 저장소를 연결하고 Pages를 `docs` 폴더로 켠 뒤, `.env`의 `PUBLISH`를 `1`로 바꾼다.
5. PowerShell에서 `scripts\install-schedule-laptop.ps1`을 실행한다. 매일 9시와 노트북에 로그인할 때 실행되도록 등록된다.

`.env`, `profile.json`, `data` 폴더는 GitHub와 zip에 들어가지 않는다.

## 출처

- 모델 목록·가격: OpenRouter 공개 모델 목록 (키 필요 없음)
- 공식 소식: OpenAI, Google, Google DeepMind RSS. Anthropic은 RSS가 없어서 모델 목록으로 대신 잡는다.
- 환율: open.er-api.com (키 필요 없음)
- 성능 점수: Artificial Analysis (무료 키, 아직 연결 전)
- 정책: 공공데이터포털 보조금24 (키 필요), 구미시청·경상북도청 고시공고 게시판 (최근 14일, 사람이 신청하는 공고만 골라 "원문 확인 필요"로 표시)

## 노트북 없이 돌리기 (GitHub Actions)

노트북을 꺼 두어도 GitHub가 매일 아침 브리핑을 만들게 할 수 있다.

1. `노트북 없이 돌리기 준비.bat`을 더블클릭한다. GitHub 로그인, 키 옮기기, Claude 토큰 넣기를 차례로 한다.
   - 키는 저장소의 Secrets(비밀 칸)에 들어가고, 코드나 기록에는 남지 않는다.
   - 보낸 기록, 내 조건(`profile.json`)은 암호로 잠근 `state.enc` 한 파일로 `state` 가지에 올라간다. 암호(`STATE_KEY`)는 `.env`와 Secrets에만 있다.
2. GitHub 저장소의 Actions 탭에서 `morning-briefing`을 골라 `test`로 한 번 돌려 본다. 알림은 보내지 않는다.
3. 잘 되면 `.github/workflows/briefing.yml`의 `schedule` 두 줄을 켜고, 노트북의 `아침 브리핑 켜기.bat` 창은 닫는다. 둘 다 켜 두면 알림이 두 번 간다.

AI는 Claude 구독으로 만든 토큰(`claude setup-token`)을 쓴다. 토큰은 1년쯤 뒤에 끝나므로 그때 `Claude 토큰 넣기.bat`을 다시 돌린다.
내 조건을 바꾼 뒤에는 `npm run cloud-push`로 보관함을 다시 올린다.
