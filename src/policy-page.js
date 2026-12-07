// 지원 정책 브리핑 페이지 (2026-12-07 다시 만듦. 사용자: "정책 지원금 사이트라는 컨셉에 맞게")
// AI 페이지(검은 무대)와 일부러 다르게, 정부 지원 사이트처럼 밝고 정돈된 모양으로 간다.
// 참고한 것(그림·로고는 가져오지 않음. 2026-12-07 화면을 직접 보고 정함):
//  - 온통청년: 분야를 아이콘 칸으로 고르기
//  - 복지로: 밝은 파랑·남색, 큼직한 첫 화면
//  - GOV.UK: 꾸밈을 줄이고 할 일을 바로 보여 주기(카드마다 "확인할 것" 한 줄)
//  - 웰로: 숫자 요약 칸
// 첫 화면에서 "몇 건인지, 누구 조건인지, 무엇부터 볼지"가 다 보이게 한다.
import { messenger, accountMenu } from './messenger.js';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, esc, clip } from './util.js';
import { ogTags, THEME_HEAD, THEME_BTN, THEME_FIX } from './theme.js';

const DOCS = path.join(ROOT, 'docs');
const md = (iso) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;

const CSS = `
@import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css");
:root{--bg:#F4F6FA;--card:#fff;--ink:#17202E;--sub:#4B5768;--mute:#8A94A3;--line:#E3E8EF;--blue:#3F56D6;--blue-d:#3246B8;--blue-l:#ECEFFE;--navy:#1B2559;--ic:#7C8CF8;--bar:#F0B429;--mk:.09;--mk2:.045;--strip:#C9D2FF;--on-navy:#fff;
  --ok:#0A7B45;--ok-l:#E4F6EC;--warn:#B45309;--warn-l:#FFF3DC;--red:#D92D20;--red-l:#FFECEA;--soft:#F7F9FC;--chip:#EEF1F5;
  --hero-a:#DCE8FF;--hero-b:#F3F5FF;--hero-ink:#1B2559;--mesh1:rgba(255,196,230,.55);--mesh2:rgba(160,190,255,.75);--mesh3:rgba(196,170,255,.5);--demo-bg:#FFF8E1;--demo-fg:#8A6100;--nav-bg:rgba(255,255,255,.9);--shadow:0 2px 8px rgba(11,42,91,.05);color-scheme:light}
html[data-theme=dark]{--bg:#0F1218;--card:#1B202A;--ink:#ECEFF4;--sub:#B3BCC9;--mute:#7F8998;--line:#2B3340;--blue:#8C9DFF;--blue-d:#A9B6FF;--blue-l:rgba(140,157,255,.16);--navy:#2A3570;--ic:#5B6BE0;--bar:#D9A21B;--mk:.12;--mk2:.05;--strip:#C9D2FF;--on-navy:#fff;
  --ok:#4FD08B;--ok-l:rgba(79,208,139,.14);--warn:#F5B95A;--warn-l:rgba(245,185,90,.14);--red:#FF7A70;--red-l:rgba(255,122,112,.15);--soft:#222835;--chip:#262D39;
  --hero-a:#16233F;--hero-b:#12151F;--hero-ink:#E6EAFF;--mesh1:rgba(160,70,130,.28);--mesh2:rgba(60,90,200,.4);--mesh3:rgba(110,80,200,.3);--demo-bg:rgba(255,214,102,.12);--demo-fg:#FFD666;--nav-bg:rgba(15,18,24,.9);--shadow:none;color-scheme:dark}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;-webkit-font-smoothing:antialiased}
a{color:inherit}
a:focus-visible,button:focus-visible{outline:3px solid var(--blue);outline-offset:3px;border-radius:10px}
[hidden]{display:none!important}

.nav{position:sticky;top:0;z-index:20;height:56px;background:var(--nav-bg);-webkit-backdrop-filter:saturate(180%) blur(16px);backdrop-filter:saturate(180%) blur(16px);border-bottom:1px solid var(--line)}
.nav .in{max-width:1040px;margin:0 auto;height:100%;display:flex;align-items:center;justify-content:space-between;padding:0 20px;font-size:.9rem}
.nav b{font-size:1.05rem;font-weight:700}
.nav span{display:flex;gap:18px;align-items:center}
.nav a{text-decoration:none;color:var(--sub)}.nav a.on{color:var(--ink);font-weight:700}
.theme{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:none;color:var(--sub);font:inherit;font-size:.82rem;cursor:pointer;padding:5px 11px;border-radius:99px}

.hero{background:linear-gradient(180deg,var(--hero-a) 0%,var(--hero-b) 100%);border-bottom:1px solid var(--line)}
.hero .in{max-width:1040px;margin:0 auto;padding:34px 20px 52px;display:grid;grid-template-columns:1fr 330px;gap:28px;align-items:center}
.hero .date{margin:0;color:var(--hero-ink);font-weight:600;font-size:.92rem;opacity:.75}
h1{margin:6px 0 10px;font-size:clamp(1.75rem,4.4vw,2.3rem);line-height:1.25;letter-spacing:-.035em;color:var(--hero-ink);font-weight:800}
h1 em{font-style:normal;color:var(--blue)}
.hero .lead{margin:0;color:var(--sub);max-width:30em}
.me{background:var(--card);border-radius:20px;padding:18px 20px;box-shadow:0 8px 24px rgba(11,42,91,.08)}
.me small{color:var(--mute);font-weight:600;font-size:.78rem}
.me .tags{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 14px}
.me .tags span{background:var(--blue-l);color:var(--blue);font-weight:600;font-size:.8rem;padding:4px 10px;border-radius:99px}
.me p{margin:8px 0 14px;font-size:.88rem;color:var(--sub)}
.me a{display:flex;justify-content:center;align-items:center;height:46px;border-radius:12px;background:var(--navy);color:var(--on-navy);font-weight:700;font-size:.92rem;text-decoration:none}
.demo{max-width:1040px;margin:14px auto 0;padding:12px 16px;border-radius:14px;background:var(--demo-bg);color:var(--demo-fg);font-size:.88rem}

.wrap{max-width:1040px;margin:0 auto;padding:0 20px 40px}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:-26px 0 28px}
.stat{background:var(--card);border-radius:18px;padding:16px 18px;box-shadow:var(--shadow)}
.stat .k{font-size:.82rem;color:var(--mute);font-weight:600}
.stat .v{font-size:1.7rem;font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.stat .v small{font-size:.9rem;font-weight:600;margin-left:2px}
.stat.ok .v{color:var(--ok)}.stat.hot .v{color:var(--red)}
h2{font-size:1.2rem;letter-spacing:-.02em;margin:0 0 12px}

.cats{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin-bottom:28px}
.cat{font:inherit;color:inherit;cursor:pointer;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px 6px 12px;text-align:center}
.cat[aria-pressed=true]{border-color:var(--blue);box-shadow:0 0 0 2px var(--blue-l)}
.cat .ic{width:48px;height:48px;border-radius:14px;margin:0 auto 8px;display:grid;place-items:center;background:var(--blue-l);color:var(--blue)}
.cat .ic svg{width:26px;height:26px}
.cat b{display:block;font-size:.92rem}.cat span{font-size:.78rem;color:var(--mute)}

.cols{display:grid;grid-template-columns:1fr 300px;gap:20px;align-items:start}
.tabs{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap}
.tab{font:inherit;cursor:pointer;padding:7px 14px;border-radius:99px;border:1px solid var(--line);background:var(--card);font-size:.86rem;font-weight:600;color:var(--sub)}
.tab[aria-pressed=true]{background:var(--navy);color:var(--on-navy);border-color:var(--navy)}
.pc{background:var(--card);border-radius:20px;padding:18px 20px;margin-bottom:12px;border:1px solid var(--line);display:grid;grid-template-columns:1fr auto;gap:6px 16px}
.pc.best{border:2px solid var(--ok)}
.chips{display:flex;gap:6px;flex-wrap:wrap;grid-column:1/-1}
.chip{font-size:.75rem;font-weight:700;padding:3px 9px;border-radius:7px;background:var(--chip);color:var(--sub)}
.c-ok{background:var(--ok-l);color:var(--ok)}.c-may{background:var(--warn-l);color:var(--warn)}.c-new,.c-chk{background:var(--red-l);color:var(--red)}.c-loc{background:var(--blue-l);color:var(--blue)}
.pc h3{margin:4px 0 2px;font-size:1.12rem;letter-spacing:-.01em;line-height:1.4}
.pc .what{margin:0;color:var(--sub);font-size:.92rem}
.pc .who{margin:4px 0 0;color:var(--mute);font-size:.82rem}
.pc .chk{grid-column:1/-1;margin:8px 0 0;background:var(--soft);border-radius:12px;padding:9px 12px;font-size:.86rem;color:var(--sub)}
.pc .chk b{color:var(--ink);margin-right:6px}
.pc .dd{align-self:start;text-align:right;font-weight:800;font-size:1.05rem;color:var(--hero-ink);white-space:nowrap;font-variant-numeric:tabular-nums}
.pc .dd small{display:block;font-weight:500;font-size:.75rem;color:var(--mute)}
.pc .dd.hot{color:var(--red)}
.pc .go{grid-column:1/-1;justify-self:start;margin-top:10px;display:inline-flex;align-items:center;height:42px;padding:0 16px;border-radius:11px;background:var(--blue-l);color:var(--blue);font-weight:700;font-size:.88rem;text-decoration:none}
.pc .go:hover{background:var(--blue);color:#fff}
.more{width:100%;height:50px;border:1px solid var(--line);border-radius:14px;background:var(--card);color:var(--ink);font:inherit;font-weight:700;cursor:pointer}
.more.fold{margin-top:8px;height:44px;background:none;color:var(--sub);font-weight:600}
#plist{scroll-margin-top:76px}
.empty{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:28px 22px;color:var(--mute);text-align:center}

.side .box{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:16px 18px;margin-bottom:12px}
.side h3{margin:0 0 10px;font-size:.98rem}
.lane{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid var(--line);font-size:.88rem;text-decoration:none}
.lane:first-of-type{border-top:0}
.lane:hover span{text-decoration:underline}
.lane b{font-weight:700;color:var(--hero-ink);white-space:nowrap;font-variant-numeric:tabular-nums}.lane b.hot{color:var(--red)}
.side .none{margin:0;font-size:.86rem;color:var(--mute)}
.steps{margin:0;padding:0;list-style:none;counter-reset:s}
.steps li{counter-increment:s;display:flex;gap:10px;padding:7px 0;font-size:.88rem;color:var(--sub)}
.steps li::before{content:counter(s);flex:none;width:22px;height:22px;border-radius:50%;background:var(--navy);color:var(--on-navy);font-size:.75rem;font-weight:700;display:grid;place-items:center}
.next{display:flex;gap:10px;margin-top:24px}
.next a{flex:1;display:flex;align-items:center;justify-content:center;height:50px;border-radius:14px;background:var(--chip);color:var(--sub);text-decoration:none;font-weight:700}
footer{max-width:1040px;margin:0 auto;padding:10px 20px 110px;color:var(--mute);font-size:.8rem;line-height:1.7}

/* 초안 2 꾸밈: 번지는 배경, 옅은 표식(직접 그린 것. 정부 마크를 흉내 내지 않는다), 동그라미 아이콘, 색 띠 카드 */
.strip{background:var(--navy);color:var(--strip);font-size:.78rem}
.strip div{max-width:1040px;margin:0 auto;padding:6px 20px}
.hero{position:relative;overflow:hidden;background:radial-gradient(520px 300px at 8% 0%,var(--mesh1),transparent 70%),radial-gradient(560px 340px at 92% 10%,var(--mesh2),transparent 70%),radial-gradient(480px 300px at 55% 120%,var(--mesh3),transparent 70%),var(--hero-b)}
.hero .in{position:relative;z-index:1;padding-top:44px}
.mk{position:absolute;right:-70px;top:-90px;width:520px;height:520px;color:var(--blue);opacity:var(--mk);transform:rotate(-12deg);pointer-events:none}
.wrap{position:relative}
.mk2{position:absolute;left:-190px;bottom:40px;width:440px;height:440px;color:var(--blue);opacity:var(--mk2);transform:rotate(14deg);pointer-events:none}
.me{border:1px solid var(--blue-l)}
.stats{position:relative;z-index:2}
.stat{border-top:3px solid var(--blue)}.stat.ok{border-top-color:var(--ok)}.stat.hot{border-top-color:var(--red)}
h2{display:flex;align-items:center;gap:8px}
h2::before{content:"";width:5px;height:18px;border-radius:3px;background:var(--blue)}
.cat{border:0;background:none;padding:6px 0}
.cat[aria-pressed=true]{box-shadow:none}
.cat .ic{width:76px;height:76px;border-radius:50%;background:var(--ic);color:#fff;box-shadow:0 8px 18px rgba(63,86,214,.22)}
.cat .ic svg{width:34px;height:34px}
.cat[aria-pressed=true] .ic{background:var(--blue);outline:3px solid var(--bg);box-shadow:0 0 0 5px var(--blue),0 8px 18px rgba(63,86,214,.3)}
.cat[aria-pressed=true] b{color:var(--blue)}
.cols{position:relative;z-index:1}
.pc{border-radius:16px;border-left:5px solid var(--bar)}
.pc.best{border:1px solid var(--line);border-left:5px solid var(--ok);background:linear-gradient(90deg,var(--ok-l),var(--card) 40%)}
.pc .go{background:var(--blue);color:#fff}.pc .go:hover{background:var(--blue-d)}
.side .box{border-radius:16px}
.side .box:first-child{background:var(--navy);border:0;color:#fff}
.side .box:first-child .lane{border-color:rgba(255,255,255,.14)}
.side .box:first-child .lane b{color:#C9D2FF}.side .box:first-child .lane b.hot{color:#FF9B9B}
.side .box:first-child .none{color:#C9D2FF}

@media (max-width:900px){
  .hero .in{grid-template-columns:1fr;padding-bottom:48px}
  .cols{grid-template-columns:1fr}
  .cats{grid-template-columns:repeat(3,1fr)}
}
@media (max-width:560px){
  .theme .tx{display:none}.theme{padding:5px 8px}
  .nav .in{padding:0 14px}.nav b{font-size:.95rem}.nav span{gap:10px;font-size:.8rem}
  .stats{grid-template-columns:repeat(2,1fr);gap:8px}.stat{padding:12px 14px}.stat .v{font-size:1.4rem}
  .cat .ic{width:60px;height:60px}.cat .ic svg{width:28px;height:28px}.mk{width:380px;height:380px;right:-120px}
  .pc{grid-template-columns:1fr;padding:16px}.pc .dd{text-align:left;order:0}.pc .dd small{display:inline;margin-left:8px}
}
`;

// 한 번에 5건씩 보여 주고 '더 보기'로 5건씩 늘린다. '접기'는 처음 5건으로 되돌린다(2026-12-07 사용자 결정)
// 분야 고르기, 순서 바꾸기, 더 보기. 카드에 붙은 data-f(분야) data-d(남은 날) data-n(새 정책) data-i(추천 순서)만 본다
const SCRIPT = `(function(){
  var list=document.getElementById('plist');if(!list)return;
  var cards=[].slice.call(list.querySelectorAll('.pc')),more=document.getElementById('pmore'),fold=document.getElementById('pfold'),none=document.getElementById('pnone');
  var STEP=5,f='all',sort='rec',show=STEP;
  function paint(){
    var on=cards.filter(function(c){return (f==='all'||c.getAttribute('data-f')===f)&&(sort!=='new'||c.getAttribute('data-n')==='1')});
    on.sort(function(a,b){return sort==='due'?(a.getAttribute('data-d')-b.getAttribute('data-d'))||(a.getAttribute('data-i')-b.getAttribute('data-i')):a.getAttribute('data-i')-b.getAttribute('data-i')});
    cards.forEach(function(c){c.hidden=true});
    on.forEach(function(c,i){c.hidden=i>=show;list.insertBefore(c,more)});
    more.hidden=on.length<=show;more.textContent='더 보기 ('+(on.length-show)+'건 남음)';fold.hidden=show<=STEP||on.length<=STEP;
    none.hidden=on.length>0;
  }
  function group(sel,attr,set){var bs=[].slice.call(document.querySelectorAll(sel));bs.forEach(function(b){b.addEventListener('click',function(){set(b.getAttribute(attr));show=STEP;bs.forEach(function(x){x.setAttribute('aria-pressed',String(x===b))});paint()})})}
  group('.cat','data-cat',function(v){f=v});
  group('.tab','data-sort',function(v){sort=v});
  more.addEventListener('click',function(){show+=STEP;paint()});
  fold.addEventListener('click',function(){show=STEP;paint();list.scrollIntoView({block:'start'})});
  paint();
})();`;

const region = (p) => {
  const r = `${p.region || ''} ${p.agency || ''}`;
  if (/구미/.test(r)) return '구미시';
  if (/경상북도|경북/.test(r)) return '경상북도';
  return '전국';
};
const dText = (p) => (p.dLeft === null ? (p.fromBoard ? '원문 확인' : '상시') : p.dLeft === 0 ? '오늘 마감' : `D-${p.dLeft}`);
const deadlineText = (p) => (p.dLeft === null ? (p.fromBoard ? '마감일은 원문에서' : '언제든 신청') : `${md(p.deadline)}까지`);
const hot = (p) => p.dLeft !== null && p.dLeft <= 7;

export const CARD_MAX = 10; // 알림에 싣는 새 정책 수를 세는 데 쓴다(run.js)

// 분야 칸: 건수가 많은 다섯 가지 + 그 밖에. 그림은 직접 그린 선 그림
const ICON = {
  all: '<path d="M7 5h10a2 2 0 012 2v12a2 2 0 01-2 2H7a2 2 0 01-2-2V7a2 2 0 012-2zM9 3h6v4H9zM8.5 12h7M8.5 16h5"/>',
  '주거·자립': '<path d="M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6"/>',
  '고용·창업': '<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16M11 13v2h2v-2"/>',
  '생활안정': '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 9l1.8 7 1.7-5 1.7 5 1.8-7M7.5 12h9"/>',
  '보육·교육': '<path d="M2.5 9L12 4.5 21.5 9 12 13.5zM6.5 11.5V16c1.5 1.6 3.3 2.4 5.500 2.4s4-.8 5.500-2.400v-4.500M21.500 9v6"/>',
  '보건·의료': '<path d="M12 20s-7-4.300-7-9.500A4 4 0 0112 8a4 4 0 017 2.500C19 15.700 12 20 12 20zM12 11v4M10 13h4"/>',
  '문화·환경': '<path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14zM5 19l7-7"/>',
  '행정·안전': '<path d="M12 3l7 3v5c0 4.500-3 8-7 10-4-2-7-5.500-7-10V6zM9 12l2 2 4-4"/>',
  etc: '<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>',
};
const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(ICON[k] || ICON.etc).replace(/(\d)\.(\d)00/g, '$1.$2')}</svg>`;

// 배경에 옅게 까는 표식: 고리 두 겹 안에 원(₩) 모양과 반짝임. 직접 그린 것
const mark = (cls) => `<svg class="${cls}" viewBox="0 0 400 400" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="200" cy="200" r="188" stroke-width="10"/><circle cx="200" cy="200" r="160" stroke-width="3" stroke-dasharray="2 12" stroke-linecap="round"/><circle cx="200" cy="200" r="120" stroke-width="16"/><path d="M138 150l28 104 34-84 34 84 28-104M128 190h144M128 216h144" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><path d="M330 60l8 22 22 8-22 8-8 22-8-22-22-8 22-8z" fill="currentColor" stroke="none"/><path d="M58 300l5 14 14 5-14 5-5 14-5-14-14-5 14-5z" fill="currentColor" stroke="none"/></svg>`;

// d.cond: 지금 보고 있는 조건의 꼬리표(사이트 주인의 조건). 없으면 그 칸은 안내 글만 보인다
export function renderPolicy(day, d) {
  const all = d.all;
  const freshIds = new Set(d.fresh.map((p) => p.id));
  const okN = all.filter((p) => p.verdict === '해당').length;
  const within30 = all.filter((p) => p.dLeft !== null && p.dLeft <= 30).length;
  const judged = all.some((p) => p.verdict);

  // 분야: 많은 순으로 네 가지(전체·그 밖에와 합쳐 여섯 칸이 한 줄), 나머지는 '그 밖에'
  const counts = {};
  for (const p of all) if (p.field) counts[p.field] = (counts[p.field] || 0) + 1;
  const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a]).slice(0, 4);
  const catOf = (p) => (top.includes(p.field) ? p.field : 'etc');
  const etcN = all.filter((p) => catOf(p) === 'etc').length;
  const cat = (key, name, n, on) => `<button type="button" class="cat" data-cat="${esc(key)}" aria-pressed="${on}"><div class="ic">${icon(key)}</div><b>${esc(name)}</b><span>${n}건</span></button>`;
  const cats = all.length
    ? `<h2>분야별로 보기</h2><div class="cats" role="group" aria-label="분야 고르기">${cat('all', '전체', all.length, true)}${top.map((f) => cat(f, f, counts[f], false)).join('')}${etcN ? cat('etc', '그 밖에', etcN, false) : ''}</div>`
    : '';

  const card = (p, i) => {
    const best = p.verdict === '해당';
    return `<article class="pc${best ? ' best' : ''}" id="p-${esc(p.id)}" data-f="${esc(catOf(p))}" data-d="${p.dLeft ?? 9999}" data-n="${freshIds.has(p.id) ? 1 : 0}" data-i="${i}">
<div class="chips">${best ? '<span class="chip c-ok">AI 판단: 해당</span>' : p.verdict ? '<span class="chip c-may">확인 필요</span>' : ''}<span class="chip c-loc">${region(p)}</span>${p.field ? `<span class="chip">${esc(p.field)}</span>` : ''}${freshIds.has(p.id) ? '<span class="chip c-new">NEW</span>' : ''}${p.needCheck ? '<span class="chip c-chk">원문 확인 필요</span>' : ''}</div>
<div><h3>${esc(p.title)}</h3><p class="what">${esc(clip(String(p.summary || '').replace(/\s+/g, ' '), 110))}</p><p class="who">${esc(p.agency)}</p></div>
<div class="dd${hot(p) ? ' hot' : ''}">${dText(p)}<small>${deadlineText(p)}</small></div>
${p.reason ? `<p class="chk"><b>${best ? '왜 해당하나요' : '확인할 것'}</b>${esc(p.reason)}</p>` : ''}
<a class="go" href="${esc(p.link)}" target="_blank" rel="noopener">신청 방법 보기</a></article>`;
  };

  const due = all.filter((p) => p.dLeft !== null).sort((a, b) => a.dLeft - b.dLeft).slice(0, 5);
  const h1 = all.length ? `지금 신청해 볼 지원금이<br><em>${all.length}건</em> 있어요` : '오늘은 조건에 맞는<br>지원금이 없어요';
  const cond = (d.cond || []).filter(Boolean);

  const body = `<div class="strip"><div>정부24 공공서비스 자료 · 매일 아침 9시 갱신</div></div><header class="hero">${mark('mk')}<div class="in"><div><p class="date">${esc(day.label)} 아침, 지원 정책</p><h1>${h1}</h1>
<p class="lead">${judged ? '정부24의 지원 정책을 조건표로 거른 뒤, AI가 조건과 하나씩 비교해서 남긴 결과예요.' : '정부24의 지원 정책 가운데 조건에 맞는 것을 모았어요.'}</p></div>
<aside class="me" aria-label="지금 보고 있는 조건"><small>지금 보고 있는 조건 (사이트 주인 예시)</small>${cond.length ? `<div class="tags">${cond.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : '<p>사는 곳, 나이, 하는 일을 넣으면 나에게 맞는 지원을 바로 나눠 드려요.</p>'}<a href="../find.html">내 조건으로 바꿔서 찾기 →</a></aside></div></header>
${d.isDemo ? '<p class="demo">지금은 [예시] 가짜 자료로 도는 시험판이에요. 공공데이터포털 키를 넣으면 실제 정책으로 바뀌어요.</p>' : ''}
<main class="wrap">${mark('mk2')}
<div class="stats"><div class="stat ok"><div class="k">바로 해당</div><div class="v">${okN}<small>건</small></div></div><div class="stat"><div class="k">확인하면 받을 수 있음</div><div class="v">${all.length - okN}<small>건</small></div></div><div class="stat"><div class="k">새로 올라옴</div><div class="v">${d.fresh.length}<small>건</small></div></div><div class="stat${within30 ? ' hot' : ''}"><div class="k">30일 안 마감</div><div class="v">${within30}<small>건</small></div></div></div>
${cats}
<div class="cols"><section aria-label="지원 정책 목록">
${all.length ? `<div class="tabs" role="group" aria-label="보는 순서"><button type="button" class="tab" data-sort="rec" aria-pressed="true">추천 순</button><button type="button" class="tab" data-sort="due" aria-pressed="false">마감 빠른 순</button><button type="button" class="tab" data-sort="new" aria-pressed="false">새로 올라온 것 ${d.fresh.length}</button></div>
<div id="plist">${all.map(card).join('')}<button type="button" class="more" id="pmore" hidden></button><button type="button" class="more fold" id="pfold" hidden>접기</button><div class="empty" id="pnone" hidden>여기에 해당하는 정책이 없어요.</div></div>` : '<div class="empty">조건에 맞는 정책이 없어요.</div>'}
</section>
<aside class="side"><div class="box"><h3>마감이 가까운 것</h3>${due.length ? due.map((p) => `<a class="lane" href="#p-${esc(p.id)}"><span>${esc(clip(p.title, 26))}</span><b class="${hot(p) ? 'hot' : ''}">${dText(p)}</b></a>`).join('') : '<p class="none">마감일이 정해진 지원이 없어요. 모두 언제든 신청할 수 있어요.</p>'}</div>
<div class="box"><h3>이 페이지 읽는 법</h3><ol class="steps"><li>초록 "해당"은 조건이 다 맞는 지원이에요</li><li>노란 "확인 필요"는 적힌 것만 확인하면 돼요</li><li>"신청 방법 보기"로 정부24 원문에 가요</li></ol></div></aside></div>
<div class="next"><a href="ai.html">AI 모델 브리핑</a><a href="../index.html">지난 브리핑</a></div>
</main>
<footer>전국, 경상북도, 구미시 정책 가운데 조건에 맞는 것만 모았고, 마감이 지난 공고는 뺐어요. "원문 확인 필요"는 기관 게시판 글에서 마감일을 읽어 온 정책이라 신청 전에 원문으로 한 번 더 확인해 주세요.${judged ? '<br>"AI 판단"은 Claude가 정책의 대상 조건을 사이트 주인의 조건과 비교해 본 결과예요. 소득·재산처럼 모르는 조건이 있으면 "확인 필요"로 남겨요. AI도 틀릴 수 있으니 신청 전에 원문을 꼭 확인해 주세요. 분명히 해당하지 않는 정책은 목록에서 뺐어요.' : ''}${d.problems.length ? `<br>오늘 불러오지 못한 출처: ${esc(d.problems.join(', '))}` : ''}</footer>`;

  const html = `<!DOCTYPE html><html lang="ko" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>지원 정책 브리핑 ${esc(day.date)}</title>${ogTags('아침 브리핑: 맞춤 지원 정책', '내 조건에 맞는 정부 지원금을 AI가 골라 매일 아침 알려 드려요.')}${THEME_HEAD}<style>${CSS}</style></head><body>
<nav class="nav" aria-label="브리핑 메뉴"><div class="in"><b><a href="../index.html" style="text-decoration:none">아침 브리핑</a></b><span><a href="ai.html">AI 모델</a><a href="policy.html" class="on">지원 정책</a>${accountMenu()}${THEME_BTN}</span></div></nav>
${body}<script>${THEME_FIX}${SCRIPT}</script>${messenger()}</body></html>`;
  const file = path.join(DOCS, day.date, 'policy.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  return file;
}
