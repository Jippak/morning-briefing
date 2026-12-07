// 환율과 성능 점수
import fs from 'node:fs';
import path from 'node:path';
import { fetchJson, ROOT } from '../util.js';
import { modelKey } from './epoch.js';

// 그날 달러→원 환율 (키 없는 무료 창구)
export async function getUsdKrw() {
  const d = await fetchJson('https://open.er-api.com/v6/latest/USD');
  if (d.result !== 'success' || !d.rates?.KRW) throw new Error('환율 자료 없음');
  return d.rates.KRW;
}

// 성능 비교 사이트(Artificial Analysis) 점수. 무료 키가 있어야 한다(하루 100번까지, 출처 표시 필수).
// 무료 창구: GET /api/v2/language/models/free (2026-12-03 문서 확인). 무료에서는 종합 지능 점수만 온다.
// 코딩 점수는 사이트가 더 이상 내지 않아 늘 비어 있다고 문서에 적혀 있다.
// 한 모델이 추론 강도(Low~Max)별로 여러 줄 온다. 이름에서 괄호를 떼면 같은 키가 되므로,
// 그중 가장 높은 점수를 쓴다(먼저 온 줄을 쓰면 Medium 같은 낮은 설정이 걸려 비교가 틀어진다).
// 돌려주는 값: { 모델키: 종합 점수 }
// 하루 100번 제한이 있어서(2026-12-07 하루에 여러 번 다시 만들다가 막혀 점수 칸이 비었다) 받은 점수를 data/aa-scores.json 에 적어 둔다.
// 6시간 안에 받은 것이 있으면 다시 받지 않고, 받다가 실패하면 마지막으로 받은 점수를 쓴다.
const AA_CACHE = path.join(ROOT, 'data', 'aa-scores.json');
const readAa = () => { try { const c = JSON.parse(fs.readFileSync(AA_CACHE, 'utf8')); return c.scores && Object.keys(c.scores).length ? c : null; } catch { return null; } };
export async function getScores({ now = Date.now(), fetchNow = fetchScores } = {}) {
  if (!process.env.AA_API_KEY) return null;
  const old = readAa();
  if (old && now - old.at < 6 * 3600 * 1000) return old.scores;
  try {
    const scores = await fetchNow();
    if (Object.keys(scores).length) { fs.mkdirSync(path.dirname(AA_CACHE), { recursive: true }); fs.writeFileSync(AA_CACHE, JSON.stringify({ at: now, scores })); }
    return scores;
  } catch (e) {
    if (old) return old.scores;
    throw e;
  }
}
async function fetchScores() {
  const key = process.env.AA_API_KEY;
  const out = {};
  for (let page = 1; page <= 10; page++) {
    const d = await fetchJson(`https://artificialanalysis.ai/api/v2/language/models/free?page=${page}`, {
      headers: { 'x-api-key': key },
    });
    for (const m of d.data || []) {
      const e = m.evaluations || {};
      const v = e.artificial_analysis_intelligence_index;
      if (v == null) continue;
      for (const k of [modelKey(m.name), m.slug && modelKey(m.slug)]) {
        if (k) out[k] = Math.max(out[k] ?? -Infinity, v);
      }
    }
    if (!d.pagination?.has_more) break;
  }
  return out;
}
