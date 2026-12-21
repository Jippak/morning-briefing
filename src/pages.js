// 웹 페이지 만들기 (GitHub Pages 에 올라갈 docs 폴더)
// AI 모델 페이지·지난 브리핑 목록. 지원 정책 페이지는 policy-page.js (디자인이 따로)
// 디자인 6차 (2026-12-03)
//  - 질문 56: 애플 아이폰 페이지처럼 스크롤하면 장면이 바뀐다.
//  - 질문 57: 첫 화면은 한눈 요약판, 애플식 장면은 "자세히 보기" 아래.
//  - 사용자 요청: 라이트·다크 모드 선택, 회사 아이콘은 공식 아이콘 그림(Lobe Icons, MIT)으로.
//  - 움직임 줄이기 설정을 켠 기기에서는 장면이 움직이지 않고 모두 펼쳐진 채로 보인다.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, esc } from './util.js';
import { ogTags, THEME_HEAD, THEME_BTN, THEME_FIX } from './theme.js';
import { modelKey } from './sources/epoch.js';
import { askSection, monthUsd } from './ask-section.js';
import { TASKS } from './recommend.js';
import { messenger, accountMenu } from './messenger.js';
export { renderPolicy } from './policy-page.js';

export const DOCS = path.join(ROOT, 'docs');

// 회사 → [이름표, 아이콘 파일, 막대 색]
const BRAND = {
  Anthropic: ['anthropic', 'claude-color', '#D97757'], OpenAI: ['openai', 'openai', '#10A37F'], Google: ['google', 'gemini-color', '#9B72CB'],
  Meta: ['meta', 'meta-color', '#0866FF'], xAI: ['xai', 'xai', '#8A8A8E'], Mistral: ['mistral', 'mistral-color', '#FA520F'], DeepSeek: ['deepseek', 'deepseek-color', '#4D6BFE'],
};
const slug = (c) => BRAND[c]?.[0] || 'etc';

// 아이콘 그림을 페이지에 한 번만 넣고(<symbol>), 쓰는 곳에서는 불러다 쓴다(<use>)
function buildSprite() {
  const dir = path.join(ROOT, 'src', 'logos');
  const parts = Object.values(BRAND).map(([s, file]) => {
    const f = path.join(dir, file + '.svg');
    if (!fs.existsSync(f)) return '';
    const svg = fs.readFileSync(f, 'utf8');
    const open = svg.match(/^<svg[^>]*>/)[0];
    const attr = (n) => (open.match(new RegExp(`${n}="([^"]*)"`)) || [])[1];
    const inner = svg.slice(open.length).replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '');
    const g = [attr('fill') && `fill="${attr('fill')}"`, attr('fill-rule') && `fill-rule="${attr('fill-rule')}"`].filter(Boolean).join(' ');
    return `<symbol id="lg-${s}" viewBox="${attr('viewBox') || '0 0 24 24'}"><g ${g}>${inner}</g></symbol>`;
  });
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${parts.join('')}</svg>`;
}
const logo = (c, cls = 'mk') => (BRAND[c] ? `<svg class="${cls}" aria-hidden="true"><use href="#lg-${slug(c)}"/></svg>` : `<span class="${cls} dot" aria-hidden="true">•</span>`);
export const mark = (c) => logo(c);
// 알림 목록에 쓸 회사 로고 그림(docs/img, GitHub Pages 에 함께 올라감)
export const logoPng = (c) => (BRAND[c] ? `img/${BRAND[c][1]}.png` : null);
export const BRAND_LIST = Object.values(BRAND).map(([s, file]) => [s, file]);
// 회사 여러 곳이면 묶음 그림(scripts/make-logo-combos.mjs 로 만든 것), 한 곳이면 그 회사 로고. 최대 3곳
export const logosPng = (companies) => {
  const known = Object.keys(BRAND).filter((c) => companies.includes(c)).slice(0, 3);
  if (!known.length) return null;
  return known.length === 1 ? logoPng(known[0]) : `img/combo-${known.map(slug).join('-')}.png`;
};

const CSS = `
@import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css");
:root{--bg:#000;--fg:#F5F5F7;--sub:#86868B;--alt:#161617;--alt-fg:#F5F5F7;--alt-sub:#A1A1A6;--card:#1C1C1E;--card-line:#2C2C2E;--line:#38383A;--track:#1C1C1E;
  --nav:rgba(22,22,23,.72);--navfg:rgba(245,245,247,.8);--navline:rgba(255,255,255,.08);--glass:rgba(255,255,255,.07);--glass-line:rgba(255,255,255,.1);--sum:#D2D2D7;--dot:#424245;--link:#2997FF;--shadow:none;
  --gem:linear-gradient(90deg,#4796E3,#9B72CB,#D96570);color-scheme:dark}
html[data-theme=light]{--bg:#FFFFFF;--fg:#1D1D1F;--sub:#6E6E73;--alt:#F5F5F7;--alt-fg:#1D1D1F;--alt-sub:#6E6E73;--card:#FFFFFF;--card-line:#D2D2D7;--line:#C7C7CC;--track:#E8E8ED;
  --nav:rgba(255,255,255,.75);--navfg:rgba(29,29,31,.8);--navline:rgba(0,0,0,.08);--glass:#FFFFFF;--glass-line:#D2D2D7;--shadow:0 1px 2px rgba(0,0,0,.04),0 8px 24px -12px rgba(0,0,0,.14);--sum:#424245;--dot:#D2D2D7;--link:#0066CC;color-scheme:light}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--fg);font:17px/1.5 "Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;-webkit-font-smoothing:antialiased}
html.big body{font-size:20px}
a{color:inherit}
a:focus-visible,button:focus-visible{outline:2px solid #2997FF;outline-offset:3px;border-radius:6px}

/* 위 메뉴 */
.nav{position:sticky;top:0;z-index:20;height:48px;background:var(--nav);-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);border-bottom:1px solid var(--navline)}
.nav .in{max-width:1000px;margin:0 auto;height:100%;display:flex;align-items:center;justify-content:space-between;padding:0 22px;font-size:.8rem}
.nav b{font-size:1rem;font-weight:700}
.nav span{display:flex;gap:22px;align-items:center}
.nav a{text-decoration:none;color:var(--navfg)}.nav a.on{color:var(--fg);font-weight:600}
.size,.theme{border:0;background:none;color:var(--navfg);font:inherit;cursor:pointer;padding:0}
.theme{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:99px;border:1px solid var(--line)}

/* 회사 아이콘 */
.mk{display:inline-block;width:1.15em;height:1.15em;vertical-align:-.2em;margin-right:.45em;flex:none;color:var(--fg)}
.light .mk,.sheet .mk{color:var(--alt-fg)}
.badge{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:#fff;color:#000;flex:none}
.badge svg{width:58%;height:58%}

/* 무대 공통 */
.stage{position:relative}
.pin{position:sticky;top:48px;height:calc(100vh - 48px);display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;text-align:center;padding:0 22px}
.eyebrow{font-size:clamp(1rem,1.8vw,1.3rem);font-weight:600;color:var(--sub);margin:0 0 10px}
.mega{font-size:clamp(3.2rem,10.5vw,8.6rem);font-weight:800;letter-spacing:-.045em;line-height:1.02;margin:0}
.big{font-size:clamp(2.2rem,6vw,4.6rem);font-weight:800;letter-spacing:-.035em;line-height:1.08;margin:0}
.lead{font-size:clamp(1.05rem,2vw,1.4rem);color:var(--sub);max-width:30em;margin:18px auto 0;font-weight:500}
.grad{background:linear-gradient(90deg,#F5B38A,#D97757 30%,#9B72CB 65%,#4796E3);-webkit-background-clip:text;background-clip:text;color:transparent}
html[data-theme=light] .grad{background:linear-gradient(90deg,#C8643F,#D97757 30%,#8A5CC4 65%,#2F7BD6);-webkit-background-clip:text;background-clip:text}

/* 0장: 한눈 요약판 (질문 57) */
.glance{position:relative;min-height:calc(100vh - 48px);display:flex;align-items:center;overflow:hidden;background:radial-gradient(60% 50% at 15% 0%,rgba(217,119,87,.16),transparent 70%),radial-gradient(50% 50% at 90% 10%,rgba(16,163,127,.13),transparent 70%),radial-gradient(60% 60% at 60% 110%,rgba(155,114,203,.16),transparent 70%),var(--bg)}
.glance .wrap{width:min(1080px,100%);margin:0 auto;padding:clamp(28px,5vh,56px) 22px}
.g-head{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;flex-wrap:wrap}
.g-head h1{font-size:clamp(2.4rem,6vw,4.4rem);font-weight:800;letter-spacing:-.04em;line-height:1.05;margin:0}
.g-sum{list-style:none;margin:18px 0 0;padding:0;font-size:clamp(1rem,1.6vw,1.15rem);color:var(--sum)}
.g-sum li{padding:3px 0}.g-sum li::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--fg);margin:0 12px 3px 2px}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:clamp(20px,4vh,36px)}
.card{background:var(--glass);border:1px solid var(--glass-line);box-shadow:var(--shadow);border-radius:22px;padding:20px 22px;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);min-width:0}
.card .k{font-size:.85rem;color:var(--sub);font-weight:600}
.card .v{font-size:clamp(2rem,4.2vw,3.2rem);font-weight:800;letter-spacing:-.04em;line-height:1.1;margin:6px 0 4px;font-variant-numeric:tabular-nums}
.card .s{font-size:.9rem;color:var(--sum);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.trio{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:14px}
.trio a{display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:18px;text-decoration:none;color:#fff;min-width:0}
.trio .badge{width:40px;height:40px}
.trio b{display:block;font-size:1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.trio small{display:block;font-size:.8rem;opacity:.88}
.more{display:inline-flex;align-items:center;gap:8px;color:var(--link);text-decoration:none;font-weight:600;font-size:.95rem;margin-top:clamp(18px,3vh,28px)}
.more:hover{text-decoration:underline}
#more,#tiles{scroll-margin-top:48px}

/* 1장: 큰 제목. 세 회사 아이콘이 떠 있다가 스크롤하면 커지며 흩어진다 */
.hero{height:170vh}
.orbs{position:absolute;inset:0;pointer-events:none}
.orb{position:absolute;width:clamp(5rem,12vw,10rem);height:clamp(5rem,12vw,10rem);color:var(--fg);
  transform:translate(-50%,-50%) translate(calc(var(--dx) * var(--p,0) * 1vw),calc(var(--dy) * var(--p,0) * 1vh)) scale(calc(1 + var(--p,0) * 1.6));
  opacity:calc(.9 - var(--p,0) * .9);filter:drop-shadow(0 0 40px var(--glow))}
.hero .copy{position:relative;opacity:calc(1 - var(--p,0) * 1.8);transform:translateY(calc(var(--p,0) * -60px))}
.scroll-hint{position:absolute;bottom:28px;left:0;right:0;font-size:.8rem;color:var(--sub);opacity:calc(1 - var(--p,0) * 4)}

/* 2장: 결론 숫자. 고정된 무대에서 장면이 차례로 바뀐다 */
.facts{height:320vh}
.fact{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 22px;opacity:0;transform:translateY(40px) scale(.97);transition:opacity .6s ease,transform .8s cubic-bezier(.2,.8,.2,1)}
.fact.on{opacity:1;transform:none}
.price{font-size:clamp(4.5rem,15vw,12rem);font-weight:800;letter-spacing:-.05em;line-height:1;font-variant-numeric:tabular-nums;margin:6px 0}
.fact .who{font-size:clamp(1.3rem,3vw,2.2rem);font-weight:700;display:flex;align-items:center;justify-content:center}
.fact .won{color:var(--sub);font-size:clamp(1rem,2vw,1.35rem);margin-top:8px}
.dots{position:absolute;bottom:34px;left:0;right:0;display:flex;gap:8px;justify-content:center}
.dots i{width:8px;height:8px;border-radius:50%;background:var(--dot);transition:background .3s,width .3s}.dots i.on{background:var(--fg);width:26px;border-radius:4px}

/* 3장: 3사 최신 (다른 색 무대) */
.light{background:var(--alt);color:var(--alt-fg)}
.light .eyebrow,.light .lead{color:var(--alt-sub)}
.sec{padding:clamp(90px,14vh,160px) 22px;max-width:1080px;margin:0 auto}
.sec.center{text-align:center}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:56px}
.tile{border-radius:28px;padding:30px 30px 30px;min-height:380px;display:flex;flex-direction:column;justify-content:space-between;color:#fff;text-align:left;position:relative;overflow:hidden}
.tile .badge{width:76px;height:76px;box-shadow:0 10px 30px rgba(0,0,0,.18)}
.tile h3{font-size:1.75rem;font-weight:800;letter-spacing:-.03em;margin:18px 0 4px;line-height:1.15}
.tile p{margin:0;opacity:.88;font-size:.95rem}
.tile .p{font-size:2.6rem;font-weight:800;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
.tile .p small{font-size:.95rem;font-weight:600;opacity:.8;margin-left:4px;letter-spacing:0}
.t-anthropic{background:radial-gradient(120% 90% at 20% 0%,#F0A07F 0%,#D97757 45%,#A9512F 100%)}
.t-openai{background:radial-gradient(120% 90% at 20% 0%,#3FD1A6 0%,#10A37F 45%,#0B6E56 100%)}
.t-google{background:radial-gradient(120% 90% at 20% 0%,#7DB4F0 0%,#4796E3 25%,#9B72CB 62%,#D96570 100%)}

/* 등장 효과 */
.rv{opacity:0;transform:translateY(48px);transition:opacity .9s ease,transform 1s cubic-bezier(.2,.8,.2,1)}
.rv.in{opacity:1;transform:none}
.rv.d1{transition-delay:.12s}.rv.d2{transition-delay:.24s}

/* 4장: 가격 막대 */
.bars{height:260vh}
.bars .pin{justify-content:flex-start;padding-top:9vh}
.chart{width:min(980px,100%);margin-top:5vh;text-align:left}
.row{display:grid;grid-template-columns:minmax(150px,230px) 1fr 86px;gap:16px;align-items:center;padding:7px 0}
.row .n{font-weight:700;font-size:clamp(.85rem,1.4vw,1rem);display:flex;align-items:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.track{height:14px;border-radius:7px;background:var(--track);overflow:hidden}
.fill{height:100%;border-radius:7px;width:calc(var(--w) * min(1, max(0, var(--p,0) * 1.9 - var(--i) * .05)))}
.row .v{text-align:right;font-variant-numeric:tabular-nums;font-weight:700;font-size:.95rem}
.f-anthropic{background:#D97757}.f-openai{background:#10A37F}.f-google{background:var(--gem)}.f-meta{background:#0866FF}.f-xai{background:#8A8A8E}.f-mistral{background:#FA520F}.f-deepseek{background:#4D6BFE}.f-etc{background:#2997FF}
.chart-note{color:var(--sub);font-size:.82rem;margin-top:18px}

/* 5장: 소식·표 */
.news{list-style:none;margin:48px 0 0;padding:0;text-align:left}
.news li{display:grid;grid-template-columns:120px 1fr;gap:20px;padding:22px 0;border-top:1px solid var(--line)}
.news li:last-child{border-bottom:1px solid var(--line)}
.news .d{color:var(--alt-sub);font-size:.9rem;font-variant-numeric:tabular-nums}
.news a{font-size:clamp(1.1rem,2.2vw,1.45rem);font-weight:700;letter-spacing:-.02em;text-decoration:none;line-height:1.35}
.news a:hover{text-decoration:underline}
.sheet{margin-top:44px;background:var(--card);border:1px solid var(--card-line);box-shadow:var(--shadow);border-radius:24px;overflow:hidden;text-align:left}
.g-tasks{margin:22px 0 4px}
.g-tasks p{margin:0 0 10px;font-size:.95rem;font-weight:600;color:var(--sub)}
.g-tasks div{display:flex;flex-wrap:wrap;gap:8px}
.g-tasks a{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:99px;border:1px solid var(--line);color:var(--fg);text-decoration:none;font-weight:600;font-size:.95rem}
.g-tasks a:hover{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.g-label{margin:clamp(26px,5vh,44px) 0 10px;padding-top:18px;border-top:1px solid var(--line);font-size:.95rem;font-weight:700;color:var(--fg)}
.g-label span{font-weight:500;color:var(--sub);margin-left:8px;font-size:.85rem}
.glance .trio{margin-top:0}
.g-calm{margin:14px 0 0;font-size:clamp(1rem,2vw,1.2rem);color:var(--sum);max-width:34em;line-height:1.6}
.glance .card .s{white-space:normal;overflow:visible;line-height:1.45}
@media (max-width:640px){.glance .cards{grid-template-columns:1fr}.glance .card .v{font-size:1.25rem}.glance .card .s{font-size:.85rem}.nav .size{display:none}.nav span{gap:10px;font-size:.76rem;white-space:nowrap}.nav b{font-size:.92rem;white-space:nowrap}}
.g-up{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.g-up li{display:flex;align-items:center;gap:12px;background:var(--glass);border:1px solid var(--glass-line);border-radius:16px;padding:12px 16px;min-width:0;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)}
.g-up .mk{flex:none}.g-up .nm{font-weight:700;white-space:nowrap}.g-up .when{font-size:.85rem;color:var(--sub);white-space:nowrap;font-weight:600}
.g-up .ds{font-size:.9rem;color:var(--sum);min-width:0;flex:1}.g-up .tag{font-size:.72rem;font-weight:700;padding:2px 9px;border-radius:999px;border:1px solid var(--line);color:var(--sub);white-space:nowrap}
.g-up .tag.of{border-color:currentColor;color:var(--fg)}
@media (max-width:640px){.g-up li{flex-wrap:wrap;gap:4px 10px}.g-up .ds{flex-basis:100%}}
.glance .card .v{display:flex;align-items:center;gap:0;font-size:clamp(1.15rem,2.2vw,1.45rem);line-height:1.3;overflow-wrap:anywhere}
.sheet table{border-collapse:separate;border-spacing:0;width:100%;table-layout:fixed;font-size:.92rem}
.sheet th,.sheet td{padding:14px 10px;text-align:left;border-bottom:1px solid var(--card-line);vertical-align:middle;overflow-wrap:anywhere}
.sheet tbody tr:last-child td{border-bottom:0}
.sheet th{font-weight:600;color:var(--alt-sub);font-size:.78rem;line-height:1.35;vertical-align:bottom;letter-spacing:0}
.sheet th:first-child,.sheet td:first-child{padding-left:26px;width:30%}
.sheet th:last-child,.sheet td:last-child{padding-right:26px}
.sheet td:first-child{font-weight:700;line-height:1.35}
.sheet td:first-child .nm{display:flex;align-items:center;gap:0}
.sheet .co{display:block;font-weight:500;font-size:.78rem;color:var(--sub);margin-top:2px}
.sheet col.c-date{width:9%}.sheet col.c-price{width:13%}.sheet col.c-score{width:8.75%}
.sheet td.num,.sheet th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.sheet th .won2{font-weight:500;white-space:normal}
.won2{display:block;color:var(--sub);font-size:.76rem}
.pub{display:inline-block;margin-left:5px;padding:1px 6px;border-radius:6px;font-size:.68rem;font-weight:700;text-decoration:none;background:rgba(255,159,10,.16);color:#C77700;vertical-align:1px}
html[data-theme=dark] .pub{color:#FFB340}
.sheet tr.group td{font-size:.8rem;font-weight:700;color:var(--alt-sub);padding-top:20px;width:auto}
@media (max-width:860px){
  .sheet table,.sheet tbody,.sheet tr,.sheet td{display:block;width:auto}
  .sheet colgroup,.sheet thead{display:none}
  .sheet tbody tr{display:grid;grid-template-columns:repeat(4,1fr);gap:10px 8px;padding:16px 18px;border-bottom:1px solid var(--card-line)}
  .sheet tbody tr:last-child{border-bottom:0}
  .sheet td,.sheet th:first-child,.sheet td:first-child,.sheet td:last-child{padding:0;border:0;width:auto}
  .sheet td:first-child{grid-column:1/-1;font-size:1.02rem}
  .sheet td.num{text-align:left;white-space:normal}
  .sheet td.c-date{grid-column:1/-1;order:9;font-size:.78rem;color:var(--sub)}
  .sheet td.c-price{grid-column:span 2}
  .sheet td[data-l]::before{content:attr(data-l);display:block;font-size:.72rem;font-weight:600;color:var(--alt-sub);margin-bottom:1px}
  .sheet td.c-date::before{display:inline;margin-right:6px}
  .sheet tr.group{display:block;padding:14px 18px 8px;background:transparent}
  .sheet tr.group td{padding:0}
}
.empty{color:var(--alt-sub);margin-top:30px;font-size:1.1rem}

footer{background:var(--alt);color:var(--alt-sub);font-size:.78rem;line-height:1.7;padding:24px 22px 60px;border-top:1px solid var(--line)}
footer .in{max-width:1000px;margin:0 auto}
.next{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:40px}
.next a{padding:12px 22px;border-radius:99px;border:1px solid var(--link);color:var(--link);text-decoration:none;font-weight:600}
.next a.fill-btn{background:#0071E3;border-color:#0071E3;color:#fff}

@media (max-width:760px){
  .tiles{grid-template-columns:1fr}.tile{min-height:280px}
  .row{grid-template-columns:120px 1fr 64px;gap:10px}
  .news li{grid-template-columns:1fr;gap:4px}
  .nav span{gap:12px}.theme .tx{display:none}
  .cards{gap:8px}.card{padding:14px 12px;border-radius:16px}.card .k{font-size:.72rem}.card .v{font-size:1.6rem}.card .s{font-size:.74rem;white-space:normal}
  .trio{grid-template-columns:1fr;gap:8px}.trio a{padding:10px 14px}
  .g-sum{font-size:.95rem}
}
@media (prefers-reduced-motion:reduce){
  .hero,.facts,.bars{height:auto}.pin{position:relative;height:auto;padding:90px 22px}
  .fact{position:relative;opacity:1;transform:none;padding:40px 22px}.dots{display:none}
  .orb{transform:translate(-50%,-50%)}.rv{opacity:1;transform:none}
  .fill{width:var(--w)}
}
`;


// 스크롤에 따라 장면을 바꾸는 작은 스크립트
const SCRIPT = String.raw`
(function(){
  var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stages=[].slice.call(document.querySelectorAll('[data-stage]'));
  function count(el){if(el.dataset.done)return;el.dataset.done=1;var to=+el.dataset.to,t0=null,pre=el.dataset.pre||'',dec=+(el.dataset.dec||0);
    if(still){el.textContent=pre+to.toFixed(dec);return;}
    function step(t){if(!t0)t0=t;var k=Math.min(1,(t-t0)/900);k=1-Math.pow(1-k,3);el.textContent=pre+(to*k).toFixed(dec);if(k<1)requestAnimationFrame(step);}
    requestAnimationFrame(step);}
  function tick(){
    stages.forEach(function(s){
      var r=s.getBoundingClientRect(),tot=r.height-innerHeight,p=tot>0?Math.min(1,Math.max(0,-r.top/tot)):(r.top<innerHeight*.5?1:0);
      s.style.setProperty('--p',p.toFixed(3));
      var facts=s.querySelectorAll('.fact');
      if(facts.length){var n=facts.length,k=Math.min(n-1,Math.floor(p*n*0.999));
        for(var i=0;i<n;i++){facts[i].classList.toggle('on',i===k);if(i===k){var c=facts[i].querySelector('[data-to]');if(c)count(c);}}
        var dots=s.querySelectorAll('.dots i');for(var j=0;j<dots.length;j++)dots[j].classList.toggle('on',j===k);}
    });
  }
  var io='IntersectionObserver' in window?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}})},{threshold:.18}):null;
  [].forEach.call(document.querySelectorAll('.rv'),function(el){io?io.observe(el):el.classList.add('in')});
  var q=false;addEventListener('scroll',function(){if(!q){q=true;requestAnimationFrame(function(){q=false;tick();});}},{passive:true});
  addEventListener('resize',tick);tick();
})();
`;


function layout({ title, page, body, depth = 1 }) {
  const up = depth ? '../' : '';
  const on = (p) => (p === page ? ' class="on"' : '');
  return `<!DOCTYPE html><html lang="ko" data-theme="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>${ogTags(title === '아침 브리핑' ? '아침 브리핑: AI 모델 소식과 맞춤 지원 정책' : title, 'AI 모델 소식과 맞춤 지원 정책을 매일 아침 정리해 드려요. Claude, GPT, Gemini의 새 모델과 내 조건에 맞는 지원금을 한눈에.')}${THEME_HEAD}<style>${CSS}</style></head><body>${buildSprite()}
<nav class="nav" aria-label="브리핑 메뉴"><div class="in"><b><a href="${up}index.html" style="text-decoration:none">아침 브리핑</a></b><span>${depth ? `<a href="ai.html"${on('ai')}>AI 모델</a><a href="policy.html"${on('policy')}>지원 정책</a>` : ''}${accountMenu()}${THEME_BTN}</span></div></nav>
${body}<script>${THEME_FIX}${SCRIPT}</script>${messenger()}</body></html>`;
}

const usd = (v) => (v === 0 ? '무료' : `$${v < 1 ? v.toFixed(3) : v.toFixed(2)}`);
const wonText = (v, rate) => (rate && v ? `약 ${Math.round(v * rate).toLocaleString('ko-KR')}원` : '');
const score = (s) => (s == null ? '–' : Number(s).toFixed(1));
// 점수 칸: 회사 발표값이면 작은 "발표" 표시와 원문 링크
const cell = (row, f) => {
  const v = row?.[f];
  if (v == null) return '–';
  const link = row.self?.[f];
  return link ? `${score(v)}<a class="pub" href="${esc(link)}" title="회사가 직접 발표한 값(제3자 측정 아님)">발표</a>` : score(v);
};
const md = (iso) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;

function modelTable(models, rate, scores, { grouped = false } = {}) {
  let last = '';
  const rows = models
    .map((m) => {
      const s = scores?.[modelKey(m.name)] || {};
      const group = grouped && m.company !== last ? `<tr class="group"><td colspan="8">${mark(m.company)}${esc(m.company)}</td></tr>` : '';
      last = m.company;
      return `${group}<tr><td><span class="nm">${mark(m.company)}${esc(m.name)}</span>${grouped ? '' : `<span class="co">${esc(m.company)}</span>`}</td><td class="num c-date" data-l="등록일">${m.released.slice(5).replace('-', '.')}</td>
<td class="num c-price" data-l="입력 가격">${usd(m.inputUsd)}<span class="won2">${wonText(m.inputUsd, rate)}</span></td><td class="num c-price" data-l="출력 가격">${usd(m.outputUsd)}<span class="won2">${wonText(m.outputUsd, rate)}</span></td>
<td class="num" data-l="종합">${score(s.overall)}</td><td class="num" data-l="추론">${cell(s, 'reasoning')}</td><td class="num" data-l="코딩">${cell(s, 'coding')}</td><td class="num" data-l="지식">${cell(s, 'knowledge')}</td></tr>`;
    })
    .join('');
  return `<div class="sheet"><table><colgroup><col><col class="c-date"><col class="c-price"><col class="c-price"><col class="c-score"><col class="c-score"><col class="c-score"><col class="c-score"></colgroup><thead><tr><th scope="col">모델</th><th scope="col" class="num">등록일</th><th scope="col" class="num">입력 가격<span class="won2">100만 토큰</span></th><th scope="col" class="num">출력 가격<span class="won2">100만 토큰</span></th><th scope="col" class="num">종합<span class="won2">AA 지수</span></th><th scope="col" class="num">추론<span class="won2">GPQA</span></th><th scope="col" class="num">코딩<span class="won2">SWE-bench</span></th><th scope="col" class="num">지식<span class="won2">SimpleQA</span></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

const ORBS = [
  ['Anthropic', 26, 34, -18, -22, 'rgba(217,119,87,.55)'],
  ['OpenAI', 74, 30, 20, -18, 'rgba(16,163,127,.5)'],
  ['Google', 50, 80, 0, 26, 'rgba(155,114,203,.6)'],
];
const orbs = () =>
  `<div class="orbs" aria-hidden="true">${ORBS.map(([c, x, y, dx, dy, glow]) => `<svg class="orb" style="left:${x}%;top:${y}%;--dx:${dx};--dy:${dy};--glow:${glow}"><use href="#lg-${slug(c)}"/></svg>`).join('')}</div>`;

export function renderAi(day, d) {
  const pool = d.newModels.length ? d.newModels : d.mainModels;
  const paid = pool.filter((m) => m.outputUsd > 0);
  const cheap = [...paid].sort((a, b) => a.outputUsd - b.outputUsd)[0];
  const dear = [...paid].sort((a, b) => b.outputUsd - a.outputUsd)[0];
  const newest = [...pool].sort((a, b) => b.created - a.created)[0];
  const word = d.newModels.length ? '새 모델' : '주요 모델';
  const latest = (c) => d.mainModels.find((m) => m.company === c);
  const cands = d.candidates || d.mainModels;
  const scored = cands.map((m) => ({ m, o: d.scores?.[modelKey(m.name)]?.overall })).filter((x) => x.o != null && x.m.outputUsd > 0);
  const best = [...scored].sort((a, b) => b.o - a.o)[0] || null;
  const value = best ? [...scored].filter((x) => x.m !== best.m && x.o >= best.o * 0.8).sort((a, b) => b.o / monthUsd(b.m) - a.o / monthUsd(a.m))[0] || null : null;
  const latestOne = d.newest || newest;
  const times = value ? Math.round(monthUsd(best.m) / monthUsd(value.m)) : 0;
  const bestWhy = best ? '성능 종합 점수가 가장 높아요' : '';
  const valueWhy = value ? `성능은 1위의 ${Math.round((value.o / best.o) * 100)}%인데${times >= 2 ? ` 값은 약 ${times}분의 1이에요` : ' 값이 더 싸요'}` : '';
  const fact = (eyebrow, m, value, sub) =>
    m ? `<div class="fact"><p class="eyebrow">${esc(eyebrow)}</p><div class="who">${mark(m.company)}${esc(m.name)}</div>${value}<div class="won">${sub}</div></div>` : '';
  const big = (t) => `<div class="price">${esc(t)}</div>`;
  const facts = [
    fact('가장 최근에 등록된 모델', latestOne, latestOne && big(md(latestOne.released)), latestOne ? `${esc(latestOne.company)}가 새로 내놓았어요` : ''),
    fact('가성비 좋은 모델', value?.m, big('가성비 1위'), esc(valueWhy)),
    fact('가장 좋은 모델', best?.m, big('성능 1위'), esc(bestWhy)),
  ].filter(Boolean);

  const chartModels = [...pool].sort((a, b) => b.outputUsd - a.outputUsd).slice(0, 10);
  const max = Math.max(...chartModels.map((m) => m.outputUsd), 1);
  const chart = chartModels
    .map((m, i) => `<div class="row"><span class="n">${mark(m.company)}${esc(m.name)}</span><div class="track"><div class="fill f-${slug(m.company)}" style="--w:${Math.max(2, (m.outputUsd / max) * 100).toFixed(1)}%;--i:${i}"></div></div><span class="v">${usd(m.outputUsd)}</span></div>`)
    .join('');

  // 새 모델 수는 '어제 브리핑 이후' 기준. 첫 실행만 최근 30일이라 그렇게 적는다. 없는 날은 없다고 분명히 쓴다
  // 새 모델이 없는 날에도 '없음' 대신 가장 최근에 나온 모델을 보여 준다(2026-12-14 사용자 요청)
  const nMain = (d.newMain || d.newModels).length;
  const headline = nMain ? `${d.firstRun ? '최근 30일 ' : ''}새 모델 ${nMain}개.` : latestOne ? `최신 모델, ${latestOne.name}.` : '오늘은 새 모델이 없어요.';
  // 출시 예정 모델: Claude가 매일 찾은 공식 발표·보도(src/sources/upcoming.js)
  const up = d.upcoming?.items || [];
  const upBlock = `<p class="g-label" id="upcoming">출시 예정 모델 <span>회사 공식 발표와 믿을 만한 언론 보도${d.upcoming?.cached ? ' · 오늘 검색이 막혀 최근 목록을 보여 드려요' : ''}</span></p>
  ${up.length ? `<ul class="g-up">${up.map((u) => `<li>${mark(u.company)}<span class="nm">${esc(u.name)}</span><span class="when">${esc(u.when)}</span><span class="ds">${esc(u.desc)}</span><a class="tag${u.kind === '공식' ? ' of' : ''}" href="${esc(u.source)}">${u.kind}</a></li>`).join('')}</ul>` : '<p class="g-calm">지금은 공식 발표나 믿을 만한 보도로 알려진 출시 예정 모델이 없어요.</p>'}`;
  const recent = d.recent || [];
  const sum = String(d.lines || '').split('\n').map((l) => l.replace(/^•\s*/, '').trim()).filter(Boolean);
  const card = (k, v, s) => `<div class="card"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`;
  const body = `
<section class="glance"><div class="wrap">
  <div class="g-head"><div><p class="eyebrow" style="margin-bottom:6px">${esc(day.label)} 아침, AI 모델</p><h1><span class="grad">${esc(headline)}</span></h1></div>
  ${d.firstRun ? '<p style="margin:0;color:var(--sub);font-size:.9rem">첫 실행: 최근 30일치</p>' : ''}</div>
  ${d.newModels.length || d.news?.length || d.priceChanges?.length ? `<ul class="g-sum">${sum.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '<p class="g-calm">어제 이후 새로 나온 모델도, 값이 바뀐 모델도 없어요. 지금 쓰기 좋은 모델은 아래에서 바로 골라 보세요.</p>'}
  ${d.recommend?.picks ? `<div class="g-tasks"><p>무슨 일에 쓰려고 하나요? 누르면 맞는 AI를 바로 알려 드려요.</p><div>${TASKS.map((t) => `<a href="#ask" data-go-task="${t.key}">${esc(t.label)}</a>`).join('')}</div></div>` : ''}
  <div class="cards">
    ${latestOne ? card('가장 최근에 나온 모델', `${mark(latestOne.company)}${esc(latestOne.name)}`, `${md(latestOne.released)} 등록`) : card('가장 최근에 나온 모델', '–', '')}
    ${value ? card('가성비 좋은 모델', `${mark(value.m.company)}${esc(value.m.name)}`, esc(valueWhy)) : card('가성비 좋은 모델', '–', '성능 점수가 아직 없어요')}
    ${best ? card('가장 좋은 모델', `${mark(best.m.company)}${esc(best.m.name)}`, esc(bestWhy)) : card('가장 좋은 모델', '–', '성능 점수가 아직 없어요')}
  </div>
  ${upBlock}
  <p class="g-label">회사별로 가장 새로운 모델 <span>Claude · GPT · Gemini</span></p>
  <div class="trio">${['Anthropic', 'OpenAI', 'Google'].map((c) => { const m = latest(c); return m ? `<a class="t-${slug(c)}" href="#tiles"><span class="badge">${logo(c, 'lg')}</span><span style="min-width:0"><b>${esc(m.name)}</b><small>${md(m.released)} 등록</small></span></a>` : ''; }).join('')}</div>
  <a class="more" href="#more">자세히 보기 ↓</a>
  <script>document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-go-task]');if(!a)return;var b=document.querySelector('#ask [data-task="'+a.getAttribute('data-go-task')+'"]');if(b)b.click()})</script>
</div></section>
<div id="more"></div>
<section class="stage hero" data-stage style="height:150vh"><div class="pin">${orbs()}
  <div class="copy"><p class="eyebrow">AI 모델 브리핑, ${esc(day.label)}</p><h1 class="mega"><span class="grad">${esc(headline)}</span></h1>
  <p class="lead">${d.firstRun ? '첫 실행이라 최근 30일 동안 등록된 대화형 AI 모델을 모았어요.' : d.newModels.length ? '어제 브리핑 이후 새로 등록된 대화형 AI 모델이에요.' : '어제 브리핑 이후 새로 등록된 모델은 없어요. 아래에서 최근 7일 동안 나온 모델과 주요 모델의 오늘 가격을 볼 수 있어요.'}</p></div>
  <div class="scroll-hint">아래로 내려 보세요</div></div></section>

${facts.length ? `<section class="stage facts" data-stage><div class="pin">${facts.join('')}<div class="dots">${facts.map(() => '<i></i>').join('')}</div></div></section>` : ''}

<section class="light" id="tiles"><div class="sec center">
  <p class="eyebrow rv">Claude, GPT, Gemini</p><h2 class="big rv d1">3사의 가장 새로운 모델.</h2>
  <div class="tiles">${['Anthropic', 'OpenAI', 'Google'].map((c, i) => { const m = latest(c); return m ? `<div class="tile t-${slug(c)} rv${i ? ' d' + i : ''}"><div><span class="badge">${logo(c, 'lg')}</span><h3>${esc(m.name)}</h3><p>${c}, ${md(m.released)} 등록</p></div><div class="p">${usd(m.outputUsd)}<small>출력</small><p style="font-size:.9rem;font-weight:500;letter-spacing:0">${wonText(m.outputUsd, d.rate)}</p></div></div>` : ''; }).join('')}</div>
</div></section>

${askSection(d.recommend, { rate: d.rate, models: [...(d.candidates || d.mainModels), ...(d.images || [])], logo })}

<section class="stage bars" data-stage><div class="pin">
  <p class="eyebrow">출력 가격 비교, 100만 토큰 기준</p><h2 class="big">한눈에 보는 값.</h2>
  <div class="chart">${chart}<p class="chart-note">회사 색으로 칠했어요. 원화는 오늘 환율(1달러 ${d.rate ? Math.round(d.rate).toLocaleString('ko-KR') + '원' : '불러오기 실패'})로 바꿔요.</p></div>
</div></section>

<section class="light"><div class="sec center">
  <p class="eyebrow rv">3사 공식 발표 (다른 회사는 3사에 버금가는 소식만)</p><h2 class="big rv d1">오늘의 소식.</h2>
  ${d.news.length ? `<ul class="news">${d.news.map((n) => `<li class="rv"><span class="d">${md(n.date)}<br>${mark(n.source.startsWith('Google') ? 'Google' : n.source)}${esc(n.source)}</span><a href="${esc(n.link)}">${esc(n.ko || n.title)}</a></li>`).join('')}</ul>` : '<p class="empty rv">최근 3일 동안 3사의 모델 관련 공식 소식이 없어요.</p>'}
  <p class="lead rv" style="font-size:.95rem">회사가 직접 발표한 성능 수치는 회사가 잰 값이에요.</p>
</div>
<div class="sec center" style="padding-top:0">
  <p class="eyebrow rv">전체 표</p><h2 class="big rv d1">${d.newModels.length ? '새 모델 자세히.' : recent.length ? '최근 7일에 나온 모델.' : '새 모델.'}</h2>
  ${d.newModels.length ? modelTable(d.newModels, d.rate, d.scores) : recent.length ? `<p class="lead rv">어제 이후 새 모델은 없어요. 대신 최근 7일 동안 등록된 모델이에요.</p>${modelTable(recent, d.rate, d.scores)}` : '<p class="empty">어제 이후 새로 등록된 모델이 없고, 최근 7일 동안 나온 모델도 없어요.</p>'}
  <h2 class="big rv" style="margin-top:110px">주요 모델.</h2><p class="lead rv">Claude, GPT, Gemini는 최신 3개씩, 다른 회사는 최신 1개씩이에요.</p>
  ${modelTable(d.mainModels, d.rate, d.scores, { grouped: true })}
  ${d.priceChanges.length ? `<h2 class="big rv" style="margin-top:110px">가격이 바뀐 모델.</h2><ul class="news">${d.priceChanges.map((c) => `<li><span class="d">변동</span><span style="font-weight:700">${esc(c.name)}: 입력 ${usd(c.before[0])} → ${usd(c.after[0])}, 출력 ${usd(c.before[1])} → ${usd(c.after[1])}</span></li>`).join('')}</ul>` : ''}
  <div class="next"><a href="policy.html">지원 정책 브리핑 보기</a><a href="../index.html">지난 브리핑</a></div>
</div></section>
<footer><div class="in">출처: 출시 예정 모델은 Claude가 매일 아침 검색한 회사 공식 발표와 언론 보도예요(근거 글이 회사 사이트면 '공식', 언론사면 '보도'로 표시하고, 꼬리표를 누르면 근거 글이 열려요). OpenRouter 모델 목록(가격, 등록일), Anthropic 뉴스 페이지와 OpenAI·Google·Mistral 공식 블로그 RSS(최근 3일), 최신 모델은 Claude·GPT·Gemini 3사 모델이고 다른 회사 모델은 종합 점수가 3사 최고 점수의 90% 이상일 때만 넣어요, 환율 open.er-api.com. 성능 점수: 종합은 Artificial Analysis(추론 강도 설정 가운데 가장 높은 점수), 추론(GPQA Diamond)·코딩(SWE-bench Verified)·지식(SimpleQA Verified)은 Epoch AI 측정값(CC BY 4.0)이에요. "발표" 표시는 Epoch 측정이 아직 없어 회사 발표문에서 가져온 값이라 공정한 비교가 아닐 수 있어요. 점수는 0~100이고 높을수록 좋아요. 회사 아이콘: Lobe Icons(MIT), 각 상표는 해당 회사의 것이에요.${d.problems.length ? `<br>오늘 불러오지 못한 출처: ${esc(d.problems.join(', '))}` : ''}</div></footer>`;
  return write(`${day.date}/ai.html`, layout({ title: `AI 모델 브리핑 ${day.date}`, page: 'ai', body }));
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
  // 정부24 자료를 못 받은 날은 지원 정책 페이지를 만들지 않는다(2026-12-21). 없는 페이지로는 링크하지 않는다
  const hasPol = (x) => fs.existsSync(path.join(DOCS, x, 'policy.html'));
  const latestPol = days.find(hasPol);
  const body = `
<section class="stage hero" data-stage style="height:130vh"><div class="pin">${orbs()}
  <div class="copy"><p class="eyebrow">매일 오전 8시</p><h1 class="mega"><span class="grad">아침 브리핑.</span></h1>
  <p class="lead">새로 나온 AI 모델의 가격과 성능, 그리고 내 조건에 맞는 지원 정책을 매일 정리해요.</p>
  ${latest ? `<div class="next" style="margin-top:30px"><a class="fill-btn" href="${latest}/ai.html">오늘의 AI 모델</a>${latestPol ? `<a href="${latestPol}/policy.html">${latestPol === latest ? '오늘의' : '지난'} 지원 정책</a>` : ''}</div>` : ''}</div></div></section>
<section class="light"><div class="sec center">
  <p class="eyebrow rv">쌓인 기록</p><h2 class="big rv d1">지난 브리핑 ${days.length}일.</h2>
  <ul class="news">${days.map((x) => `<li class="rv"><span class="d">${x.slice(0, 4)}년</span><span><a href="${x}/ai.html">${md(x)} AI 모델 브리핑</a>${hasPol(x) ? `<br><a href="${x}/policy.html" style="font-size:1rem;color:var(--link)">지원 정책 브리핑</a>` : ''}</span></li>`).join('')}</ul>
</div></section>
<footer><div class="in">슬랙 #ai-소식 채널에는 매일 오전 8시 무렵 AI 소식 세 줄과 이 페이지 링크가 올라와요. 지원 정책은 카카오톡과 이 페이지에서 볼 수 있어요.</div></footer>`;
  // 링크 미리 보기 그림
  try { fs.mkdirSync(path.join(DOCS, 'img'), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'src', 'og.png'), path.join(DOCS, 'img', 'og.png')); } catch { /* 그림이 없어도 페이지는 만든다 */ }
  // 알림 목록에 붙는 아이콘 그림
  try { const from = path.join(ROOT, 'src', 'kakao-icons'); for (const f of fs.readdirSync(from)) if (f.endsWith('.png')) fs.copyFileSync(path.join(from, f), path.join(DOCS, 'img', 'k-' + f)); } catch { /* 그림이 없어도 페이지는 만든다 */ }
  // now.html: 늘 가장 새 AI 모델 페이지로 넘겨 준다(주소 끝의 # 뒤 글자도 그대로 넘긴다). 시연 링크가 날마다 바뀌지 않게
  if (latest) write('now.html', `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>아침 브리핑</title>${ogTags('아침 브리핑: AI 모델 소식과 맞춤 지원 정책', 'AI 모델 소식과 맞춤 지원 정책을 매일 아침 정리해 드려요. Claude, GPT, Gemini의 새 모델과 내 조건에 맞는 지원금을 한눈에.')}<meta name="robots" content="noindex"></head><body><p><a href="${latest}/ai.html">오늘의 AI 모델 브리핑으로 가기</a></p><script>location.replace('${latest}/ai.html'+location.hash)</script></body></html>`);
  return write('index.html', layout({ title: '아침 브리핑', page: 'index', body, depth: 0 }));
}

function write(rel, html) {
  const file = path.join(DOCS, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  return file;
}
