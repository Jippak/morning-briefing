// 환율과 성능 점수
import { fetchJson } from '../util.js';

// 그날 달러→원 환율 (키 없는 무료 창구)
export async function getUsdKrw() {
  const d = await fetchJson('https://open.er-api.com/v6/latest/USD');
  if (d.result !== 'success' || !d.rates?.KRW) throw new Error('환율 자료 없음');
  return d.rates.KRW;
}

// 성능 비교 사이트(Artificial Analysis) 점수. 무료 키가 있어야 한다(하루 100번까지, 출처 표시 필수).
// 무료 창구: GET /api/v2/language/models/free (2026-12-03 문서 확인). 무료에서는 종합 지능 점수만 온다.
// 코딩 점수는 사이트가 더 이상 내지 않아 늘 비어 있다고 문서에 적혀 있다.
// 돌려주는 값: { 모델이름(소문자): { overall, reasoning, coding, knowledge } }
export async function getScores() {
  const key = process.env.AA_API_KEY;
  if (!key) return null;
  const out = {};
  for (let page = 1; page <= 10; page++) {
    const d = await fetchJson(`https://artificialanalysis.ai/api/v2/language/models/free?page=${page}`, {
      headers: { 'x-api-key': key },
    });
    for (const m of d.data || []) {
      const e = m.evaluations || {};
      const v = { overall: e.artificial_analysis_intelligence_index, reasoning: null, coding: e.artificial_analysis_coding_index, knowledge: null };
      out[String(m.name).toLowerCase()] = v;
      if (m.slug) out[String(m.slug).toLowerCase()] = v;
    }
    if (!d.pagination?.has_more) break;
  }
  return out;
}
