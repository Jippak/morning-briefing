// 슬랙 채널로 보내기 (수신 웹후크). SLACK_WEBHOOK_URL 이 없으면 아무것도 하지 않는다.
// 2026-12-08: 디스코드에서 슬랙으로 바꿨다(사용자 결정). mention 에 슬랙 사용자 번호(U…)를 주면 그 사람만 호출한다.
const cut = (t, n) => (String(t || '').length > n ? String(t).slice(0, n - 1) + '…' : String(t || ''));
// 슬랙 글에서 뜻이 있는 세 글자(& < >)는 그대로 보이게 바꿔 둔다. 채널 전체 호출(@here 등)이 섞여 들어오지 못하게도 한다
export const esc = (t) => String(t || '').split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;');
const link = (url, text) => (/^https:[/][/]/.test(String(url || '')) ? `<${String(url).split('|').join('%7C').split('>').join('%3E')}|${esc(text)}>` : esc(text));

// 브리핑 한 개를 카드 재료로 묶는다. fields: [{ name, value, url }]
export function embed({ title, lines = [], url, fields = [], footer }) {
  return { title: cut(title, 250), url: url || null, lines: lines.map((l) => cut(l, 500)), fields: fields.slice(0, 10).map((f) => ({ name: cut(f.name, 250), value: cut(f.value, 500), url: f.url || null })), footer: footer ? cut(footer, 1000) : null };
}

// 카드 재료 → 슬랙 블록
export function blocks(card) {
  const out = [{ type: 'section', text: { type: 'mrkdwn', text: `*${link(card.url, card.title)}*${card.lines.length ? '\n' + card.lines.map(esc).join('\n') : ''}` } }];
  if (card.fields.length) {
    out.push({ type: 'section', fields: card.fields.map((f) => ({ type: 'mrkdwn', text: cut(`*${esc(f.name)}*\n${[esc(f.value), f.url && link(f.url, '열어 보기')].filter(Boolean).join(' · ') || '-'}`, 1900) })) });
  }
  if (card.footer) out.push({ type: 'context', elements: [{ type: 'mrkdwn', text: esc(card.footer) }] });
  return out;
}

export async function sendSlack({ content = '', embeds = [], mention = null }) {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) return { sent: false };
  const who = /^[UW][A-Z0-9]{6,14}$/.test(String(mention || '')) ? `<@${mention}> ` : '';
  const text = who + esc(cut(content, 1900));
  const body = { text, blocks: [{ type: 'section', text: { type: 'mrkdwn', text } }, ...embeds.flatMap((c, i) => [...(i || text ? [{ type: 'divider' }] : []), ...blocks(c)])].slice(0, 48) };
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`슬랙 전송 실패 HTTP ${res.status}`);
  return { sent: true };
}
