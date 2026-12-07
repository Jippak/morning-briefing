// 지원 정책 브리핑 페이지 (2026-12-03, 사용자: "정책은 AI와 관련이 없으니 전혀 다른 디자인으로")
// AI 페이지(검은 무대, 영화 같은 스크롤)와 일부러 반대로 간다.
// 참고한 것(그림·로고는 가져오지 않음):
//  - 토스·토스뱅크: 밝은 회색 바탕(#F2F4F6), 흰 둥근 카드, 해요체 큰 문장, 파란 꽉 찬 버튼, 혜택 글 카드
//  - 애플카드: 핵심 한 가지를 색 그라데이션 큰 카드에 크게
//  - Wise: 길이로 비교하는 둥근 막대 줄 (여기서는 마감까지 남은 날)
//  - 정부 사이트(KRDS·GOV.UK·복지로): 큰 글씨, 지역·대상 표시, 신청 링크를 맨 앞에
// 한 손에 쥔 휴대폰 화면처럼 가운데 좁은 한 줄 흐름. 첫 화면에서 오늘 챙길 것이 다 보인다(질문 57).
import { messenger } from './messenger.js';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, esc, clip } from './util.js';
import { THEME_HEAD, THEME_BTN, THEME_FIX } from './theme.js';

const DOCS = path.join(ROOT, 'docs');
const md = (iso) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;

const CSS = `
@import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css");
:root{--bg:#F2F4F6;--card:#fff;--ink:#191F28;--sub:#4E5968;--mute:#8B95A1;--line:#E5E8EB;--blue:#3182F6;--blue-d:#1B64DA;--blue-l:#E8F3FF;--red:#F04452;--red-l:#FFEEEE;
  --gumi:#00A6A6;--gumi-l:#E0F7F6;--gb:#7B61FF;--gb-l:#EFEBFF;--nat:#3182F6;--nat-l:#E8F3FF;--hero-go:#191F28;--demo-bg:#FFF8E1;--demo-fg:#8A6100;--always:#EEF0F3;--btn2:#E5E8EB;--nav-bg:rgba(255,255,255,.86);--shadow:0 1px 3px rgba(0,0,0,.04);color-scheme:light}
html[data-theme=dark]{--bg:#101013;--card:#1E1E24;--ink:#ECECEF;--sub:#B0B0B8;--mute:#80808A;--line:#2E2E36;--blue:#4593FC;--blue-d:#3182F6;--blue-l:rgba(69,147,252,.2);--red:#FF5B67;--red-l:rgba(255,91,103,.18);
  --gumi:#3DD6CF;--gumi-l:rgba(61,214,207,.15);--gb:#A592FF;--gb-l:rgba(165,146,255,.17);--nat:#6AAEFF;--nat-l:rgba(106,174,255,.16);
  --demo-bg:rgba(255,214,102,.12);--demo-fg:#FFD666;--always:#2A2A32;--btn2:#2A2A32;--nav-bg:rgba(16,16,19,.86);--shadow:none;color-scheme:dark}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 "Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;-webkit-font-smoothing:antialiased}
html.big body{font-size:20px}
a{color:inherit}
a:focus-visible,button:focus-visible{outline:3px solid var(--blue);outline-offset:3px;border-radius:10px}

.nav{position:sticky;top:0;z-index:20;height:56px;background:var(--nav-bg);-webkit-backdrop-filter:saturate(180%) blur(16px);backdrop-filter:saturate(180%) blur(16px);border-bottom:1px solid var(--line)}
.nav .in{max-width:760px;margin:0 auto;height:100%;display:flex;align-items:center;justify-content:space-between;padding:0 20px;font-size:.9rem}
.nav b{font-size:1.05rem;font-weight:700}
.nav span{display:flex;gap:18px;align-items:center}
.nav a{text-decoration:none;color:var(--sub)}.nav a.on{color:var(--ink);font-weight:700}
.theme{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:none;color:var(--sub);font:inherit;font-size:.82rem;cursor:pointer;padding:5px 11px;border-radius:99px}
.size{border:0;background:var(--bg);color:var(--sub);font:inherit;font-size:.82rem;cursor:pointer;padding:6px 12px;border-radius:99px}

.col{max-width:760px;margin:0 auto;padding:0 20px}
.top{padding:36px 0 8px}
.date{color:var(--mute);font-size:.95rem;font-weight:600;margin:0}
h1{font-size:clamp(1.75rem,4.6vw,2.35rem);line-height:1.3;letter-spacing:-.03em;margin:8px 0 0;font-weight:700}
h1 em{font-style:normal;color:var(--blue)}
.mine{display:grid;grid-template-columns:1fr auto;gap:2px 14px;align-items:center;margin:18px 0 0;padding:16px 20px;border-radius:18px;background:var(--blue-l);color:var(--blue-d);text-decoration:none}
html[data-theme=dark] .mine{color:var(--blue)}
.mine b{font-size:1.05rem}.mine span{grid-column:1;font-size:.86rem;color:var(--sub);line-height:1.5}.mine i{grid-row:1/3;grid-column:2;font-style:normal;font-size:1.4rem;font-weight:700}
.demo{margin:18px 0 0;padding:12px 16px;border-radius:14px;background:var(--demo-bg);color:var(--demo-fg);font-size:.88rem}

/* 핵심 한 장: 애플카드처럼 색 카드에 크게 */
.hero{margin-top:22px;border-radius:28px;padding:26px 26px 22px;color:#fff;position:relative;overflow:hidden;
  background:radial-gradient(120% 120% at 0% 0%,#FF9A62 0%,#F25A4B 45%,#D63B66 100%);box-shadow:0 14px 30px -26px rgba(214,59,102,.7)}
.hero.calm{background:radial-gradient(120% 120% at 0% 0%,#6FB4FF 0%,#3182F6 50%,#2A5BD7 100%);box-shadow:0 14px 30px -26px rgba(49,130,246,.7)}
.hero::after{content:"";position:absolute;right:-60px;top:-60px;width:220px;height:220px;border-radius:50%;background:rgba(255,255,255,.12)}
.hero .lab{font-size:.92rem;font-weight:600;opacity:.9}
.hero .dd{font-size:clamp(3.6rem,13vw,5.6rem);font-weight:800;letter-spacing:-.05em;line-height:1;margin:6px 0 10px;font-variant-numeric:tabular-nums}
.hero .t{font-size:1.25rem;font-weight:700;line-height:1.35}
.hero .m{opacity:.9;font-size:.92rem;margin-top:2px}
.hero .go{display:flex;align-items:center;justify-content:center;margin-top:18px;height:52px;border-radius:14px;background:#fff;color:var(--hero-go);text-decoration:none;font-weight:700;position:relative;z-index:1}
.hero .go:hover{background:#F9FAFB}

.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:16px}
.stat{background:var(--card);border-radius:20px;padding:16px 18px;box-shadow:var(--shadow)}
.stat .k{font-size:.82rem;color:var(--mute);font-weight:600}
.stat .v{font-size:1.7rem;font-weight:800;letter-spacing:-.03em;margin-top:2px;font-variant-numeric:tabular-nums}
.stat .v small{font-size:1rem;font-weight:700;margin-left:2px}

/* 마감까지 남은 날: Wise 비교 막대처럼 길이로 */
.box{background:var(--card);border-radius:24px;padding:22px 20px;margin-top:12px}
.box h2{font-size:1.2rem;letter-spacing:-.02em;margin:0 0 4px}
.box .hint{color:var(--mute);font-size:.85rem;margin:0 0 14px}
.lane{display:block;text-decoration:none;margin-top:8px}
.lane .bar{position:relative;height:48px;border-radius:14px;background:var(--bg);overflow:hidden}
.lane .fillb{position:absolute;inset:0 auto 0 0;width:0;border-radius:14px;background:var(--blue-l);transition:width 1s cubic-bezier(.2,.8,.2,1)}
.lane.hot .fillb{background:var(--red-l)}
.lane.always .fillb{background:var(--always)}
.in .lane .fillb,.lane.shown .fillb{width:var(--w)}
.lane .row{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 16px}
.lane .nm{font-weight:600;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lane .d{font-weight:800;font-variant-numeric:tabular-nums;flex:none;color:var(--blue)}
.lane.hot .d{color:var(--red)}.lane.always .d{color:var(--mute)}
.lane:hover .nm{text-decoration:underline}

/* 정책 카드 */
.sect{margin-top:44px}
.sect>h2{font-size:1.4rem;letter-spacing:-.03em;margin:0 4px 12px}
.sect>h2 small{color:var(--blue);margin-left:6px}
.pc{background:var(--card);box-shadow:var(--shadow);border-radius:24px;padding:22px 22px 20px;margin-bottom:12px}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.chip{font-size:.78rem;font-weight:700;padding:4px 10px;border-radius:8px}
.c-gumi{background:var(--gumi-l);color:var(--gumi)}.c-gb{background:var(--gb-l);color:var(--gb)}.c-nat{background:var(--nat-l);color:var(--nat)}
.c-ok{background:#E2F5E9;color:#137A43}.c-may{background:var(--bg);color:var(--sub)}
html[data-theme=dark] .c-ok{background:#173524;color:#5FD48F}
.pc .why{font-size:.88rem;color:var(--sub);margin:12px 0 0;padding:10px 12px;background:var(--bg);border-radius:12px}
.pc .why b{color:var(--ink)}
.more-note{color:var(--sub);font-size:.92rem;margin:4px 4px 0}
.grp details summary{cursor:pointer;list-style:none;padding:14px;color:var(--blue);font-weight:700;border-radius:16px}
.grp details summary::-webkit-details-marker{display:none}
.grp .vk{font-size:.72rem;font-weight:700;padding:2px 6px;border-radius:6px;margin-left:6px;vertical-align:1px}
.c-new{background:var(--ink);color:var(--card)}.c-chk{background:var(--red-l);color:var(--red)}
.pc h3{font-size:1.25rem;letter-spacing:-.02em;line-height:1.4;margin:12px 0 6px}
.pc .what{color:var(--sub);margin:0}
.pc dl{display:grid;grid-template-columns:64px 1fr;gap:6px 12px;margin:14px 0 0;font-size:.92rem}
.pc dt{color:var(--mute)}.pc dd{margin:0;color:var(--ink)}
.pc dd b.hot{color:var(--red)}
.pc .go{display:flex;align-items:center;justify-content:center;margin-top:18px;height:52px;border-radius:14px;background:var(--blue);color:#fff;text-decoration:none;font-weight:700}
.pc .go:hover{background:var(--blue-d)}

/* 지역별 한 줄 목록 */
.grp{background:var(--card);border-radius:24px;padding:8px 8px;margin-bottom:12px}
.grp h3{display:flex;align-items:center;gap:8px;font-size:1rem;margin:12px 14px 6px}
.grp a{display:flex;align-items:center;gap:14px;padding:14px;border-radius:16px;text-decoration:none}
.grp a:hover{background:var(--bg)}
.grp .dd{width:64px;flex:none;font-weight:800;font-variant-numeric:tabular-nums}
.grp .dd.hot{color:var(--red)}
.grp .tx{flex:1;min-width:0}.grp .tx b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.grp .tx small{color:var(--mute)}
.grp .ar{color:#B0B8C1;font-size:1.2rem}
.empty{background:var(--card);border-radius:24px;padding:28px 22px;color:var(--mute);text-align:center}

footer{max-width:760px;margin:40px auto 0;padding:20px 20px 64px;color:var(--mute);font-size:.8rem;line-height:1.7}
.next{display:flex;gap:10px;margin-top:28px}
.next a{flex:1;display:flex;align-items:center;justify-content:center;height:52px;border-radius:14px;background:var(--btn2);color:var(--sub);text-decoration:none;font-weight:700}

.rv{opacity:0;transform:translateY(24px);transition:opacity .7s ease,transform .8s cubic-bezier(.2,.8,.2,1)}
.rv.in{opacity:1;transform:none}

@media (max-width:560px){
  .theme .tx{display:none}.theme{padding:5px 8px}
  .stats{gap:8px}.stat{padding:12px 12px;border-radius:16px}.stat .k{font-size:.72rem}.stat .v{font-size:1.35rem}
  .nav .in{padding:0 14px}.nav b{font-size:.95rem}.nav span{gap:10px;font-size:.8rem}.size{padding:5px 9px;font-size:.75rem}.hero{padding:22px 20px 18px}
}
@media (prefers-reduced-motion:reduce){.rv{opacity:1;transform:none}.lane .fillb{transition:none;width:var(--w)}}
`;

const SCRIPT = `(function(){var io='IntersectionObserver' in window?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}})},{threshold:.15}):null;
[].forEach.call(document.querySelectorAll('.rv'),function(el){io?io.observe(el):el.classList.add('in')});
setTimeout(function(){[].forEach.call(document.querySelectorAll('.lane'),function(l){l.classList.add('shown')})},250);})();`;

const SIZE_BTN = `<button class="size" type="button" onclick="var h=document.documentElement;h.classList.toggle('big');this.textContent=h.classList.contains('big')?'글자 작게':'글자 크게'">글자 크게</button>`;

const region = (p) => {
  const r = `${p.region || ''} ${p.agency || ''}`;
  if (/구미/.test(r)) return ['gumi', '구미시'];
  if (/경상북도|경북/.test(r)) return ['gb', '경상북도'];
  return ['nat', '전국'];
};
const dText = (p) => (p.dLeft === null ? (p.fromBoard ? '원문 확인' : '상시') : p.dLeft === 0 ? '오늘 마감' : `D-${p.dLeft}`);
const deadlineText = (p) => (p.dLeft === null ? (p.fromBoard ? '마감일은 원문에서 확인' : '상시 신청') : `${md(p.deadline)}까지`);
const hot = (p) => p.dLeft !== null && p.dLeft <= 3;

export const CARD_MAX = 10; // 새 정책 카드는 10장까지 (첫날엔 수백 건이라)
const GROUP_MAX = 12; // 지역별 목록은 12줄까지 보이고 나머지는 "더 보기"
const vchip = (p) => (p.verdict === '해당' ? '<span class="chip c-ok">AI 판단: 해당</span>' : p.verdict ? '<span class="chip c-may">AI 판단: 확인 필요</span>' : '');

export function renderPolicy(day, d) {
  const byDate = [...d.all].sort((a, b) => (a.dLeft ?? 999) - (b.dLeft ?? 999));
  const lead = d.soon[0] || byDate.find((p) => p.dLeft !== null) || null;
  const within30 = d.all.filter((p) => p.dLeft !== null && p.dLeft <= 30).length;
  const freshIds = new Set(d.fresh.map((p) => p.id));
  const todo = d.soon.length + d.fresh.filter((p) => !d.soon.includes(p)).length;
  const greet = todo ? `오늘 챙길 지원 정책이<br><em>${todo}건</em> 있어요` : d.all.length ? `새 소식은 없어요.<br>신청할 수 있는 정책은 <em>${d.all.length}건</em>이에요` : '오늘은 조건에 맞는<br>정책이 없어요';

  const lane = (p) => {
    const w = p.dLeft === null ? 100 : Math.max(10, Math.min(100, (p.dLeft / 30) * 100));
    return `<a class="lane${hot(p) ? ' hot' : ''}${p.dLeft === null ? ' always' : ''}" href="${esc(p.link)}"><div class="bar"><div class="fillb" style="--w:${w.toFixed(0)}%"></div><div class="row"><span class="nm">${esc(p.title)}</span><span class="d">${dText(p)}</span></div></div></a>`;
  };
  const card = (p) => {
    const [rc, rn] = region(p);
    return `<article class="pc rv" id="p-${esc(p.id)}"><div class="chips"><span class="chip c-${rc}">${rn}</span>${freshIds.has(p.id) ? '<span class="chip c-new">NEW</span>' : ''}${vchip(p)}${p.needCheck ? '<span class="chip c-chk">원문 확인 필요</span>' : ''}</div>
<h3>${esc(p.title)}</h3><p class="what">${esc(p.summary)}</p>
${p.reason ? `<p class="why"><b>AI 판단</b> ${esc(p.reason)}</p>` : ''}
<dl><dt>대상</dt><dd>${esc(clip(String(p.targetText ?? p.target ?? '').replace(/\s+/g, ' '), 140))}</dd><dt>기관</dt><dd>${esc(p.agency)}</dd><dt>마감</dt><dd>${hot(p) ? `<b class="hot">${dText(p)}</b>, ` : p.dLeft !== null ? `${dText(p)}, ` : ''}${deadlineText(p)}</dd></dl>
<a class="go" href="${esc(p.link)}">신청 안내 보기</a></article>`;
  };
  const row = (p) => `<a id="r-${esc(p.id)}" href="${esc(p.link)}"><span class="dd${hot(p) ? ' hot' : ''}">${dText(p)}</span><span class="tx"><b>${esc(p.title)}${p.verdict === '해당' ? '<span class="vk c-ok">해당</span>' : ''}</b><small>${esc(p.target)}</small></span><span class="ar">›</span></a>`;
  const groups = [['gumi', '구미시'], ['gb', '경상북도'], ['nat', '전국']]
    .map(([rc, rn]) => {
      const items = byDate.filter((p) => region(p)[0] === rc);
      return items.length
        ? `<div class="grp rv"><h3><span class="chip c-${rc}">${rn}</span>${items.length}건</h3>${items.slice(0, GROUP_MAX).map(row).join('')}${items.length > GROUP_MAX ? `<details><summary>${items.length - GROUP_MAX}건 더 보기</summary>${items.slice(GROUP_MAX).map(row).join('')}</details>` : ''}</div>`
        : '';
    })
    .join('');

  const body = `<main class="col">
<div class="top"><p class="date">${esc(day.label)} 아침, 지원 정책</p><h1>${greet}</h1>
<a class="mine" href="../find.html"><b>내 조건으로 직접 찾아보기</b><span>이 페이지는 사이트 주인의 조건으로 고른 결과예요. 사는 곳, 나이, 결혼, 자녀, 하는 일을 넣으면 나에게 맞는 지원을 바로 나눠 드려요.</span><i aria-hidden="true">→</i></a>
${d.isDemo ? '<p class="demo">지금은 [예시] 가짜 자료로 도는 시험판이에요. 공공데이터포털 키를 넣으면 실제 정책으로 바뀌어요.</p>' : ''}</div>
${lead ? `<section class="hero${hot(lead) ? '' : ' calm'}"><div class="lab">${hot(lead) ? '곧 마감돼요' : '가장 가까운 마감'}</div><div class="dd">${dText(lead)}</div>
<div class="t">${esc(lead.title)}</div><div class="m">${esc(lead.agency)}, ${deadlineText(lead)}${lead.needCheck ? ', 원문 확인 필요' : ''}</div><a class="go" href="${esc(lead.link)}">신청하러 가기</a></section>` : ''}
<div class="stats"><div class="stat"><div class="k">새로 올라옴</div><div class="v">${d.fresh.length}<small>건</small></div></div><div class="stat"><div class="k">30일 안 마감</div><div class="v">${within30}<small>건</small></div></div><div class="stat"><div class="k">신청 가능</div><div class="v">${d.all.length}<small>건</small></div></div></div>
${byDate.length ? `<section class="box"><h2>마감까지 남은 날</h2><p class="hint">막대가 짧을수록 마감이 가까워요. 누르면 신청 안내로 가요.</p>${byDate.slice(0, 6).map(lane).join('')}</section>` : ''}

<section class="sect"><h2>새로 올라온 정책<small>${d.fresh.length}</small></h2>
${d.fresh.length ? d.fresh.slice(0, CARD_MAX).map(card).join('') : '<div class="empty">어제 이후 새로 올라온 정책이 없어요.</div>'}
${d.fresh.length > CARD_MAX ? `<p class="more-note">나머지 ${d.fresh.length - CARD_MAX}건은 아래 "지역별로 보기"에 있어요.</p>` : ''}</section>

<section class="sect"><h2>지역별로 보기</h2>${groups || '<div class="empty">조건에 맞는 정책이 없어요.</div>'}</section>
<div class="next"><a href="ai.html">AI 모델 브리핑</a><a href="../index.html">지난 브리핑</a></div>
</main>
<footer>전국, 경상북도, 구미시 정책 가운데 내 조건에 맞는 것만 모았고, 마감이 지난 공고는 뺐어요. "원문 확인 필요"는 기관 게시판 글에서 마감일을 읽어 온 정책이라 신청 전에 원문으로 한 번 더 확인해 주세요.${d.all.some((p) => p.verdict) ? '<br>"AI 판단"은 Claude가 정책의 대상 조건을 내 조건과 비교해 본 결과예요. 소득·재산처럼 제가 모르는 조건이 있으면 "확인 필요"로 남겨요. AI도 틀릴 수 있으니 신청 전에 원문을 꼭 확인해 주세요. 분명히 해당하지 않는 정책은 목록에서 뺐어요.' : ''}${d.problems.length ? `<br>오늘 불러오지 못한 출처: ${esc(d.problems.join(', '))}` : ''}</footer>`;

  const html = `<!DOCTYPE html><html lang="ko" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>지원 정책 브리핑 ${esc(day.date)}</title>${THEME_HEAD}<style>${CSS}</style></head><body>
<nav class="nav" aria-label="브리핑 메뉴"><div class="in"><b><a href="../index.html" style="text-decoration:none">아침 브리핑</a></b><span><a href="ai.html">AI 모델</a><a href="policy.html" class="on">지원 정책</a><a href="../find.html">지원금 찾기</a><a href="../index.html">지난 브리핑</a>${SIZE_BTN}${THEME_BTN}</span></div></nav>
${body}<script>${THEME_FIX}${SCRIPT}</script>${messenger()}</body></html>`;
  const file = path.join(DOCS, day.date, 'policy.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  return file;
}
