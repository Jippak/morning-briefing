// 스크롤에 따라 실시간으로 바뀌는 배경 (2026-12-03, 사용자: "아이폰 공식 홈페이지처럼, 고풍스럽게, AI 컨셉")
// 컨셉 "새벽의 천문의(아스트롤라베)": 옛 천문 기구의 금빛 고리 위에 신경망처럼 이어진 점들이 있고,
// 점 사이로 신호가 흐른다. 스크롤을 내리면 하늘이 밤 → 새벽 → 아침으로 밝아지고, 기구가 돌며 다가온다.
// 짧은 페이지는 끝까지 내려도 아침까지 가지 않는다(첫 화면 흰 글씨가 밝은 하늘에 묻히지 않게).
// 움직임 줄이기 설정을 켠 기기에서는 신호 흐름 없이 스크롤에만 반응한다.
export const SKY_SCRIPT = String.raw`
(function(){
  var c=document.getElementById('sky'); if(!c||!c.getContext) return;
  var x=c.getContext('2d'), W=0,H=0,D=Math.min(window.devicePixelRatio||1,2);
  var still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seed=7; function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647;}
  var stars=[];for(var i=0;i<160;i++)stars.push([rnd(),rnd(),rnd()*1.2+.3,rnd()*6.28]);
  var rings=[.34,.55,.76,1], nodes=[];
  rings.forEach(function(r,ri){var n=[6,9,12,14][ri];for(var k=0;k<n;k++)nodes.push({r:r,a:k/n*6.283+ri*.37,l:ri});});
  var links=[];nodes.forEach(function(a,i){nodes.forEach(function(b,j){if(b.l===a.l+1){var d=Math.abs(((a.a-b.a+9.42)%6.283)-3.14);if(d<.55)links.push([i,j,rnd()]);}});});
  var sky=[[0,[9,12,28],[24,26,58]],[.45,[38,30,74],[150,88,104]],[.75,[118,96,140],[236,178,128]],[1,[236,226,210],[248,243,234]]];
  function mix(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
  function at(p,k){for(var i=1;i<sky.length;i++)if(p<=sky[i][0]){var t=(p-sky[i-1][0])/(sky[i][0]-sky[i-1][0]);return mix(sky[i-1][k],sky[i][k],t);}return sky[sky.length-1][k];}
  function rgb(v,a){return 'rgba('+(v[0]|0)+','+(v[1]|0)+','+(v[2]|0)+','+(a==null?1:a)+')';}
  function size(){W=innerWidth;H=innerHeight;c.width=W*D;c.height=H*D;c.style.width=W+'px';c.style.height=H+'px';x.setTransform(D,0,0,D,0,0);}
  var cur=-1;
  var forced=/[#&]p=([\d.]+)/.exec(location.hash); // 확인용: 주소 끝에 #p=0.5 를 붙이면 그 위치의 하늘을 보여 준다
  function prog(){if(forced)return +forced[1];var m=Math.max(document.documentElement.scrollHeight-innerHeight,innerHeight*2.5);return Math.min(1,Math.max(0,scrollY/m));}
  function draw(t){
    var target=prog(); if(cur<0)cur=target; cur+=(target-cur)*.12; var p=cur;
    var g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,rgb(at(p,1)));g.addColorStop(1,rgb(at(p,2)));
    x.fillStyle=g;x.fillRect(0,0,W,H);
    var sa=Math.max(0,1-p*1.6);
    if(sa>0)for(var i=0;i<stars.length;i++){var s=stars[i],tw=still?1:.6+.4*Math.sin(t*.0012+s[3]);x.fillStyle='rgba(255,246,225,'+(sa*tw*.85)+')';x.beginPath();x.arc(s[0]*W,s[1]*H*.9,s[2],0,6.283);x.fill();}
    var mob=W<820, R=Math.min(W,H)*(mob?.46:.40)*(1+p*.35);
    var cx=mob?W*.5:W*(.72-p*.22), cy=H*(mob?.36:.46)+p*H*.08, rot=p*2.4+(still?0:t*.00004);
    var gold=p<.6?[214,186,128]:mix([214,186,128],[150,112,62],(p-.6)/.4), ga=.18+.5*Math.min(1,p*2.2+.35);
    x.save();x.translate(cx,cy);x.lineWidth=1;
    rings.forEach(function(r,ri){x.strokeStyle=rgb(gold,ga*(ri===3?.9:.55));x.beginPath();x.arc(0,0,R*r,0,6.283);x.stroke();});
    x.strokeStyle=rgb(gold,ga*.45);x.beginPath();x.arc(0,0,R*1.07,0,6.283);x.stroke();
    for(var k=0;k<120;k++){var a=k/120*6.283+rot*.5,l=k%10===0?.07:(k%5===0?.045:.025);x.strokeStyle=rgb(gold,ga*(k%10===0?.9:.5));x.beginPath();x.moveTo(Math.cos(a)*R,Math.sin(a)*R);x.lineTo(Math.cos(a)*R*(1+l),Math.sin(a)*R*(1+l));x.stroke();}
    x.save();x.rotate(-.4+rot*.3);x.scale(1,.38);x.strokeStyle=rgb(gold,ga*.5);x.beginPath();x.arc(0,0,R*.9,0,6.283);x.stroke();x.restore();
    function pos(n){var a=n.a+rot*(1-n.l*.18);return [Math.cos(a)*R*n.r,Math.sin(a)*R*n.r];}
    for(var i=0;i<links.length;i++){var L=links[i],A=pos(nodes[L[0]]),B=pos(nodes[L[1]]);x.strokeStyle=rgb(gold,ga*.35);x.beginPath();x.moveTo(A[0],A[1]);x.lineTo(B[0],B[1]);x.stroke();
      if(!still){var f=(t*.00025+L[2])%1;x.fillStyle=rgb([255,232,180],Math.min(1,ga*1.2*Math.sin(f*3.14)));x.beginPath();x.arc(A[0]+(B[0]-A[0])*f,A[1]+(B[1]-A[1])*f,1.6,0,6.283);x.fill();}}
    for(var i=0;i<nodes.length;i++){var P=pos(nodes[i]);x.fillStyle=rgb(gold,Math.min(1,ga*1.4));x.beginPath();x.arc(P[0],P[1],nodes[i].l===0?3:2.2,0,6.283);x.fill();}
    x.fillStyle=rgb(gold,Math.min(1,ga*1.5));x.beginPath();x.arc(0,0,4,0,6.283);x.fill();
    x.restore();
    if(!still||Math.abs(target-cur)>.001)req();
  }
  var pending=false;function req(){if(!pending){pending=true;requestAnimationFrame(function(t){pending=false;draw(t);});}}
  addEventListener('resize',function(){size();req();});addEventListener('scroll',req,{passive:true});
  document.addEventListener('visibilitychange',function(){if(!document.hidden)req();});
  size();req();
})();
`;
