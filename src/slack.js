// 슬랙 채널로 보내기 (수신 웹후크). SLACK_WEBHOOK_URL 이 없으면 아무것도 하지 않는다.
// 2026-12-08: 디스코드에서 슬랙으로 바꿨다(사용자 결정). mention 에 슬랙 사용자 번호(U…)를 주면 그 사람만 호출한다.
const cut = (t, n) => (String(t || '').length > n ? String(t).slice(0, n - 1) + '…' : String(t || ''));
// 슬랙 글에서 뜻이 있는 세 글자(& < >)는 그대로 보이게 바꿔 둔다. 채널 전체 호출(@here 등)이 섞여 들어오지 못하게도 한다
export const esc = (t) => String(t || '').split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;');
const link = (url, text) => (/^https:[/][/]/.test(String(url || '')) ? `<${String(url).split('|').join('%7C').split('>').join('%3E')}|${esc(text)}>` : esc(text));

// 브리핑 한 개를 카드 재료로 묶는다. fields: [{ name, value, url }]
// 그림은 누구나 열 수 있는 https 주소일 때만 붙인다(슬랙이 직접 가져가서 보여 준다)
const pic = (u) => (/^https:[/][/]/.test(String(u || '')) ? String(u) : null);
export function embed({ title, lines = [], url, fields = [], footer, icon }) {
  return { title: cut(title, 250), url: url || null, icon: pic(icon), lines: lines.map((l) => cut(l, 500)), fields: fields.slice(0, 10).map((f) => ({ name: cut(f.name, 250), value: cut(f.value, 500), url: f.url || null, image: pic(f.image) })), footer: footer ? cut(footer, 1000) : null };
}

// 카드 재료 → 슬랙 블록
// 모양(2026-12-08 다시 짬. 사용자: "깔끔하게, 작은 로고 아이콘으로 시인성 좋게"):
// 제목 줄(작은 로고 + 제목) → 요약은 작은 회색 글 → 항목마다 한 줄씩, 오른쪽에 그림
// 항목 사이의 선은 슬랙의 구분선 블록으로 긋는다. 글자(─ 61개)로 그었더니 휴대폰에서는 화면보다 길어
// 여러 줄로 꺾여 지저분했다(사용자 2026-12-11). 구분선 블록은 어느 화면에서나 딱 한 줄이다(PC 에서는 창 끝까지 간다)
const RULE = () => ({ type: 'divider' });
export function blocks(card) {
  const out = [{ type: 'context', elements: [...(card.icon ? [{ type: 'image', image_url: card.icon, alt_text: '아침 브리핑' }] : []), { type: 'mrkdwn', text: `*${link(card.url, card.title)}*` }] }];
  if (card.lines.length) out.push({ type: 'context', elements: [{ type: 'mrkdwn', text: cut(card.lines.map(esc).join('\n'), 1900) }] });
  // 항목과 항목 사이에도 가는 선을 긋는다(사용자 2026-12-08: 다음 소식으로 넘어가는 곳이 구분되게)
  card.fields.forEach((f, i) => {
    const text = cut(`*${esc(f.name)}*\n${[esc(f.value), f.url && link(f.url, '열어 보기')].filter(Boolean).join('  ·  ') || '-'}`, 1900);
    if (i) out.push(RULE());
    out.push({ type: 'section', text: { type: 'mrkdwn', text }, ...(f.image ? { accessory: { type: 'image', image_url: f.image, alt_text: cut(f.name, 80) } } : {}) });
  });
  if (card.footer) out.push({ type: 'context', elements: [{ type: 'mrkdwn', text: esc(card.footer) }] });
  return out;
}

export async function sendSlack({ content = '', embeds = [], mention = null, header = '' }) {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) return { sent: false };
  const who = /^[UW][A-Z0-9]{6,14}$/.test(String(mention || '')) ? `<@${mention}> ` : '';
  const text = who + esc(cut(content, 1900));
  // header 가 있으면 큰 제목 한 줄로 시작한다. 알림 미리 보기 글(text)은 그대로 둔다
  const top = header ? [{ type: 'header', text: { type: 'plain_text', text: cut(header, 140), emoji: true } }, ...(who ? [{ type: 'context', elements: [{ type: 'mrkdwn', text: who.trim() }] }] : [])] : (text ? [{ type: 'section', text: { type: 'mrkdwn', text } }] : []);
  // 시험 채널로 보낼 때(SLACK_TEST_MARK=1)는 맨 위에 '시험용' 표시를 붙인다(사용자 2026-12-19). 정식 브리핑에는 붙지 않는다
  const test = process.env.SLACK_TEST_MARK === '1';
  if (test && top[0]?.type === 'header') top[0].text.text = cut('🧪 [시험용] ' + top[0].text.text, 140);
  const mark = test ? [{ type: 'context', elements: [{ type: 'mrkdwn', text: '*시험용 메시지예요. 실제 브리핑이 아니에요.* 안의 링크는 그날 정식 브리핑(오전 8시 무렵)이 페이지를 올린 뒤에 열려요.' }] }] : [];
  const body = { text: (test ? '[시험용] ' : '') + (text || cut(header, 300)), blocks: [...top, ...mark, ...embeds.flatMap((c) => [RULE(), ...blocks(c)]), ...(embeds.length ? [RULE()] : [])].slice(0, 49) };
  // 가로 선: 묶음 사이, 항목 사이, 맨 끝(사용자: 아래 글과 구분되게, 다만 표처럼 딱딱하지 않게)
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`슬랙 전송 실패 HTTP ${res.status}`);
  return { sent: true };
}
