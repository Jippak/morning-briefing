// 화면 오른쪽 아래의 "브리핑 메신저" (2026-12-06)
// 디스코드로 로그인(수파베이스)한 뒤 "지금 소식 받기"를 누르면, 방금 확인한 AI 모델 소식이 이 창에 메시지로 도착한다.
// 같은 소식이 디스코드 서버에도 간다. 누르는 간격과 하루 횟수는 수파베이스 함수가 제한한다.
// 설정(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)이 없으면 아무것도 그리지 않는다. 두 값은 공개되어도 되는 값이다.
import { esc } from './util.js';

const CSS = `
#msgr{--m-bg:#1C1C1E;--m-fg:#F5F5F7;--m-sub:#A1A1A6;--m-line:#3A3A3C;--m-bot:#2C2C2E;--m-me:#0A84FF;--m-head:#2C2C2E;position:fixed;right:18px;bottom:18px;z-index:900;font-size:15px;line-height:1.5;font-family:inherit}
html[data-theme=light] #msgr{--m-bg:#FFFFFF;--m-fg:#1D1D1F;--m-sub:#6E6E73;--m-line:#D2D2D7;--m-bot:#F0F0F3;--m-me:#0071E3;--m-head:#F5F5F7}
#msgr *{box-sizing:border-box}
#msgr button{font:inherit;cursor:pointer}
#msgr button:focus-visible,#msgr a:focus-visible{outline:2px solid #0A84FF;outline-offset:2px}
#msgr .fab{width:60px;height:60px;border-radius:50%;border:0;background:#0071E3;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.35);display:grid;place-items:center;margin-left:auto;position:relative}
#msgr .fab svg{width:28px;height:28px}
#msgr .fab .dot{position:absolute;top:2px;right:2px;min-width:20px;height:20px;border-radius:10px;background:#FF453A;color:#fff;font-size:12px;font-weight:700;display:grid;place-items:center;padding:0 5px}
#msgr .panel{width:360px;max-width:calc(100vw - 24px);height:min(540px,calc(100vh - 110px));background:var(--m-bg);color:var(--m-fg);border:1px solid var(--m-line);border-radius:20px;box-shadow:0 18px 50px rgba(0,0,0,.4);display:flex;flex-direction:column;overflow:hidden;margin-bottom:12px}
#msgr .head{display:flex;align-items:center;gap:10px;padding:12px 12px 12px 16px;background:var(--m-head);border-bottom:1px solid var(--m-line)}
#msgr .head .who{flex:1;min-width:0}
#msgr .head b{display:block;font-size:15px}
#msgr .head small{display:block;color:var(--m-sub);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#msgr .head .x{width:36px;height:36px;border-radius:50%;border:0;background:transparent;color:var(--m-sub);font-size:20px;line-height:1}
#msgr .log{flex:1;overflow-y:auto;padding:14px 12px;display:flex;flex-direction:column;gap:8px}
#msgr .day{align-self:center;font-size:11px;color:var(--m-sub);padding:2px 0}
#msgr .msg{max-width:86%;padding:9px 12px;border-radius:16px;font-size:14px;word-break:keep-all;overflow-wrap:anywhere;white-space:pre-line}
#msgr .msg.bot{align-self:flex-start;background:var(--m-bot);border-bottom-left-radius:5px}
#msgr .msg.me{align-self:flex-end;background:var(--m-me);color:#fff;border-bottom-right-radius:5px}
#msgr .msg b{display:block;font-size:12px;color:var(--m-sub);font-weight:600;margin-bottom:3px}
#msgr .msg ul{margin:0;padding:0;list-style:none}
#msgr .msg li{padding:5px 0;border-top:1px solid var(--m-line)}
#msgr .msg li:first-child{border-top:0;padding-top:0}
#msgr .msg li span{display:block;color:var(--m-sub);font-size:12px}
#msgr .msg.use{font-size:12px;color:var(--m-sub);font-variant-numeric:tabular-nums}
#msgr .msg a{color:inherit;font-weight:600}
#msgr .typing i{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--m-sub);margin-right:4px;animation:msgr-b 1s infinite}
#msgr .typing i:nth-child(2){animation-delay:.15s}
#msgr .typing i:nth-child(3){animation-delay:.3s}
#msgr .typing span{display:block;font-size:12px;color:var(--m-sub);margin-top:4px}
@keyframes msgr-b{0%,60%,100%{opacity:.3}30%{opacity:1}}
@media (prefers-reduced-motion:reduce){#msgr .typing i{animation:none}}
#msgr .foot{padding:10px 12px 12px;border-top:1px solid var(--m-line);display:flex;flex-direction:column;gap:8px}
#msgr .go{min-height:46px;border-radius:14px;border:0;background:#0071E3;color:#fff;font-weight:700;font-size:15px;padding:0 14px}
#msgr .go.dc{background:#5865F2}
#msgr .go:disabled{opacity:.5;cursor:default}
#msgr .links{display:flex;justify-content:space-between;gap:10px;font-size:12px}
#msgr .links a,#msgr .links button{color:var(--m-sub);background:none;border:0;padding:4px 0;text-decoration:underline}
#msgr [hidden]{display:none!important}
@media (max-width:520px){#msgr{right:12px;bottom:12px}#msgr .panel{height:min(520px,calc(100vh - 96px))}}
`;

// 글자는 모두 textContent 로 넣는다(AI가 쓴 글이나 이름을 HTML 로 풀지 않는다)
const SCRIPT = `
(function(){
  var root=document.getElementById('msgr');if(!root)return;
  var C=JSON.parse(document.getElementById('msgr-data').textContent);
  var $=function(s){return root.querySelector(s)};
  var panel=$('.panel'),fab=$('.fab'),log=$('.log'),go=$('.go'),sub=$('.head small'),dot=$('.fab .dot');
  var sb=null,user=null,busy=false,coolUntil=0,unread=0,greeted=false;
  var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
  function push(node){log.appendChild(node);log.scrollTop=log.scrollHeight;if(panel.hidden&&node.classList.contains('bot')){unread++;dot.textContent=unread;dot.hidden=false}return node}
  function bot(text){return push(el('div','msg bot',text))}
  function me(text){return push(el('div','msg me',text))}
  function open(v){panel.hidden=!v;fab.setAttribute('aria-expanded',v);if(v){unread=0;dot.hidden=true;log.scrollTop=log.scrollHeight}try{sessionStorage.setItem('msgr-open',v?'1':'0')}catch(e){}}
  function hm(iso){var d=new Date(iso);return (d.getMonth()+1)+'월 '+d.getDate()+'일 '+('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2)}
  function usd(v){return v===0?'무료':'$'+(v<1?v.toFixed(3):v.toFixed(2))}
  function nameOf(u){var m=u.user_metadata||{};return (m.custom_claims&&m.custom_claims.global_name)||m.full_name||m.name||'디스코드 사용자'}
  function render(p,when){
    push(el('div','day',hm(p.checkedAt||when)+' 확인'));
    bot((p.lines||[]).join('\\n'));
    if((p.newest||[]).length){
      var box=el('div','msg bot');box.appendChild(el('b','','가장 최근에 등록된 모델'));var ul=el('ul');
      p.newest.forEach(function(x){var li=el('li','',x.name);li.appendChild(el('span','',x.company+' · '+x.released+' 등록 · 출력 '+usd(x.outputUsd)+' (100만 토큰)'));ul.appendChild(li)});
      box.appendChild(ul);push(box);
    }
    if((p.news||[]).length){
      var nb=el('div','msg bot');nb.appendChild(el('b','','최근 공식 소식'));var nl=el('ul');
      p.news.forEach(function(x){var li=el('li'),a=el('a','',x.title);if(/^https:/.test(x.link)){a.href=x.link;a.target='_blank';a.rel='noopener'}li.appendChild(a);li.appendChild(el('span','',x.source||''));nl.appendChild(li)});
      nb.appendChild(nl);push(nb);
    }
    var u=p.usage;
    push(el('div','msg bot use',u?'Claude가 정리했어요 · 입력 '+u.input.toLocaleString('ko-KR')+' · 출력 '+u.output.toLocaleString('ko-KR')+' 토큰 · '+(u.ms/1000).toFixed(1)+'초 · API 환산 $'+u.costUsd.toFixed(4)+' (구독이라 실제 결제는 없어요)':'이번에는 AI 없이 규칙으로 정리했어요.'));
    if(p.discord)bot('디스코드 서버에도 같은 소식을 보냈어요.');
  }
  function paint(){
    var left=Math.ceil((coolUntil-Date.now())/1000);
    if(!user){go.textContent='디스코드로 로그인';go.className='go dc';go.disabled=false;sub.textContent='로그인하면 지금 소식을 받아 볼 수 있어요';$('.out').hidden=true}
    else{
      go.className='go';$('.out').hidden=false;sub.textContent=nameOf(user)+' 님으로 연결됨';
      if(busy){go.textContent='소식을 가져오는 중…';go.disabled=true}
      else if(left>0){go.textContent=Math.floor(left/60)+':'+('0'+left%60).slice(-2)+' 뒤에 다시 받을 수 있어요';go.disabled=true}
      else{go.textContent='지금 소식 받기';go.disabled=false}
    }
  }
  setInterval(paint,1000);
  async function history(){
    var r=await sb.from('briefs').select('status,payload,created_at').eq('status','done').order('created_at',{ascending:false}).limit(2);
    (r.data||[]).reverse().forEach(function(b){if(b.payload)render(b.payload,b.created_at)});
    var l=await sb.from('briefs').select('created_at').order('created_at',{ascending:false}).limit(1);
    if(l.data&&l.data[0])coolUntil=new Date(l.data[0].created_at).getTime()+C.cooldown*1000;
  }
  async function signed(u){
    if(user&&u&&user.id===u.id)return;
    user=u;paint();
    if(u&&!greeted){greeted=true;await history();bot(nameOf(u)+' 님, 연결됐어요. "지금 소식 받기"를 누르면 방금 확인한 AI 모델 소식을 여기로 보내 드려요.');open(true)}
    paint();
  }
  async function ask(){
    if(busy||!user)return;
    busy=true;paint();me('지금 소식 알려 줘');
    var t=el('div','msg bot typing');t.appendChild(el('i'));t.appendChild(el('i'));t.appendChild(el('i'));var st=el('span','','');t.appendChild(st);push(t);
    var t0=Date.now(),done=null,fail='';
    var tick=setInterval(function(){var s=Math.round((Date.now()-t0)/1000);st.textContent=(s<6?'GitHub에 실행을 부탁했어요':s<16?'Claude를 깨우는 중이에요':'최신 모델 목록을 확인하고 정리하는 중이에요')+' · '+s+'초'},500);
    try{
      var r=await sb.functions.invoke('refresh',{body:{}});
      if(r.error){
        var info={};try{info=await r.error.context.json()}catch(e){}
        if(info.error==='cooldown'){coolUntil=Date.now()+info.wait*1000;throw new Error('방금 받으셨어요. '+info.wait+'초 뒤에 다시 눌러 주세요.')}
        if(info.error==='daily')throw new Error('오늘 받을 수 있는 횟수를 다 썼어요. 내일 다시 눌러 주세요.');
        if(info.error==='login')throw new Error('로그인이 풀렸어요. 다시 로그인해 주세요.');
        throw new Error('지금은 소식을 가져올 수 없어요. 잠시 뒤에 다시 눌러 주세요.');
      }
      coolUntil=Date.now()+(r.data.cooldown||C.cooldown)*1000;
      while(Date.now()-t0<180000&&!done){
        await sleep(2500);
        var q=await sb.from('briefs').select('status,payload,created_at').eq('id',r.data.id).maybeSingle();
        if(q.data&&q.data.status==='done')done=q.data;
        else if(q.data&&q.data.status==='error')throw new Error((q.data.payload&&q.data.payload.error)||'소식을 가져오다 멈췄어요.');
      }
      if(!done)throw new Error('3분이 지나도 소식이 오지 않았어요. 잠시 뒤에 다시 눌러 주세요.');
    }catch(e){fail=e.message||'문제가 생겼어요.'}
    clearInterval(tick);t.remove();busy=false;
    if(done)render(done.payload,done.created_at);else bot(fail);
    paint();
  }
  fab.addEventListener('click',function(){open(panel.hidden)});
  $('.head .x').addEventListener('click',function(){open(false);fab.focus()});
  go.addEventListener('click',function(){
    if(!sb)return;
    if(!user)sb.auth.signInWithOAuth({provider:'discord',options:{redirectTo:location.origin+location.pathname}});
    else ask();
  });
  $('.out').addEventListener('click',function(){if(sb)sb.auth.signOut().then(function(){user=null;greeted=false;bot('로그아웃했어요.');paint()})});
  bot('안녕하세요, 아침 브리핑이에요. 디스코드로 로그인하고 버튼을 누르면, 방금 확인한 AI 모델 소식을 이 창과 디스코드로 보내 드려요.');
  var saved=null;try{saved=sessionStorage.getItem('msgr-open')}catch(e){}
  open(saved?saved==='1':window.innerWidth>=900&&!window.MSGR_START_CLOSED);
  if(!window.supabase){bot('연결 도구를 불러오지 못했어요. 새로 고침해 주세요.');go.disabled=true;return}
  sb=window.supabase.createClient(C.url,C.key);
  sb.auth.onAuthStateChange(function(ev,session){setTimeout(function(){signed(session?session.user:null)},0)});
  sb.auth.getSession().then(function(r){signed(r.data.session?r.data.session.user:null)});
  paint();
})();
`;

// 설정이 없으면 빈 글자. cooldown 은 함수의 제한(초)과 같은 값을 보여 주기용으로 싣는다
export function messenger() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!/^https:[/][/][a-z0-9]+[.]supabase[.]co$/.test(url) || !key) return '';
  const invite = (process.env.DISCORD_INVITE_URL || '').trim();
  const json = JSON.stringify({ url, key, cooldown: 90 }).split('<').join(String.fromCharCode(92) + 'u003c');
  return `<style>${CSS}</style>
<div id="msgr">
  <section class="panel" role="dialog" aria-label="브리핑 메신저" hidden>
    <div class="head"><div class="who"><b>브리핑 메신저</b><small></small></div><button type="button" class="x" aria-label="메신저 닫기">×</button></div>
    <div class="log" role="log" aria-live="polite"></div>
    <div class="foot">
      <button type="button" class="go dc">디스코드로 로그인</button>
      <div class="links">${/^https:[/][/]discord[.](gg|com)[/]/.test(invite) ? `<a href="${esc(invite)}" target="_blank" rel="noopener">디스코드 서버 들어가기</a>` : '<span></span>'}<button type="button" class="out" hidden>로그아웃</button></div>
    </div>
  </section>
  <button type="button" class="fab" aria-label="브리핑 메신저 열기" aria-expanded="false"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.5 1.5 4.800 3.800 6.300L5 21l4.300-2.300c.9.200 1.800.300 2.700.300 5.500 0 10-3.600 10-8s-4.500-8-10-8z"/></svg><span class="dot" hidden>0</span></button>
</div>
<script type="application/json" id="msgr-data">${json}</script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script>${SCRIPT}</script>`;
}
