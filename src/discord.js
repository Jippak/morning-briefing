// 디스코드 서버의 채널로 보내기 (웹후크). DISCORD_WEBHOOK_URL 이 없으면 아무것도 하지 않는다.
// mention 에 디스코드 사용자 번호를 주면 그 사람만 호출한다(@everyone 같은 호출은 막아 둔다).
const cut = (t, n) => (String(t || '').length > n ? String(t).slice(0, n - 1) + '…' : String(t || ''));

export function embed({ title, lines = [], url, fields = [], footer }) {
  return {
    title: cut(title, 250),
    ...(url ? { url } : {}),
    description: cut(lines.join('\n'), 3500),
    color: 0x0071e3,
    fields: fields.slice(0, 10).map((f) => ({ name: cut(f.name, 250), value: cut(f.value, 1000) || '-', inline: Boolean(f.inline) })),
    ...(footer ? { footer: { text: cut(footer, 2000) } } : {}),
  };
}

export async function sendDiscord({ content = '', embeds = [], mention = null }) {
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url) return { sent: false };
  const res = await fetch(url + '?wait=true', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: '아침 브리핑', content: cut(content, 1900), embeds, allowed_mentions: { parse: [], users: mention ? [String(mention)] : [] } }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`디스코드 전송 실패 HTTP ${res.status}`);
  return { sent: true };
}
