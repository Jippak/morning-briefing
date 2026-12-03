// 아침 브리핑 실행기. 노트북에서는 "9시 + 켤 때" 이 파일이 불린다.
//   9시가 지났고 오늘 아직 안 보냈으면 → 두 브리핑을 만들어 카톡 두 통을 보낸다.
//   --force : 시각·보냈는지와 상관없이 지금 만든다 (시험용)
//   --demo  : 정책을 [예시] 가짜 자료로 돌린다
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, loadEnv, loadProfile, kstNow, safe } from './util.js';
import { getModels, COMPANIES } from './sources/openrouter.js';
import { getNews, FEEDS } from './sources/news.js';
import { getUsdKrw, getScores } from './sources/extra.js';
import { getEpochScores } from './sources/epoch.js';
import { getSelfReported } from './sources/selfreported.js';
import { getPolicies } from './sources/policy.js';
import { judgePolicies } from './judge.js';
import { aiKakaoLines, koreanNews, KeyBlockedError } from './summarize.js';
import { sendToMe } from './kakao.js';
import { renderAi, renderPolicy, renderIndex, DOCS } from './pages.js';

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
  if (day.hour < 9) process.exit(console.log('아직 9시 전이라 쉼') ?? 0);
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
  const news = await koreanNews(newsLists.flat());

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
    if (before && (before[0] !== m.inputUsd || before[1] !== m.outputUsd)) priceChanges.push({ name: m.name, before, after: [m.inputUsd, m.outputUsd] });
    prices[m.id] = [m.inputUsd, m.outputUsd];
  }

  const lines = await aiKakaoLines(newModels, priceChanges, news);
  renderAi(day, { lines, newModels, mainModels, priceChanges, news, rate, scores, problems, firstRun });
  if (models.length) {
    state.prices = prices;
    state.lastModelCheck = Math.floor(Date.now() / 1000);
  }
  return { title: `[AI 모델 브리핑] ${day.label}`, body: lines, url: pageUrl(`${day.date}/ai.html`), problems };
}

async function policyBriefing() {
  const problems = [];
  const profile = loadProfile();
  const got = await safe('정책 자료', () => getPolicies(profile, { demo: args.has('--demo') }), { isDemo: true, items: [] }, problems);
  const { isDemo } = got;
  let items = got.items;
  // 질문 58: 대가대 AI가 내 조건과 비교해 "해당 안 됨"을 뺀다. 키가 막히면 위로 알려 카톡으로 "키가 막혔어요"를 보낸다.
  if (!isDemo) {
    let judged = null;
    try {
      judged = await judgePolicies(items, profile, { save: !args.has('--demo'), log: (m) => console.log(m) });
    } catch (e) {
      if (e instanceof KeyBlockedError) throw e;
      problems.push('정책 AI 판정: ' + e.message);
    }
    if (judged) {
      const rank = { 해당: 0, '확인 필요': 1 };
      items = judged.filter((p) => p.verdict !== '해당 안 됨').sort((a, b) => rank[a.verdict] - rank[b.verdict] || (a.dLeft ?? 999) - (b.dLeft ?? 999));
    }
  }
  const seen = new Set(state.seenPolicies || []);
  const reminded = new Set(state.remindedPolicies || []);
  const fresh = items.filter((p) => !seen.has(p.id));
  // D-3: 전에 알려 준 정책 중 마감이 3일 이내로 남은 것 (같은 정책은 한 번만 다시 알림)
  const soon = items.filter((p) => p.dLeft !== null && p.dLeft <= 3 && (seen.has(p.id) || isDemo) && !reminded.has(p.id));
  renderPolicy(day, { isDemo, fresh, soon, all: items, problems });

  if (!isDemo) {
    state.seenPolicies = [...new Set([...seen, ...items.map((p) => p.id)])];
    state.remindedPolicies = [...new Set([...reminded, ...soon.map((p) => p.id)])];
  }
  const lines = [
    ...soon.slice(0, 2).map((p) => `• D-${p.dLeft} ${p.title}`),
    fresh.length ? `• 새 정책 ${fresh.length}건: ${fresh.slice(0, 2).map((p) => p.title).join(', ')}` : '• 오늘은 새 정책 없음',
  ];
  return { title: `[지원 정책 브리핑] ${day.label}`, body: lines.join('\n'), url: pageUrl(`${day.date}/policy.html`), problems };
}

function publish() {
  if (process.env.PUBLISH !== '1') return console.log('\n(PUBLISH=0 이라 GitHub에 올리지 않음)');
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, stdio: 'inherit' });
  git('add', 'docs');
  try {
    git('commit', '-m', `브리핑 ${day.date}`);
  } catch {
    return; // 바뀐 것 없음
  }
  git('push');
}

try {
  const ai = await aiBriefing();
  const policy = await policyBriefing();
  renderIndex();
  publish();
  await sendToMe(ai);
  await sendToMe(policy);
  state.lastSent = day.date;
  saveState();
  const problems = [...ai.problems, ...policy.problems];
  console.log(`\n완료: ${day.date}${problems.length ? `\n막힌 출처: ${problems.join(' / ')}` : ''}`);
} catch (e) {
  saveState();
  const msg = e instanceof KeyBlockedError ? '대가대 AI 키가 막혔어요. 새 키를 .env 에 넣어 주세요.' : `브리핑을 만들다 멈췄어요: ${e.message}`;
  console.error(msg);
  await sendToMe({ title: '[아침 브리핑] 문제가 생겼어요', body: msg, url: pageUrl('index.html') }).catch(() => {});
  process.exitCode = 1;
}
