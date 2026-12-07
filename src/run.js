// 아침 브리핑 실행기. 노트북에서는 "9시 + 켤 때" 이 파일이 불린다.
//   9시가 지났고 오늘 아직 안 보냈으면 → 두 브리핑을 만들어 디스코드 채널에 올린다.
//   --force : 시각·보냈는지와 상관없이 지금 만든다 (시험용)
//   --demo  : 정책을 [예시] 가짜 자료로 돌린다
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, loadEnv, loadProfile, kstNow, safe } from './util.js';
import { getModels, getImageModels, COMPANIES } from './sources/openrouter.js';
import { getNews, FEEDS } from './sources/news.js';
import { getUsdKrw, getScores } from './sources/extra.js';
import { getEpochScores } from './sources/epoch.js';
import { getSelfReported } from './sources/selfreported.js';
import { getPolicies } from './sources/policy.js';
import { judgePolicies } from './judge.js';
import { aiBriefLines, koreanNews, aiProblem, aiUsage } from './summarize.js';
import { getTaskPicks } from './recommend.js';
import { sendDiscord, embed } from './discord.js';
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
    if (before && (before[0] !== m.inputUsd || before[1] !== m.outputUsd)) priceChanges.push({ name: m.name, company: m.company, before, after: [m.inputUsd, m.outputUsd] });
    prices[m.id] = [m.inputUsd, m.outputUsd];
  }

  // 새 모델이 없는 날 보여 줄 것: 최근 7일 안에 나온 모델, 전체에서 가장 최근 모델
  const recent = models.filter((m) => m.created > Date.now() / 1000 - 7 * 86400).sort((a, b) => b.created - a.created);
  const newest = [...models].sort((a, b) => b.created - a.created)[0] || null;
  const lines = await aiBriefLines(newModels, priceChanges, news);
  // 무슨 일에 어떤 AI: 회사마다 최근 모델(3사는 6개, 나머지는 1개)을 놓고 Claude가 일마다 고른다. 못 만들어도 브리핑은 그대로 낸다
  const candidates = COMPANIES.flatMap((c) => models.filter((m) => m.company === c.name).slice(0, c.top ? 6 : 1));
  const images = (await safe('그림 모델 목록', getImageModels, [], problems)).slice(0, 8);
  const recommend = await safe('일마다 쓸 모델', () => getTaskPicks(candidates, scores, { images, save: !args.has('--demo'), log: (m) => console.log(m) }), null, problems);
  if (aiProblem()) problems.push('AI 요약: ' + aiProblem());
  renderAi(day, { lines, newModels, mainModels, recent, newest, priceChanges, news, rate, scores, problems, firstRun, recommend, candidates, images, usage: aiUsage() });
  if (models.length) {
    state.prices = prices;
    state.lastModelCheck = Math.floor(Date.now() / 1000);
  }
  const aiUrl = pageUrl(`${day.date}/ai.html`);
  return { title: `[AI 모델 브리핑] ${day.label}`, body: lines, url: aiUrl, problems, list: aiList({ newModels, priceChanges, news, mainModels, firstRun, aiUrl }) };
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
  // 자료를 못 받은 날에 이미 만들어 둔 오늘 페이지가 있으면, 빈 페이지로 덮어쓰지 않는다
  const keep = got.failed && process.env.DATA_GO_KR_KEY && fs.existsSync(path.join(DOCS, day.date, 'policy.html'));
  // 페이지 위에 보여 줄 '지금 보고 있는 조건' 꼬리표(지원금 찾기의 처음 조건과 같은 것. 소득은 싣지 않는다)
  const fd = profile.finder || {};
  const cond = fd.sido ? [[fd.sido, fd.sgg].filter(Boolean).join(' '), profile.birthYear ? '만 ' + (Number(day.date.slice(0, 4)) - profile.birthYear) + '세' : '', fd.marry === 1 ? '미혼' : fd.marry === 2 ? '기혼' : '', ...(fd.person || []), ...(fd.home || [])] : [];
  if (!keep) renderPolicy(day, { isDemo, fresh, soon, all: items, problems, cond });

  if (!isDemo) {
    state.seenPolicies = [...new Set([...seen, ...items.map((p) => p.id)])];
    state.remindedPolicies = [...new Set([...reminded, ...soon.map((p) => p.id)])];
  }
  const lines = [
    ...soon.slice(0, 2).map((p) => `• D-${p.dLeft} ${p.title}`),
    fresh.length ? `• 새 정책 ${fresh.length}건: ${fresh.slice(0, 2).map((p) => p.title).join(', ')}` : '• 오늘은 새 정책 없음',
  ];
  const polUrl = pageUrl(`${day.date}/policy.html`);
  return { title: `[지원 정책 브리핑] ${day.label}`, body: lines.join('\n'), url: polUrl, problems, list: policyList({ soon, fresh, items, polUrl }) };
}

// ── 알림에 실을 목록: 제목 + 항목 3개 + 버튼 2개 (디스코드에서는 항목이 칸으로 들어간다) ──
const usd = (v) => (v === 0 ? '무료' : `$${v < 1 ? v.toFixed(3) : v.toFixed(2)}`);
const daysAgo = (sec) => Math.max(0, Math.floor((Date.now() / 1000 - sec) / 86400));
const img = (c) => (logoPng(c) ? pageUrl(logoPng(c)) : undefined);
const fill = (items, extra) => { for (const x of extra) if (items.length < 3) items.push(x); return items; };

// 첫 줄 = 모델 소식(새 모델이 없으면 3사 로고 묶음, 있으면 그 회사 로고만), 둘째 줄 = 가격 변동, 셋째 줄 = 공식 소식.
// 비는 줄은 다른 소식이나 3사 최신 모델로 채운다.
function aiList({ newModels, priceChanges, news, mainModels, firstRun, aiUrl }) {
  const main3 = ['Anthropic', 'OpenAI', 'Google'].map((c) => mainModels.find((m) => m.company === c)).filter(Boolean);
  const many = (n) => (n > 1 ? ` 외 ${n - 1}건` : '');
  const items = [];
  if (newModels.length) {
    const names = newModels.slice(0, 2).map((m) => m.name).join(', ');
    const companies = [...new Set(newModels.map((m) => m.company))];
    items.push({
      title: `${firstRun ? '최근 30일 ' : ''}새 모델 ${newModels.length}개: ${names}${newModels.length > 2 ? ' 외' : ''}`,
      desc: newModels.length === 1 ? `${newModels[0].company}, 출력 ${usd(newModels[0].outputUsd)} (100만 토큰)` : companies.join(', '),
      image: logosPng(companies) ? pageUrl(logosPng(companies)) : undefined,
      url: aiUrl,
    });
  } else {
    items.push({
      title: '오늘은 새 모델이 없어요',
      desc: `최신: ${main3.map((m) => m.name).join(' · ')}`,
      image: pageUrl(logosPng(['Anthropic', 'OpenAI', 'Google'])),
      url: `${aiUrl}#tiles`,
    });
  }
  const price = priceChanges.map((c) => ({ title: `가격 변동: ${c.name}`, desc: `출력 ${usd(c.before[1])} → ${usd(c.after[1])}${many(priceChanges.length)}`, image: img(c.company), url: aiUrl }));
  const newsItems = news.map((n) => ({ title: n.ko || n.title, desc: `${n.source} 공식 소식${many(news.length)}`, image: img(n.source.startsWith('Google') ? 'Google' : n.source), url: aiUrl }));
  if (price[0]) items.push(price[0]);
  if (newsItems[0]) items.push(newsItems[0]);
  fill(items, [...newsItems.slice(1), ...price.slice(1)]);
  fill(items, main3.map((m) => ({ title: `${m.company} 최신: ${m.name}`, desc: `출력 ${usd(m.outputUsd)} (100만 토큰)`, image: img(m.company), url: `${aiUrl}#tiles` })));
  const count = newModels.length ? `새 모델 ${newModels.length}개${firstRun ? '(최근 30일)' : ''}` : '새 모델 없음';
  return { header: `AI 모델 브리핑, ${day.label} · ${count}`, items, buttons: [{ title: 'AI 모델 전체', url: aiUrl }, { title: '지원 정책', url: aiUrl.replace('ai.html', 'policy.html') }] };
}

function policyList({ soon, fresh, items: all, polUrl }) {
  const freshTop = new Set(fresh.slice(0, CARD_MAX).map((p) => p.id));
  const anchor = (p) => `${polUrl}#${freshTop.has(p.id) ? 'p' : 'r'}-${p.id}`;
  const dd = (p) => (p.dLeft === null ? '상시' : p.dLeft === 0 ? '오늘 마감' : `D-${p.dLeft}`);
  const one = (p, tag) => ({ title: `${tag}${p.title}`, desc: [dd(p), p.agency, p.verdict && `AI: ${p.verdict}`].filter(Boolean).join(' · '), url: anchor(p) });
  const items = soon.slice(0, 2).map((p) => one(p, '곧 마감: '));
  fill(items, fresh.filter((p) => !soon.includes(p)).map((p) => one(p, '새 정책: ')));
  if (!fresh.length) items.push({ title: '오늘은 새 정책이 없어요', desc: `신청할 수 있는 정책 ${all.length}건`, url: polUrl });
  fill(items, [...all].filter((p) => p.dLeft !== null && !items.some((i) => i.url === anchor(p))).sort((a, b) => a.dLeft - b.dLeft).map((p) => one(p, '마감 가까움: ')));
  const head = soon.length ? `곧 마감 ${soon.length}건` : fresh.length ? `새 정책 ${fresh.length}건` : '새 정책 없음';
  return { header: `지원 정책 브리핑, ${day.label} · ${head}`, items, buttons: [{ title: '정책 전체', url: polUrl }, { title: 'AI 모델', url: polUrl.replace('policy.html', 'ai.html') }] };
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

// 브리핑 한 개 → 디스코드 카드. 세 줄 요약이 본문, 목록 항목이 칸으로 들어간다
const card = (b) => embed({ title: b.title, url: b.url, lines: String(b.body).split('\n'), fields: (b.list?.items || []).map((i) => ({ name: i.title, value: [i.desc, i.url && `[열어 보기](${i.url})`].filter(Boolean).join('\n') })) });

// 디스코드로 보낸다. 웹후크가 없거나 시험(--demo)이면 outbox 폴더에 글로 남긴다
async function deliver(message) {
  if (process.env.DISCORD_WEBHOOK_URL && !args.has('--demo')) return sendDiscord(message);
  const text = [message.content, ...(message.embeds || []).map((e) => [`■ ${e.title}`, e.description, ...(e.fields || []).map((f) => `- ${f.name}: ${f.value.split('\n')[0]}`), e.url].join('\n'))].join('\n\n');
  const file = path.join(ROOT, 'outbox', `${day.date}-${Date.now()}.txt`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  console.log(`\n[디스코드 대신 저장] ${path.relative(ROOT, file)}\n${text}`);
  return { sent: false };
}

try {
  // 정책을 먼저 만든다: AI 모델 페이지에 '오늘 브리핑 전체에 쓴 양'을 적으려면 정책 판정이 끝나 있어야 한다
  const policy = await policyBriefing();
  const ai = await aiBriefing();
  renderIndex();
  // 누구나 자기 조건으로 찾는 '지원금 찾기' 페이지. 못 만들어도 브리핑은 계속한다
  if (!args.has('--demo')) await buildFinder({ docs: DOCS, date: day.date, profile: loadProfile(), picks: ownerPicks, log: (m) => console.log(m) }).catch((e) => console.log('지원금 찾기를 만들지 못했어요: ' + e.message));
  publish();
  // --no-send: 화면만 만들어 보고 알림은 보내지 않는다(시험용). 보낸 날짜도 적지 않는다.
  if (!args.has('--no-send')) {
    await deliver({ content: `${day.label} 아침 브리핑이에요.`, embeds: [ai, policy].map(card) });
    // Claude가 막힌 날은 규칙 요약으로 보낸 뒤, 이유를 따로 한 번 알린다
    if (aiProblem()) await deliver({ content: `AI가 답하지 못했어요: ${aiProblem()} 오늘 브리핑은 AI 없이 만들었어요.` }).catch(() => {});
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
  saveState();
  const msg = `브리핑을 만들다 멈췄어요: ${e.message}`;
  console.error(msg);
  if (!args.has('--no-send')) await deliver({ content: msg }).catch(() => {});
  process.exitCode = 1;
}
