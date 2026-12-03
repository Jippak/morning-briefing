// 디자인 시안 3개 (2026-12-03, 질문 54). 진짜 모델 데이터로 첫 화면 + 결론 + 표 + 정책 한 줄을 그린다.
// 결과: 시안\A-안내판.html, 시안\B-일기예보.html, 시안\C-포스터.html (GitHub에 올리지 않음)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, esc, kstNow } from '../src/util.js';
import { getModels, COMPANIES } from '../src/sources/openrouter.js';
import { getUsdKrw } from '../src/sources/extra.js';

const OUT = path.join(ROOT, '시안');
fs.mkdirSync(OUT, { recursive: true });

const models = await getModels();
const rate = await getUsdKrw().catch(() => null);
const day = kstNow();
const since = Date.now() / 1000 - 30 * 86400;
const rank = (m) => COMPANIES.findIndex((c) => c.name === m.company);
const fresh = models.filter((m) => m.created > since).sort((a, b) => (a.top === b.top ? (a.top ? rank(a) - rank(b) : 0) || b.created - a.created : a.top ? -1 : 1));
const paid = fresh.filter((m) => m.outputUsd > 0);
const cheap = [...paid].sort((a, b) => a.outputUsd - b.outputUsd)[0];
const dear = [...paid].sort((a, b) => b.outputUsd - a.outputUsd)[0];
const rows7 = fresh.slice(0, 7);
const latest = (c) => models.find((m) => m.company === c);
const big3 = ['Anthropic', 'OpenAI', 'Google'].map(latest);
const policy = [
  { d: 3, date: '12월 6일', title: '[예시] 구미시 청년 월세 지원', who: '구미시, 19~34세 청년 1인 가구' },
  { d: 20, date: '12월 23일', title: '[예시] 경상북도 청년 구직 활동비', who: '경상북도, 미취업 청년' },
];

const BRAND = { Anthropic: ['#D97757', '✻'], OpenAI: ['#10A37F', '❂'], Google: ['#4796E3', '✦'], Meta: ['#0866FF', '∞'], xAI: ['#777', '✕'], Mistral: ['#FA520F', '■'], DeepSeek: ['#4D6BFE', '◆'] };
const GEM = 'linear-gradient(90deg,#4796E3,#9B72CB,#D96570)';
const icon = (c, cls = 'mk') => `<span class="${cls}" style="${c === 'Google' ? `background:${GEM};-webkit-background-clip:text;background-clip:text;color:transparent` : `color:${c === 'OpenAI' ? 'currentColor' : BRAND[c]?.[0]}`}">${BRAND[c]?.[1] || '•'}</span>`;
const usd = (v) => `$${v < 1 ? v.toFixed(2) : v.toFixed(2)}`;
const won = (v) => (rate ? `${Math.round(v * rate).toLocaleString('ko-KR')}원` : '');
const md = (iso) => `${Number(iso.slice(5, 7))}.${Number(iso.slice(8, 10))}`;
const FONT = `@import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css");`;
const page = (title, css, body, js = '') =>
  `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${FONT}*{box-sizing:border-box}body{margin:0;font-family:"Pretendard Variable",Pretendard,"Malgun Gothic",sans-serif;word-break:keep-all}${css}</style></head><body>${body}${js ? `<script>${js}</script>` : ''}</body></html>`;

// ── A. 출발 안내판: 공항·역의 플랩식 안내판. 모델이 "출발"하는 시각표처럼 읽힌다.
{
  const flap = (s) => [...String(s)].map((ch) => `<i>${ch === ' ' ? '&nbsp;' : esc(ch)}</i>`).join('');
  const rows = rows7
    .map((m) => `<tr><td class="lamp" style="--c:${m.company === 'Google' ? '#9B72CB' : BRAND[m.company]?.[0]}"></td><td class="nm">${icon(m.company)}${esc(m.name)}</td><td>${esc(m.company)}</td><td class="t">${flap(md(m.released).padStart(5))}</td><td class="t">${flap(usd(m.inputUsd).padStart(6))}</td><td class="t">${flap(usd(m.outputUsd).padStart(6))}</td><td class="st">${m === cheap ? '<b class="ok">최저가</b>' : m === dear ? '<b class="hi">최고가</b>' : '<b>신규</b>'}</td></tr>`)
    .join('');
  const css = `
body{background:#1C1F23;color:#EDE6D6}
.top{display:flex;justify-content:space-between;align-items:center;padding:18px 40px;border-bottom:1px solid #2E3238;font-size:.9rem;color:#9AA0A6}
.top b{color:#F2C14E;font-weight:700;letter-spacing:.04em}
.hero{padding:56px 40px 40px;display:grid;grid-template-columns:auto 1fr;gap:48px;align-items:end}
.clock{display:flex;gap:6px}.clock i,.t i{font-style:normal;display:inline-flex;justify-content:center;align-items:center;background:#111316;border-radius:6px;position:relative;color:#F2C14E;font-variant-numeric:tabular-nums;box-shadow:inset 0 -1px 0 #2a2d31}
.clock i{width:86px;height:120px;font-size:5.4rem;font-weight:700}
.clock i::after,.t i::after{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:#000;opacity:.7}
.hero h1{font-size:clamp(2rem,4vw,3.4rem);margin:0;font-weight:800;letter-spacing:-.02em;line-height:1.2}
.hero p{color:#9AA0A6;margin:12px 0 0}
.board{margin:0 40px 32px;background:#15171A;border-radius:14px;padding:6px 0 10px;border:1px solid #2A2D31}
.board h2{font-size:.95rem;color:#F2C14E;margin:14px 24px 8px;font-weight:700}
table{width:100%;border-collapse:collapse}th{font-size:.75rem;color:#6F757C;font-weight:500;text-align:left;padding:8px 12px}
td{padding:9px 12px;border-top:1px solid #23262A;white-space:nowrap}
.nm{font-weight:700;font-size:1.02rem}.mk{display:inline-block;width:1.4em;font-weight:700}
.t i{width:22px;height:32px;margin-right:2px;font-size:1.05rem;font-weight:600}
.lamp{width:14px;padding-left:24px}.lamp::before{content:"";display:block;width:9px;height:9px;border-radius:50%;background:var(--c);box-shadow:0 0 10px var(--c)}
.st b{font-size:.8rem;padding:4px 10px;border-radius:4px;background:#24282D;color:#C9CDD2}.st b.ok{background:#173B2E;color:#6FE0A8}.st b.hi{background:#3B2417;color:#F0A26A}
.trio{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:0 40px 32px}
.trio div{background:#15171A;border:1px solid #2A2D31;border-radius:14px;padding:18px 20px}
.trio small{color:#6F757C}.trio p{margin:6px 0 2px;font-size:1.25rem;font-weight:800}.trio span.s{color:#9AA0A6;font-size:.88rem}
.pol td.t i{color:#FF6B5A}
@keyframes flip{0%{transform:rotateX(90deg)}100%{transform:rotateX(0)}}
.t i,.clock i{animation:flip .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--n,0) * 18ms)}
@media (prefers-reduced-motion:reduce){.t i,.clock i{animation:none}}
@media (max-width:760px){.hero{grid-template-columns:1fr;padding:32px 18px}.board,.trio{margin-left:12px;margin-right:12px}.trio{grid-template-columns:1fr}.clock i{width:60px;height:84px;font-size:3.6rem}.board{overflow-x:auto}.top{padding:14px 18px}}`;
  const body = `<div class="top"><b>아침 브리핑</b><span>${esc(day.label)}, AI 모델 출발 안내</span></div>
<section class="hero"><div class="clock">${flap('09:00')}</div><div><h1>새 모델 ${fresh.length}편이 출발했어요</h1><p>가격은 100만 토큰 기준, 원화는 오늘 환율이에요.</p></div></section>
<div class="trio">${big3.map((m) => `<div><small>${m.company} 최신</small><p>${icon(m.company)}${esc(m.name)}</p><span class="s">${md(m.released)} 등록, 출력 ${usd(m.outputUsd)} (${won(m.outputUsd)})</span></div>`).join('')}</div>
<div class="board"><h2>오늘의 출발 모델</h2><table><thead><tr><th></th><th>모델</th><th>회사</th><th>등록</th><th>입력</th><th>출력</th><th>상태</th></tr></thead><tbody>${rows}</tbody></table></div>
<div class="board pol"><h2>지원 정책 마감 안내</h2><table><tbody>${policy.map((p) => `<tr><td class="lamp" style="--c:${p.d <= 3 ? '#FF6B5A' : '#F2C14E'}"></td><td class="nm">${esc(p.title)}</td><td>${esc(p.who)}</td><td class="t">${flap(('D-' + p.d).padStart(4))}</td><td>${p.date} 마감</td></tr>`).join('')}</tbody></table></div>`;
  const js = `document.querySelectorAll('.t i,.clock i').forEach(function(e,i){e.style.setProperty('--n',i)})`;
  fs.writeFileSync(path.join(OUT, 'A-안내판.html'), page('시안 A 출발 안내판', css, body, js));
}

// ── B. AI 일기예보: 아침 일기예보처럼 "오늘의 AI 날씨"를 알려 준다. 등압선 지도 위에 회사별 예보.
{
  let iso = '';
  for (let k = 0; k < 9; k++) {
    const r = 120 + k * 70, cx = 980 + Math.sin(k) * 30, cy = 160 + k * 6;
    iso += `<ellipse cx="${cx}" cy="${cy}" rx="${r * 1.5}" ry="${r}" />`;
  }
  const css = `
body{background:#EAF1F5;color:#0F2A44}
.map{position:fixed;inset:0;z-index:-1;width:100%;height:100%}.map ellipse{fill:none;stroke:#BFD2DE;stroke-width:1.2}
.top{display:flex;justify-content:space-between;padding:20px 44px;font-size:.92rem}.top b{font-weight:800}.top span{color:#4D6A82}
.hero{padding:40px 44px 24px;display:grid;grid-template-columns:1.2fr 1fr;gap:40px;align-items:end}
.hero>div>small{display:inline-block;background:#0F2A44;color:#fff;padding:4px 12px;border-radius:99px;font-size:.8rem;font-weight:600}
.hero h1{font-size:clamp(2.2rem,5vw,4rem);font-weight:800;letter-spacing:-.03em;line-height:1.1;margin:16px 0 8px}
.hero p{color:#4D6A82;margin:0;font-size:1.05rem}
.temps{display:flex;gap:28px}.temps div{background:rgba(255,255,255,.75);backdrop-filter:blur(8px);border-radius:20px;padding:18px 22px;flex:1}
.temps small{color:#4D6A82;font-size:.82rem}.temps b{display:block;font-size:3rem;font-weight:200;letter-spacing:-.04em;line-height:1.1;font-variant-numeric:tabular-nums}.temps span{font-size:.88rem;color:#4D6A82}
.temps .lo b{color:#1D6FB8}.temps .hi b{color:#C8472D}
.fc{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;padding:16px 44px}
.fc>div{background:#fff;border-radius:22px;padding:22px;box-shadow:0 1px 0 #D5E2EA}
.fc .ic{font-size:2.6rem;line-height:1}.fc h3{margin:10px 0 2px;font-size:1.2rem}.fc p{margin:0;color:#4D6A82;font-size:.9rem}
.fc .tmp{font-size:2rem;font-weight:200;margin-top:10px;font-variant-numeric:tabular-nums}
.list{margin:16px 44px 24px;background:#fff;border-radius:22px;padding:8px 0}
.list h2{font-size:1rem;margin:16px 24px 6px}
.row{display:grid;grid-template-columns:1.6fr 1fr 1fr 1fr 2fr;gap:12px;align-items:center;padding:12px 24px;border-top:1px solid #EDF2F5;font-variant-numeric:tabular-nums}
.row .nm{font-weight:700}.mk{display:inline-block;width:1.4em;font-weight:700}
.gauge{height:8px;border-radius:4px;background:linear-gradient(90deg,#1D6FB8,#7FB2D9,#F2B35B,#C8472D);position:relative}.gauge i{position:absolute;top:-4px;width:4px;height:16px;border-radius:2px;background:#0F2A44}
.warn{margin:0 44px 40px;background:#FFF1EC;border:2px solid #F3B8A6;border-radius:22px;padding:18px 24px}
.warn h2{margin:0 0 8px;color:#C8472D;font-size:1rem}.warn p{margin:6px 0}.warn b{color:#C8472D}
@media (max-width:760px){.hero{grid-template-columns:1fr;padding:24px 18px}.fc{grid-template-columns:1fr;padding:12px 18px}.list,.warn{margin-left:12px;margin-right:12px}.row{grid-template-columns:1.4fr 1fr 1fr;font-size:.88rem}.row .g,.row .co{display:none}.top{padding:16px 18px}}`;
  const lo = Math.log10(0.05), hi = Math.log10(Math.max(...rows7.map((m) => m.outputUsd)));
  const pos = (v) => Math.max(0, Math.min(100, ((Math.log10(Math.max(v, 0.05)) - lo) / (hi - lo)) * 100));
  const body = `<svg class="map" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${iso}</svg>
<div class="top"><b>아침 브리핑</b><span>${esc(day.label)} 오전 9시 발표</span></div>
<section class="hero"><div><small>오늘의 AI 날씨</small><h1>새 모델 ${fresh.length}개,<br>가격은 대체로 맑음</h1><p>입력·출력 가격은 100만 토큰 기준이에요.</p></div>
<div class="temps"><div class="lo"><small>오늘 최저 출력가</small><b>${usd(cheap.outputUsd)}</b><span>${icon(cheap.company)}${esc(cheap.name)}</span></div><div class="hi"><small>오늘 최고 출력가</small><b>${usd(dear.outputUsd)}</b><span>${icon(dear.company)}${esc(dear.name)}</span></div></div></section>
<div class="fc">${big3.map((m) => `<div><div class="ic">${icon(m.company)}</div><h3>${esc(m.name)}</h3><p>${m.company}, ${md(m.released)} 등록</p><div class="tmp">${usd(m.outputUsd)}</div><p>${won(m.outputUsd)}</p></div>`).join('')}</div>
<div class="list"><h2>시간대별이 아니라 모델별 예보</h2>${rows7.map((m) => `<div class="row"><span class="nm">${icon(m.company)}${esc(m.name)}</span><span class="co">${m.company}</span><span>${usd(m.inputUsd)}</span><span>${usd(m.outputUsd)}</span><span class="g"><div class="gauge"><i style="left:${pos(m.outputUsd)}%"></i></div></span></div>`).join('')}</div>
<div class="warn"><h2>마감 특보</h2>${policy.map((p) => `<p><b>D-${p.d}</b> ${esc(p.title)} <span style="color:#4D6A82">(${p.date} 마감, ${esc(p.who)})</span></p>`).join('')}</div>`;
  fs.writeFileSync(path.join(OUT, 'B-일기예보.html'), page('시안 B AI 일기예보', css, body));
}

// ── C. 포스터: 큰 숫자 하나와 회사 색 면으로 밀어붙이는 잡지 표지·포스터.
{
  const css = `
body{background:#F4F4F1;color:#111}
.top{display:flex;justify-content:space-between;padding:20px 40px;font-weight:700}.top span{font-weight:500;color:#555}
.hero{display:grid;grid-template-columns:auto 1fr;gap:32px;align-items:end;padding:10px 40px 30px;border-bottom:6px solid #111}
.num{font-size:clamp(9rem,26vw,22rem);font-weight:900;line-height:.78;letter-spacing:-.08em}
.hero h1{font-size:clamp(2rem,4.2vw,3.6rem);font-weight:900;letter-spacing:-.04em;line-height:1.05;margin:0}
.hero p{font-size:1.1rem;color:#444;margin:14px 0 6px;max-width:34ch}
.blocks{display:grid;grid-template-columns:repeat(3,1fr)}
.blocks>div{padding:28px 30px 32px;color:#fff;min-height:240px;display:flex;flex-direction:column;justify-content:space-between}
.blocks .an{background:#D97757}.blocks .op{background:#10A37F}.blocks .go{background:${GEM}}
.blocks .ic{font-size:2.4rem;line-height:1}.blocks h3{font-size:1.9rem;font-weight:900;letter-spacing:-.03em;margin:12px 0 4px;line-height:1.1}.blocks p{margin:0;opacity:.9}
.blocks .pr{font-size:2.6rem;font-weight:800;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
.sec{display:grid;grid-template-columns:240px 1fr;gap:30px;padding:36px 40px;border-bottom:3px solid #111}
.sec h2{font-size:1.6rem;font-weight:900;letter-spacing:-.03em;margin:0;line-height:1.1}
.r{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:12px;padding:12px 0;border-top:1px solid #CFCFC9;font-variant-numeric:tabular-nums;align-items:baseline}
.r:first-child{border-top:0}.r .nm{font-weight:800;font-size:1.1rem}.r .big{font-size:1.4rem;font-weight:800}.mk{display:inline-block;width:1.3em}
.pol .r{grid-template-columns:110px 1fr}.pol .d{font-size:2.6rem;font-weight:900;letter-spacing:-.05em;line-height:1}.pol .d.hot{color:#D23B1E}
@media (max-width:760px){.hero{grid-template-columns:1fr;padding:10px 18px 24px}.blocks{grid-template-columns:1fr}.sec{grid-template-columns:1fr;padding:28px 18px}.r{grid-template-columns:1.6fr 1fr}.r .in,.r .co{display:none}.top{padding:16px 18px}}`;
  const body = `<div class="top">아침 브리핑<span>${esc(day.label)}</span></div>
<section class="hero"><div class="num">${fresh.length}</div><div><h1>새 AI 모델이<br>나왔어요</h1><p>가장 싼 새 모델은 ${esc(cheap.name)}, 출력 100만 토큰에 ${usd(cheap.outputUsd)}(${won(cheap.outputUsd)})예요.</p></div></section>
<div class="blocks">${big3.map((m, i) => `<div class="${['an', 'op', 'go'][i]}"><div><div class="ic">${BRAND[m.company][1]}</div><h3>${esc(m.name)}</h3><p>${m.company} 최신, ${md(m.released)} 등록</p></div><div class="pr">${usd(m.outputUsd)}<small style="font-size:1rem;font-weight:600"> 출력</small></div></div>`).join('')}</div>
<section class="sec"><h2>새 모델<br>${fresh.length}개</h2><div>${rows7.map((m) => `<div class="r"><span class="nm">${icon(m.company)}${esc(m.name)}</span><span class="co">${m.company}</span><span class="in">입력 ${usd(m.inputUsd)}</span><span class="big">${usd(m.outputUsd)}</span></div>`).join('')}</div></section>
<section class="sec pol"><h2>곧 마감되는<br>지원 정책</h2><div>${policy.map((p) => `<div class="r"><span class="d ${p.d <= 3 ? 'hot' : ''}">D-${p.d}</span><span><b>${esc(p.title)}</b><br><span style="color:#555">${p.date} 마감, ${esc(p.who)}</span></span></div>`).join('')}</div></section>`;
  fs.writeFileSync(path.join(OUT, 'C-포스터.html'), page('시안 C 포스터', css, body));
}

// 세 시안을 한 화면에서 고르는 비교 페이지
fs.writeFileSync(
  path.join(OUT, '시안 비교.html'),
  page('디자인 시안 비교', 'body{background:#ddd;padding:20px}h1{font-size:1.2rem}.g{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.g div{background:#fff;border-radius:10px;overflow:hidden}.g h2{font-size:1rem;margin:10px 14px}iframe{width:100%;height:760px;border:0}a{margin-left:8px;font-size:.85rem}',
    `<h1>디자인 시안 3개 (각 제목의 "크게 보기"로 한 화면에 열 수 있어요)</h1><div class="g">${[['A-안내판', 'A. 출발 안내판'], ['B-일기예보', 'B. AI 일기예보'], ['C-포스터', 'C. 포스터']].map(([f, t]) => `<div><h2>${t}<a href="${f}.html" target="_blank">크게 보기</a></h2><iframe src="${f}.html"></iframe></div>`).join('')}</div>`)
);
console.log('시안 3개 완료:', OUT);
