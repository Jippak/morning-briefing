// 용도별 모델 추천 (2026-12-04): 오늘의 주요 모델 표를 Claude 세 모델(Opus, Sonnet, Haiku)에게 각각 보여 주고
// 용도 네 가지마다 3개씩 고르게 한다. 답마다 쓴 양(토큰, 시간, API 환산 금액)을 함께 적어 페이지에서 보여 준다.
// 표가 어제와 같으면 다시 묻지 않고 data/recommend.json 에 적어 둔 답을 쓴다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT } from './util.js';
import { askLlmFull, aiOn, aiProblem } from './summarize.js';
import { modelKey } from './sources/epoch.js';

const CACHE = path.join(ROOT, 'data', 'recommend.json');
const PARALLEL = 4;

export const ASK_MODELS = [
  { key: 'opus', name: 'Opus 5.5' },
  { key: 'sonnet', name: 'Sonnet 5.5' },
  { key: 'haiku', name: 'Haiku 5.5' },
];
export const PURPOSES = [
  { key: 'coding', label: '코딩용', ask: '코드를 짜고 고치는 일' },
  { key: 'writing', label: '글쓰기용', ask: '보고서나 이메일 같은 글을 쓰고 다듬는 일' },
  { key: 'cheap', label: '가장 싸게', ask: '돈을 가장 아끼면서 일상 질문에 쓰는 것' },
  { key: 'best', label: '성능 최우선', ask: '값은 상관없이 가장 어려운 문제를 푸는 것' },
];

const num = (v) => (v == null ? '-' : String(Math.round(v * 10) / 10));

// 모델 목록과 점수를 AI에게 보여 줄 표 글자로 바꾼다
export function tableText(models, scores) {
  const rows = models.map((m) => {
    const s = scores?.[modelKey(m.name)] || {};
    return [m.company, m.name, m.inputUsd, m.outputUsd, num(s.overall), num(s.reasoning), num(s.coding), num(s.knowledge)].join(' | ');
  });
  return ['회사 | 모델 이름 | 입력 가격 | 출력 가격 | 종합 점수 | 추론 | 코딩 | 지식', ...rows].join('\n');
}

const PROMPT = (purpose, table) => `너는 AI 모델을 골라 주는 도우미다.
아래 표는 오늘 기준 주요 대화형 AI 모델이다. 가격은 100만 토큰당 달러, 점수는 0~100이고 높을수록 좋다. "-"는 자료가 없다는 뜻이다.
용도: ${purpose.ask}
이 용도에 가장 맞는 모델을 표에서 3개 골라 1위부터 차례로 답해라.
규칙: 모델 이름은 표에 적힌 글자 그대로 쓴다. 표에 있는 숫자만 근거로 쓰고 지어내지 않는다.
reason 은 한국어 한 문장(60자 이내)으로 쓴다. note 는 고른 기준을 한국어 한 문장(60자 이내)으로 쓴다.
답은 JSON 하나로만: {"picks":[{"name":"모델 이름","reason":"이유"}],"note":"기준"}

표:
${table}`;

const cut = (t, n) => String(t || '').split(/\s+/).join(' ').trim().slice(0, n);

// AI 답에서 추천 3개를 꺼낸다. 표에 없는 이름은 버린다(지어낸 모델을 싣지 않게). 쓸 수 없으면 null
export function parsePicks(raw, names) {
  const s = String(raw || '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  let d;
  try { d = JSON.parse(s.slice(a, b + 1)); } catch { return null; }
  const seen = new Set();
  const picks = [];
  for (const p of Array.isArray(d?.picks) ? d.picks : []) {
    const name = names.find((n) => n === String(p?.name || '').trim());
    if (!name || seen.has(name) || !cut(p.reason, 90)) continue;
    seen.add(name);
    picks.push({ name, reason: cut(p.reason, 90) });
    if (picks.length === 3) break;
  }
  return picks.length ? { picks, note: cut(d.note, 90) } : null;
}

// 돌려주는 값: { opus: { coding: { picks, note, input, output, ms, costUsd }, ... }, ... }. AI를 못 쓰면 null
export async function getRecommendations(models, scores, { save = true, ask = askLlmFull, log = () => {} } = {}) {
  if (!aiOn() || !models.length) return null;
  const table = tableText(models, scores);
  const tag = crypto.createHash('sha1').update('v1' + table).digest('hex').slice(0, 12);
  let cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
  if (cache.tag !== tag) cache = { tag, items: {} };
  const names = models.map((m) => m.name);
  const jobs = [];
  for (const m of ASK_MODELS) for (const p of PURPOSES) if (!cache.items[m.key]?.[p.key]) jobs.push([m, p]);
  if (jobs.length) log(`용도별 추천 ${jobs.length}개 만드는 중…`);
  let next = 0;
  async function worker() {
    while (next < jobs.length && !aiProblem()) {
      const [m, p] = jobs[next++];
      try {
        const got = await ask(PROMPT(p, table), { model: m.key, timeout: 180000 });
        const parsed = got && parsePicks(got.text, names);
        if (parsed) (cache.items[m.key] ||= {})[p.key] = { ...parsed, input: got.input, output: got.output, ms: got.ms, costUsd: got.costUsd };
      } catch {
        // 못 만든 답은 비워 두고 다음 날 다시 묻는다
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  if (save) {
    fs.mkdirSync(path.dirname(CACHE), { recursive: true });
    fs.writeFileSync(CACHE, JSON.stringify(cache));
  }
  return Object.keys(cache.items).length ? cache.items : null;
}

