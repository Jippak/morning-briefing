// "지금 소식 받기" 버튼이 눌리면 GitHub에서 이 파일이 한 번 돈다.
// 방금의 모델 목록과 소식을 가져오고, Claude가 세 줄로 정리하고, 결과를 수파베이스의 그 요청 줄에 적고, 슬랙으로도 보낸다.
import { getModels } from '../src/sources/openrouter.js';
import { getNews, FEEDS } from '../src/sources/news.js';
import { askLlmFull } from '../src/summarize.js';
import { sendSlack, embed } from '../src/slack.js';
import { logoPng } from '../src/pages.js';

const id = process.env.BRIEF_ID || '';
const base = (process.env.SUPABASE_URL || '').replace(/[/]$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const bad = () => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id) || !base || !key;

const rest = (query, opts = {}) => fetch(`${base}/rest/v1/briefs?${query}`, { ...opts, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(opts.headers || {}) }, signal: AbortSignal.timeout(20000) });
const finish = (status, payload) => rest(`id=eq.${id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status, payload, done_at: new Date().toISOString() }) });

const usd = (v) => (v === 0 ? '무료' : '$' + (v < 1 ? v.toFixed(3) : v.toFixed(2)));

// 모델 목록과 소식으로 보여 줄 재료를 만든다 (AI 없이도 되는 부분)
export function digest(models, news, now = Date.now()) {
  const sec = now / 1000;
  return {
    total: models.length,
    count24h: models.filter((m) => m.created > sec - 86400).length,
    count7d: models.filter((m) => m.created > sec - 7 * 86400).length,
    newest: models.slice(0, 3).map((m) => ({ name: m.name, company: m.company, released: m.released, inputUsd: m.inputUsd, outputUsd: m.outputUsd })),
    news: news.slice(0, 3).map((n) => ({ title: n.title, link: n.link, source: n.source, date: n.date })),
  };
}

export function ruleLines(d) {
  const top = d.newest[0];
  return [
    d.count24h ? `최근 24시간에 새 모델 ${d.count24h}개가 등록됐어요.` : '최근 24시간에 새로 등록된 모델은 없어요.',
    top ? `가장 최근 모델은 ${top.company}의 ${top.name}(${top.released} 등록, 출력 ${usd(top.outputUsd)})이에요.` : '모델 목록을 불러오지 못했어요.',
    `최근 7일 동안은 ${d.count7d}개가 등록됐어요.`,
  ];
}

const PROMPT = (d) => `너는 AI 모델 소식을 알려 주는 도우미다. 아래는 방금 확인한 자료다.
규칙: 자료에 있는 사실만 쓴다. 숫자를 지어내지 않는다. 가격은 100만 토큰당 달러다.
한국어로 정확히 세 줄을 쓴다. 한 줄은 70자 이내, "~요"로 끝나는 쉬운 문장으로 쓴다.
1줄: 최근 24시간에 새 모델이 있었는지. 2줄: 가장 최근 모델이 무엇이고 값이 얼마인지. 3줄: 최근 소식 가운데 가장 눈에 띄는 것(없으면 최근 7일 흐름).
그리고 자료의 news 에 있는 영어 제목을 순서대로 하나씩, 쉬운 한국어 한 줄(45자 이내, "~요"로 끝나지 않아도 됨, 제목에 없는 내용은 보태지 않음)로 옮겨 ko 에 담는다. news 가 비어 있으면 ko 는 빈 배열이다.
답은 JSON 하나로만: {"lines":["...","...","..."],"ko":["..."]}

자료: ${JSON.stringify(d)}`;

export function parseLines(raw) {
  const s = String(raw || '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try {
    const lines = (JSON.parse(s.slice(a, b + 1)).lines || []).map((l) => String(l).split(/\s+/).join(' ').trim().slice(0, 120)).filter(Boolean).slice(0, 3);
    return lines.length === 3 ? lines : null;
  } catch {
    return null;
  }
}

// AI 답에서 소식 제목의 한국어 한 줄을 꺼낸다. 개수가 소식 수와 다르면 쓰지 않는다(다른 소식에 붙는 일을 막는다)
export function parseKo(raw, n) {
  const s = String(raw || '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a || !n) return null;
  try {
    const ko = (JSON.parse(s.slice(a, b + 1)).ko || []).map((l) => String(l).split(/\s+/).join(' ').trim().slice(0, 80));
    return ko.length === n && ko.every(Boolean) ? ko : null;
  } catch {
    return null;
  }
}

async function main() {
  if (bad()) { console.error('받은 값이 올바르지 않아요.'); process.exitCode = 1; return; }
  const rows = await (await rest(`id=eq.${id}&select=id,status,slack_id,name`)).json();
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row || row.status !== 'pending') { console.log('처리할 요청이 없어요.'); return; }
  try {
    const models = await getModels();
    const lists = await Promise.all(FEEDS.map((f) => getNews(f, 7).catch(() => [])));
    const news = lists.flat().sort((x, y) => String(y.date).localeCompare(String(x.date)));
    const d = digest(models, news);
    process.env.AI = 'claude';
    const model = process.env.REFRESH_MODEL || 'sonnet';
    let got = null;
    try { got = await askLlmFull(PROMPT(d), { model, timeout: 120000 }); } catch (e) { console.log('AI 건너뜀:', e.message); }
    const lines = (got && parseLines(got.text)) || ruleLines(d);
    const ko = got && parseKo(got.text, d.news.length);
    if (ko) d.news = d.news.map((n, i) => ({ ...n, ko: ko[i] }));
    const usage = got ? { input: got.input, output: got.output, ms: got.ms, costUsd: got.costUsd, model: got.model || model } : null;
    const page = (process.env.PAGES_BASE_URL || '').replace(/[/]$/, '');
    let slack = false;
    try {
      const sent = await sendSlack({
        content: '방금 확인한 AI 모델 소식이에요.',
        header: '⚡ 방금 확인한 AI 모델 소식',
        mention: row.slack_id,
        embeds: [embed({
          title: 'AI 모델 지금 소식',
          url: page ? page + '/now.html' : undefined,
          lines: lines.map((l) => '• ' + l),
          icon: page ? page + '/img/og.png' : undefined,
          fields: [
            ...d.newest.map((m) => ({ name: m.name, value: `${m.company} · ${m.released} 등록 · 출력 ${usd(m.outputUsd)}`, image: page && logoPng(m.company) ? `${page}/${logoPng(m.company)}` : undefined })),
            ...d.news.slice(0, 1).map((n) => ({ name: n.ko || n.title, value: `${n.source} 공식 소식`, url: n.link, image: page && logoPng(n.source.startsWith('Google') ? 'Google' : n.source) ? `${page}/${logoPng(n.source.startsWith('Google') ? 'Google' : n.source)}` : undefined })),
          ],
          footer: usage ? `Claude가 정리 · 입력 ${usage.input.toLocaleString('ko-KR')} · 출력 ${usage.output.toLocaleString('ko-KR')} 토큰 · API 환산 $${usage.costUsd.toFixed(4)}` : 'AI 없이 규칙으로 정리',
        })],
      });
      slack = sent.sent;
    } catch (e) { console.log(e.message); }
    await finish('done', { checkedAt: new Date().toISOString(), lines, ...d, usage, slack });
    console.log(`완료: AI ${usage ? '사용' : '미사용'}, 슬랙 ${slack ? '보냄' : '안 보냄'}`);
  } catch (e) {
    await finish('error', { error: '소식을 가져오다 멈췄어요.' });
    console.error('실패:', e.message);
    process.exitCode = 1;
  }
}

if (process.env.BRIEF_ID) await main();
