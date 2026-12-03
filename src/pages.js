// 웹 페이지 만들기 (GitHub Pages 에 올라갈 docs 폴더)
// 디자인 3차 (2026-12-03, 사용자: "날것 느낌 말고 전문적이고 고급스럽게")
// 참고한 원칙(로고·그림은 가져오지 않음):
//  - LMArena: 제목은 명조(세리프) 큰 글씨, 결과는 세로 가는 선으로 나눈 "1위 세 칸" 패널, 회사 기호가 붙은 촘촘한 순위표
//  - Anthropic 소식: 따뜻한 미색 바탕, 가는 가로선으로만 구역을 나눔, 날짜·분류는 흐린 작은 글씨
//  - Epoch AI: 넓은 여백, 제목 아래 짧은 설명 한 단락
//  - Artificial Analysis: 표 위에 한 줄 결론 / KRDS: 글자 크게 버튼, 큰 본문, 채운 버튼
//  - 회사 기호·색은 하단 상태 줄(Herdr)과 같은 생각(사용자 제안)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, esc } from './util.js';
import { SKY_SCRIPT } from './sky.js';

export const DOCS = path.join(ROOT, 'docs');

const CSS = `
@import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css");
@import url("https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;600;700&display=swap");
:root{
  --bg:#F7F6F2;--paper:#FFFFFF;--ink:#16161A;--sub:#6B6A66;--faint:#9A9893;--line:#E4E2DC;--line2:#EEECE7;
  --accent:#1E5A4C;--due:#B4441C;--due-soft:#F8E8E0;
  --serif:"Noto Serif KR","Nanum Myeongjo",Georgia,serif;
  --sans:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:#090C1C;color:var(--ink);font:16px/1.65 var(--sans);word-break:keep-all;-webkit-font-smoothing:antialiased}
html.big body{font-size:19px}
a{color:inherit;text-decoration-color:var(--line);text-underline-offset:4px}
a:hover{text-decoration-color:currentColor}
a:focus-visible,button:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}
.wrap{max-width:1160px;margin:0 auto;padding:0 28px}

/* 머리 띠 */
#sky{position:fixed;inset:0;z-index:-1;display:block}
.bar-top{position:sticky;top:0;z-index:5;background:rgba(14,16,34,.38);-webkit-backdrop-filter:saturate(160%) blur(18px);backdrop-filter:saturate(160%) blur(18px);border-bottom:1px solid rgba(255,255,255,.12);color:#F4EEDF}
.bar-top .wrap{display:flex;align-items:center;justify-content:space-between;gap:16px;height:60px}
.brand{font-family:var(--serif);font-weight:700;font-size:1.15rem;letter-spacing:-.01em;text-decoration:none}
.nav{display:flex;gap:4px;align-items:center;font-size:.9rem}
.nav a{text-decoration:none;padding:6px 12px;border-radius:99px;color:rgba(244,238,223,.72)}
.nav a:hover{color:#fff}
.nav a.on{background:rgba(255,255,255,.14);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}
.size{border:0;background:none;color:rgba(244,238,223,.72);font:inherit;font-size:.9rem;padding:6px 10px;cursor:pointer}

/* 첫 화면 */
.hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:64px;min-height:calc(92vh - 60px);padding:72px 0 64px;align-items:end;color:#F7F1E3}
.kicker{font-size:.85rem;color:rgba(247,241,227,.7);margin:0 0 18px;letter-spacing:.02em}
.kicker b{color:#E8CF98;font-weight:600}
h1{font-family:var(--serif);font-weight:600;font-size:clamp(2.3rem,6vw,4.6rem);text-shadow:0 2px 30px rgba(0,0,0,.35);line-height:1.18;letter-spacing:-.025em;margin:0}
.hero p.desc{color:rgba(247,241,227,.78);margin:18px 0 0;max-width:46ch}
.brief{margin:0;padding:0;list-style:none;border-top:1px solid rgba(232,207,152,.7)}
.brief li{display:flex;gap:14px;padding:15px 2px;border-bottom:1px solid rgba(255,255,255,.16);font-size:1rem}
.brief li span{color:#E8CF98;font-variant-numeric:tabular-nums;font-size:.85rem;padding-top:2px;min-width:1.4em}
.brief-title{font-size:.8rem;color:rgba(247,241,227,.7);margin:0 0 10px;letter-spacing:.02em}

/* 패널 */
.panel{background:rgba(255,255,255,.93);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);box-shadow:0 30px 80px -30px rgba(8,10,30,.45);border:1px solid rgba(255,255,255,.55);border-radius:18px;margin:0 0 28px;overflow:hidden}
.panel-head{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:26px 30px 16px;flex-wrap:wrap}
.panel-head h2{font-family:var(--serif);font-weight:600;font-size:1.45rem;letter-spacing:-.015em;margin:0}
.panel-head p{color:var(--sub);font-size:.88rem;margin:0;max-width:60ch}
.trio{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:4px 0 24px}
.trio>div{padding:8px 30px;border-left:1px solid var(--line)}
.trio>div:first-child{border-left:0}
.trio dt{font-size:.8rem;color:var(--sub);margin:0 0 8px}
.trio dd{margin:0}
.trio .name{font-family:var(--serif);font-weight:600;font-size:1.45rem;line-height:1.3;letter-spacing:-.015em;display:flex;align-items:baseline;gap:4px}
.trio .sub{color:var(--sub);font-size:.88rem;margin-top:6px}

/* 표 */
.scroll{overflow-x:auto;-webkit-overflow-scrolling:touch;border-top:1px solid var(--line)}
table{border-collapse:separate;border-spacing:0;width:100%;min-width:900px;font-size:.92rem}
th,td{padding:12px 16px;text-align:left;white-space:nowrap;vertical-align:middle;border-bottom:1px solid var(--line2)}
tbody tr:last-child td{border-bottom:0}
th{font-weight:500;color:var(--faint);font-size:.78rem;padding-top:14px;padding-bottom:10px;background:var(--paper)}
th:first-child,td:first-child{position:sticky;left:0;background:var(--paper);z-index:1;padding-left:30px}
td:first-child{font-weight:600}
td:last-child,th:last-child{padding-right:30px}
tbody tr:hover td{background:#FBFAF7}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
td.co{color:var(--sub)}
.won{display:block;color:var(--faint);font-size:.76rem;margin-top:1px}
tr.group td{padding-top:20px;padding-bottom:8px;font-size:.82rem;font-weight:600;color:var(--sub);border-bottom:1px solid var(--line);background:var(--paper)!important}
.bar{width:140px}
.bar span{display:block;height:6px;border-radius:3px}
.bar small{color:var(--faint);font-size:.78rem}

/* 회사 기호와 색 */
.mk{display:inline-block;width:1.3em;text-align:center;font-weight:700;margin-right:6px;font-family:"Segoe UI Symbol","Apple Symbols","Noto Sans Symbols 2",sans-serif;font-style:normal}
.mk-anthropic{color:#D97757}.mk-openai{color:#1A1A1A}.mk-meta{color:#0866FF}.mk-xai{color:#1A1A1A}.mk-mistral{color:#FA520F}.mk-deepseek{color:#4D6BFE}
.mk-google{background:linear-gradient(90deg,#4796E3,#9B72CB,#D96570);-webkit-background-clip:text;background-clip:text;color:transparent}
.b-anthropic{background:#D97757}.b-openai{background:#10A37F}.b-google{background:linear-gradient(90deg,#4796E3,#9B72CB,#D96570)}
.b-meta{background:#0866FF}.b-xai{background:#5A5A5A}.b-mistral{background:#FA520F}.b-deepseek{background:#4D6BFE}.b-etc{background:var(--accent)}

/* 목록 */
.rows{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
.rows li{display:grid;grid-template-columns:120px minmax(0,1fr) auto;gap:24px;align-items:start;padding:20px 30px;border-bottom:1px solid var(--line2)}
.rows li:last-child{border-bottom:0}
.when{font-size:.82rem;color:var(--sub);line-height:1.4;font-variant-numeric:tabular-nums}
.when b{display:block;font-family:var(--serif);font-size:1.55rem;font-weight:600;color:var(--ink);letter-spacing:-.02em;margin-bottom:2px}
.when.due b{color:var(--due)}
.what h3{font-size:1.05rem;font-weight:600;margin:0 0 4px;letter-spacing:-.01em}
.what p{margin:0;color:var(--sub);font-size:.9rem}
.flag{display:inline-block;font-size:.72rem;font-weight:600;padding:2px 8px;border-radius:99px;margin-left:8px;vertical-align:3px;background:var(--due-soft);color:var(--due)}
.go{display:inline-block;white-space:nowrap;padding:9px 16px;border-radius:99px;background:var(--ink);color:#fff;text-decoration:none;font-weight:600;font-size:.85rem}
.go:hover{background:#000}
.empty{padding:22px 30px 26px;margin:0;color:var(--sub);border-top:1px solid var(--line)}

/* 마감 띠 */
.strip{padding:10px 30px 26px}
.track{position:relative;height:46px;margin:0 8px}
.track::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2px;background:var(--line);border-radius:1px}
.track .zone{position:absolute;left:0;top:0;bottom:0;width:10%;background:var(--due-soft);border-radius:8px 8px 0 0}
.track i{position:absolute;bottom:-6px;width:14px;height:14px;border-radius:50%;background:var(--ink);border:3px solid var(--paper);transform:translateX(-50%);z-index:1;box-shadow:0 0 0 1px var(--line)}
.track i.due{background:var(--due)}
.scale{position:relative;height:1.4em;color:var(--faint);font-size:.78rem;margin:14px 8px 0;font-variant-numeric:tabular-nums}
.scale span{position:absolute;transform:translateX(-50%);white-space:nowrap}.scale span:first-child{transform:none}.scale span:last-child{transform:translateX(-100%)}

.demo{-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);background:rgba(255,247,224,.94);border:1px solid #EED9A0;border-radius:12px;padding:12px 18px;margin:0 0 28px;font-size:.9rem;color:#6B5200}
footer{margin-top:20px;padding:22px 0 80px;color:rgba(40,34,26,.62);font-size:.82rem;line-height:1.7}

@media (max-width:820px){
  .wrap{padding:0 16px}
  .hero{grid-template-columns:1fr;gap:32px;padding:40px 0 40px;min-height:calc(100vh - 60px)}
  .trio{grid-template-columns:1fr;padding:0 0 8px}
  .trio>div{border-left:0;border-top:1px solid var(--line2);padding:16px 20px}
  .trio>div:first-child{border-top:0}
  .panel-head{padding:20px 20px 12px}
  th:first-child,td:first-child{padding-left:20px}
  .rows li{grid-template-columns:84px minmax(0,1fr);gap:14px;padding:18px 20px}
  .rows li .act{grid-column:2}
  .strip{padding:6px 20px 22px}
  .empty{padding:18px 20px 22px}
  .nav a{padding:6px 8px}
  .bar{width:90px}
}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
`;

const SIZE_BTN = `<button class="size" type="button" onclick="var h=document.documentElement;h.classList.toggle('big');this.textContent=h.classList.contains('big')?'글자 작게':'글자 크게'">글자 크게</button>`;

function layout({ title, page, body, depth = 1 }) {
  const up = depth ? '../' : '';
  const here = (p) => (p === page ? ' class="on"' : '');
  const today = depth ? '' : '';
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>${CSS}</style></head><body><canvas id="sky" aria-hidden="true"></canvas>
<div class="bar-top"><div class="wrap"><a class="brand" href="${up}index.html">아침 브리핑</a>
<nav class="nav" aria-label="브리핑 종류">${depth ? `<a href="ai.html"${here('ai')}>AI 모델</a><a href="policy.html"${here('policy')}>지원 정책</a>` : ''}<a href="${up}index.html"${here('index')}>지난 브리핑</a>${SIZE_BTN}</nav></div></div>
<main class="wrap">${today}${body}</main><script>${SKY_SCRIPT}</script></body></html>`;
}

// 회사 표식: 하단 상태 줄(Herdr)과 같은 생각. 실제 로고 그림 대신 비슷한 느낌의 글자 기호 + 회사 색.
const BRAND = {
  Anthropic: ['anthropic', '✻'], OpenAI: ['openai', '❂'], Google: ['google', '✦'],
  Meta: ['meta', '∞'], xAI: ['xai', '✕'], Mistral: ['mistral', '■'], DeepSeek: ['deepseek', '◆'],
};
const slug = (c) => BRAND[c]?.[0] || 'etc';
export const mark = (c) => `<span class="mk mk-${slug(c)}" aria-hidden="true">${BRAND[c]?.[1] || '•'}</span>`;

const usd = (v) => (v === 0 ? '무료' : `$${v < 1 ? v.toFixed(3) : v.toFixed(2)}`);
const wonText = (v, rate) => (rate && v ? `약 ${Math.round(v * rate).toLocaleString('ko-KR')}원` : '');
const won = (v, rate) => (rate && v ? `<span class="won">${wonText(v, rate)}</span>` : '');
const score = (s) => (s == null ? '–' : Number(s).toFixed(1));
const md = (iso) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;

function hero({ kicker, headline, desc, briefTitle, lines }) {
  return `<section class="hero"><div><p class="kicker">${kicker}</p><h1>${esc(headline)}</h1>${desc ? `<p class="desc">${esc(desc)}</p>` : ''}</div>
<div><p class="brief-title">${esc(briefTitle)}</p><ol class="brief">${lines.map((l, i) => `<li><span>${i + 1}</span><div>${l}</div></li>`).join('')}</ol></div></section>`;
}

function panel(title, note, inner, extra = '') {
  return `<section class="panel"${extra}><div class="panel-head"><h2>${esc(title)}</h2>${note ? `<p>${note}</p>` : ''}</div>${inner}</section>`;
}

// 출력 가격 막대: 값 차이가 수천 배라 로그 눈금으로 그린다
function priceBar(v, max, company) {
  if (!v) return '<td class="bar"><small>무료</small></td>';
  const lo = Math.log10(0.01);
  const pct = Math.max(4, Math.min(100, ((Math.log10(v) - lo) / (Math.log10(max) - lo)) * 100));
  return `<td class="bar" aria-label="출력 가격 상대 크기"><span class="b-${slug(company)}" style="width:${pct.toFixed(0)}%"></span></td>`;
}

function modelTable(models, rate, scores, { grouped = false } = {}) {
  const max = Math.max(...models.map((m) => m.outputUsd), 1);
  let last = '';
  const rows = models
    .map((m) => {
      const s = scores?.[m.name.toLowerCase()] || {};
      const group = grouped && m.company !== last ? `<tr class="group"><td colspan="10">${mark(m.company)}${esc(m.company)}</td></tr>` : '';
      last = m.company;
      return `${group}<tr><td>${mark(m.company)}${esc(m.name)}</td><td class="co">${esc(m.company)}</td><td class="num">${m.released.slice(5).replace('-', '.')}</td>
<td class="num">${usd(m.inputUsd)}${won(m.inputUsd, rate)}</td><td class="num">${usd(m.outputUsd)}${won(m.outputUsd, rate)}</td>${priceBar(m.outputUsd, max, m.company)}
<td class="num">${score(s.overall)}</td><td class="num">${score(s.reasoning)}</td><td class="num">${score(s.coding)}</td><td class="num">${score(s.knowledge)}</td></tr>`;
    })
    .join('');
  return `<div class="scroll"><table><thead><tr><th>모델</th><th>회사</th><th class="num">등록일</th><th class="num">입력 가격</th><th class="num">출력 가격</th><th>출력 가격 비교</th><th class="num">종합</th><th class="num">추론</th><th class="num">코딩</th><th class="num">지식</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function trio(items) {
  return `<dl class="trio">${items
    .filter(Boolean)
    .map((x) => `<div><dt>${esc(x.label)}</dt><dd><div class="name">${mark(x.company)}<span>${esc(x.name)}</span></div><div class="sub">${x.sub}</div></dd></div>`)
    .join('')}</dl>`;
}

export function renderAi(day, d) {
  const pool = d.newModels.length ? d.newModels : d.mainModels;
  const paid = pool.filter((m) => m.outputUsd > 0);
  const cheap = [...paid].sort((a, b) => a.outputUsd - b.outputUsd)[0];
  const dear = [...paid].sort((a, b) => b.outputUsd - a.outputUsd)[0];
  const newest = [...pool].sort((a, b) => b.created - a.created)[0];
  const word = d.newModels.length ? '새 모델' : '주요 모델';
  const price = (m) => `출력 100만 토큰 ${usd(m.outputUsd)}${d.rate ? `, ${wonText(m.outputUsd, d.rate)}` : ''}`;
  const pick = (label, m, sub) => m && { label, company: m.company, name: m.name, sub: sub(m) };
  const latest = (c) => d.mainModels.find((m) => m.company === c);

  const headline = d.newModels.length ? `새 모델 ${d.newModels.length}개가 나왔어요` : '오늘은 새 모델이 없어요';
  const lines = d.lines.split('\n').map((l) => esc(l.replace(/^•\s*/, ''))).filter(Boolean);
  const body = `
${hero({ kicker: `<b>AI 모델 브리핑</b>&emsp;${esc(day.label)}`, headline, desc: d.firstRun ? '첫 실행이라 최근 30일 동안 등록된 모델을 모았어요. 다음 날부터는 하루 사이에 나온 모델만 보여 줘요.' : '어제 브리핑 이후 새로 등록된 대화형 AI 모델과 가격을 정리했어요.', briefTitle: '오늘의 요약', lines })}
${panel('오늘의 결론', `${word} 가운데 고른 세 모델이에요.`, trio([pick(`가장 싼 ${word}`, cheap, price), pick(`가장 비싼 ${word}`, dear, price), pick('가장 최근 등록', newest, (m) => `${md(m.released)} 등록`)]))}
${panel('3사 최신 모델', 'Claude, GPT, Gemini의 가장 최근 모델이에요.', trio(['Anthropic', 'OpenAI', 'Google'].map((c) => pick(c, latest(c), (m) => `${md(m.released)} 등록, ${price(m)}`))))}
${panel('새 모델', '가격은 100만 토큰 기준이고, 원화는 오늘 환율로 바꾼 값이에요.', d.newModels.length ? modelTable(d.newModels, d.rate, d.scores) : '<p class="empty">어제 이후 새로 등록된 모델이 없어요.</p>')}
${panel('주요 모델', 'Claude, GPT, Gemini는 최신 3개씩, 다른 회사는 최신 1개씩 보여 줘요.', modelTable(d.mainModels, d.rate, d.scores, { grouped: true }))}
${panel('가격이 바뀐 모델', '', d.priceChanges.length
    ? `<ul class="rows">${d.priceChanges.map((c) => `<li><div class="when"><b>변동</b></div><div class="what"><h3>${esc(c.name)}</h3><p>입력 ${usd(c.before[0])}에서 ${usd(c.after[0])}로, 출력 ${usd(c.before[1])}에서 ${usd(c.after[1])}로 바뀌었어요.</p></div></li>`).join('')}</ul>`
    : '<p class="empty">어제와 가격이 같아요.</p>')}
${panel('개발사 공식 소식', '회사가 직접 발표한 성능 수치는 회사가 잰 값이에요.', d.news.length
    ? `<ul class="rows">${d.news.map((n) => `<li><div class="when"><b>${n.date.slice(5).replace('-', '.')}</b>${mark(n.source.startsWith('Google') ? 'Google' : n.source)}${esc(n.source)}</div><div class="what"><h3><a href="${esc(n.link)}">${esc(n.ko || n.title)}</a></h3></div></li>`).join('')}</ul>`
    : '<p class="empty">최근 이틀 동안 모델 관련 공식 소식이 없어요.</p>')}
<footer>출처: OpenRouter 모델 목록(가격, 등록일), OpenAI와 Google 공식 블로그 RSS, 환율 open.er-api.com(1달러 ${d.rate ? Math.round(d.rate).toLocaleString('ko-KR') + '원' : '불러오기 실패'}). ${d.scores ? '성능 점수: Artificial Analysis.' : '성능 점수는 연결 전이라 비워 두었어요.'}${d.problems.length ? `<br>오늘 불러오지 못한 출처: ${esc(d.problems.join(', '))}` : ''}</footer>`;
  return write(`${day.date}/ai.html`, layout({ title: `AI 모델 브리핑 ${day.date}`, page: 'ai', body }));
}

export function renderPolicy(day, d) {
  const when = (p) =>
    p.dLeft === null
      ? `<div class="when"><b>상시</b>언제든 신청</div>`
      : `<div class="when${p.dLeft <= 3 ? ' due' : ''}"><b>D-${p.dLeft}</b>${md(p.deadline)} 마감</div>`;
  const item = (p) => `<li>${when(p)}<div class="what"><h3>${esc(p.title)}${p.needCheck ? '<span class="flag">원문 확인 필요</span>' : ''}</h3>
<p>${esc(p.agency)}, 대상: ${esc(p.target)}</p><p>${esc(p.summary)}</p></div><div class="act"><a class="go" href="${esc(p.link)}">신청 안내</a></div></li>`;
  const list = (arr, empty) => (arr.length ? `<ul class="rows">${arr.map(item).join('')}</ul>` : `<p class="empty">${empty}</p>`);
  const dated = d.all.filter((p) => p.dLeft !== null && p.dLeft <= 30);
  const strip = `<div class="strip" role="img" aria-label="30일 안에 마감되는 정책 ${dated.length}건의 마감 위치"><div class="track"><div class="zone"></div>${dated
    .map((p) => `<i class="${p.dLeft <= 3 ? 'due' : ''}" style="left:${((p.dLeft / 30) * 100).toFixed(1)}%" title="${esc(p.title)} D-${p.dLeft}"></i>`)
    .join('')}</div><div class="scale">${[0, 3, 10, 20, 30].map((n) => `<span style="left:${(n / 30) * 100}%">${n ? n + '일' : '오늘'}</span>`).join('')}</div></div>`;
  const headline = d.soon.length ? `${d.soon.length}건이 곧 마감돼요` : d.fresh.length ? `새 정책 ${d.fresh.length}건이 올라왔어요` : '오늘은 새 정책이 없어요';
  const lines = [
    d.soon.length ? `3일 안에 마감되는 정책 ${d.soon.length}건` : '3일 안에 마감되는 정책 없음',
    d.fresh.length ? `새로 올라온 정책 ${d.fresh.length}건` : '새로 올라온 정책 없음',
    `지금 신청할 수 있는 내 조건 정책 ${d.all.length}건`,
  ].map(esc);
  const body = `
${hero({ kicker: `<b>지원 정책 브리핑</b>&emsp;${esc(day.label)}`, headline, desc: '전국, 경상북도, 구미시 정책 가운데 내 조건에 맞는 것만 모았어요. 마감이 지난 공고는 뺐어요.', briefTitle: '오늘의 요약', lines })}
${d.isDemo ? '<p class="demo">지금은 [예시] 가짜 자료로 도는 시험판이에요. 공공데이터포털 키를 넣으면 실제 정책으로 바뀌어요.</p>' : ''}
${panel('30일 안 마감', '점 하나가 정책 하나예요. 붉은 구역은 3일 안에 마감돼요.', strip)}
${panel('곧 마감', '', list(d.soon, '3일 안에 마감되는 정책이 없어요.'))}
${panel('새로 올라온 정책', '', list(d.fresh, '어제 이후 새로 올라온 정책이 없어요.'))}
${panel('지금 신청할 수 있는 정책', '', list(d.all, '조건에 맞는 정책이 없어요.'))}
<footer>"원문 확인 필요"는 기관 게시판 글에서 마감일을 읽어 온 정책이에요. 신청 전에 원문으로 한 번 더 확인해 주세요.${d.problems.length ? `<br>오늘 불러오지 못한 출처: ${esc(d.problems.join(', '))}` : ''}</footer>`;
  return write(`${day.date}/policy.html`, layout({ title: `지원 정책 브리핑 ${day.date}`, page: 'policy', body }));
}

// 날짜별 목록 (지난 브리핑 전부 남김)
export function renderIndex() {
  const days = fs
    .readdirSync(DOCS, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(e.name))
    .map((e) => e.name)
    .sort()
    .reverse();
  const latest = days[0];
  const body = `
${hero({ kicker: '<b>아침 브리핑</b>&emsp;매일 오전 9시', headline: '오늘 아침에 알아 둘 것', desc: '새로 나온 AI 모델의 가격과 성능, 그리고 내 조건에 맞는 지원 정책을 매일 정리해요.', briefTitle: '가장 최근 브리핑', lines: latest ? [`<a href="${latest}/ai.html">${md(latest)} AI 모델 브리핑</a>`, `<a href="${latest}/policy.html">${md(latest)} 지원 정책 브리핑</a>`] : ['아직 브리핑이 없어요'] })}
${panel(`지난 브리핑 ${days.length}일`, '', `<ul class="rows">${days
    .map((d) => `<li><div class="when"><b>${d.slice(5).replace('-', '.')}</b>${d.slice(0, 4)}년</div><div class="what"><h3><a href="${d}/ai.html">AI 모델 브리핑</a></h3><p><a href="${d}/policy.html">지원 정책 브리핑</a></p></div></li>`)
    .join('')}</ul>`)}
<footer>카카오톡으로는 매일 아침 요약 세 줄과 이 페이지 링크가 와요.</footer>`;
  return write('index.html', layout({ title: '아침 브리핑', page: 'index', body, depth: 0 }));
}

function write(rel, html) {
  const file = path.join(DOCS, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  return file;
}
