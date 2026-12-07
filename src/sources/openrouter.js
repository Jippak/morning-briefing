// 모델 중개 창구(OpenRouter)의 공개 모델 목록. 키 없이 쓸 수 있다.
// 채팅 사이트들이 새 모델을 붙일 때 보는 메뉴판과 같은 곳이라 새 모델이 가장 빨리 잡힌다.
import { fetchJson } from '../util.js';

export const COMPANIES = [
  { prefix: 'anthropic/', name: 'Anthropic', top: true },
  { prefix: 'openai/', name: 'OpenAI', top: true },
  { prefix: 'google/', name: 'Google', top: true },
  { prefix: 'meta-llama/', name: 'Meta' },
  { prefix: 'x-ai/', name: 'xAI' },
  { prefix: 'mistralai/', name: 'Mistral' },
  { prefix: 'deepseek/', name: 'DeepSeek' },
];

export async function getModels() {
  const { data } = await fetchJson('https://openrouter.ai/api/v1/models');
  return data
    .map((m) => {
      const company = COMPANIES.find((c) => m.id.startsWith(c.prefix));
      if (!company) return null;
      // 글 쓰는 AI만 (그림·영상·음성 모델 제외), 묶음 할인판(:batch)·무료판 중복 제외
      if ((m.architecture?.output_modalities || []).join() !== 'text') return null;
      if (/:(batch|free|beta|extended)$/.test(m.id)) return null;
      return {
        id: m.id,
        name: m.name.replace(/^[^:]+:\s*/, ''),
        company: company.name,
        top: !!company.top,
        released: new Date(m.created * 1000).toISOString().slice(0, 10),
        created: m.created,
        // 1토큰당 달러 → 100만 토큰당 달러
        inputUsd: Number(m.pricing?.prompt || 0) * 1e6,
        outputUsd: Number(m.pricing?.completion || 0) * 1e6,
        context: m.context_length,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.created - a.created);
}

// 그림을 만드는 모델(출력에 image 가 있는 것). '이미지 생성' 추천에만 쓴다. 미리보기판과 자동 고르기 항목은 뺀다
export async function getImageModels() {
  const { data } = await fetchJson('https://openrouter.ai/api/v1/models');
  return data
    .map((m) => {
      const company = COMPANIES.find((c) => m.id.startsWith(c.prefix));
      if (!company || !(m.architecture?.output_modalities || []).includes('image')) return null;
      if (/preview|:(batch|free|beta|extended)$/i.test(m.id)) return null;
      return { id: m.id, name: m.name.split(': ').slice(1).join(': ') || m.name, company: company.name, image: true, released: new Date(m.created * 1000).toISOString().slice(0, 10), created: m.created, inputUsd: Number(m.pricing?.prompt || 0) * 1e6, outputUsd: Number(m.pricing?.completion || 0) * 1e6 };
    })
    .filter(Boolean)
    .sort((a, b) => b.created - a.created);
}
