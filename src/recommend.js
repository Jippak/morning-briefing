// "무슨 일에 어떤 AI를 쓸까" (2026-12-07 다시 만듦)
// 유료 AI를 처음 써 보는 사람이 할 일을 누르면 쓸 모델이 바로 보이게, 일 일곱 가지마다 모델을 3개씩 골라 둔다.
// 고르는 것은 아침에 Claude에게 한 번만 묻는다(표가 어제와 같으면 다시 묻지 않고 data/recommend.json 의 답을 쓴다).
// 점수만으로 계산하지 않는 이유: 코딩 점수가 있는 모델이 몇 개뿐이고 옛 모델이라(2026-12-07 확인), 계산만 하면 옛 모델을 고르게 된다.
// AI를 못 쓰는 날에는 종합 점수와 가격으로 고른 답을 내고, 페이지에 그렇게 적는다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT } from './util.js';
import { askLlmFull, aiOn } from './summarize.js';
import { modelKey } from './sources/epoch.js';

const CACHE = path.join(ROOT, 'data', 'recommend.json');

// 화면에 보이는 순서 그대로(2026-12-07 사용자 결정): 누구나 매일 하는 일이 앞, 코딩은 맨 뒤.
// 첫 줄 네 칸이 일상에서 쓰는 일(묻기, 쓰기, 줄이기, 그리기), 둘째 줄 세 칸이 목적이 뚜렷한 일이다.
// image: true 인 일은 그림을 만드는 모델 표에서만 고른다. ask 는 AI에게 설명할 때 쓰는 말
export const TASKS = [
  { key: 'daily', label: '일상 질문', sub: '궁금한 것 묻기·아이디어', ask: '일상에서 가볍게 묻고 답하는 일(돈을 아끼는 것이 가장 중요)' },
  { key: 'writing', label: '글쓰기', sub: '보고서·자기소개서·이메일', ask: '보고서, 자기소개서, 이메일 같은 글을 쓰고 다듬는 일' },
  { key: 'summary', label: '요약·번역', sub: '긴 글 줄이기·외국어', ask: '긴 글을 요약하거나 외국어를 번역하는 일(아주 어려운 추론은 필요 없고 빠르고 값이 싼 편이 좋음)' },
  { key: 'image', label: '이미지 생성', sub: '그림 만들기·사진 꾸미기', ask: '글로 설명하면 그림을 만들어 주거나 사진을 고쳐 주는 일', image: true },
  { key: 'study', label: '공부', sub: '수학·과학·개념 설명', ask: '수학·과학 문제 풀이, 어려운 개념을 차근차근 설명받는 일' },
  { key: 'research', label: '자료 조사', sub: '사실 확인·정리', ask: '자료를 찾아 정리하고 사실이 맞는지 확인하는 일(정확한 지식이 중요)' },
  { key: 'coding', label: '코딩', sub: '프로그램·앱 만들기', ask: '코드를 짜고 고치는 일(프로그램, 웹사이트, 앱 만들기)' },
];

const num = (v) => (v == null ? '-' : String(Math.round(v * 10) / 10));

// 모델 목록과 점수를 AI에게 보여 줄 표 글자로 바꾼다
export function tableText(models, scores) {
  const rows = models.map((m) => {
    const s = scores?.[modelKey(m.name)] || {};
    return [m.company, m.name, m.released || '-', m.inputUsd, m.outputUsd, num(s.overall), num(s.reasoning), num(s.coding), num(s.knowledge)].join(' | ');
  });
  return ['회사 | 모델 이름 | 출시일 | 입력 가격 | 출력 가격 | 종합 점수 | 추론 | 코딩 | 지식', ...rows].join('\n');
}
export const imageTableText = (images) => ['회사 | 모델 이름 | 출시일', ...images.map((m) => [m.company, m.name, m.released || '-'].join(' | '))].join('\n');

const PROMPT = (table, imageTable) => `너는 유료 AI를 처음 써 보는 사람에게 모델을 골라 주는 도우미다.
아래 "글 모델 표"는 오늘 기준 주요 대화형 AI 모델이다. 가격은 100만 토큰당 달러, 점수는 0~100이고 높을수록 좋다. "-"는 측정 자료가 아직 없다는 뜻이지 성능이 낮다는 뜻이 아니다.
아래 일마다 가장 맞는 모델을 3개씩 골라 1위부터 차례로 답해라.
${TASKS.map((t) => `- ${t.key}: ${t.ask}${t.image ? ' → "그림 모델 표"에서만 고른다' : ' → "글 모델 표"에서만 고른다'}`).join('\n')}

규칙:
- 모델 이름은 표에 적힌 글자 그대로 쓴다. 표에 없는 모델은 쓰지 않는다.
- 같은 회사의 같은 급이면 더 최근에 나온 모델을 고른다. 점수가 "-"인 최신 모델도 같은 계열의 옛 모델보다 낫다고 볼 수 있으면 고를 수 있다.
- 한 가지 일의 3개는 되도록 서로 다른 회사에서 고른다(그림 모델 표는 회사가 적으니 같은 회사가 겹쳐도 된다).
- summary 와 daily 는 값이 싼 모델을 먼저 생각한다.
- 그림 모델은 성능 점수가 없다. 출시일과 이름(Pro, Lite 같은 급)만 보고 고르고, 이유에 점수나 순위를 지어내지 않는다.
- why 는 처음 쓰는 사람이 바로 이해할 쉬운 한국어 한 문장(45자 이내, "~해요"체)으로 쓴다. 토큰, 벤치마크 같은 어려운 말과 숫자는 쓰지 않는다.
답은 JSON 하나로만: {${TASKS.map((t) => `"${t.key}":[{"name":"모델 이름","why":"이유"}]`).join(', ')}}

글 모델 표:
${table}

그림 모델 표:
${imageTable}`;

const cut = (t, n) => String(t || '').split(/\s+/).join(' ').trim().slice(0, n);

// AI 답에서 일마다 추천 3개를 꺼낸다. 표에 없는 이름은 버린다(지어낸 모델을 싣지 않게).
// 글 모델을 고르는 일이 하나라도 비면 null. 그림 일은 그림 모델 표가 있을 때만 받고, 비면 그 일만 뺀다.
export function parseTaskPicks(raw, names, imageNames = []) {
  const s = String(raw || '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  let d;
  try { d = JSON.parse(s.slice(a, b + 1)); } catch { return null; }
  const out = {};
  for (const t of TASKS) {
    const pool = t.image ? imageNames : names;
    const seen = new Set();
    const picks = [];
    for (const p of Array.isArray(d?.[t.key]) ? d[t.key] : []) {
      const name = pool.find((n) => n === String(p?.name || '').trim());
      if (!name || seen.has(name) || !cut(p.why, 70)) continue;
      seen.add(name);
      picks.push({ name, why: cut(p.why, 70) });
      if (picks.length === 3) break;
    }
    if (!picks.length) {
      if (t.image) continue;
      return null;
    }
    out[t.key] = picks;
  }
  return out;
}

// AI 없이 고르기: 종합 점수가 있는 모델만 놓고, 일에 따라 점수 또는 값으로 줄 세운다. 그림은 최근에 나온 순서
export function rulePicks(models, scores, images = []) {
  const rows = models.map((m) => ({ m, s: scores?.[modelKey(m.name)] || {} })).filter((r) => r.s.overall != null);
  if (rows.length < 3) return null;
  const by = (f) => [...rows].sort((x, y) => (y.s[f] ?? y.s.overall) - (x.s[f] ?? x.s.overall));
  const cheap = [...rows].sort((x, y) => x.m.outputUsd - y.m.outputUsd);
  const top = (list, why) => list.slice(0, 3).map((r) => ({ name: r.m.name, why }));
  const out = {
    daily: top(cheap, '점수가 있는 모델 가운데 값이 싼 편이에요'),
    writing: top(by('overall'), '종합 점수가 높은 모델이에요'),
    summary: top(cheap, '점수가 있는 모델 가운데 값이 싼 편이에요'),
    study: top(by('reasoning'), '어려운 문제 점수가 높은 모델이에요'),
    research: top(by('knowledge'), '지식 점수가 높은 모델이에요'),
    coding: top(by('overall'), '종합 점수가 높은 모델이에요'),
  };
  if (images.length) out.image = images.slice(0, 3).map((m) => ({ name: m.name, why: '최근에 나온 그림 모델이에요' }));
  return out;
}

// 돌려주는 값: { by: 'ai' | 'rule', picks: { daily: [{ name, why }], ... } }. 고를 수 없으면 null
export async function getTaskPicks(models, scores, { images = [], save = true, ask = askLlmFull, log = () => {} } = {}) {
  if (!models.length) return null;
  const table = tableText(models, scores);
  const imageTable = imageTableText(images);
  const names = models.map((m) => m.name);
  const tag = crypto.createHash('sha1').update('tasks-v2' + table + imageTable).digest('hex').slice(0, 12);
  if (save && fs.existsSync(CACHE)) {
    try {
      const c = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
      if (c.tag === tag && c.picks) return { by: 'ai', picks: c.picks };
    } catch { /* 깨진 기록은 버리고 다시 묻는다 */ }
  }
  if (aiOn()) {
    log('일마다 쓸 모델을 Claude에게 묻는 중…');
    try {
      const got = await ask(PROMPT(table, imageTable), { timeout: 180000 });
      const picks = got && parseTaskPicks(got.text, names, images.map((m) => m.name));
      if (picks) {
        if (save) {
          fs.mkdirSync(path.dirname(CACHE), { recursive: true });
          fs.writeFileSync(CACHE, JSON.stringify({ tag, picks }));
        }
        return { by: 'ai', picks };
      }
    } catch { /* 아래 규칙으로 넘어간다 */ }
  }
  const picks = rulePicks(models, scores, images);
  return picks ? { by: 'rule', picks } : null;
}
