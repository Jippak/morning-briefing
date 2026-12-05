// AI 모델 페이지의 "어떤 모델을 쓸까" 구역: 답하는 모델과 용도를 누르면 추천과 쓴 양이 바뀐다.
// 답은 아침에 미리 만들어 둔 것이라, 누를 때 AI를 새로 부르지 않는다(페이지에 그렇게 적는다).
import { esc } from './util.js';
import { ASK_MODELS, PURPOSES } from './recommend.js';

const CSS = `
.ask{max-width:820px;margin:44px auto 0;text-align:left}
.ask-row{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:14px}
.ask-row .lab{flex:0 0 100%;font-size:.82rem;font-weight:600;color:var(--sub);margin-bottom:-2px}
.ask-row button{font:inherit;font-weight:600;padding:10px 18px;border-radius:99px;border:1px solid var(--line);background:transparent;color:var(--fg);cursor:pointer;min-height:44px}
.ask-row button[aria-pressed=true]{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.ask-row button:disabled{opacity:.35;cursor:default}
.ask-row button:focus-visible,.ask-total button:focus-visible{outline:2px solid var(--link);outline-offset:2px}
.ask-out{background:var(--card);border:1px solid var(--card-line);border-radius:22px;padding:24px 24px 20px;margin-top:8px}
.ask-who{font-size:.85rem;font-weight:600;color:var(--sub);margin:0 0 12px}
.ask-picks{list-style:none;margin:0;padding:0;counter-reset:pick}
.ask-picks li{counter-increment:pick;display:grid;grid-template-columns:34px 1fr;gap:4px 12px;padding:12px 0;border-top:1px solid var(--card-line)}
.ask-picks li:first-child{border-top:0;padding-top:0}
.ask-picks li::before{content:counter(pick);grid-row:span 2;width:30px;height:30px;border-radius:50%;background:var(--fg);color:var(--bg);font-weight:800;display:grid;place-items:center;font-size:.9rem}
.ask-picks b{font-size:1.12rem;letter-spacing:-.02em}
.ask-picks span{color:var(--sub);font-size:.95rem;line-height:1.5}
.ask-note{margin:14px 0 0;font-size:.95rem;font-weight:600}
.ask-use{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:18px;padding-top:16px;border-top:1px solid var(--card-line)}
.ask-use div{min-width:0}
.ask-use small{display:block;font-size:.74rem;color:var(--sub);font-weight:600}
.ask-use b{font-size:1.15rem;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.ask-total{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:14px;padding:16px 24px;border-radius:22px;border:1px solid var(--card-line)}
.ask-total .t{flex:1 1 220px;font-size:.9rem;color:var(--sub);font-weight:600}
.ask-total .sum{font-size:clamp(1.6rem,4vw,2.2rem);font-weight:800;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.ask-total .won{font-size:.85rem;color:var(--sub);font-weight:600}
.ask-total button{font:inherit;font-size:.85rem;font-weight:600;padding:8px 14px;border-radius:99px;border:1px solid var(--line);background:transparent;color:var(--fg);cursor:pointer;min-height:40px}
.ask-fine{font-size:.8rem;color:var(--sub);line-height:1.7;margin:14px 4px 0}
@media (max-width:640px){.ask-use{grid-template-columns:repeat(2,1fr)}.ask-out{padding:20px 18px 16px}}
`;

// 누르면 바뀌는 부분. 글자는 모두 textContent 로 넣는다(AI가 쓴 글을 HTML 로 풀지 않는다)
const SCRIPT = `
(function(){
  var root=document.getElementById('ask');if(!root)return;
  var D=JSON.parse(document.getElementById('ask-data').textContent);
  var m=D.first[0],p=D.first[1],seen={};
  var $=function(s){return root.querySelector(s)};
  var usd=function(v){return '$'+v.toFixed(4)};
  var won=function(v){return D.rate?'약 '+(Math.round(v*D.rate*10)/10).toLocaleString('ko-KR')+'원':''};
  function total(){
    var n=0,c=0;for(var k in seen){n++;c+=seen[k]}
    $('.ask-total .n').textContent=n;$('.ask-total .sum').textContent=usd(c);$('.ask-total .won').textContent=won(c);
  }
  function show(){
    var a=(D.items[m]||{})[p];
    [].forEach.call(root.querySelectorAll('[data-m]'),function(b){b.setAttribute('aria-pressed',b.dataset.m===m)});
    [].forEach.call(root.querySelectorAll('[data-p]'),function(b){b.setAttribute('aria-pressed',b.dataset.p===p);b.disabled=!(D.items[m]||{})[b.dataset.p]});
    var ol=$('.ask-picks');ol.textContent='';
    $('.ask-who').textContent=D.models[m]+'의 답, '+D.purposes[p];
    if(!a){$('.ask-note').textContent='이 답은 오늘 만들지 못했어요.';return}
    a.picks.forEach(function(x){var li=document.createElement('li'),b=document.createElement('b'),s=document.createElement('span');b.textContent=x.name;s.textContent=x.reason;li.appendChild(b);li.appendChild(s);ol.appendChild(li)});
    $('.ask-note').textContent=a.note||'';
    $('.u-in').textContent=a.input.toLocaleString('ko-KR');$('.u-out').textContent=a.output.toLocaleString('ko-KR');
    $('.u-ms').textContent=(a.ms/1000).toFixed(1)+'초';$('.u-usd').textContent=usd(a.costUsd);
    seen[m+'/'+p]=a.costUsd;total();
  }
  root.addEventListener('click',function(e){
    var b=e.target.closest('button');if(!b)return;
    if(b.dataset.m){m=b.dataset.m;if(!(D.items[m]||{})[p]){for(var k in D.items[m]||{}){p=k;break}}show()}
    else if(b.dataset.p){p=b.dataset.p;show()}
    else if(b.dataset.reset!==undefined){seen={};show()}
  });
  show();
})();
`;

// rec: getRecommendations 의 결과. usage: 오늘 브리핑 전체에 쓴 양. 추천이 없으면 빈 글자(구역을 그리지 않는다)
export function askSection(rec, { rate = null, usage = null } = {}) {
  if (!rec) return '';
  const models = ASK_MODELS.filter((m) => rec[m.key] && Object.keys(rec[m.key]).length);
  if (!models.length) return '';
  const firstM = models[0].key;
  const firstP = PURPOSES.find((p) => rec[firstM][p.key]).key;
  const count = models.reduce((n, m) => n + Object.keys(rec[m.key]).length, 0);
  const data = {
    items: Object.fromEntries(models.map((m) => [m.key, rec[m.key]])),
    models: Object.fromEntries(ASK_MODELS.map((m) => [m.key, m.name])),
    purposes: Object.fromEntries(PURPOSES.map((p) => [p.key, p.label])),
    first: [firstM, firstP],
    rate,
  };
  // </script> 로 끊기지 않게 < 를 유니코드 표기로 바꿔 싣는다
  const json = JSON.stringify(data).split('<').join(String.fromCharCode(92) + 'u003c');
  const day = usage && usage.calls
    ? ` 오늘 브리핑 전체(정책 판정, 소식 정리, 이 추천 포함)를 만드는 데는 Claude에게 ${usage.calls}번 물었고, 입력 ${usage.input.toLocaleString('ko-KR')} 토큰, 출력 ${usage.output.toLocaleString('ko-KR')} 토큰을 썼어요. API 가격으로는 $${usage.costUsd.toFixed(2)}예요.`
    : '';
  return `<section id="ask"><style>${CSS}</style><div class="sec center">
  <p class="eyebrow rv">Claude에게 물어보기</p><h2 class="big rv d1">어떤 모델을 쓸까.</h2>
  <p class="lead rv">오늘의 주요 모델 표를 Claude 세 모델에게 똑같이 보여 주고 추천을 받았어요. 답하는 모델과 용도를 눌러 보세요.</p>
  <div class="ask rv">
    <div class="ask-row" role="group" aria-label="답하는 모델"><span class="lab">답하는 모델</span>${models.map((m) => `<button type="button" data-m="${m.key}" aria-pressed="false">${esc(m.name)}</button>`).join('')}</div>
    <div class="ask-row" role="group" aria-label="용도"><span class="lab">용도</span>${PURPOSES.map((p) => `<button type="button" data-p="${p.key}" aria-pressed="false">${esc(p.label)}</button>`).join('')}</div>
    <div class="ask-out" aria-live="polite">
      <p class="ask-who"></p>
      <ol class="ask-picks"></ol>
      <p class="ask-note"></p>
      <div class="ask-use">
        <div><small>입력 토큰</small><b class="u-in">–</b></div>
        <div><small>출력 토큰</small><b class="u-out">–</b></div>
        <div><small>걸린 시간</small><b class="u-ms">–</b></div>
        <div><small>API 가격 환산</small><b class="u-usd">–</b></div>
      </div>
    </div>
    <div class="ask-total">
      <span class="t">지금까지 본 답 <b class="n">0</b>개(전체 ${count}개)를 만드는 데 든 양</span>
      <span><b class="sum">$0.0000</b> <span class="won"></span></span>
      <button type="button" data-reset>처음부터</button>
    </div>
    <p class="ask-fine">이 답들은 오늘 아침 브리핑을 만들 때 Claude가 미리 써 둔 것이에요. 버튼을 누를 때 AI를 새로 부르지는 않아요. 숫자는 그 답을 만들 때 실제로 쓴 양이에요. 금액은 Claude 구독으로 만들어서 실제로 낸 돈이 아니고, 같은 양을 API로 썼다면 드는 값으로 바꾼 것이에요. 추천은 AI의 판단이라 틀릴 수 있어요.${esc(day)}</p>
  </div>
  <script type="application/json" id="ask-data">${json}</script><script>${SCRIPT}</script>
</div></section>`;
}
