// 웹 페이지 만들기 (GitHub Pages 에 올라갈 docs 폴더)
// 디자인 5차 (2026-12-03, 질문 56: "애플 아이폰 페이지처럼")
//  - 한 화면에 이야기 하나. 스크롤하면 장면이 바뀐다(고정된 무대 위에서 숫자·막대·카드가 바뀜).
//  - 검정 무대와 밝은 회색 무대를 번갈아 쓴다. 큰 굵은 글자, 가운데 정렬.
//  - 회사 기호·색은 하단 상태 줄(Herdr)과 같은 생각(사용자가 "완벽해"라고 함). GPT 막대는 공식 초록.
//  - 움직임 줄이기 설정을 켠 기기에서는 장면이 움직이지 않고 모두 펼쳐진 채로 보인다.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, esc } from './util.js';

export const DOCS = path.join(ROOT, 'docs');

const BRAND = {
  Anthropic: ['anthropic', '✻', '#D97757'], OpenAI: ['openai', '❂', '#10A37F'], Google: ['google', '✦', '#9B72CB'],
  Meta: ['meta', '∞', '#0866FF'], xAI: ['xai', '✕', '#8A8A8E'], Mistral: ['mistral', '■', '#FA520F'], DeepSeek: ['deepseek', '◆', '#4D6BFE'],
};
const slug = (c) => BRAND[c]?.[0] || 'etc';
const glyph = (c) => BRAND[c]?.[1] || '•';
export const mark = (c) => `<span class="mk mk-${slug(c)}" aria-hidden="true">${glyph(c)}</span>`;

const CSS = `
@import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css");
:root{--ink:#1D1D1F;--gray:#86868B;--soft:#F5F5F7;--line:#D2D2D7;--due:#FF453A;
  --gem:linear-gradient(90deg,#4796E3,#9B72CB,#D96570)}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:#000;color:#F5F5F7;font:17px/1.5 "Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;-webkit-font-smoothing:antialiased}
html.big body{font-size:20px}
a{color:inherit}
a:focus-visible,button:focus-visible{outline:2px solid #2997FF;outline-offset:3px;border-radius:6px}

/* 위 메뉴 */
.nav{position:sticky;top:0;z-index:20;height:48px;background:rgba(22,22,23,.72);-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);border-bottom:1px solid rgba(255,255,255,.08)}
.nav .in{max-width:1000px;margin:0 auto;height:100%;display:flex;align-items:center;justify-content:space-between;padding:0 22px;font-size:.8rem}
.nav b{font-size:1rem;font-weight:700}
.nav span{display:flex;gap:22px;align-items:center}
.nav a{text-decoration:none;color:rgba(245,245,247,.8)}.nav a.on{color:#fff;font-weight:600}
.size{border:0;background:none;color:rgba(245,245,247,.8);font:inherit;cursor:pointer;padding:0}

/* 무대 공통 */
.stage{position:relative}
.pin{position:sticky;top:48px;height:calc(100vh - 48px);display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;text-align:center;padding:0 22px}
.eyebrow{font-size:clamp(1rem,1.8vw,1.3rem);font-weight:600;color:var(--gray);margin:0 0 10px}
.mega{font-size:clamp(3.2rem,10.5vw,8.6rem);font-weight:800;letter-spacing:-.045em;line-height:1.02;margin:0}
.big{font-size:clamp(2.2rem,6vw,4.6rem);font-weight:800;letter-spacing:-.035em;line-height:1.08;margin:0}
.lead{font-size:clamp(1.05rem,2vw,1.4rem);color:var(--gray);max-width:30em;margin:18px auto 0;font-weight:500}
.grad{background:linear-gradient(90deg,#F5B38A,#D97757 30%,#9B72CB 65%,#4796E3);-webkit-background-clip:text;background-clip:text;color:transparent}

/* 1장: 첫 화면. 세 회사 기호가 떠 있다가 스크롤하면 커지며 흩어진다 */
.hero{height:170vh}
.orbs{position:absolute;inset:0;pointer-events:none}
.orb{position:absolute;font-size:clamp(5rem,13vw,11rem);line-height:1;font-weight:700;
  transform:translate(-50%,-50%) translate(calc(var(--dx) * var(--p,0) * 1vw),calc(var(--dy) * var(--p,0) * 1vh)) scale(calc(1 + var(--p,0) * 1.6));
  opacity:calc(.9 - var(--p,0) * .9);filter:drop-shadow(0 0 40px var(--glow))}
.hero .copy{position:relative;opacity:calc(1 - var(--p,0) * 1.8);transform:translateY(calc(var(--p,0) * -60px))}
.scroll-hint{position:absolute;bottom:28px;left:0;right:0;font-size:.8rem;color:var(--gray);opacity:calc(1 - var(--p,0) * 4)}

/* 0장: 한눈 요약판 (질문 57). 열자마자 한 화면 안에서 오늘 내용이 끝난다 */
.glance{position:relative;min-height:calc(100vh - 48px);display:flex;align-items:center;overflow:hidden;background:radial-gradient(60% 50% at 15% 0%,rgba(217,119,87,.16),transparent 70%),radial-gradient(50% 50% at 90% 10%,rgba(16,163,127,.13),transparent 70%),radial-gradient(60% 60% at 60% 110%,rgba(155,114,203,.16),transparent 70%),#000}
.glance .wrap{width:min(1080px,100%);margin:0 auto;padding:clamp(28px,5vh,56px) 22px}
.g-head{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;flex-wrap:wrap}
.g-head h1{font-size:clamp(2.4rem,6vw,4.4rem);font-weight:800;letter-spacing:-.04em;line-height:1.05;margin:0}
.g-sum{list-style:none;margin:18px 0 0;padding:0;font-size:clamp(1rem,1.6vw,1.15rem);color:#D2D2D7}
.g-sum li{padding:3px 0}.g-sum li::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#F5F5F7;margin:0 12px 3px 2px}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:clamp(20px,4vh,36px)}
.card{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);border-radius:22px;padding:20px 22px;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);min-width:0}
.card .k{font-size:.85rem;color:var(--gray);font-weight:600}
.card .v{font-size:clamp(2rem,4.2vw,3.2rem);font-weight:800;letter-spacing:-.04em;line-height:1.1;margin:6px 0 4px;font-variant-numeric:tabular-nums}
.card .s{font-size:.9rem;color:#D2D2D7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card .v.hot{color:#FF6961}
.trio{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:14px}
.trio a{display:flex;align-items:center;gap:12px;padding:14px 18px;border-radius:18px;text-decoration:none;color:#fff;min-width:0}
.trio .g2{font-size:1.9rem;line-height:1;flex:none}
.trio b{display:block;font-size:1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.trio small{display:block;font-size:.8rem;opacity:.85}
#more,#tiles{scroll-margin-top:48px}
.more{display:inline-flex;align-items:center;gap:8px;color:#2997FF;text-decoration:none;font-weight:600;font-size:.95rem;margin-top:clamp(18px,3vh,28px)}
.more:hover{text-decoration:underline}
.mini{list-style:none;margin:14px 0 0;padding:0}
.mini li{display:grid;grid-template-columns:76px 1fr auto;gap:16px;align-items:center;padding:12px 18px;border-radius:16px;background:rgba(255,255,255,.06);margin-bottom:8px}
.mini .dd{font-weight:800;font-size:1.25rem;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.mini .dd.hot{color:#FF6961}
.mini b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mini small{color:var(--gray);font-size:.82rem}
.mini .btn{margin:0;padding:7px 16px;font-size:.85rem}

/* 2장: 결론 숫자. 고정된 무대에서 세 장면이 차례로 바뀐다 */
.facts{height:320vh;background:#000}
.fact{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 22px;opacity:0;transform:translateY(40px) scale(.97);transition:opacity .6s ease,transform .8s cubic-bezier(.2,.8,.2,1)}
.fact.on{opacity:1;transform:none}
.price{font-size:clamp(4.5rem,15vw,12rem);font-weight:800;letter-spacing:-.05em;line-height:1;font-variant-numeric:tabular-nums;margin:6px 0}
.fact .who{font-size:clamp(1.3rem,3vw,2.2rem);font-weight:700;display:flex;align-items:center;gap:12px;justify-content:center}
.fact .won{color:var(--gray);font-size:clamp(1rem,2vw,1.35rem);margin-top:8px}
.dots{position:absolute;bottom:34px;left:0;right:0;display:flex;gap:8px;justify-content:center}
.dots i{width:8px;height:8px;border-radius:50%;background:#424245;transition:background .3s,width .3s}.dots i.on{background:#F5F5F7;width:26px;border-radius:4px}

/* 3장: 3사 최신. 밝은 무대에 큰 타일 세 개가 차례로 떠오른다 */
.light{background:var(--soft);color:var(--ink)}
.light .eyebrow,.light .lead{color:#6E6E73}
.sec{padding:clamp(90px,14vh,160px) 22px;max-width:1080px;margin:0 auto}
.sec.center{text-align:center}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:56px}
.tile{border-radius:28px;padding:34px 30px 30px;min-height:380px;display:flex;flex-direction:column;justify-content:space-between;color:#fff;text-align:left;position:relative;overflow:hidden}
.tile .g{font-size:4.2rem;line-height:1}
.tile h3{font-size:1.75rem;font-weight:800;letter-spacing:-.03em;margin:16px 0 4px;line-height:1.15}
.tile p{margin:0;opacity:.85;font-size:.95rem}
.tile .p{font-size:2.6rem;font-weight:800;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
.tile .p small{font-size:.95rem;font-weight:600;opacity:.8;margin-left:4px;letter-spacing:0}
.t-anthropic{background:radial-gradient(120% 90% at 20% 0%,#F0A07F 0%,#D97757 45%,#A9512F 100%)}
.t-openai{background:radial-gradient(120% 90% at 20% 0%,#3FD1A6 0%,#10A37F 45%,#0B6E56 100%)}
.t-google{background:radial-gradient(120% 90% at 20% 0%,#7DB4F0 0%,#4796E3 25%,#9B72CB 62%,#D96570 100%)}

/* 등장 효과 */
.rv{opacity:0;transform:translateY(48px);transition:opacity .9s ease,transform 1s cubic-bezier(.2,.8,.2,1)}
.rv.in{opacity:1;transform:none}
.rv.d1{transition-delay:.12s}.rv.d2{transition-delay:.24s}

/* 4장: 가격 막대. 스크롤하면 막대가 자란다 */
.bars{height:260vh;background:#000}
.bars .pin{justify-content:flex-start;padding-top:9vh}
.chart{width:min(980px,100%);margin-top:5vh;text-align:left}
.row{display:grid;grid-template-columns:minmax(150px,230px) 1fr 86px;gap:16px;align-items:center;padding:7px 0}
.row .n{font-weight:700;font-size:clamp(.85rem,1.4vw,1rem);display:flex;align-items:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.track{height:14px;border-radius:7px;background:#1C1C1E;overflow:hidden}
.fill{height:100%;border-radius:7px;width:calc(var(--w) * min(1, max(0, var(--p,0) * 1.9 - var(--i) * .05)))}
.row .v{text-align:right;font-variant-numeric:tabular-nums;font-weight:700;font-size:.95rem}
.f-anthropic{background:#D97757}.f-openai{background:#10A37F}.f-google{background:var(--gem)}.f-meta{background:#0866FF}.f-xai{background:#8A8A8E}.f-mistral{background:#FA520F}.f-deepseek{background:#4D6BFE}.f-etc{background:#2997FF}
.chart-note{color:var(--gray);font-size:.82rem;margin-top:18px}

/* 회사 기호 */
.mk{display:inline-block;width:1.3em;text-align:center;font-weight:700;margin-right:6px;flex:none}
.mk-anthropic{color:#D97757}.mk-openai{color:currentColor}.mk-meta{color:#0866FF}.mk-xai{color:currentColor}.mk-mistral{color:#FA520F}.mk-deepseek{color:#4D6BFE}
.mk-google{background:var(--gem);-webkit-background-clip:text;background-clip:text;color:transparent}

/* 5장: 소식·표 (밝은 무대) */
.news{list-style:none;margin:48px 0 0;padding:0;text-align:left}
.news li{display:grid;grid-template-columns:110px 1fr;gap:20px;padding:22px 0;border-top:1px solid var(--line)}
.news li:last-child{border-bottom:1px solid var(--line)}
.news .d{color:#6E6E73;font-size:.9rem;font-variant-numeric:tabular-nums}
.news a{font-size:clamp(1.1rem,2.2vw,1.45rem);font-weight:700;letter-spacing:-.02em;text-decoration:none;line-height:1.35}
.news a:hover{text-decoration:underline}
.sheet{margin-top:44px;background:#fff;border-radius:24px;overflow:hidden;text-align:left}
.scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{border-collapse:separate;border-spacing:0;width:100%;min-width:880px;font-size:.92rem}
th,td{padding:13px 16px;text-align:left;white-space:nowrap;border-bottom:1px solid #E8E8ED}
tbody tr:last-child td{border-bottom:0}
th{font-weight:600;color:#6E6E73;font-size:.78rem;background:#fff}
th:first-child,td:first-child{position:sticky;left:0;background:#fff;z-index:1;padding-left:26px}
td:first-child{font-weight:700}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
.won2{display:block;color:#86868B;font-size:.76rem}
tr.group td{font-size:.8rem;font-weight:700;color:#6E6E73;padding-top:20px;background:#fff}
.empty{color:#6E6E73;margin-top:30px;font-size:1.1rem}

/* 정책: 마감 숫자 무대 */
.dday{font-size:clamp(6rem,22vw,17rem);font-weight:800;letter-spacing:-.06em;line-height:.95;font-variant-numeric:tabular-nums}
.dday.hot{background:linear-gradient(180deg,#FF8A65,#FF453A);-webkit-background-clip:text;background-clip:text;color:transparent}
.ptitle{font-size:clamp(1.3rem,3vw,2.2rem);font-weight:800;letter-spacing:-.03em;margin:14px 0 6px}
.pmeta{color:var(--gray);font-size:clamp(.95rem,1.8vw,1.15rem)}
.flag{display:inline-block;font-size:.75rem;font-weight:700;padding:3px 10px;border-radius:99px;background:rgba(255,69,58,.15);color:#FF6961;margin-left:8px;vertical-align:4px}
.light .flag{background:#FFE5E3;color:#D70015}
.btn{display:inline-block;margin-top:22px;padding:12px 24px;border-radius:99px;background:#0071E3;color:#fff;text-decoration:none;font-weight:600;font-size:1rem}
.btn:hover{background:#0077ED}
.timeline{position:relative;width:min(900px,100%);height:120px;margin:60px auto 0}
.timeline .axis{position:absolute;left:0;right:0;top:60px;height:2px;background:#D2D2D7}
.timeline .zone{position:absolute;left:0;top:40px;height:42px;width:10%;background:#FFE5E3;border-radius:10px}
.timeline i{position:absolute;top:61px;width:18px;height:18px;border-radius:50%;background:var(--ink);transform:translate(-50%,-50%) scale(calc(min(1, max(0, var(--p,0) * 3 - var(--i) * .3))));border:3px solid var(--soft)}
.timeline i.hot{background:#FF453A}
.timeline span{position:absolute;top:92px;transform:translateX(-50%);font-size:.8rem;color:#6E6E73;white-space:nowrap}
.plist{list-style:none;margin:40px 0 0;padding:0;text-align:left}
.plist li{display:grid;grid-template-columns:130px 1fr auto;gap:24px;align-items:center;padding:26px 0;border-top:1px solid var(--line)}
.plist li:last-child{border-bottom:1px solid var(--line)}
.plist .dd{font-size:2.4rem;font-weight:800;letter-spacing:-.04em;line-height:1}
.plist .dd.hot{color:#D70015}
.plist .dd small{display:block;font-size:.8rem;font-weight:500;color:#6E6E73;letter-spacing:0;margin-top:4px}
.plist h3{margin:0 0 4px;font-size:1.2rem;letter-spacing:-.02em}
.plist p{margin:0;color:#6E6E73;font-size:.92rem}
.plist .btn{margin:0;padding:9px 18px;font-size:.88rem}
.demo{max-width:780px;margin:0 auto;padding:14px 20px;border-radius:14px;background:rgba(255,214,10,.14);color:#FFD60A;font-size:.92rem;text-align:center}

footer{background:var(--soft);color:#6E6E73;font-size:.78rem;line-height:1.7;padding:24px 22px 60px;border-top:1px solid var(--line)}
footer .in{max-width:1000px;margin:0 auto}
.next{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin-top:40px}
.next a{padding:12px 22px;border-radius:99px;border:1px solid #0071E3;color:#0071E3;text-decoration:none;font-weight:600}

@media (max-width:760px){
  .tiles{grid-template-columns:1fr}.tile{min-height:280px}
  .row{grid-template-columns:120px 1fr 64px;gap:10px}
  .news li{grid-template-columns:1fr;gap:4px}
  .plist li{grid-template-columns:92px 1fr;gap:16px}.plist li .act{grid-column:2}
  .nav span{gap:14px}
  .cards{gap:8px}.card{padding:14px 12px;border-radius:16px}.card .k{font-size:.72rem}.card .v{font-size:1.6rem}.card .s{font-size:.74rem;white-space:normal}
  .trio{grid-template-columns:1fr;gap:8px}.trio a{padding:10px 14px}
  .g-sum{font-size:.95rem}
  .mini li{grid-template-columns:60px 1fr;padding:10px 14px}.mini .btn{display:none}
}
@media (prefers-reduced-motion:reduce){
  .hero,.facts,.bars{height:auto}.pin{position:relative;height:auto;padding:90px 22px}
  .fact{position:relative;opacity:1;transform:none;padding:40px 22px}.dots{display:none}
  .orb{transform:translate(-50%,-50%)}.rv{opacity:1;transform:none}
  .fill{width:var(--w)}.timeline i{transform:translate(-50%,-50%)}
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

const SIZE_BTN = `<button class="size" type="button" onclick="var h=document.documentElement;h.classList.toggle('big');this.textContent=h.classList.contains('big')?'글자 작게':'글자 크게'">글자 크게</button>`;

function layout({ title, page, body, depth = 1 }) {
  const up = depth ? '../' : '';
  const on = (p) => (p === page ? ' class="on"' : '');
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>${CSS}</style></head><body>
<nav class="nav" aria-label="브리핑 메뉴"><div class="in"><b><a href="${up}index.html" style="text-decoration:none">아침 브리핑</a></b><span>${depth ? `<a href="ai.html"${on('ai')}>AI 모델</a><a href="policy.html"${on('policy')}>지원 정책</a>` : ''}<a href="${up}index.html"${on('index')}>지난 브리핑</a>${SIZE_BTN}</span></div></nav>
${body}<script>${SCRIPT}</script></body></html>`;
}

const usd = (v) => (v === 0 ? '무료' : `$${v < 1 ? v.toFixed(3) : v.toFixed(2)}`);
const wonText = (v, rate) => (rate && v ? `약 ${Math.round(v * rate).toLocaleString('ko-KR')}원` : '');
const score = (s) => (s == null ? '–' : Number(s).toFixed(1));
const md = (iso) => `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;

function modelTable(models, rate, scores, { grouped = false } = {}) {
  let last = '';
  const rows = models
    .map((m) => {
      const s = scores?.[m.name.toLowerCase()] || {};
      const group = grouped && m.company !== last ? `<tr class="group"><td colspan="9">${mark(m.company)}${esc(m.company)}</td></tr>` : '';
      last = m.company;
      return `${group}<tr><td>${mark(m.company)}${esc(m.name)}</td><td>${esc(m.company)}</td><td class="num">${m.released.slice(5).replace('-', '.')}</td>
<td class="num">${usd(m.inputUsd)}<span class="won2">${wonText(m.inputUsd, rate)}</span></td><td class="num">${usd(m.outputUsd)}<span class="won2">${wonText(m.outputUsd, rate)}</span></td>
<td class="num">${score(s.overall)}</td><td class="num">${score(s.reasoning)}</td><td class="num">${score(s.coding)}</td><td class="num">${score(s.knowledge)}</td></tr>`;
    })
    .join('');
  return `<div class="sheet"><div class="scroll"><table><thead><tr><th>모델</th><th>회사</th><th class="num">등록일</th><th class="num">입력 (100만 토큰)</th><th class="num">출력 (100만 토큰)</th><th class="num">종합</th><th class="num">추론</th><th class="num">코딩</th><th class="num">지식</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

const ORBS = [
  ['Anthropic', 26, 34, -18, -22, 'rgba(217,119,87,.55)'],
  ['OpenAI', 74, 30, 20, -18, 'rgba(16,163,127,.5)'],
  ['Google', 50, 80, 0, 26, 'rgba(155,114,203,.6)'],
];
const orbs = () =>
  `<div class="orbs" aria-hidden="true">${ORBS.map(([c, x, y, dx, dy, glow]) => `<span class="orb mk-${slug(c)}" style="left:${x}%;top:${y}%;--dx:${dx};--dy:${dy};--glow:${glow};${c === 'OpenAI' ? 'color:#10A37F' : ''}">${glyph(c)}</span>`).join('')}</div>`;

export function renderAi(day, d) {
  const pool = d.newModels.length ? d.newModels : d.mainModels;
  const paid = pool.filter((m) => m.outputUsd > 0);
  const cheap = [...paid].sort((a, b) => a.outputUsd - b.outputUsd)[0];
  const dear = [...paid].sort((a, b) => b.outputUsd - a.outputUsd)[0];
  const newest = [...pool].sort((a, b) => b.created - a.created)[0];
  const word = d.newModels.length ? '새 모델' : '주요 모델';
  const latest = (c) => d.mainModels.find((m) => m.company === c);
  const fact = (eyebrow, m, value, sub) =>
    m ? `<div class="fact"><p class="eyebrow">${esc(eyebrow)}</p><div class="who">${mark(m.company)}${esc(m.name)}</div>${value}<div class="won">${sub}</div></div>` : '';
  const money = (v) => `<div class="price" data-to="${v}" data-pre="$" data-dec="2">$${v.toFixed(2)}</div>`;
  const facts = [
    fact(`가장 싼 ${word}`, cheap, cheap && money(cheap.outputUsd), cheap ? `출력 100만 토큰, ${wonText(cheap.outputUsd, d.rate)}` : ''),
    fact(`가장 비싼 ${word}`, dear, dear && money(dear.outputUsd), dear ? `출력 100만 토큰, ${wonText(dear.outputUsd, d.rate)}` : ''),
    fact('가장 최근에 등록된 모델', newest, newest && `<div class="price">${md(newest.released)}</div>`, newest ? `${esc(newest.company)}, 출력 ${usd(newest.outputUsd)}` : ''),
  ].filter(Boolean);

  const chartModels = [...(d.newModels.length ? d.newModels : d.mainModels)].sort((a, b) => b.outputUsd - a.outputUsd).slice(0, 10);
  const max = Math.max(...chartModels.map((m) => m.outputUsd), 1);
  const chart = chartModels
    .map((m, i) => `<div class="row"><span class="n">${mark(m.company)}${esc(m.name)}</span><div class="track"><div class="fill f-${slug(m.company)}" style="--w:${Math.max(2, (m.outputUsd / max) * 100).toFixed(1)}%;--i:${i}"></div></div><span class="v">${usd(m.outputUsd)}</span></div>`)
    .join('');

  const headline = d.newModels.length ? `새 모델 ${d.newModels.length}개.` : '새 모델 없음.';
  const sum = String(d.lines || '').split('\n').map((l) => l.replace(/^•\s*/, '').trim()).filter(Boolean);
  const card = (k, v, s, cls = '') => `<div class="card"><div class="k">${k}</div><div class="v${cls}">${v}</div><div class="s">${s}</div></div>`;
  const body = `
<section class="glance"><div class="wrap">
  <div class="g-head"><div><p class="eyebrow" style="margin-bottom:6px">${esc(day.label)} 아침, AI 모델</p><h1><span class="grad">${esc(headline)}</span></h1></div>
  <p style="margin:0;color:var(--gray);font-size:.9rem">${d.firstRun ? '첫 실행: 최근 30일치' : '어제 브리핑 이후'}</p></div>
  <ul class="g-sum">${sum.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
  <div class="cards">
    ${card(d.newModels.length ? '새 모델' : '새 모델', `${d.newModels.length}개`, d.newModels.length ? esc(d.newModels.slice(0, 2).map((m) => m.name).join(', ')) : '어제 이후 없음')}
    ${cheap ? card(`가장 싼 ${word}`, usd(cheap.outputUsd), `${mark(cheap.company)}${esc(cheap.name)}, ${wonText(cheap.outputUsd, d.rate)}`) : card('가장 싼 모델', '–', '')}
    ${dear ? card(`가장 비싼 ${word}`, usd(dear.outputUsd), `${mark(dear.company)}${esc(dear.name)}, ${wonText(dear.outputUsd, d.rate)}`) : card('가장 비싼 모델', '–', '')}
  </div>
  <div class="trio">${['Anthropic', 'OpenAI', 'Google'].map((c) => { const m = latest(c); return m ? `<a class="t-${slug(c)}" href="#tiles"><span class="g2">${glyph(c)}</span><span style="min-width:0"><b>${esc(m.name)}</b><small>${md(m.released)} 등록, 출력 ${usd(m.outputUsd)}</small></span></a>` : ''; }).join('')}</div>
  <a class="more" href="#more">자세히 보기 ↓</a>
</div></section>
<div id="more"></div>
<section class="stage hero" data-stage style="height:150vh"><div class="pin">${orbs()}
  <div class="copy"><p class="eyebrow">AI 모델 브리핑, ${esc(day.label)}</p><h1 class="mega"><span class="grad">${esc(headline)}</span></h1>
  <p class="lead">${d.firstRun ? '첫 실행이라 최근 30일 동안 등록된 대화형 AI 모델을 모았어요.' : '어제 브리핑 이후 새로 등록된 대화형 AI 모델이에요.'}</p></div>
  <div class="scroll-hint">아래로 내려 보세요</div></div></section>

${facts.length ? `<section class="stage facts" data-stage><div class="pin">${facts.join('')}<div class="dots">${facts.map(() => '<i></i>').join('')}</div></div></section>` : ''}

<section class="light" id="tiles"><div class="sec center">
  <p class="eyebrow rv">Claude, GPT, Gemini</p><h2 class="big rv d1">3사의 가장 새로운 모델.</h2>
  <div class="tiles">${['Anthropic', 'OpenAI', 'Google'].map((c, i) => { const m = latest(c); return m ? `<div class="tile t-${slug(c)} rv${i ? ' d' + i : ''}"><div><div class="g">${glyph(c)}</div><h3>${esc(m.name)}</h3><p>${c}, ${md(m.released)} 등록</p></div><div class="p">${usd(m.outputUsd)}<small>출력</small><p style="font-size:.9rem;font-weight:500;letter-spacing:0">${wonText(m.outputUsd, d.rate)}</p></div></div>` : ''; }).join('')}</div>
</div></section>

<section class="stage bars" data-stage><div class="pin">
  <p class="eyebrow">출력 가격 비교, 100만 토큰 기준</p><h2 class="big">한눈에 보는 값.</h2>
  <div class="chart">${chart}<p class="chart-note">회사 색으로 칠했어요. 원화는 오늘 환율(1달러 ${d.rate ? Math.round(d.rate).toLocaleString('ko-KR') + '원' : '불러오기 실패'})로 바꿔요.</p></div>
</div></section>

<section class="light"><div class="sec center">
  <p class="eyebrow rv">개발사 공식 발표</p><h2 class="big rv d1">오늘의 소식.</h2>
  ${d.news.length ? `<ul class="news">${d.news.map((n) => `<li class="rv"><span class="d">${md(n.date)}<br>${mark(n.source.startsWith('Google') ? 'Google' : n.source)}${esc(n.source)}</span><a href="${esc(n.link)}">${esc(n.ko || n.title)}</a></li>`).join('')}</ul>` : '<p class="empty rv">최근 이틀 동안 모델 관련 공식 소식이 없어요.</p>'}
  <p class="lead rv" style="font-size:.95rem">회사가 직접 발표한 성능 수치는 회사가 잰 값이에요.</p>
</div>
<div class="sec center" style="padding-top:0">
  <p class="eyebrow rv">전체 표</p><h2 class="big rv d1">${esc(word)} 자세히.</h2>
  ${d.newModels.length ? modelTable(d.newModels, d.rate, d.scores) : '<p class="empty">어제 이후 새로 등록된 모델이 없어요.</p>'}
  <h2 class="big rv" style="margin-top:110px">주요 모델.</h2><p class="lead rv">Claude, GPT, Gemini는 최신 3개씩, 다른 회사는 최신 1개씩이에요.</p>
  ${modelTable(d.mainModels, d.rate, d.scores, { grouped: true })}
  ${d.priceChanges.length ? `<h2 class="big rv" style="margin-top:110px">가격이 바뀐 모델.</h2><ul class="news">${d.priceChanges.map((c) => `<li><span class="d">변동</span><span style="font-weight:700">${esc(c.name)}: 입력 ${usd(c.before[0])} → ${usd(c.after[0])}, 출력 ${usd(c.before[1])} → ${usd(c.after[1])}</span></li>`).join('')}</ul>` : ''}
  <div class="next"><a href="policy.html">지원 정책 브리핑 보기</a><a href="../index.html">지난 브리핑</a></div>
</div></section>
<footer><div class="in">출처: OpenRouter 모델 목록(가격, 등록일), OpenAI와 Google 공식 블로그 RSS, 환율 open.er-api.com. ${d.scores ? '성능 점수: Artificial Analysis.' : '성능 점수는 연결 전이라 비워 두었어요.'}${d.problems.length ? `<br>오늘 불러오지 못한 출처: ${esc(d.problems.join(', '))}` : ''}</div></footer>`;
  return write(`${day.date}/ai.html`, layout({ title: `AI 모델 브리핑 ${day.date}`, page: 'ai', body }));
}

export function renderPolicy(day, d) {
  const deadlineText = (p) => (p.dLeft === null ? '상시 신청' : `${md(p.deadline)} 마감`);
  const stageItems = (d.soon.length ? d.soon : d.all.filter((p) => p.dLeft !== null).sort((a, b) => a.dLeft - b.dLeft)).slice(0, 3);
  const facts = stageItems.map(
    (p) => `<div class="fact"><p class="eyebrow">${p.dLeft <= 3 ? '곧 마감돼요' : '가장 가까운 마감'}</p><div class="dday${p.dLeft <= 3 ? ' hot' : ''}">D-${p.dLeft}</div>
<div class="ptitle">${esc(p.title)}${p.needCheck ? '<span class="flag">원문 확인 필요</span>' : ''}</div><div class="pmeta">${esc(p.agency)}, ${deadlineText(p)}</div><div><a class="btn" href="${esc(p.link)}">신청 안내 열기</a></div></div>`
  );
  const dated = d.all.filter((p) => p.dLeft !== null && p.dLeft <= 30).sort((a, b) => a.dLeft - b.dLeft);
  const item = (p) => `<li class="rv"><div class="dd${p.dLeft !== null && p.dLeft <= 3 ? ' hot' : ''}">${p.dLeft === null ? '상시' : 'D-' + p.dLeft}<small>${deadlineText(p)}</small></div>
<div><h3>${esc(p.title)}${p.needCheck ? '<span class="flag">원문 확인 필요</span>' : ''}</h3><p>${esc(p.agency)}, 대상: ${esc(p.target)}</p><p>${esc(p.summary)}</p></div><div class="act"><a class="btn" href="${esc(p.link)}">신청 안내</a></div></li>`;
  const headline = d.soon.length ? `곧 마감 ${d.soon.length}건.` : d.fresh.length ? `새 정책 ${d.fresh.length}건.` : '새 정책 없음.';
  const top = [...d.all].sort((a, b) => (a.dLeft ?? 999) - (b.dLeft ?? 999)).slice(0, 3);
  const near = top[0] && top[0].dLeft !== null ? top[0] : null;
  const card = (k, v, s, cls = '') => `<div class="card"><div class="k">${k}</div><div class="v${cls}">${v}</div><div class="s">${s}</div></div>`;
  const body = `
<section class="glance"><div class="wrap">
  <div class="g-head"><div><p class="eyebrow" style="margin-bottom:6px">${esc(day.label)} 아침, 지원 정책</p><h1><span class="grad">${esc(headline)}</span></h1></div>
  <p style="margin:0;color:var(--gray);font-size:.9rem">전국, 경상북도, 구미시 / 마감 지난 공고 제외</p></div>
  ${d.isDemo ? '<p class="demo" style="margin:16px 0 0;max-width:none;text-align:left">[예시] 가짜 자료로 도는 시험판이에요. 공공데이터포털 키를 넣으면 실제 정책으로 바뀌어요.</p>' : ''}
  <div class="cards">
    ${near ? card('가장 가까운 마감', `D-${near.dLeft}`, esc(near.title), near.dLeft <= 3 ? ' hot' : '') : card('가장 가까운 마감', '–', '마감일 있는 정책 없음')}
    ${card('새로 올라온 정책', `${d.fresh.length}건`, d.fresh.length ? esc(d.fresh[0].title) + (d.fresh.length > 1 ? ` 외 ${d.fresh.length - 1}건` : '') : '어제 이후 없음')}
    ${card('지금 신청 가능', `${d.all.length}건`, '내 조건에 맞는 정책')}
  </div>
  ${top.length ? `<ul class="mini">${top.map((p) => `<li><span class="dd${p.dLeft !== null && p.dLeft <= 3 ? ' hot' : ''}">${p.dLeft === null ? '상시' : 'D-' + p.dLeft}</span><span style="min-width:0"><b>${esc(p.title)}</b><small>${esc(p.agency)}, ${deadlineText(p)}</small></span><a class="btn" href="${esc(p.link)}">신청 안내</a></li>`).join('')}</ul>` : ''}
  <a class="more" href="#more">자세히 보기 ↓</a>
</div></section>
<div id="more"></div>
<section class="stage hero" data-stage style="height:150vh"><div class="pin">
  <div class="copy"><p class="eyebrow">지원 정책 브리핑, ${esc(day.label)}</p><h1 class="mega"><span class="grad">${esc(headline)}</span></h1>
  <p class="lead">전국, 경상북도, 구미시 정책 가운데 내 조건에 맞는 것만 모았어요. 마감이 지난 공고는 뺐어요.</p>
  ${d.isDemo ? '<p class="demo" style="margin-top:28px">지금은 [예시] 가짜 자료로 도는 시험판이에요. 공공데이터포털 키를 넣으면 실제 정책으로 바뀌어요.</p>' : ''}</div>
  <div class="scroll-hint">아래로 내려 보세요</div></div></section>

${facts.length ? `<section class="stage facts" data-stage style="height:${100 + facts.length * 90}vh"><div class="pin">${facts.join('')}${facts.length > 1 ? `<div class="dots">${facts.map(() => '<i></i>').join('')}</div>` : ''}</div></section>` : ''}

<section class="light"><div class="sec center">
  <p class="eyebrow rv">앞으로 30일</p><h2 class="big rv d1">마감이 다가오는 순서.</h2>
  <div class="timeline stage" data-stage aria-label="30일 안에 마감되는 정책 ${dated.length}건"><div class="zone"></div><div class="axis"></div>
  ${dated.map((p, i) => `<i class="${p.dLeft <= 3 ? 'hot' : ''}" style="left:${((p.dLeft / 30) * 100).toFixed(1)}%;--i:${i}" title="${esc(p.title)}"></i>`).join('')}
  ${[0, 3, 10, 20, 30].map((n) => `<span style="left:${(n / 30) * 100}%">${n ? n + '일' : '오늘'}</span>`).join('')}</div>
</div>
<div class="sec center" style="padding-top:0">
  <p class="eyebrow rv">새로 올라왔어요</p><h2 class="big rv d1">새 정책 ${d.fresh.length}건.</h2>
  ${d.fresh.length ? `<ul class="plist">${d.fresh.map(item).join('')}</ul>` : '<p class="empty">어제 이후 새로 올라온 정책이 없어요.</p>'}
  <h2 class="big rv" style="margin-top:110px">지금 신청할 수 있는 정책.</h2>
  ${d.all.length ? `<ul class="plist">${d.all.map(item).join('')}</ul>` : '<p class="empty">조건에 맞는 정책이 없어요.</p>'}
  <div class="next"><a href="ai.html">AI 모델 브리핑 보기</a><a href="../index.html">지난 브리핑</a></div>
</div></section>
<footer><div class="in">"원문 확인 필요"는 기관 게시판 글에서 마감일을 읽어 온 정책이에요. 신청 전에 원문으로 한 번 더 확인해 주세요.${d.problems.length ? `<br>오늘 불러오지 못한 출처: ${esc(d.problems.join(', '))}` : ''}</div></footer>`;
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
<section class="stage hero" data-stage style="height:130vh"><div class="pin">${orbs()}
  <div class="copy"><p class="eyebrow">매일 오전 9시</p><h1 class="mega"><span class="grad">아침 브리핑.</span></h1>
  <p class="lead">새로 나온 AI 모델의 가격과 성능, 그리고 내 조건에 맞는 지원 정책을 매일 정리해요.</p>
  ${latest ? `<div class="next" style="margin-top:30px"><a href="${latest}/ai.html" style="background:#0071E3;color:#fff;border-color:#0071E3">오늘의 AI 모델</a><a href="${latest}/policy.html">오늘의 지원 정책</a></div>` : ''}</div></div></section>
<section class="light"><div class="sec center">
  <p class="eyebrow rv">쌓인 기록</p><h2 class="big rv d1">지난 브리핑 ${days.length}일.</h2>
  <ul class="news">${days.map((x) => `<li class="rv"><span class="d">${x.slice(0, 4)}년</span><span><a href="${x}/ai.html">${md(x)} AI 모델 브리핑</a><br><a href="${x}/policy.html" style="font-size:1rem;color:#0066CC">지원 정책 브리핑</a></span></li>`).join('')}</ul>
</div></section>
<footer><div class="in">카카오톡으로는 매일 아침 요약 세 줄과 이 페이지 링크가 와요.</div></footer>`;
  return write('index.html', layout({ title: '아침 브리핑', page: 'index', body, depth: 0 }));
}

function write(rel, html) {
  const file = path.join(DOCS, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  return file;
}
