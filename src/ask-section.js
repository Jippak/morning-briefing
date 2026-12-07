// AI 모델 페이지의 "무슨 일에 어떤 AI를 쓸까" 구역 (2026-12-07 다시 만듦)
// 유료 AI를 처음 쓰는 사람용: 할 일을 누르면 쓸 모델 하나가 크게 보인다. 가격·점수는 접어 둔 부가 정보다.
// 여섯 가지 답을 모두 미리 그려 두고 누른 것만 보여 준다(누를 때 AI를 부르지 않는다. 고른 것은 아침의 Claude).
import { esc } from './util.js';
import { TASKS } from './recommend.js';

const CSS = `
.ask{max-width:860px;margin:40px auto 0;text-align:left}
.ask-tasks{display:grid;grid-template-columns:repeat(12,1fr);gap:10px}
.ask-tasks button{grid-column:span 4}
.ask-tasks.n7 button:nth-child(-n+4){grid-column:span 3}
.ask-tasks button{font:inherit;text-align:left;padding:16px 18px;border-radius:18px;border:1px solid var(--card-line);background:var(--card);color:var(--fg);cursor:pointer;min-height:76px;display:flex;flex-direction:column;justify-content:center;gap:2px;transition:transform .15s ease}
.ask-tasks button:hover{transform:translateY(-2px)}
.ask-tasks button b{font-size:1.12rem;letter-spacing:-.02em}
.ask-tasks button span{font-size:.82rem;color:var(--sub)}
.ask-tasks button[aria-pressed=true]{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.ask-tasks button[aria-pressed=true] span{color:inherit;opacity:.75}
.ask-tasks button:focus-visible,.ask summary:focus-visible{outline:2px solid var(--link);outline-offset:2px}
.ask-panel{margin-top:14px}
.ask-top{background:var(--card);border:1px solid var(--card-line);border-radius:26px;padding:28px 28px 24px}
.ask-top .k{margin:0;font-size:.9rem;font-weight:600;color:var(--sub)}
.ask-top .name{display:flex;align-items:center;gap:14px;margin:10px 0 4px;font-size:clamp(1.9rem,6vw,3rem);font-weight:800;letter-spacing:-.04em;line-height:1.15}
.ask-top .name svg,.ask-top .name .dot{width:1em;height:1em;flex:none}
.ask-top .maker{margin:0;font-size:.95rem;color:var(--sub);font-weight:600}
.ask-top .why{margin:16px 0 0;font-size:clamp(1.1rem,2.6vw,1.35rem);line-height:1.5;font-weight:600;letter-spacing:-.01em}
.ask-tag{display:inline-block;margin-top:14px;font-size:.82rem;font-weight:700;padding:5px 12px;border-radius:99px;border:1px solid var(--card-line);color:var(--sub)}
.ask-also{margin:12px 0 0;display:grid;grid-template-columns:1fr 1fr;gap:10px}
.ask-also>div{background:var(--card);border:1px solid var(--card-line);border-radius:18px;padding:14px 16px}
.ask-also small{display:block;font-size:.76rem;font-weight:700;color:var(--sub);margin-bottom:4px}
.ask-also b{display:flex;align-items:center;gap:8px;font-size:1.05rem;letter-spacing:-.02em}
.ask-also b svg,.ask-also b .dot{width:1.1em;height:1.1em;flex:none}
.ask-also span{display:block;font-size:.88rem;color:var(--sub);margin-top:4px;line-height:1.45}
.ask details{margin-top:12px;border:1px solid var(--card-line);border-radius:18px;padding:0 16px}
.ask summary{cursor:pointer;padding:13px 0;font-size:.9rem;font-weight:600;color:var(--sub)}
.ask table{width:100%;border-collapse:collapse;font-size:.88rem;margin-bottom:12px}
.ask th,.ask td{text-align:left;padding:8px 6px;border-top:1px solid var(--card-line);font-variant-numeric:tabular-nums}
.ask th{color:var(--sub);font-weight:600;font-size:.78rem}
.ask-fine{font-size:.8rem;color:var(--sub);line-height:1.7;margin:14px 4px 0}
.ask [hidden]{display:none!important}
@media (max-width:760px){.ask-tasks button,.ask-tasks.n7 button:nth-child(-n+4){grid-column:span 6}.ask-tasks button:last-child:nth-child(odd){grid-column:1/-1}}
@media (max-width:640px){.ask-also{grid-template-columns:1fr}.ask-top{padding:22px 20px 20px}}
@media (prefers-reduced-motion:reduce){.ask-tasks button{transition:none}}
`;

const SCRIPT = `
(function(){
  var root=document.getElementById('ask');if(!root)return;
  var btns=[].slice.call(root.querySelectorAll('[data-task]')),panels=[].slice.call(root.querySelectorAll('[data-panel]'));
  function show(key){
    btns.forEach(function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-task')===key))});
    panels.forEach(function(p){p.hidden=p.getAttribute('data-panel')!==key});
    try{sessionStorage.setItem('ask-task',key)}catch(e){}
  }
  btns.forEach(function(b){b.addEventListener('click',function(){show(b.getAttribute('data-task'))})});
  var first=btns[0].getAttribute('data-task');
  try{var s=sessionStorage.getItem('ask-task');if(s&&btns.some(function(b){return b.getAttribute('data-task')===s}))first=s}catch(e){}
  show(first);
})();
`;

const MAKER = { Anthropic: 'Anthropic · Claude를 만든 회사', OpenAI: 'OpenAI · ChatGPT를 만든 회사', Google: 'Google · Gemini를 만든 회사' };

// 하루 20번 묻고, 한 번에 입력 1,000 · 출력 500 토큰쯤 쓴다고 칠 때 한 달(30일) 값(달러)
export const monthUsd = (m) => (m.inputUsd * 20 * 30 * 1000 + m.outputUsd * 20 * 30 * 500) / 1e6;
// 처음 쓰는 사람에게는 숫자 대신 세 단계로만 알려 준다
export const priceLevel = (usd) => (usd < 2 ? '값이 싼 편' : usd < 10 ? '값은 보통' : '값이 비싼 편');

export function askSection(rec, { rate = null, models = [], logo = () => '' } = {}) {
  if (!rec?.picks) return '';
  const find = (name) => models.find((m) => m.name === name);
  // 그림 일에는 그림 모델만, 다른 일에는 글 모델만 싣는다
  const fits = (t, m) => Boolean(m) && Boolean(m.image) === Boolean(t.image);
  const tasks = TASKS.filter((t) => (rec.picks[t.key] || []).some((p) => fits(t, find(p.name))));
  if (!tasks.length) return '';
  const won = (usd) => (rate ? `약 ${(Math.round((usd * rate) / 100) * 100).toLocaleString('ko-KR')}원` : `약 $${usd.toFixed(2)}`);
  const usd = (v) => (v === 0 ? '무료' : `$${v < 1 ? v.toFixed(3) : v.toFixed(2)}`);

  const panel = (t) => {
    const picks = rec.picks[t.key].map((p) => ({ ...p, m: find(p.name) })).filter((p) => fits(t, p.m));
    const [top, ...rest] = picks;
    return `<div class="ask-panel" data-panel="${t.key}" hidden>
      <div class="ask-top">
        <p class="k">${esc(t.label)}에는 이 모델을 쓰세요</p>
        <div class="name">${logo(top.m.company, 'mk')}<span>${esc(top.m.name)}</span></div>
        <p class="maker">${esc(MAKER[top.m.company] || top.m.company)}</p>
        <p class="why">${esc(top.why)}</p>
        <span class="ask-tag">${top.m.image ? '그림을 만드는 모델' : priceLevel(monthUsd(top.m))}</span>
      </div>
      ${rest.length ? `<div class="ask-also">${rest.map((p, i) => `<div><small>${i ? '세 번째로 좋아요' : '이것도 좋아요'}</small><b>${logo(p.m.company, 'mk')}<span>${esc(p.m.name)}</span></b><span>${esc(p.why)}${p.m.image ? '' : ` · ${priceLevel(monthUsd(p.m))}`}</span></div>`).join('')}</div>` : ''}
      ${t.image ? '' : `<details><summary>값이 얼마나 드는지 자세히 보기</summary>
        <table><thead><tr><th scope="col">모델</th><th scope="col">한 달 어림값</th><th scope="col">입력 · 출력 가격 (100만 토큰)</th></tr></thead>
        <tbody>${picks.map((p) => `<tr><td>${esc(p.m.name)}</td><td>${won(monthUsd(p.m))}</td><td>${usd(p.m.inputUsd)} · ${usd(p.m.outputUsd)}</td></tr>`).join('')}</tbody></table>
      </details>`}
    </div>`;
  };

  return `<section id="ask"><style>${CSS}</style><div class="sec center">
  <p class="eyebrow rv">처음 쓰는 사람을 위한 안내</p><h2 class="big rv d1">무슨 일에 어떤 AI를 쓸까.</h2>
  <p class="lead rv">하려는 일을 누르면, 오늘 기준으로 가장 잘 맞는 모델을 바로 알려 드려요.</p>
  <div class="ask rv">
    <div class="ask-tasks n${tasks.length}" role="group" aria-label="하려는 일">${tasks.map((t) => `<button type="button" data-task="${t.key}" aria-pressed="false"><b>${esc(t.label)}</b><span>${esc(t.sub)}</span></button>`).join('')}</div>
    <div aria-live="polite">${tasks.map(panel).join('')}</div>
    <p class="ask-fine">${rec.by === 'ai' ? '오늘의 모델 표(가격, 출시일, 성능 점수)를 Claude에게 보여 주고 일마다 3개씩 고르게 했어요. 매일 아침 표가 바뀌면 다시 골라요.' : '오늘은 AI가 답하지 못해서, 종합 점수와 가격만으로 골랐어요.'} 한 달 어림값은 하루 20번 묻는다고 칠 때, 쓴 만큼 내는 방식(API)의 값이에요. 매달 정해진 돈을 내는 구독 요금은 회사마다 달라요.${tasks.some((t) => t.image) ? ' 그림 모델은 성능 점수 자료가 없어서 출시일과 모델 급을 보고 골랐어요.' : ''} 추천은 참고용이에요.</p>
  </div>
  <script>${SCRIPT}</script>
</div></section>`;
}
