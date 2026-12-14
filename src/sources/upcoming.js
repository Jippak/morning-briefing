// 출시 예정 모델(2026-12-14 사용자 요청: "신규 모델 말고 장차 출시 예정인 모델을 표시").
// 정리된 무료 목록이 없어서, 아침마다 Claude가 인터넷 검색으로 공식 발표와 믿을 만한 보도를 읽고 고른다.
// 사용자가 고른 범위: 공식 발표 + 믿을 만한 언론 보도(소문·유출은 뺀다). 모델마다 예상 시기와 한 줄 설명.
// 받은 목록은 data/upcoming.json 에 적어 두고, 검색이 막힌 날에는 7일 안에 받은 목록을 다시 쓴다.
// 이미 모델 목록(OpenRouter)에 올라온 모델은 "나온 모델"이므로 뺀다.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, tw } from '../util.js';
import { askLlm, shortTitle } from '../summarize.js';
import { modelKey } from './epoch.js';

const CACHE = path.join(ROOT, 'data', 'upcoming.json');
const COMPANY_NAMES = ['Anthropic', 'OpenAI', 'Google', 'Meta', 'xAI', 'Mistral', 'DeepSeek'];

// '공식'과 '보도'는 Claude 말이 아니라 근거 주소의 사이트로 정한다(2026-12-14 첫 시험에서 작은 사이트 글을 '공식'이라고 답했다).
// 회사 사이트면 공식, 아래 언론사면 보도, 그 밖의 사이트는 뺀다
const OFFICIAL = ['anthropic.com', 'claude.com', 'openai.com', 'blog.google', 'deepmind.google', 'ai.google.dev', 'googleblog.com', 'ai.meta.com', 'about.fb.com', 'llama.com', 'x.ai', 'mistral.ai', 'deepseek.com'];
const PRESS = ['reuters.com', 'bloomberg.com', 'theinformation.com', 'theverge.com', 'techcrunch.com', 'cnbc.com', 'wsj.com', 'ft.com', 'apnews.com', 'nytimes.com', 'wired.com', 'arstechnica.com', 'axios.com', 'yna.co.kr', 'zdnet.co.kr', 'etnews.com'];
const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };
const under = (host, list) => list.some((d) => host === d || host.endsWith('.' + d));
export const kindOf = (url) => { const h = hostOf(url); return under(h, OFFICIAL) ? '공식' : under(h, PRESS) ? '보도' : ''; };

// 카카오톡 칸 너비(한글 2, 영문·숫자 1). 이 안에 들어가는 글만 받는다(잘리면 안 된다는 사용자 요청)
export const UP_WIDTH = { name: 24, when: 14, desc: 60 };

const read = () => { try { return JSON.parse(fs.readFileSync(CACHE, 'utf8')); } catch { return null; } };

// 이름 비교용: 소문자, 회사 이름·기호 제거
const norm = (s) => modelKey(String(s || '')).replace(/anthropic|openai|google|meta|xai|mistral|deepseek/g, '');

// 3사가 아닌 회사(minor)는 3사 최상위 모델과 맞먹거나 넘는 성능이라는 근거(rival)가 있을 때만 싣는다(2026-12-14 사용자 요청)
export const MAJOR3 = ['Anthropic', 'OpenAI', 'Google'];
const isMajor = (company) => MAJOR3.includes(company);
const okRival = (u) => isMajor(u.company) || Boolean(u.rival);

// Claude 답을 검사해 쓸 수 있는 것만 남긴다. 답 모양: {"upcoming":[…], "news":[…]} (예전 모양인 배열 하나도 받는다)
// 돌려주는 값: { items: 출시 예정, news: 3사에 버금가는 다른 회사 소식 } 또는 답이 깨졌으면 null
export function cleanUpcoming(answer, released = [], { today = '', newsDays = 3 } = {}) {
  let d;
  const t = String(answer);
  try { d = JSON.parse(t.replace(/^[\s\S]*?([[{][\s\S]*[\]}])[\s\S]*$/, '$1')); } catch { return null; }
  if (Array.isArray(d)) d = { upcoming: d, news: [] };
  if (!d || typeof d !== 'object' || !Array.isArray(d.upcoming)) return null;
  const have = new Set(released.map((m) => norm(m.name)).filter(Boolean));
  const str = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
  const co = (v) => COMPANY_NAMES.find((c) => c.toLowerCase() === str(v).toLowerCase());
  const out = [];
  for (const x of d.upcoming) {
    if (!x || typeof x !== 'object') continue;
    const company = co(x.company);
    const name = str(x.name), when = str(x.when) || '시기 미정', desc = str(x.desc), rival = str(x.rival);
    const source = /^https:\/\//.test(str(x.source)) ? str(x.source) : '';
    const kind = kindOf(source);
    // 회사·이름·근거 주소가 없거나, 근거가 회사 사이트·믿을 만한 언론이 아니면 뺀다
    if (!company || !name || !source || !kind) continue;
    if (!okRival({ company, rival })) continue; // 3사가 아니면 3사와 맞먹는다는 근거가 있어야 한다
    if (tw(name) > UP_WIDTH.name || tw(when) > UP_WIDTH.when) continue;
    if (have.has(norm(name))) continue; // 이미 나온 모델
    if (out.some((o) => norm(o.name) === norm(name))) continue;
    out.push({ company, name, when, desc: tw(desc) > UP_WIDTH.desc ? '' : desc, kind, source, ...(rival && !isMajor(company) ? { rival } : {}) });
  }
  // 다른 회사의 큰 소식(최근 newsDays 일, 근거는 회사 사이트나 믿을 만한 언론)
  const since = today ? Date.parse(today) - (newsDays - 1) * 86400000 : -Infinity;
  const news = [];
  for (const x of Array.isArray(d.news) ? d.news : []) {
    if (!x || typeof x !== 'object') continue;
    const company = co(x.company), title = str(x.title), short = str(x.short), date = str(x.date);
    const source = /^https:\/\//.test(str(x.source)) ? str(x.source) : '';
    if (!company || isMajor(company) || !title || !source || !kindOf(source)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Date.parse(date) < since) continue;
    if (news.some((n) => n.link === source)) continue;
    news.push({ source: company, title, ko: title, short: shortTitle(short || title), link: source, date, summary: '', minor: true, major: true });
  }
  return { items: sortUp(out).slice(0, 6), news: news.slice(0, 3) };
}

// Claude·GPT·Gemini 를 앞에, 그 안에서는 공식 발표를 먼저
const rank = (u) => (isMajor(u.company) ? 0 : 1) * 2 + (u.kind === '공식' ? 0 : 1);
const sortUp = (list) => [...list].sort((a, b) => rank(a) - rank(b));
const KEEP_DAYS = 14;

function prompt(today, frontier = []) {
  const ref = frontier.length ? `지금 3사 최상위 모델: ${frontier.join(', ')}.` : '';
  return `오늘은 ${today}이다. 인터넷 검색으로 두 가지를 찾아라.

[1] 출시 예정 모델: "아직 출시되지 않았지만 출시가 예정된" 대화형 AI 언어 모델. 그림·영상·음성 모델은 뺀다.
- Anthropic, OpenAI, Google 모델은 모두 찾는다.
- ${COMPANY_NAMES.filter((c) => !isMajor(c)).join(', ')} 모델은 3사 최상위 모델과 맞먹거나 넘는 성능이라고 발표·보도된 것만 넣고, 그 근거를 "rival" 칸에 한 줄로 적는다. 근거가 없으면 넣지 않는다. ${ref}
- 넣는 것: 회사가 공식 블로그·발표·행사에서 곧 내놓겠다고 밝힌 모델, 또는 Reuters, Bloomberg, The Information, The Verge, TechCrunch, CNBC, Wall Street Journal, Financial Times 같은 믿을 만한 언론이 보도한 출시 계획.
- 빼는 것: 커뮤니티 소문, 유출, 익명 게시글, 추측 글. 이미 누구나 쓸 수 있게 나온 모델. 오늘로부터 1년 넘게 남은 막연한 계획.
- 최근 60일 안의 글을 우선으로, 최대 6개.

[2] 다른 회사의 큰 소식: 최근 3일(오늘 포함) 안에 ${COMPANY_NAMES.filter((c) => !isMajor(c)).join(', ')} 가 낸 소식 가운데, Anthropic·OpenAI·Google 의 큰 발표에 버금가는 것만(예: 3사 최상위 모델과 맞먹거나 넘는 대화형 AI 모델 출시). 작은 기능, 행사, 협업, 전문 분야 모델은 뺀다. 최대 3개.

근거 주소(source)는 반드시 회사 공식 사이트(${OFFICIAL.join(', ')})나 위 언론사 사이트여야 한다. 다른 사이트 글은 같은 내용을 다룬 위 사이트의 글로 바꾸고, 못 찾으면 넣지 않는다. 확실하지 않으면 넣지 않는다. 없으면 빈 배열로 둔다.
아래 모양의 JSON 하나로만 답해(설명 글, 코드 블록 표시 없이):
{"upcoming":[{"company":"회사 영어 이름(${COMPANY_NAMES.join(', ')} 중 하나)","name":"모델 이름(영문, 짧게, 예: GPT-6)","when":"예상 출시 시기 한국어로 아주 짧게(예: 12월 중, 2027년 1분기, 시기 미정)","desc":"무엇이 달라지는지 한국어 한 줄(공백 포함 25자 안팎, 명사로 끝냄)","rival":"3사가 아닐 때만: 3사와 맞먹는다는 근거 한 줄","source":"근거 글 주소(https)"}],
 "news":[{"company":"회사 영어 이름","date":"YYYY-MM-DD","title":"무슨 소식인지 한국어 한 줄(40자 안팎)","short":"알림용 아주 짧은 제목(한글 16자 이내, 영문·숫자는 두 글자를 한 자로)","source":"근거 글 주소(https)"}]}`;
}

// 오늘의 출시 예정 목록. released = 오늘 모델 목록(이미 나온 것 거르기용), frontier = 3사 최상위 모델 이름(기준으로 알려 줌)
// 검색 결과가 날마다 조금씩 달라서(2026-12-14 시험: 같은 날 2개, 0개, 1개) 한 번 찾은 모델은 14일 동안 남겨 두고 새 결과와 합친다.
// 그사이 모델 목록에 올라오면(=출시됨) 뺀다. 다시 찾을 때마다 seen 이 오늘로 바뀐다.
export async function getUpcoming({ released = [], today, frontier = [], save = true, ask = askLlm, now = Date.now() } = {}) {
  const old = read();
  const have = new Set(released.map((m) => norm(m.name)).filter(Boolean));
  // 지난 목록에서도 3사가 아니면서 근거(rival)가 없는 것은 뺀다(기준이 바뀌기 전에 저장된 것)
  const kept = (old?.items || []).filter((u) => okRival(u) && !have.has(norm(u.name)) && now - (u.seen ?? old.at) < KEEP_DAYS * 86400000);
  let answer = null;
  try {
    answer = await ask(prompt(today, frontier), { timeout: 300000, tools: 'WebSearch,WebFetch' });
  } catch (e) {
    console.log('출시 예정 검색 건너뜀:', e.message);
  }
  const fresh = answer == null ? null : cleanUpcoming(answer, released, { today });
  if (fresh) {
    const items = sortUp([...fresh.items.map((u) => ({ ...u, seen: now })), ...kept.filter((o) => !fresh.items.some((f) => norm(f.name) === norm(o.name)))]).slice(0, 6);
    if (save) { fs.mkdirSync(path.dirname(CACHE), { recursive: true }); fs.writeFileSync(CACHE, JSON.stringify({ at: now, items }, null, 2)); }
    return { items, cached: false, news: fresh.news };
  }
  // 검색이 막힌 날: 14일 안에 찾아 둔 목록을 그대로 쓴다(다른 회사 소식은 없음)
  if (old && now - old.at < KEEP_DAYS * 86400000) return { items: kept, cached: true, news: [] };
  throw new Error('출시 예정 모델을 찾지 못했어요(검색 실패, 저장된 목록도 없음)');
}

// 알림 칸에 넣을 글 고르기: 후보를 차례로 보고 너비 안에 들어가는 첫 글을 쓴다(… 로 자르지 않는다)
export function firstFit(cands, max) {
  for (const c of cands) if (c && tw(c) <= max) return c;
  return null;
}
