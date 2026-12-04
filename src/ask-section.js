// AI 모델 페이지의 "어떤 모델을 쓸까" 구역: 답하는 모델과 용도를 누르면 추천과 쓴 양이 바뀐다.
// 처음에는 아침에 만들어 둔 답을 보여 준다. 시연 암호가 맞으면 "Claude에게 지금 묻기"가 열리고,
// 누를 때마다 GitHub의 ask 실행이 Claude를 한 번 불러 답과 쓴 양을 돌려준다.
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
.ask-live{display:flex;align-items:center;gap:12px 16px;flex-wrap:wrap;margin:6px 0 14px}
.ask-go{font:inherit;font-weight:700;padding:12px 22px;border-radius:99px;border:0;background:#0071E3;color:#fff;cursor:pointer;min-height:48px}
.ask-go:disabled{opacity:.5;cursor:default}
.ask-go:focus-visible,.ask-key button:focus-visible,.ask-key input:focus-visible{outline:2px solid var(--link);outline-offset:2px}
.ask-steps{display:flex;gap:6px 14px;flex-wrap:wrap;list-style:none;margin:0;padding:0;font-size:.85rem;font-weight:600;color:var(--sub)}
.ask-steps li{display:flex;align-items:center;gap:6px}
.ask-steps li::before{content:"";width:9px;height:9px;border-radius:50%;border:2px solid var(--line)}
.ask-steps li.on{color:var(--fg)}
.ask-steps li.on::before{border-color:#0071E3;background:#0071E3;animation:askp 1s ease-in-out infinite}
.ask-steps li.done{color:var(--fg)}
.ask-steps li.done::before{border-color:#30D158;background:#30D158}
@keyframes askp{50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){.ask-steps li.on::before{animation:none}}
.ask-msg{flex:0 0 100%;margin:0;font-size:.9rem;color:var(--sub);font-weight:600;min-height:1.4em}
.ask-key{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ask-key input{font:inherit;padding:10px 14px;border-radius:12px;border:1px solid var(--line);background:transparent;color:var(--fg);min-height:44px;width:15em;max-width:100%}
.ask-key button{font:inherit;font-weight:600;padding:10px 16px;border-radius:99px;border:1px solid var(--line);background:transparent;color:var(--fg);cursor:pointer;min-height:44px}
.ask-who .tag{display:inline-block;margin-left:8px;padding:2px 9px;border-radius:99px;border:1px solid var(--card-line);font-size:.74rem}
.ask-who .tag.now{border-color:#30D158;color:#30D158}
[hidden]{display:none!important}
@media (max-width:640px){.ask-use{grid-template-columns:repeat(2,1fr)}.ask-out{padding:20px 18px 16px}}
`;

// 누르면 바뀌는 부분. 글자는 모두 textContent 로 넣는다(AI가 쓴 글을 HTML 로 풀지 않는다)
const SCRIPT = `
(function(){
  var root=document.getElementById('ask');if(!root)return;
  var D=JSON.parse(document.getElementById('ask-data').textContent);
  var m=D.first[0],p=D.first[1],seen={},LIVE=null,TOKEN=null,busy=false,liveN=0,liveSum=0;
  var $=function(s){return root.querySelector(s)};
  var usd=function(v){return '$'+v.toFixed(4)};
  var won=function(v){return D.rate?'약 '+(Math.round(v*D.rate*10)/10).toLocaleString('ko-KR')+'원':''};
  var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
  function total(){
    var n=0,c=0;
    if(TOKEN){n=liveN;c=liveSum;$('.ask-total .t-a').textContent='이 화면에서 방금 물은 ';$('.ask-total .t-b').textContent='번에 실제로 쓴 양'}
    else{for(var k in seen){n++;c+=seen[k]}}
    $('.ask-total .n').textContent=n;$('.ask-total .sum').textContent=usd(c);$('.ask-total .won').textContent=won(c);
  }
  function fill(a,fresh){
    var ol=$('.ask-picks');ol.textContent='';
    $('.ask-who .txt').textContent=D.models[m]+'의 답, '+D.purposes[p];
    var tag=$('.ask-who .tag');tag.textContent=fresh?'방금 받은 답':'오늘 아침 답';tag.className='tag'+(fresh?' now':'');
    if(!a){$('.ask-note').textContent='이 답은 오늘 아침에 만들지 못했어요.';['.u-in','.u-out','.u-ms','.u-usd'].forEach(function(s){$(s).textContent='–'});return}
    (a.picks||[]).forEach(function(x){var li=document.createElement('li'),b=document.createElement('b'),s=document.createElement('span');b.textContent=x.name;s.textContent=x.reason;li.appendChild(b);li.appendChild(s);ol.appendChild(li)});
    $('.ask-note').textContent=a.error||a.note||'';
    $('.u-in').textContent=(a.input||0).toLocaleString('ko-KR');$('.u-out').textContent=(a.output||0).toLocaleString('ko-KR');
    $('.u-ms').textContent=((a.ms||0)/1000).toFixed(1)+'초';$('.u-usd').textContent=usd(a.costUsd||0);
  }
  function show(){
    var a=(D.items[m]||{})[p];
    [].forEach.call(root.querySelectorAll('[data-m]'),function(b){b.setAttribute('aria-pressed',b.dataset.m===m);b.disabled=busy});
    [].forEach.call(root.querySelectorAll('[data-p]'),function(b){b.setAttribute('aria-pressed',b.dataset.p===p);b.disabled=busy});
    fill(a,false);
    if(a&&!TOKEN)seen[m+'/'+p]=a.costUsd;
    total();
  }
  // ── 지금 묻기: GitHub에서 Claude를 한 번 돌리고 답을 받아 온다 ──
  function b64(s){var bin=atob(s),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u}
  function unlock(pass){
    pass=pass.toUpperCase().split(' ').join('');
    return crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey'])
      .then(function(k){return crypto.subtle.deriveKey({name:'PBKDF2',salt:b64(LIVE.salt),iterations:LIVE.iter,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['decrypt'])})
      .then(function(k){return crypto.subtle.decrypt({name:'AES-GCM',iv:b64(LIVE.iv)},k,b64(LIVE.ct))})
      .then(function(buf){return new TextDecoder().decode(buf)});
  }
  function api(path,opt){
    opt=opt||{};opt.headers={Authorization:'Bearer '+TOKEN,Accept:opt.accept||'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
    opt.cache='no-store';
    return fetch('https://api.github.com/repos/'+LIVE.repo+path,opt);
  }
  function stage(n,msg){
    [].forEach.call(root.querySelectorAll('.ask-steps li'),function(li,i){li.className=i<n?'done':i===n?'on':''});
    $('.ask-msg').textContent=msg||'';
  }
  function opened(){
    $('.ask-key').hidden=true;$('.ask-go').hidden=false;$('.ask-steps').hidden=false;
    $('.ask-msg').textContent='모델과 용도를 고르고 "Claude에게 지금 묻기"를 눌러 보세요. 한 번에 1분쯤 걸려요.';
    total();
  }
  function tryKey(pass,quiet){
    if(!LIVE||!pass)return;
    unlock(pass).then(function(t){TOKEN=t;opened()}).catch(function(){if(!quiet)$('.ask-msg').textContent='암호가 맞지 않아요.'});
  }
  async function ask(){
    if(busy||!TOKEN)return;
    busy=true;$('.ask-go').disabled=true;show();
    var t0=Date.now(),id='',a=new Uint8Array(8);crypto.getRandomValues(a);
    for(var i=0;i<8;i++)id+=('0'+a[i].toString(16)).slice(-2);
    var sec=function(){return Math.round((Date.now()-t0)/1000)+'초'};
    var result=null,fail='';
    try{
      stage(0,'GitHub에 실행을 부탁하는 중…');
      var r=await api('/actions/workflows/ask.yml/dispatches',{method:'POST',body:JSON.stringify({ref:'main',inputs:{id:id,model:m,purpose:p}})});
      if(r.status===401||r.status===403)throw new Error('시연용 열쇠가 끝났거나 권한이 없어요.');
      if(!r.ok)throw new Error('GitHub가 실행을 받지 않았어요 ('+r.status+').');
      var run=null,done=false;
      while(!done&&Date.now()-t0<240000){
        await sleep(3000);
        if(!run){
          var l=await (await api('/actions/workflows/ask.yml/runs?event=workflow_dispatch&per_page=10')).json();
          run=(l.workflow_runs||[]).filter(function(x){return x.display_title==='ask '+id||x.name==='ask '+id})[0]||null;
          stage(0,'GitHub가 실행 자리를 잡는 중… '+sec());
          continue;
        }
        var j=await (await api('/actions/runs/'+run.id+'/jobs')).json();
        var job=(j.jobs||[])[0];
        if(!job||job.status==='queued'){stage(0,'GitHub가 실행 자리를 잡는 중… '+sec());continue}
        var st={};(job.steps||[]).forEach(function(s){st[s.name]=s.status});
        if(job.status==='completed'){done=true;if(job.conclusion!=='success')fail='GitHub 실행이 실패했어요.';break}
        if(st.claude==='in_progress'||st.claude==='completed')stage(2,D.models[m]+'가 답을 쓰는 중… '+sec());
        else stage(1,'Claude를 준비하는 중… '+sec());
      }
      if(!done)throw new Error('4분이 지나도 끝나지 않았어요.');
      if(fail)throw new Error(fail);
      stage(3,'답을 가져오는 중… '+sec());
      for(var k=0;k<8&&!result;k++){
        var g=await api('/contents/r/'+id+'.json?ref=live',{accept:'application/vnd.github.raw+json'});
        if(g.ok)result=await g.json();else await sleep(1500);
      }
      if(!result)throw new Error('답 파일을 찾지 못했어요.');
    }catch(e){fail=e.message||'알 수 없는 문제가 생겼어요.'}
    busy=false;$('.ask-go').disabled=false;
    [].forEach.call(root.querySelectorAll('[data-m],[data-p]'),function(b){b.disabled=false});
    if(result){
      fill(result,true);
      liveN++;liveSum+=result.costUsd||0;total();
      stage(4,result.error?'':'답이 도착했어요. 누른 뒤 '+sec()+' 걸렸고, Claude가 답을 쓰는 데는 '+((result.ms||0)/1000).toFixed(1)+'초였어요.');
    }else{stage(-1,'실패: '+fail)}
  }
  root.addEventListener('click',function(e){
    var b=e.target.closest('button');if(!b||b.disabled)return;
    if(b.dataset.m){m=b.dataset.m;show()}
    else if(b.dataset.p){p=b.dataset.p;show()}
    else if(b.dataset.reset!==undefined){seen={};liveN=0;liveSum=0;show()}
    else if(b.classList.contains('ask-go')){ask()}
    else if(b.dataset.open!==undefined){tryKey($('.ask-key input').value)}
  });
  $('.ask-key input').addEventListener('keydown',function(e){if(e.key==='Enter')tryKey(e.target.value)});
  show();
  fetch('../data/live.json',{cache:'no-store'}).then(function(r){return r.ok?r.json():null}).then(function(j){
    if(!j||!j.ct||!window.crypto||!crypto.subtle)return;
    LIVE=j;$('.ask-live').hidden=false;
    var h=(location.hash.match(/k=([A-Za-z0-9-]+)/)||[])[1];
    if(h){tryKey(h,true);history.replaceState(null,'',location.pathname+location.search)}
  }).catch(function(){});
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
    <div class="ask-live" hidden>
      <button type="button" class="ask-go" hidden>Claude에게 지금 묻기</button>
      <ol class="ask-steps" hidden><li>GitHub 실행 준비</li><li>Claude 준비</li><li>답 쓰는 중</li><li>답 도착</li></ol>
      <div class="ask-key"><label for="ask-key-in" style="font-size:.85rem;font-weight:600;color:var(--sub)">시연 암호를 넣으면 지금 바로 물어볼 수 있어요</label><input id="ask-key-in" type="password" autocomplete="off" placeholder="시연 암호"><button type="button" data-open>열기</button></div>
      <p class="ask-msg" role="status" aria-live="polite"></p>
    </div>
    <div class="ask-out" aria-live="polite">
      <p class="ask-who"><span class="txt"></span><span class="tag"></span></p>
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
      <span class="t"><span class="t-a">지금까지 본 답 </span><b class="n">0</b><span class="t-b">개(전체 ${count}개)를 만드는 데 든 양</span></span>
      <span><b class="sum">$0.0000</b> <span class="won"></span></span>
      <button type="button" data-reset>처음부터</button>
    </div>
    <p class="ask-fine">"오늘 아침 답"은 아침 브리핑을 만들 때 Claude가 써 둔 것이에요. "Claude에게 지금 묻기"를 누르면 그 자리에서 Claude를 새로 불러 "방금 받은 답"으로 바꾸고, 그때 쓴 양을 합계에 더해요. 숫자는 답을 만들 때 실제로 쓴 양이에요. 금액은 Claude 구독으로 만들어서 실제로 낸 돈이 아니고, 같은 양을 API로 썼다면 드는 값으로 바꾼 것이에요. 추천은 AI의 판단이라 틀릴 수 있어요.${esc(day)}</p>
  </div>
  <script type="application/json" id="ask-data">${json}</script><script>${SCRIPT}</script>
</div></section>`;
}
