// 화면 오른쪽 아래의 "브리핑 메신저" (2026-12-06)
// 슬랙으로 로그인(수파베이스)한 뒤 "지금 소식 받기"를 누르면, 방금 확인한 AI 모델 소식이 이 창에 메시지로 도착한다.
// 같은 소식이 슬랙 서버에도 간다. 누르는 간격과 하루 횟수는 수파베이스 함수가 제한한다.
// 설정(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)이 없으면 아무것도 그리지 않는다. 두 값은 공개되어도 되는 값이다.
import fs from 'node:fs';
import path from 'node:path';
import { esc, ROOT } from './util.js';

// 메신저가 쓰는 회사 로고 그림. 메신저는 모든 페이지에 뜨므로 로고도 메신저가 직접 들고 다닌다
// (2026-12-07: AI 페이지의 그림을 빌려 썼더니 지원 정책·지원금 찾기 페이지에서는 로고가 안 나왔다)
const LOGOS = { anthropic: 'claude-color', openai: 'openai', google: 'gemini-color', meta: 'meta-color', xai: 'xai', mistral: 'mistral-color', deepseek: 'deepseek-color' };
function logoSprite() {
  const parts = Object.entries(LOGOS).map(([id, file]) => {
    const p = path.join(ROOT, 'src', 'logos', file + '.svg');
    if (!fs.existsSync(p)) return '';
    const svg = fs.readFileSync(p, 'utf8').trim();
    const open = (svg.match(/^<svg[^>]*>/) || [''])[0];
    if (!open) return '';
    const attr = (n) => (open.match(new RegExp(n + '="([^"]*)"')) || [])[1];
    const inner = svg.slice(open.length).replace(/<[/]svg>s*$/, '').replace(/<title>.*?<[/]title>/, '');
    const g = [attr('fill') && 'fill="' + attr('fill') + '"', attr('fill-rule') && 'fill-rule="' + attr('fill-rule') + '"'].filter(Boolean).join(' ');
    return '<symbol id="mlg-' + id + '" viewBox="' + (attr('viewBox') || '0 0 24 24') + '"><g ' + g + '>' + inner + '</g></symbol>';
  });
  return '<svg width="0" height="0" style="position:absolute" aria-hidden="true">' + parts.join('') + '</svg>';
}

const CSS = `
#msgr{--m-fg:#F5F5F7;--m-sub:rgba(245,245,247,.68);--m-line:rgba(255,255,255,.14);--m-glass:linear-gradient(160deg,rgba(44,44,58,.78),rgba(22,22,30,.72));--m-edge:rgba(255,255,255,.22);--m-hi:rgba(255,255,255,.28);--m-bot:rgba(255,255,255,.11);--m-card:rgba(255,255,255,.09);--m-num:rgba(0,0,0,.28);--m-shadow:0 30px 70px -20px rgba(0,0,0,.75);--m-glow:.5;
  --m-grad:linear-gradient(135deg,#6E7BFF,#8B5CF6 55%,#C05CF6);--m-orb:conic-gradient(from 210deg,#7B5CFF,#00C2A8,#FF5C8A,#7B5CFF);position:fixed;right:18px;bottom:18px;z-index:900;font-size:15px;line-height:1.5;font-family:inherit}
html[data-theme=light] #msgr{--m-fg:#191F28;--m-sub:rgba(25,31,40,.66);--m-line:rgba(25,31,40,.1);--m-glass:linear-gradient(160deg,rgba(255,255,255,.9),rgba(246,248,255,.8));--m-edge:rgba(255,255,255,.95);--m-hi:#fff;--m-bot:rgba(255,255,255,.92);--m-card:rgba(255,255,255,.94);--m-num:rgba(110,123,255,.1);--m-shadow:0 30px 60px -24px rgba(40,60,120,.4);--m-glow:.38}
#msgr *{box-sizing:border-box}
#msgr button{font:inherit;cursor:pointer}
#msgr button:focus-visible,#msgr a:focus-visible{outline:2px solid #8B9BFF;outline-offset:2px}
#msgr .fab{width:60px;height:60px;border-radius:50%;border:1px solid var(--m-edge);background:var(--m-glass);-webkit-backdrop-filter:blur(20px) saturate(180%);backdrop-filter:blur(20px) saturate(180%);box-shadow:var(--m-shadow),inset 0 1px 0 var(--m-hi);display:grid;place-items:center;margin-left:auto;position:relative;transition:transform .2s ease}
#msgr .fab:hover{transform:scale(1.06)}
#msgr .fab svg{display:none}
#msgr .fab::before{content:"";width:28px;height:28px;border-radius:50%;background:var(--m-orb);box-shadow:0 0 14px rgba(123,92,255,.6)}
#msgr .fab .dot{position:absolute;top:-2px;right:-2px;min-width:20px;height:20px;border-radius:10px;background:#FF453A;color:#fff;font-size:12px;font-weight:700;display:grid;place-items:center;padding:0 5px}
#msgr .wrap{position:relative;margin-bottom:14px}
#msgr .wrap::before{content:"";position:absolute;inset:-34px -26px -30px -40px;border-radius:50%;z-index:-1;opacity:var(--m-glow);filter:blur(46px);pointer-events:none;
  background:radial-gradient(40% 36% at 30% 26%,#7B5CFF 0,transparent 70%),radial-gradient(38% 34% at 76% 84%,#00C2A8 0,transparent 70%),radial-gradient(34% 30% at 22% 86%,#FF5C8A 0,transparent 70%)}
#msgr .panel{width:372px;max-width:calc(100vw - 24px);height:min(590px,calc(100vh - 112px));color:var(--m-fg);background:var(--m-glass);-webkit-backdrop-filter:blur(30px) saturate(190%);backdrop-filter:blur(30px) saturate(190%);border:1px solid var(--m-edge);border-radius:28px;box-shadow:var(--m-shadow),inset 0 1px 0 var(--m-hi);display:flex;flex-direction:column;overflow:hidden;transform-origin:100% 100%;animation:msgr-in .28s cubic-bezier(.2,.9,.3,1.1)}
@keyframes msgr-in{from{opacity:0;transform:translateY(14px) scale(.96)}to{opacity:1;transform:none}}
#msgr .head{display:flex;align-items:center;gap:11px;padding:16px 16px 12px 18px}
#msgr .head::before{content:"";flex:none;width:36px;height:36px;border-radius:50%;background:var(--m-orb);box-shadow:0 0 0 3px var(--m-line)}
#msgr .head .who{flex:1;min-width:0}
#msgr .head b{display:block;font-size:16px;letter-spacing:-.01em}
#msgr .head small{display:flex;align-items:center;gap:6px;color:var(--m-sub);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#msgr .head small::before{content:"";flex:none;width:7px;height:7px;border-radius:50%;background:#8E8E93}
#msgr .head small.on::before{background:#35D07F;box-shadow:0 0 8px #35D07F}
#msgr .head .x{width:32px;height:32px;border-radius:50%;border:0;background:var(--m-bot);color:var(--m-fg);font-size:18px;line-height:1}
#msgr .log{flex:1;overflow-y:auto;padding:6px 16px 12px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin}
#msgr .log>*{animation:msgr-pop .32s cubic-bezier(.2,.9,.3,1.1)}
@keyframes msgr-pop{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
#msgr .day{align-self:center;font-size:11px;color:var(--m-sub);padding:2px 0}
#msgr .msg{max-width:86%;padding:10px 14px;border-radius:20px;font-size:14.5px;word-break:keep-all;overflow-wrap:anywhere;white-space:pre-line;border:1px solid var(--m-line)}
#msgr .msg.bot{align-self:flex-start;background:var(--m-bot);border-bottom-left-radius:6px}
#msgr .msg.me{align-self:flex-end;background:var(--m-grad);color:#fff;border:0;border-bottom-right-radius:6px}
#msgr .msg.card{max-width:100%;align-self:stretch;background:var(--m-card);border-radius:22px;padding:14px 16px;white-space:normal}
#msgr .msg.card h4{margin:0 0 8px;font-size:15px;letter-spacing:-.01em}
#msgr .msg.card .pts li{display:flex;gap:9px;border:0;padding:3px 0}
#msgr .msg.card .pts li::before{content:"";flex:none;width:6px;height:6px;border-radius:50%;margin-top:8px;background:linear-gradient(135deg,#6E7BFF,#00C2A8)}
#msgr .nums{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}
#msgr .nums div{border-radius:14px;padding:8px 6px;text-align:center;background:var(--m-num)}
#msgr .nums b{display:block;font-size:17px;color:var(--m-fg);margin:0;font-weight:700;font-variant-numeric:tabular-nums}
#msgr .nums span{font-size:11px;color:var(--m-sub)}
#msgr .hd{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}
#msgr .hd h4{margin:0!important}
#msgr .hd em{font-style:normal;font-size:10.5px;font-weight:800;letter-spacing:.06em;padding:3px 8px;border-radius:99px;background:var(--m-grad);color:#fff}
#msgr .mod{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:14px;margin-top:6px;background:var(--m-num)}
#msgr .mod.first{padding:12px;background:linear-gradient(135deg,rgba(110,123,255,.28),rgba(0,194,168,.18));border:1px solid var(--m-edge)}
#msgr .mod .av{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-weight:800;font-size:14px;color:#fff;background:var(--m-grad)}
#msgr .mod .av.logo{background:#fff;color:#111;box-shadow:0 0 0 1px var(--m-line)}
#msgr .mod .av.logo svg{width:58%;height:58%}
#msgr .mod.first .av.logo{box-shadow:0 0 14px rgba(123,92,255,.55)}
#msgr .mod.first .av{width:38px;height:38px;font-size:16px;box-shadow:0 0 14px rgba(123,92,255,.55)}
#msgr .mod .tx{flex:1;min-width:0}
#msgr .mod strong{display:block;font-size:14px;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#msgr .mod.first strong{font-size:15.5px}
#msgr .mod .tx span{display:block;font-size:11.5px;color:var(--m-sub)}
#msgr .mod .pr{flex:none;text-decoration:none;font-size:11.5px;font-weight:700;padding:4px 8px;border-radius:99px;border:1px solid var(--m-line);font-variant-numeric:tabular-nums}
#msgr .note{display:block;margin-top:8px;font-size:11px;color:var(--m-sub)}
#msgr .news .item{position:relative;display:block;text-decoration:none;padding:11px 30px 11px 12px;border-radius:14px;margin-top:6px;background:var(--m-num);font-weight:400}
#msgr .news .item:hover{outline:1px solid var(--m-edge)}
#msgr .news .src{display:flex;align-items:center;gap:7px;margin-bottom:4px}
#msgr .news .src u{text-decoration:none;font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:99px;background:var(--m-grad);color:#fff}
#msgr .news .src span{font-size:11px;color:var(--m-sub)}
#msgr .news strong{display:block;font-size:14px;line-height:1.45;letter-spacing:-.01em}
#msgr .news .orig{display:block;margin-top:3px;font-size:11px;color:var(--m-sub);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#msgr .news .ar{position:absolute;right:12px;top:50%;transform:translateY(-50%);font-style:normal;font-size:18px;color:var(--m-sub)}
#msgr .msg b{display:block;font-size:12px;color:var(--m-sub);font-weight:600;margin-bottom:3px}
#msgr .msg ul{margin:0;padding:0;list-style:none}
#msgr .msg li{padding:6px 0;border-top:1px solid var(--m-line)}
#msgr .msg li:first-child{border-top:0;padding-top:0}
#msgr .msg li span{display:block;color:var(--m-sub);font-size:12px}
#msgr .msg.use{font-size:12px;color:var(--m-sub);font-variant-numeric:tabular-nums;background:none;border:0;padding:0 4px;max-width:100%}
#msgr .msg a{color:inherit;font-weight:600}
#msgr .typing i{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--m-sub);margin-right:4px;animation:msgr-b 1s infinite}
#msgr .typing i:nth-child(2){animation-delay:.15s}
#msgr .typing i:nth-child(3){animation-delay:.3s}
#msgr .typing span{display:block;font-size:12px;color:var(--m-sub);margin-top:4px}
@keyframes msgr-b{0%,60%,100%{opacity:.3}30%{opacity:1}}
@media (prefers-reduced-motion:reduce){#msgr .typing i,#msgr .panel,#msgr .log>*{animation:none}#msgr .fab{transition:none}}
#msgr .foot{padding:10px 16px 16px;display:flex;flex-direction:column;gap:8px}
#msgr .go{min-height:52px;border-radius:18px;border:0;background:var(--m-grad);color:#fff;font-weight:700;font-size:15.5px;padding:0 14px;box-shadow:0 10px 24px -10px rgba(123,92,255,.9),inset 0 1px 0 rgba(255,255,255,.35)}
#msgr .go.dc{background:linear-gradient(135deg,#4A154B,#7B5CFF)}
#msgr .go:disabled{opacity:.55;cursor:default;box-shadow:none}
#msgr .links{display:flex;justify-content:space-between;gap:10px;font-size:12px;padding:0 4px}
#msgr .links a,#msgr .links button{color:var(--m-sub);background:none;border:0;padding:4px 0;text-decoration:underline}
#msgr [hidden]{display:none!important}
@media (max-width:520px){#msgr{right:12px;bottom:12px}#msgr .panel{height:min(560px,calc(100vh - 100px))}}
`;

// 글자는 모두 textContent 로 넣는다(AI가 쓴 글이나 이름을 HTML 로 풀지 않는다)
const SCRIPT = `
(function(){
  var root=document.getElementById('msgr');if(!root)return;
  var C=JSON.parse(document.getElementById('msgr-data').textContent);
  var $=function(s){return root.querySelector(s)};
  var panel=$('.wrap'),fab=$('.fab'),log=$('.log'),go=$('.go'),sub=$('.head small'),dot=$('.fab .dot');
  var sb=null,user=null,busy=false,coolUntil=0,unread=0,greeted=false,counting=false;
  var sleep=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
  function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}
  function push(node){log.appendChild(node);log.scrollTop=log.scrollHeight;if(panel.hidden&&counting&&node.classList.contains('bot')){unread++;dot.textContent=unread;dot.hidden=false}return node}
  function bot(text){return push(el('div','msg bot',text))}
  function me(text){return push(el('div','msg me',text))}
  function open(v){panel.hidden=!v;fab.setAttribute('aria-expanded',v);if(v){unread=0;dot.hidden=true;log.scrollTop=log.scrollHeight}try{sessionStorage.setItem('msgr-open',v?'1':'0')}catch(e){}}
  function hm(iso){var d=new Date(iso);return (d.getMonth()+1)+'월 '+d.getDate()+'일 '+('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2)}
  function usd(v){return v===0?'무료':'$'+(v<1?v.toFixed(3):v.toFixed(2))}
  function nameOf(u){var m=u.user_metadata||{};return m.name||m.full_name||(m.custom_claims&&m.custom_claims.global_name)||'슬랙 사용자'}
  // 회사 로고 동그라미: 메신저가 함께 실어 온 로고 그림(#mlg-회사)이 있으면 그것을, 없으면 회사 첫 글자를 넣는다
  var LG={Anthropic:'anthropic',OpenAI:'openai',Google:'google',Meta:'meta',xAI:'xai',Mistral:'mistral',DeepSeek:'deepseek'};
  function avatar(company){
    var id=LG[company]?'mlg-'+LG[company]:'';
    if(!id||!document.getElementById(id))return el('i','av',String(company||'?').slice(0,1));
    var box=el('i','av logo'),NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg'),use=document.createElementNS(NS,'use');
    use.setAttribute('href','#'+id);svg.setAttribute('aria-hidden','true');svg.appendChild(use);box.appendChild(svg);return box;
  }
  function render(p,when){
    push(el('div','day',hm(p.checkedAt||when)+' 확인'));
    var card=el('div','msg bot card');card.appendChild(el('h4','','방금 확인한 AI 소식'));var pts=el('ul','pts');
    (p.lines||[]).forEach(function(t){pts.appendChild(el('li','',t))});card.appendChild(pts);
    var nums=el('div','nums');
    [[p.total,'살펴본 모델'],[p.count24h,'24시간 새 모델'],[p.usage?p.usage.input+p.usage.output:null,'쓴 토큰']].forEach(function(n){if(n[0]==null)return;var d=el('div');d.appendChild(el('b','',Number(n[0]).toLocaleString('ko-KR')));d.appendChild(el('span','',n[1]));nums.appendChild(d)});
    if(nums.children.length)card.appendChild(nums);push(card);
    // 가장 최근에 등록된 모델: 첫 줄을 크게, 회사 첫 글자 동그라미와 값 꼬리표 (2026-12-07 다시 그림)
    if((p.newest||[]).length){
      var box=el('div','msg bot card mods');var hd=el('div','hd');hd.appendChild(el('h4','','가장 최근에 등록된 모델'));hd.appendChild(el('em','','NEW'));box.appendChild(hd);
      p.newest.forEach(function(x,i){
        var row=el('div','mod'+(i?'':' first'));row.appendChild(avatar(x.company));
        var tx=el('div','tx');tx.appendChild(el('strong','',x.name));tx.appendChild(el('span','',x.company+' · '+x.released+' 등록'));row.appendChild(tx);
        row.appendChild(el('u','pr','출력 '+usd(x.outputUsd)));box.appendChild(row);
      });
      box.appendChild(el('small','note','값은 100만 토큰 기준이에요'));push(box);
    }
    // 최근 공식 소식: 한국어로 옮긴 한 줄(ko)이 있으면 그것을, 없으면 원래 제목을 보여 준다
    if((p.news||[]).length){
      var nb=el('div','msg bot card news');nb.appendChild(el('h4','','최근 공식 소식'));
      p.news.forEach(function(x){
        var a=el('a','item');if(String(x.link||'').indexOf('https:')===0){a.href=x.link;a.target='_blank';a.rel='noopener'}
        var top=el('div','src');top.appendChild(el('u','',x.source||'소식'));if(x.date)top.appendChild(el('span','',String(x.date).slice(5,10).replace('-','.')));a.appendChild(top);
        a.appendChild(el('strong','',x.ko||x.title));if(x.ko)a.appendChild(el('span','orig',x.title));
        a.appendChild(el('i','ar','›'));nb.appendChild(a);
      });
      push(nb);
    }
    var u=p.usage;
    push(el('div','msg bot use',u?'Claude가 정리했어요 · 입력 '+u.input.toLocaleString('ko-KR')+' · 출력 '+u.output.toLocaleString('ko-KR')+' 토큰 · '+(u.ms/1000).toFixed(1)+'초 · API 환산 $'+u.costUsd.toFixed(4)+' (구독이라 실제 결제는 없어요)':'이번에는 AI 없이 규칙으로 정리했어요.'));
    if(p.slack)bot('슬랙 채널에도 같은 소식을 보냈어요.');
  }
  function paint(){
    var left=Math.ceil((coolUntil-Date.now())/1000);
    if(!user){go.textContent='슬랙으로 로그인';go.className='go dc';go.disabled=false;sub.textContent='로그인하면 지금 소식을 받아 볼 수 있어요';sub.className='';$('.out').hidden=true}
    else{
      go.className='go';$('.out').hidden=false;sub.textContent='연결됨 · '+nameOf(user)+' 님';sub.className='on';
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
  // 페이지 위쪽 메뉴의 로그인 칸(#acct, 2026-12-07). 메신저와 같은 로그인을 쓴다. 로그인 여부를 알게 된 뒤에만 보인다
  var A=document.getElementById('acct');
  function acct(){
    if(!A)return;
    var i=A.querySelector('.dc'),m=A.querySelector('.me'),menu=A.querySelector('.menu');
    A.hidden=false;i.hidden=!!user;m.hidden=!user;
    if(!user){menu.hidden=true;m.setAttribute('aria-expanded','false');return}
    var md=user.user_metadata||{},n=nameOf(user),img=A.querySelector('img'),av=A.querySelector('.av');
    A.querySelector('.nm').textContent=n;av.textContent=n.slice(0,1);
    var pic=String(md.avatar_url||''),ok=pic.indexOf('https://avatars.slack-edge.com/')===0||pic.indexOf('https://secure.gravatar.com/')===0||pic.indexOf('https://a.slack-edge.com/')===0;
    if(ok)img.src=pic;img.hidden=!ok;av.hidden=ok;
  }
  if(A){
    A.querySelector('.dc').addEventListener('click',function(){if(sb)sb.auth.signInWithOAuth({provider:'slack_oidc',options:{redirectTo:location.origin+location.pathname}})});
    A.querySelector('.me').addEventListener('click',function(e){e.stopPropagation();var menu=A.querySelector('.menu');menu.hidden=!menu.hidden;this.setAttribute('aria-expanded',String(!menu.hidden))});
    document.addEventListener('click',function(e){if(!A.contains(e.target)){A.querySelector('.menu').hidden=true;A.querySelector('.me').setAttribute('aria-expanded','false')}});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'){A.querySelector('.menu').hidden=true;A.querySelector('.me').setAttribute('aria-expanded','false')}});
    A.querySelector('.menu .out').addEventListener('click',function(){$('.out').click()});
  }
  async function signed(u){
    if(user&&u&&user.id===u.id)return;
    user=u;acct();paint();
    if(u&&!greeted){greeted=true;await history();bot(nameOf(u)+' 님, 연결됐어요. "지금 소식 받기"를 누르면 방금 확인한 AI 모델 소식을 여기로 보내 드려요.');var j=null;try{j=sessionStorage.getItem('msgr-login');sessionStorage.removeItem('msgr-login')}catch(e){}if(j)open(true)}
    paint();
  }
  async function ask(){
    if(busy||!user)return;
    busy=true;counting=true;paint();me('지금 소식 알려 줘');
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
    if(!user){try{sessionStorage.setItem('msgr-login','1')}catch(e){}}
    if(!user)sb.auth.signInWithOAuth({provider:'slack_oidc',options:{redirectTo:location.origin+location.pathname}});
    else ask();
  });
  $('.out').addEventListener('click',function(){if(sb)sb.auth.signOut().then(function(){user=null;greeted=false;acct();bot('로그아웃했어요.');paint()})});
  bot('안녕하세요, 아침 브리핑이에요. 슬랙으로 로그인하고 버튼을 누르면, 방금 확인한 AI 모델 소식을 이 창과 슬랙로 보내 드려요.');
  var saved=null;try{saved=sessionStorage.getItem('msgr-open')}catch(e){}
  // 스스로 열리지 않는다: 사용자가 열어 둔 채 페이지를 옮겼을 때와, 방금 로그인하고 돌아왔을 때만 연다
  open(saved==='1');
  if(!window.supabase){bot('연결 도구를 불러오지 못했어요. 새로 고침해 주세요.');go.disabled=true;return}
  sb=window.supabase.createClient(C.url,C.key);
  sb.auth.onAuthStateChange(function(ev,session){setTimeout(function(){signed(session?session.user:null)},0)});
  sb.auth.getSession().then(function(r){signed(r.data.session?r.data.session.user:null)});
  paint();
})();
`;

const ACCT_CSS = `.acct{position:relative;display:inline-flex}
.acct[hidden],.acct [hidden]{display:none!important}
.acct button{font:inherit;cursor:pointer}
.acct .dc{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 11px;letter-spacing:-.01em;border-radius:99px;border:0;background:#4A154B;color:#fff;font-weight:600}
.acct .dc i{width:8px;height:8px;border-radius:50%;background:#fff;opacity:.9}
.acct .me{display:inline-flex;align-items:center;gap:7px;height:30px;padding:0 10px 0 4px;border-radius:99px;border:1px solid var(--line);background:none;color:var(--fg,var(--ink));font-weight:600}
.acct .me img,.acct .av{width:22px;height:22px;border-radius:50%;flex:none}
.acct .av{background:linear-gradient(135deg,#4A154B,#9B84EE);color:#fff;font-size:.7rem;font-style:normal;display:grid;place-items:center}
.acct .nm{text-decoration:none;max-width:9em;overflow:hidden;text-overflow:ellipsis}
.acct .lg{text-decoration:none}
.acct .dn{font-style:normal;font-size:.6rem;color:var(--navfg,var(--sub))}
.acct .menu{position:absolute;right:0;top:38px;min-width:190px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:6px;box-shadow:0 12px 32px rgba(0,0,0,.18);display:flex;flex-direction:column;white-space:nowrap}
.acct .menu small{padding:8px 12px 6px;font-size:.7rem;color:var(--navfg,var(--sub));border-bottom:1px solid var(--line);margin-bottom:4px}
.acct .menu a,.acct .menu button{padding:9px 12px;border-radius:9px;font-size:.82rem;color:var(--fg,var(--ink));text-align:left;border:0;background:none;text-decoration:none}
.acct .menu a:hover,.acct .menu button:hover{background:var(--line)}
.acct button:focus-visible,.acct a:focus-visible{outline:2px solid var(--link,var(--blue));outline-offset:2px}
@media (max-width:640px){.acct .nm,.acct .dn,.acct .lg,.acct .dc i{display:none}.acct .me{padding:0 4px}.acct .dc{padding:0 10px}}`;
const ready = () => /^https:[/][/][a-z0-9]+[.]supabase[.]co$/.test((process.env.SUPABASE_URL || '').trim()) && Boolean((process.env.SUPABASE_PUBLISHABLE_KEY || '').trim());
// 페이지 위쪽 메뉴에 넣는 로그인 칸. 로그인 전에는 버튼, 로그인하면 프로필(누르면 서버 들어가기·로그아웃). 설정이 없으면 빈 글자
export function accountMenu() {
  if (!ready()) return '';
  const invite = (process.env.SLACK_INVITE_URL || '').trim();
  return `<style>${ACCT_CSS}</style><div class="acct" id="acct" hidden><button type="button" class="dc"><i aria-hidden="true"></i><u class="lg">Slack</u>Login</button><button type="button" class="me" hidden aria-haspopup="true" aria-expanded="false" aria-label="내 계정"><img alt="" hidden><i class="av" aria-hidden="true"></i><u class="nm"></u><i class="dn" aria-hidden="true">▾</i></button><div class="menu" hidden><small>Slack 로그인됨</small>${/^https:[/][/]join[.]slack[.]com[/]/.test(invite) ? `<a href="${esc(invite)}" target="_blank" rel="noopener">슬랙 워크스페이스 들어가기</a>` : ''}<button type="button" class="out">로그아웃</button></div></div>`;
}

// 설정이 없으면 빈 글자. cooldown 은 함수의 제한(초)과 같은 값을 보여 주기용으로 싣는다
export function messenger() {
  const url = (process.env.SUPABASE_URL || '').trim();
  const key = (process.env.SUPABASE_PUBLISHABLE_KEY || '').trim();
  if (!/^https:[/][/][a-z0-9]+[.]supabase[.]co$/.test(url) || !key) return '';
  const invite = (process.env.SLACK_INVITE_URL || '').trim();
  const json = JSON.stringify({ url, key, cooldown: 90 }).split('<').join(String.fromCharCode(92) + 'u003c');
  return `<style>${CSS}</style>
${logoSprite()}<div id="msgr">
  <div class="wrap" hidden><section class="panel" role="dialog" aria-label="브리핑 메신저">
    <div class="head"><div class="who"><b>브리핑 메신저</b><small></small></div><button type="button" class="x" aria-label="메신저 닫기">×</button></div>
    <div class="log" role="log" aria-live="polite"></div>
    <div class="foot">
      <button type="button" class="go dc">슬랙으로 로그인</button>
      <div class="links">${/^https:[/][/]join[.]slack[.]com[/]/.test(invite) ? `<a href="${esc(invite)}" target="_blank" rel="noopener">슬랙 워크스페이스 들어가기</a>` : '<span></span>'}<button type="button" class="out" hidden>로그아웃</button></div>
    </div>
  </section></div>
  <button type="button" class="fab" aria-label="브리핑 메신저 열기" aria-expanded="false"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.5 1.5 4.800 3.800 6.300L5 21l4.300-2.300c.9.200 1.800.300 2.700.300 5.500 0 10-3.600 10-8s-4.500-8-10-8z"/></svg><span class="dot" hidden>0</span></button>
</div>
<script type="application/json" id="msgr-data">${json}</script>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script>${SCRIPT}</script>`;
}
