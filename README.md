# 아침 브리핑 에이전트: AI 모델 소식과 맞춤 지원 정책

매일 아침 두 가지 소식을 대신 찾아 정리해 웹 페이지에 올리고, 디스코드로 알려 주는 AI 에이전트다.

- 웹 사이트: https://jippak.github.io/morning-briefing/now.html
- 소스 코드: https://github.com/Jippak/morning-briefing

## 무엇을 하나

1. **AI 모델 브리핑** (`docs/날짜/ai.html`)
   - 가장 최근에 나온 모델, 가성비 좋은 모델, 가장 좋은 모델을 첫 화면에 보여 준다.
   - "무슨 일에 어떤 AI를 쓸까": 일상 질문, 글쓰기, 요약·번역, 이미지 생성, 공부, 자료 조사, 코딩 가운데 하나를 누르면 쓸 모델과 이유가 나온다. 모델은 매일 아침 Claude가 그날의 표를 보고 고른다.
   - 주요 모델의 가격(달러와 원화)과 성능 점수 표.
2. **맞춤 지원 정책 브리핑** (`docs/날짜/policy.html`)
   - 정부24(보조금24) 정책을 조건표로 먼저 거르고, Claude가 내 조건과 하나씩 비교해 "해당 / 확인 필요 / 해당 안 됨"으로 나눈다.
   - 카드마다 "확인할 것" 한 줄이 붙는다.
3. **지원금 찾기** (`docs/find.html`)
   - 누구나 사는 곳, 나이, 결혼, 자녀, 하는 일을 고르면 맞는 지원금이 바로 걸러진다. 고른 조건은 방문자 기기에만 저장된다.
4. **브리핑 메신저와 디스코드 로그인**
   - 디스코드 계정으로 로그인한 뒤 "지금 소식 받기"를 누르면 그 순간의 AI 소식이 메신저와 디스코드 채널로 온다.
5. **알림**
   - 매일 아침 디스코드 채널에 요약과 링크가 간다. 주인은 카카오톡 "나에게 보내기"로도 받을 수 있다(선택).

## 어떻게 돌아가나

서버가 따로 없다.

- 예약 실행: GitHub Actions (`.github/workflows/briefing.yml`, 매일 아침)
- 웹 페이지: GitHub Pages (`docs` 폴더)
- AI: Claude Code 구독을 명령줄(`claude -p`)로 부른다. 유료 API 키를 쓰지 않는다.
- 로그인과 실시간 요청: Supabase (디스코드 로그인, 요청 기록 표, Edge Function)
- 실시간 "지금 소식 받기": 브라우저 → Supabase 함수(로그인·횟수 확인) → GitHub Actions(`refresh.yml`) → Claude 요약 → Supabase 표 → 브라우저

## 폴더 안내

| 위치 | 내용 |
| --- | --- |
| `src/run.js` | 아침 브리핑 전체 흐름(자료 모으기 → AI 판단 → 페이지 만들기 → 알림) |
| `src/sources/` | 자료 출처(모델 목록, 회사 소식, 성능 점수, 환율, 정책, 지역 게시판) |
| `src/judge.js` | Claude가 정책을 내 조건과 비교해 판정 |
| `src/recommend.js`, `src/ask-section.js` | 일마다 쓸 모델 고르기와 그 화면 |
| `src/pages.js`, `src/policy-page.js` | AI 모델 페이지, 지원 정책 페이지 |
| `src/finder.js`, `src/finder-client.js` | 지원금 찾기 페이지와 방문자 쪽에서 거르는 코드 |
| `src/messenger.js` | 브리핑 메신저, 위쪽 메뉴의 로그인 |
| `src/discord.js`, `src/kakao.js` | 알림 보내기 |
| `scripts/refresh-live.js` | "지금 소식 받기"가 GitHub에서 실행하는 코드 |
| `scripts/state.js` | GitHub에서 쓰는 상태 값을 암호화해 보관 |
| `supabase/` | 요청 기록 표(행 단위 보안)와 Edge Function |
| `tests/` | 자동 검사 42개 |
| `docs/` | 만들어진 웹 페이지(제출 시점의 결과물) |
| `*.bat` | 설정을 도와주는 더블클릭용 파일 |

## 바로 시험하기 (키 없이)

Node.js 20 이상만 있으면 된다. 따로 설치할 패키지는 없다.

```
npm run demo
```

- 알림을 보내지 않고 `outbox` 폴더에 메시지를 글로 남긴다.
- 정책은 [예시] 가짜 자료를 쓰고, AI 대신 규칙으로 정리한다.
- 결과 페이지가 `docs\날짜\ai.html`, `docs\날짜\policy.html`에 생긴다.

자동 검사는 이렇게 돌린다.

```
node --test tests/
```

## 실제로 켜기

1. `.env.example`을 복사해 `.env`로 바꾸고 값을 넣는다(디스코드 웹후크 주소, 공공데이터포털 키, 성능 점수 키, GitHub Pages 주소 등). AI는 이 PC에 로그인된 Claude Code 구독을 쓴다.
2. `profile.example.json`을 복사해 `profile.json`으로 바꾸고 내 조건을 적는다.
3. `노트북 없이 돌리기 준비.bat`을 더블클릭하면 GitHub 로그인, 키 옮기기, Claude 토큰 넣기를 차례로 한다. 키는 저장소의 Secrets에 들어가고 코드나 기록에는 남지 않는다.
4. GitHub 저장소의 Actions 탭에서 `test`로 한 번 돌려 본다(알림은 보내지 않는다).

`.env`, `profile.json`, `data` 폴더는 GitHub와 압축 파일에 들어가지 않는다.

## 자료 출처

- 모델 목록·가격: OpenRouter 공개 모델 목록
- 성능 점수: Artificial Analysis(종합), Epoch AI(추론·코딩·지식), 회사 발표 점수(표시를 붙임)
- 공식 소식: OpenAI, Google, Google DeepMind RSS
- 환율: open.er-api.com
- 정책: 공공데이터포털 "대한민국 공공서비스(혜택) 정보"(보조금24)의 정책 목록과 지원 조건표, 구미시청·경상북도청 고시공고 게시판
