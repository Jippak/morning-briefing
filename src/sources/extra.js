// 환율과 성능 점수
import { fetchJson } from '../util.js';

// 그날 달러→원 환율 (키 없는 무료 창구)
export async function getUsdKrw() {
  const d = await fetchJson('https://open.er-api.com/v6/latest/USD');
  if (d.result !== 'success' || !d.rates?.KRW) throw new Error('환율 자료 없음');
  return d.rates.KRW;
}

// 성능 비교 사이트(Artificial Analysis) 점수. 무료 키가 있어야 한다.
// 돌려주는 값: { 모델이름(소문자): { overall, reasoning, coding, knowledge } }
// 주의: 응답 칸 이름은 만들 때 실제 키로 확인해야 한다(지금은 문서 기준 추정).
export async function getScores() {
  const key = process.env.AA_API_KEY;
  if (!key) return null;
  const d = await fetchJson('https://artificialanalysis.ai/api/v2/data/llms/models', {
    headers: { 'x-api-key': key },
  });
  const out = {};
  for (const m of d.data || []) {
    const e = m.evaluations || {};
    out[String(m.name).toLowerCase()] = {
      overall: e.artificial_analysis_intelligence_index,
      reasoning: e.aime ?? e.math_index,
      coding: e.artificial_analysis_coding_index,
      knowledge: e.mmlu_pro,
    };
  }
  return out;
}
