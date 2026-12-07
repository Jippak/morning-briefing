// 라이트·다크 모드 (AI 페이지와 정책 페이지가 같은 선택을 함께 쓴다: localStorage "brief-theme")
// 링크를 메신저에 붙였을 때 뜨는 미리 보기(제목, 설명, 그림). 그림은 src/og.png 를 docs/img/og.png 로 올린다
// 주소는 온전한 주소여야 미리 보기가 뜨므로 PAGES_BASE_URL 이 없으면 아무것도 넣지 않는다
const ogEsc = (s) => String(s).split('&').join('&amp;').split('"').join('&quot;').split('<').join('&lt;');
export function ogTags(title, desc) {
  const base = (process.env.PAGES_BASE_URL || '').replace(/[/]$/, '');
  if (!/^https:[/][/]/.test(base)) return '';
  const img = base + '/img/og.png?v=3';
  return `<meta name="description" content="${ogEsc(desc)}"><meta property="og:type" content="website"><meta property="og:site_name" content="아침 브리핑"><meta property="og:title" content="${ogEsc(title)}"><meta property="og:description" content="${ogEsc(desc)}"><meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${img}">`;
}
export const THEME_HEAD = `<script>(function(){var t;try{t=localStorage.getItem('brief-theme')}catch(e){}if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t;})()</script>`;
export const THEME_BTN = `<button class="theme" type="button" aria-label="화면 밝기 바꾸기" onclick="var h=document.documentElement,t=h.dataset.theme==='light'?'dark':'light';h.dataset.theme=t;try{localStorage.setItem('brief-theme',t)}catch(e){}this.querySelector('.tx').textContent=t==='light'?'다크 모드':'라이트 모드';this.querySelector('.ic').textContent=t==='light'?'☾':'☀'"><span class="ic">☀</span><span class="tx">라이트 모드</span></button>`;
export const THEME_FIX = `(function(){var b=document.querySelector('.theme');if(!b)return;var l=document.documentElement.dataset.theme==='light';b.querySelector('.tx').textContent=l?'다크 모드':'라이트 모드';b.querySelector('.ic').textContent=l?'☾':'☀';})();`;
