// 아침 브리핑 실행기. 노트북에서는 "7시 + 켤 때" 이 파일이 불린다(2026-12-15부터 7시 출발, 8시 무렵 도착).
//   7시가 지났고 오늘 아직 안 보냈으면 → 두 브리핑을 만들어 슬랙 채널에 올린다.
//   --force : 시각·보냈는지와 상관없이 지금 만든다 (시험용)
//   --demo  : 정책을 [예시] 가짜 자료로 돌린다
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, loadEnv, loadProfile, kstNow, safe, KAKAO, tw, fit } from './util.js';
import { getModels, getImageModels, COMPANIES } from './sources/openrouter.js';
import { getNews, FEEDS } from './sources/news.js';
import { getUsdKrw, getScores } from './sources/extra.js';
import { getEpochScores } from './sources/epoch.js';
import { getSelfReported } from './sources/selfreported.js';
import { getUpcoming, firstFit } from './sources/upcoming.js';
import { modelKey } from './sources/epoch.js';
const RIVAL = 0.9; // 다른 회사 모델이 3사 최고 종합 점수의 몇 % 이상이면 '3사에 가깝다'고 볼지
import { getPolicies } from './sources/policy.js';
import { judgePolicies } from './judge.js';
import { aiBriefLines, koreanNews, shortTitle, aiProblem, aiUsage } from './summarize.js';
import { getTaskPicks } from './recommend.js';
import { sendSlack, embed } from './slack.js';
import { sendToMe, kakaoReady } from './kakao.js';
import { renderAi, renderPolicy, renderIndex, DOCS, logoPng, logosPng } from './pages.js';
import { buildFinder } from './finder.js';
import { CARD_MAX } from './policy-page.js';

loadEnv();
const args = new Set(process.argv.slice(2));
const STATE_FILE = path.join(ROOT, 'data', 'state.json');
const state = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : {};
const saveState = () => {
  if (args.has("--demo")) return; // 시험 실행은 기록을 남기지 않는다 (노트북 첫 실행을 깨끗하게)
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
};

const day = kstNow();
if (!args.has('--force')) {
  if (day.hour < 7) process.exit(console.log('아직 7시 전이라 쉼') ?? 0);
  if (state.lastSent === day.date) process.exit(console.log('오늘은 이미 보냄') ?? 0);
}

const pageUrl = (rel) => (process.env.PAGES_BASE_URL ? process.env.PAGES_BASE_URL.replace(/\/$/, '') + '/' + rel : path.join(DOCS, rel));

async function aiBriefing() {
  const problems = [];
  const models = await safe('모델 목록', getModels, [], problems);
  const rate = await safe('환율', getUsdKrw, null, problems);
  const aa = await safe('종합 점수(Artificial Analysis)', getScores, null, problems);
  const epoch = await safe('측정 점수(Epoch AI)', getEpochScores, null, problems);
  const newsLists = await Promise.all(FEEDS.map((f) => safe(f.source + ' 소식', () => getNews(f), [], problems)));
  const rssNews = await koreanNews(newsLists.flat()); // 3사 소식 + 다른 회사 소식 중 3사에 버금가는 것만

  const firstRun = !state.lastModelCheck;
  const self = await safe('회사 발표 점수', () => getSelfReported({ firstRun, save: !args.has('--demo') }), null, problems);
  // 점수 합치기: 종합은 Artificial Analysis, 추론·코딩·지식은 Epoch AI 가 먼저, 없으면 회사 발표(표시 붙임)
  const scores = {};
  for (const k of new Set([...Object.keys(aa || {}), ...Object.keys(epoch || {}), ...Object.keys(self || {})])) {
    const e = epoch?.[k] || {}, s = self?.[k] || {};
    const row = { overall: aa?.[k] ?? null, self: {} };
    for (const f of ['reasoning', 'coding', 'knowledge']) {
      if (e[f] != null) row[f] = e[f];
      else if (s[f] != null) { row[f] = s[f]; row.self[f] = s.link; }
      else row[f] = null;
    }
    scores[k] = row;
  }
  const since = state.lastModelCheck || Date.now() / 1000 - 30 * 86400;
  // Claude·GPT·Gemini 를 맨 앞에, 그 안에서는 최신순
  const rank = (m) => COMPANIES.findIndex((c) => c.name === m.company);
  const newModels = models.filter((m) => m.created > since).sort((a, b) => (a.top === b.top ? (a.top ? rank(a) - rank(b) : 0) || b.created - a.created : a.top ? -1 : 1));

  // 주요 모델: Claude·GPT·Gemini 는 최신 3개씩, 나머지 회사는 최신 1개씩
  const mainModels = COMPANIES.flatMap((c) => models.filter((m) => m.company === c.name).slice(0, c.top ? 3 : 1));

  const priceChanges = [];
  const prices = state.prices || {};
  for (const m of models) {
    const before = prices[m.id];
    if (before && (before[0] !== m.inputUsd || before[1] !== m.outputUsd)) priceChanges.push({ name: m.name, company: m.company, before, after: [m.inputUsd, m.outputUsd] });
    prices[m.id] = [m.inputUsd, m.outputUsd];
  }

  // 새 모델이 없는 날 보여 줄 것: 최근 7일 안에 나온 모델
  const recent = models.filter((m) => m.created > Date.now() / 1000 - 7 * 86400).sort((a, b) => b.created - a.created);
  // 최신 모델은 3사 모델만 본다(2026-12-14 사용자 요청). 다른 회사 모델은 종합 점수가 3사 최고 점수의 RIVAL(90%) 이상일 때만 넣는다.
  // 점수가 아직 없는 새 모델은 넣지 않는다(점수가 나온 뒤 기준을 넘으면 그때 들어온다)
  const overall = (m) => scores[modelKey(m.name)]?.overall ?? null;
  const best3 = Math.max(0, ...models.filter((m) => m.top && overall(m) != null).map(overall));
  const rivals = (m) => !m.top && best3 > 0 && overall(m) != null && overall(m) >= RIVAL * best3;
  const mainPool = models.filter((m) => m.top || rivals(m));
  const newest = [...mainPool].sort((a, b) => b.created - a.created)[0] || null;
  const newMain = newModels.filter((m) => m.top || rivals(m));
  const frontier = models.filter((m) => m.top && overall(m) != null).sort((a, b) => overall(b) - overall(a)).slice(0, 3).map((m) => m.name);
  // 출시 예정 모델(2026-12-14 사용자 요청). 같은 검색에서 다른 회사의 큰 소식도 받는다. 검색이 막혀도 브리핑은 그대로 낸다
  const upcoming = await safe('출시 예정 모델', () => getUpcoming({ released: models, today: day.date, frontier, save: !args.has('--demo') }), { items: [], cached: false, news: [] }, problems);
  // 공식 소식: 3사 먼저, 그다음 다른 회사의 큰 소식. 각각 최신순
  const major = (n) => ['Anthropic', 'OpenAI', 'Google'].includes(n.source.startsWith('Google') ? 'Google' : n.source);
  const news = [...rssNews, ...(upcoming.news || []).filter((x) => !rssNews.some((n) => n.link === x.link))].sort((a, b) => (major(b) - major(a)) || String(b.date).localeCompare(String(a.date)));
  const lines = await aiBriefLines(newMain, priceChanges, news);
  // 무슨 일에 어떤 AI: 회사마다 최근 모델(3사는 6개, 나머지는 1개)을 놓고 Claude가 일마다 고른다. 못 만들어도 브리핑은 그대로 낸다
  const candidates = COMPANIES.flatMap((c) => models.filter((m) => m.company === c.name).slice(0, c.top ? 6 : 1));
  const images = (await safe('그림 모델 목록', getImageModels, [], problems)).slice(0, 8);
  const recommend = await safe('일마다 쓸 모델', () => getTaskPicks(candidates, scores, { images, save: !args.has('--demo'), log: (m) => console.log(m) }), null, problems);
  if (aiProblem()) problems.push('AI 요약: ' + aiProblem());
  renderAi(day, { lines, newModels, newMain, mainModels, recent, newest, upcoming, priceChanges, news, rate, scores, problems, firstRun, recommend, candidates, images, usage: aiUsage() });
  if (models.length) {
    state.prices = prices;
    state.lastModelCheck = Math.floor(Date.now() / 1000);
  }
  const aiUrl = pageUrl(`${day.date}/ai.html`);
  return { title: `[AI 모델 브리핑] ${day.label}`, body: lines, url: aiUrl, problems, list: aiList({ newModels: newMain, newest, upcoming: upcoming.items, news, mainModels, firstRun, aiUrl }) };
}

let ownerPicks = null; // AI가 주인 조건에 맞다고 본 정책. 지원금 찾기의 처음 화면이 이것을 그대로 쓴다
async function policyBriefing() {
  const problems = [];
  const profile = loadProfile();
  const got = await safe('정책 자료', () => getPolicies(profile, { demo: args.has('--demo') }), { isDemo: true, items: [], failed: true }, problems);
  const { isDemo } = got;
  problems.push(...(got.problems || []));
  let items = got.items;
  // 질문 58: AI(Claude)가 내 조건과 비교해 "해당 안 됨"을 뺀다. Claude가 막히면 판정 못 한 정책은 "확인 필요"로 두고 브리핑은 그대로 낸다.
  if (!isDemo) {
    let judged = null;
    try {
      judged = await judgePolicies(items, profile, { save: !args.has('--demo'), log: (m) => console.log(m) });
    } catch (e) {
      problems.push('정책 AI 판정: ' + e.message);
    }
    if (judged) {
      const rank = { 해당: 0, '확인 필요': 1 };
      ownerPicks = Object.fromEntries(judged.filter((p) => p.verdict !== '해당 안 됨' && p.id.startsWith('gov24-')).map((p) => [p.id.slice(6), [p.verdict === '해당' ? 0 : 1, p.reason || '']]));
      items = judged.filter((p) => p.verdict !== '해당 안 됨').sort((a, b) => rank[a.verdict] - rank[b.verdict] || (a.dLeft ?? 999) - (b.dLeft ?? 999));
    }
  }
  const seen = new Set(state.seenPolicies || []);
  const reminded = new Set(state.remindedPolicies || []);
  const fresh = items.filter((p) => !seen.has(p.id));
  // D-3: 전에 알려 준 정책 중 마감이 3일 이내로 남은 것 (같은 정책은 한 번만 다시 알림)
  const soon = items.filter((p) => p.dLeft !== null && p.dLeft <= 3 && (seen.has(p.id) || isDemo) && !reminded.has(p.id));
  if (aiProblem()) problems.push('AI 판정: ' + aiProblem());
  // 정부24 자료를 못 받은 날은 지원 정책 페이지를 새로 만들지 않는다(2026-12-21 사용자 승인). 빈 페이지를 올리면 '지원금 0건'으로 보여 헷갈린다.
  // 이미 만들어 둔 오늘 페이지가 있으면 그대로 둔다
  const failed = Boolean(got.failed && process.env.DATA_GO_KR_KEY);
  // 페이지 위에 보여 줄 '지금 보고 있는 조건' 꼬리표(지원금 찾기의 처음 조건과 같은 것. 소득은 싣지 않는다)
  const fd = profile.finder || {};
  const cond = fd.sido ? [[fd.sido, fd.sgg].filter(Boolean).join(' '), profile.birthYear ? '만 ' + (Number(day.date.slice(0, 4)) - profile.birthYear) + '세' : '', fd.marry === 1 ? '미혼' : fd.marry === 2 ? '기혼' : '', ...(fd.person || []), ...(fd.home || [])] : [];
  if (!failed) renderPolicy(day, { isDemo, fresh, soon, all: items, problems, cond });

  if (!isDemo) {
    state.seenPolicies = [...new Set([...seen, ...items.map((p) => p.id)])];
    state.remindedPolicies = [...new Set([...reminded, ...soon.map((p) => p.id)])];
  }
  const lines = [
    ...soon.slice(0, 2).map((p) => `• D-${p.dLeft} ${p.title}`),
    fresh.length ? `• 새 정책 ${fresh.length}건: ${fresh.slice(0, 2).map((p) => p.title).join(', ')}` : '• 오늘은 새 정책 없음',
  ];
  const polUrl = pageUrl(`${day.date}/policy.html`);
  if (failed) {
    // 카톡은 글자 메시지로 "자료를 못 받았어요"만 알린다. 버튼은 남아 있는 가장 최근 지원 정책 페이지로 보낸다
    const last = fs.readdirSync(DOCS).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && fs.existsSync(path.join(DOCS, d, 'policy.html'))).sort().pop();
    const url = last ? pageUrl(`${last}/policy.html`) : pageUrl('find.html');
    return { title: `[지원 정책 브리핑] ${day.label}`, body: '', url, problems, failed: true, kText: '오늘은 정부24 자료를 받지 못했어요.\n지원금이 없는 게 아니라 자료가 비어 있었어요. 내일 아침에 다시 받아 올게요.', kButton: last ? '지난 지원금 보기' : '지원금 찾기' };
  }
  return { title: `[지원 정책 브리핑] ${day.label}`, body: lines.join('\n'), url: polUrl, problems, list: policyList({ soon, fresh, items, polUrl }) };
}

// ── 알림에 실을 목록: 제목 + 항목 3개 + 버튼 2개 (슬랙에서는 항목이 칸으로 들어간다) ──
const usd = (v) => (v === 0 ? '무료' : `$${v < 1 ? v.toFixed(3) : v.toFixed(2)}`);
const daysAgo = (sec) => Math.max(0, Math.floor((Date.now() / 1000 - sec) / 86400));
const img = (c) => (logoPng(c) ? pageUrl(logoPng(c)) : undefined);
const fill = (items, extra) => { for (const x of extra) if (items.length < 3) items.push(x); return items; };

// 알림 목록(2026-12-08 다시 짬. 사용자: "간략하게, 시인성 있게", "지원 정책은 더 와닿게").
// 줄마다 뜻이 정해진 아이콘이 붙는다(src/kakao-icons → docs/img/k-*.png).
// 그림을 바꾸면 뒤의 v 숫자를 올린다(카카오톡이 예전 그림을 기억해 두기 때문)
const icon = (k) => pageUrl(`img/k-${k}.png`) + '?v=4';
// 정책 줄에는 관련 공식 사이트의 로고를 붙인다(사용자 요청 2026-12-08). 일자리 쪽은 고용24, 그 밖의 보조금24 정책은 정부24
const site = (p) => (p && /취업|구직|고용|일자리|훈련|자격|근로|실업|채용|직업/.test(`${p.title} ${p.agency || ''}`) ? 'work24' : 'gov24');
const pct = (before, after) => (before > 0 ? Math.round(((after - before) / before) * 100) : 0);

// 카카오톡 목록은 칸이 좁아 긴 글이 잘린다(2026-12-11 사용자 화면). 그래서 줄마다 카톡용 짧은 글 k 를 따로 붙인다.
// title·desc 는 슬랙 카드가 그대로 쓰고, 카카오톡은 k 가 있으면 k 를 쓴다. k 는 util 의 KAKAO 너비 안에 들어가게 만든다.
const kt = (s) => fit(s, KAKAO.title);
const kd = (s) => fit(s, KAKAO.desc);
const shortDay = day.label.replace(/^\d+년\s*/, ''); // 머리글에는 연도를 뺀다
// 이름 여러 개를 너비 안에 들어가는 만큼만 적고, 남으면 "외 n"
function names(list, max = KAKAO.desc) {
  let out = '';
  for (let i = 0; i < list.length; i++) {
    const next = out ? `${out}, ${list[i]}` : list[i];
    const rest = list.length - i - 1;
    if (tw(next + (rest ? ` 외 ${rest}` : '')) > max) return out ? `${out} 외 ${list.length - i}` : fit(list[i], max);
    out = next;
  }
  return out;
}
// 정책 이름에서 괄호 설명과 연도를 덜어 낸다
const lean = (t) => String(t || '').replace(/\[[^\]]*\]|\([^)]*\)|（[^）]*）/g, ' ').replace(/^\s*20\d\d년도?\s*/, '').replace(/\s+/g, ' ').trim();

// AI 모델 알림(2026-12-14 다시 짬. 사용자: "새 모델 없음이라고 뜨는 부분에 제일 최신에 출시된 모델을 상시 표시하고, 아래에 출시 예정인 AI 정보")
// 1 최신 모델(늘), 2 출시 예정 모델, 3 공식 소식(최근 3일). 슬랙·카카오톡 모두 이 세 줄.
// 카카오톡 글은 잘리면 안 된다: 후보 글을 짧아지는 순서로 두고 칸 너비에 들어가는 첫 글을 쓴다(firstFit).
const mmdd = (iso) => `${Number(String(iso).slice(5, 7))}.${Number(String(iso).slice(8, 10))}`;
function aiList({ newModels, newest, upcoming = [], news, mainModels, firstRun, aiUrl }) {
  const items = [];
  // 출시 예정 줄은 3사 로고를 겹친 그림(사용자 요청 2026-12-14, 예전 '새 모델 없음' 줄에 쓰던 그림)
  const trio = logosPng(['Anthropic', 'OpenAI', 'Google']) ? pageUrl(logosPng(['Anthropic', 'OpenAI', 'Google'])) : icon('spark');
  if (newest) {
    const n = newModels.length, when = mmdd(newest.released);
    const extra = n ? ` · 오늘 새 모델 ${n}개${firstRun ? '(최근 30일)' : ''}` : '';
    items.push({
      title: `최신 모델: ${newest.name}`,
      desc: `${newest.company} · ${when} 출시${extra}`,
      k: {
        title: firstFit([`최신 모델: ${newest.name}`, `최신: ${newest.name}`, newest.name], KAKAO.title) || kt(newest.name),
        desc: firstFit(n ? [`${when} 출시 · 새 ${n}개`, `새 모델 ${n}개`] : [`${newest.company} · ${when} 출시`, `${when} 출시`], KAKAO.desc) || kd(`${when} 출시`),
      },
      image: img(newest.company) || icon('spark'),
      url: `${aiUrl}#tiles`,
    });
  } else items.push({ title: '최신 모델 정보 없음', desc: '모델 목록을 불러오지 못했어요', k: { title: '최신 모델 정보 없음', desc: '목록을 못 불러왔어요' }, image: icon('spark'), url: aiUrl });
  if (upcoming.length) {
    const u = upcoming[0], more = upcoming.length - 1;
    items.push({
      title: `출시 예정 ${upcoming.length}개: ${upcoming.slice(0, 2).map((x) => x.name).join(', ')}${upcoming.length > 2 ? ' 외' : ''}`,
      desc: upcoming.map((x) => `${x.name}(${x.company}) · ${x.when} · ${x.kind}${x.desc ? ` · ${x.desc}` : ''}`).join('\n'),
      k: {
        title: firstFit([`출시 예정: ${u.name}`, `예정: ${u.name}`, u.name], KAKAO.title) || kt(u.name),
        desc: firstFit([`${u.when} · ${u.kind}${more ? ` 외 ${more}` : ''}`, `${u.when}${more ? ` 외 ${more}` : ''}`, u.when, `출시 예정 ${upcoming.length}개`], KAKAO.desc) || `출시 예정 ${upcoming.length}개`,
      },
      image: trio,
      url: `${aiUrl}#upcoming`,
    });
  } else items.push({ title: '출시 예정 모델 소식 없음', desc: '공식 발표나 믿을 만한 보도가 없어요', k: { title: '출시 예정 소식 없음', desc: '새 발표가 없어요' }, image: trio, url: `${aiUrl}#upcoming` });
  if (news.length) {
    const src = news[0].source.replace(/^Google /, '');
    const n0 = news[0], more = news.length - 1, when = mmdd(n0.date);
    items.push({ title: n0.ko || n0.title, desc: `${n0.source} 공식 소식 · ${when}${more ? ` · 최근 3일 외 ${more}건` : ''}`, k: { title: firstFit([n0.short, shortTitle(n0.ko || n0.title)], KAKAO.title) || kt(n0.short || n0.ko || n0.title), desc: firstFit(more ? [`${src} · ${when} 외 ${more}건`, `${src} 외 ${more}건`, `공식 소식 ${news.length}건`] : [`${src} 공식 · ${when}`, `${src} 공식 소식`, `${when} 공식 소식`], KAKAO.desc) || '공식 소식' }, image: img(news[0].source.startsWith('Google') ? 'Google' : news[0].source) || icon('news'), url: aiUrl });
  } else items.push({ title: '새 공식 소식 없음', desc: '최근 3일 동안 3사의 새 글이 없어요', k: { title: '새 공식 소식 없음', desc: '새 글이 없어요' }, image: icon('news'), url: aiUrl });
  // 회사 로고 한 개짜리 그림은 칸을 꽉 채워 카톡에서 너무 커 보인다. 카톡에는 여백을 둔 그림(scripts/make-kakao-logos.mjs)을 쓴다
  for (const i of items) if (/\/img\/(?!combo-|k-)[\w-]+\.png$/.test(i.image || '')) i.k.image = i.image.replace('/img/', '/img/k-logo-') + '?v=1';
  // 세 줄: 최신 모델, 출시 예정, 공식 소식(가격 변동 줄은 2026-12-14 사용자 요청으로 뺌. 가격 변동은 페이지에만 남는다)
  const kItems = items;
  return { header: `AI 모델 브리핑 · ${day.label}`, kHeader: fit(`AI 모델 브리핑 · ${shortDay}`, KAKAO.header), items, kItems, buttons: [{ title: 'AI 모델 보기', url: aiUrl }, { title: '지원 정책', url: aiUrl.replace('ai.html', 'policy.html') }] };
}

// 지원 정책: "지금 내가 챙길 것"이 먼저 보이게. 곧 마감 → 바로 받을 수 있는 것 → 새로 올라온 것 → 확인만 하면 되는 것
// 카카오톡에서는 제목 칸에 정책 이름만, 설명 칸에 "곧 마감 D-3" 같은 꼬리표를 적는다(이름이 잘리지 않게)
function policyList({ soon, fresh, items: all, polUrl }) {
  const freshTop = new Set(fresh.slice(0, CARD_MAX).map((p) => p.id));
  const anchor = (p) => `${polUrl}#p-${p.id}`;
  const dd = (p) => (p.dLeft === null ? '상시 신청' : p.dLeft === 0 ? '오늘 마감' : `D-${p.dLeft}`);
  const dk = (p) => (p.dLeft === null ? '상시' : p.dLeft === 0 ? '오늘까지' : `D-${p.dLeft}`);
  const more = (n) => (n > 1 ? ` · 외 ${n - 1}건` : '');
  const titles = (list) => list.slice(0, 2).map((p) => p.title).join(', ') + (list.length > 2 ? ' 외' : '');
  const ok = all.filter((p) => p.verdict === '해당');
  // 이름을 보여 줄 때는 생활에 가까운 것(청년, 월세, 취업 등)이 앞에 오게 한다
  const near = (p) => (/청년|월세|주거|전세|구직|취업|훈련|적금|교통/.test(p.title) ? 0 : 1);
  const byNear = (list) => [...list].sort((x, y) => near(x) - near(y));
  const maybe = byNear(all.filter((p) => p.verdict && p.verdict !== '해당'));
  const news = byNear(fresh.filter((p) => !soon.includes(p)));
  const items = [];
  if (soon.length) items.push({ title: `곧 마감 ${dd(soon[0])}: ${soon[0].title}`, desc: soon.length > 1 ? `마감 임박 ${soon.length}건 · 서둘러 확인하세요` : soon[0].agency, k: { title: kt(lean(soon[0].title)), desc: kd(`${soon[0].dLeft === 0 ? '오늘 마감' : `곧 마감 ${dk(soon[0])}`}${more(soon.length)}`) }, image: icon(site(soon[0])), url: anchor(soon[0]) });
  if (ok.length) items.push({ title: `바로 받을 수 있어요: ${ok[0].title}`, desc: ok[0].reason || `${dd(ok[0])} · ${ok[0].agency}`, k: { title: kt(lean(ok[0].title)), desc: kd(`조건 맞음 · ${dk(ok[0])}`) }, image: icon(site(ok[0])), url: anchor(ok[0]) });
  if (news.length && items.length < 3) items.push({ title: `새로 올라옴 ${news.length}건: ${news[0].title}`, desc: news.length > 1 ? titles(news.slice(1)) : `${dd(news[0])} · ${news[0].agency}`, k: { title: kt(lean(news[0].title)), desc: kd(news.length > 1 ? `새로 올라옴${more(news.length)}` : `새로 올라옴 · ${dk(news[0])}`) }, image: icon(site(news[0])), url: freshTop.has(news[0].id) ? anchor(news[0]) : polUrl });
  if (maybe.length && items.length < 3) items.push({ title: `확인하면 받을 수 있는 것 ${maybe.length}건`, desc: titles(maybe), k: { title: `확인하면 받을 수 있는 것 ${maybe.length}건`, desc: '조건만 확인하면 돼요' }, image: icon(items.length && site(maybe[0]) === 'work24' && items[0].image === icon('work24') ? 'gov24' : site(maybe[0])), url: polUrl });
  if (!items.length) items.push({ title: all.length ? `신청해 볼 지원금 ${all.length}건` : '오늘은 조건에 맞는 지원금이 없어요', desc: all.length ? titles(all) : '내일 아침에 다시 확인해요', k: { title: all.length ? `신청해 볼 지원금 ${all.length}건` : '조건에 맞는 지원금이 없어요', desc: all.length ? '눌러서 확인하세요' : '내일 다시 확인해요' }, image: icon('gov24'), url: polUrl });
  return { header: `지원금 ${all.length}건 · ${day.label}`, kHeader: fit(`지원금 ${all.length}건 · ${shortDay}`, KAKAO.header), items, buttons: [{ title: '지원금 보기', url: polUrl }, { title: '내 조건으로 찾기', url: pageUrl('find.html') }] };
}

function publish() {
  if (process.env.PUBLISH !== '1' || args.has('--demo')) return console.log('\n(시험이거나 PUBLISH=0 이라 GitHub에 올리지 않음)');
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, stdio: 'inherit' });
  git('add', 'docs');
  try {
    git('commit', '-m', `브리핑 ${day.date}`);
  } catch {
    return; // 바뀐 것 없음
  }
  git('push');
}

// 브리핑 한 개 → 슬랙 카드. 세 줄 요약이 본문, 목록 항목이 칸으로 들어간다. 회사 로고는 카톡과 같은 여백 있는 그림을 쓴다
const card = (b) => embed({ title: b.title, url: b.url, lines: String(b.body).split('\n'), icon: pageUrl('img/og.png'), fields: (b.list?.items || []).map((i) => ({ name: i.title, value: i.desc || '', url: i.url, image: i.k?.image || i.image })) });

// 슬랙(#ai-소식 채널)에는 AI 소식만 보낸다(2026-12-15 사용자 요청). 지원 정책은 카카오톡과 페이지에만 간다
const slackMessage = (ai) => ({ content: `${day.label} AI 소식이에요.`, header: `🤖 ${day.label} AI 소식`, embeds: [card(ai)] });

// 슬랙으로 보낸다. 웹후크가 없거나 시험(--demo)이면 outbox 폴더에 글로 남긴다
// 정부24 자료를 못 받은 날 슬랙에 따로 보내는 알림
const POLICY_FAILED_NOTE = '⚠️ *오늘은 정부24 지원금 자료를 받지 못했어요.*\n세 번 다시 받아 봤지만 서버가 자료를 주지 않았어요. 지원금이 없는 게 아니에요.\n오늘 지원 정책 페이지는 만들지 않았어요. 내일 아침에 다시 받아 올게요.';

async function deliver(message) {
  if (process.env.SLACK_WEBHOOK_URL && !args.has('--demo')) return sendSlack(message);
  const text = [message.content, ...(message.embeds || []).map((e) => [`■ ${e.title}`, ...(e.lines || []), ...(e.fields || []).map((f) => `- ${f.name}: ${f.value}`), e.url].join('\n'))].join('\n\n');
  const file = path.join(ROOT, 'outbox', `${day.date}-${Date.now()}.txt`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  console.log(`\n[슬랙 대신 저장] ${path.relative(ROOT, file)}\n${text}`);
  return { sent: false };
}

try {
  // 정책을 먼저 만든다: AI 모델 페이지에 '오늘 브리핑 전체에 쓴 양'을 적으려면 정책 판정이 끝나 있어야 한다
  const policy = await policyBriefing();
  const ai = await aiBriefing();
  // 시험할 때 알림에 실릴 목록을 눈으로 확인하는 용도(SHOW_LIST=1)
  if (process.env.SHOW_LIST === '1') console.log(JSON.stringify([ai.list, policy.list], null, 1));
  renderIndex();
  // 누구나 자기 조건으로 찾는 '지원금 찾기' 페이지. 못 만들어도 브리핑은 계속한다
  if (!args.has('--demo')) await buildFinder({ docs: DOCS, date: day.date, profile: loadProfile(), picks: ownerPicks, log: (m) => console.log(m) }).catch((e) => console.log('지원금 찾기를 만들지 못했어요: ' + e.message));
  publish();
  // --no-send: 화면만 만들어 보고 알림은 보내지 않는다(시험용). 보낸 날짜도 적지 않는다.
  // --kakao-only: 카카오톡으로만 한 번 보낸다(새 양식을 눈으로 확인하는 용도). 보낸 날짜는 적지 않는다
  if (args.has('--kakao-only')) {
    if (!kakaoReady()) throw new Error('카카오톡 연결이 없어요');
    await sendToMe(ai);
    await sendToMe(policy);
    for (const l of [ai.list, policy.list].filter(Boolean)) console.log(`카톡 너비(한도 머리글 ${KAKAO.header}, 제목 ${KAKAO.title}, 설명 ${KAKAO.desc}): 머리글 ${tw(l.kHeader)} / ` + (l.kItems || l.items).slice(0, 3).map((i) => `제목 ${tw(i.k.title)} 설명 ${tw(i.k.desc)}`).join(' / '));
    console.log('카카오톡으로만 보냈어요');
  } else if (args.has('--slack-only')) {
    // --slack-only: 슬랙으로만 한 번 보낸다(양식 확인용). 보낸 날짜는 적지 않는다
    await deliver(slackMessage(ai));
    console.log('슬랙으로만 보냈어요');
  } else if (args.has('--no-send')) {
    // 시험 실행: 카카오톡에 들어갈 글과 너비를 화면에 보여 준다(잘리지 않는지 확인용)
    for (const l of [ai.list, policy.list].filter(Boolean)) for (const i of (l.kItems || l.items).slice(0, 3)) console.log(`카톡 칸 | 제목(${tw(i.k.title)}/${KAKAO.title}) ${i.k.title} | 설명(${tw(i.k.desc)}/${KAKAO.desc}) ${i.k.desc}`);
    for (const i of ai.list.items) console.log(`슬랙 칸 | ${i.title} | ${String(i.desc).replace(/\n/g, ' / ')}`);
  } else if (!args.has('--no-send')) {
    await deliver(slackMessage(ai));
    // Claude가 막힌 날은 규칙 요약으로 보낸 뒤, 이유를 따로 한 번 알린다
    if (aiProblem()) await deliver({ content: `AI가 답하지 못했어요: ${aiProblem()} 오늘 브리핑은 AI 없이 만들었어요.` }).catch(() => {});
    // 정부24 자료를 못 받은 날은 '지원금이 없는 날'과 헷갈리지 않게 따로 알린다(2026-12-21)
    if (policy.failed) await deliver({ content: POLICY_FAILED_NOTE }).catch(() => {});
    // 카카오톡 '나에게 보내기'는 주인만 받는 덤이다. 연결되어 있을 때만 보내고, 막혀도 브리핑은 성공으로 본다
    if (kakaoReady() && !args.has('--demo')) {
      try {
        await sendToMe(ai);
        await sendToMe(policy);
      } catch (e) {
        console.log(e.message);
        await deliver({ content: `카카오톡으로는 보내지 못했어요: ${e.message}` }).catch(() => {});
      }
    }
    state.lastSent = day.date;
    saveState();
  }
  const problems = [...ai.problems, ...policy.problems];
  console.log(`\n완료: ${day.date}${problems.length ? `\n막힌 출처: ${problems.join(' / ')}` : ''}`);
} catch (e) {
  if (!args.has('--force')) state.lastFailed = day.date; // 같은 날 다음 예약이 또 멈춤 알림을 보내지 않게 한다(scripts/gate.js)
  saveState();
  const msg = `브리핑을 만들다 멈췄어요: ${e.message}`;
  console.error(msg);
  if (!args.has('--no-send')) await deliver({ content: msg }).catch(() => {});
  process.exitCode = 1;
}
