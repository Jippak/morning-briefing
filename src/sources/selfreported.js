// 회사 발표 점수 (질문 59): Epoch 점수가 아직 없는 모델만, 개발사 발표문에서 숫자를 뽑아 채운다.
// 대가대 AI 키가 있어야 돈다. 회사가 직접 잰 값이라 페이지에 "발표" 표시를 붙인다.
// 같은 글은 한 번만 읽도록 data/self-reported.json 에 쌓아 둔다(글 주소 → 뽑은 점수).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, fetchText } from '../util.js';
import { askLlm, KeyBlockedError } from '../summarize.js';
import { getNews, FEEDS } from './news.js';
import { modelKey } from './epoch.js';

const CACHE = path.join(ROOT, 'data', 'self-reported.json');
const ANTHROPIC_NEWS = 'https://www.anthropic.com/news';

function htmlToText(html) {
  return html
    .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

// Anthropic 은 RSS 가 없어 소식 목록 페이지에서 Claude 이름이 들어간 글 주소만 모은다
async function anthropicLinks() {
  const html = await fetchText(ANTHROPIC_NEWS, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  return [...new Set([...html.matchAll(/href="(\/news\/[a-z0-9-]*claude[a-z0-9-]*)"/g)].map((m) => 'https://www.anthropic.com' + m[1]))]
    .slice(0, 6)
    .map((link) => ({ source: 'Anthropic', title: link.split('/').pop(), link }));
}

const PROMPT = (text) => `다음은 AI 회사의 공식 발표문이다. 발표문에 숫자로 적힌 벤치마크 점수만 뽑아라.
규칙: 글에 그대로 적힌 숫자만 쓴다. 계산하거나 짐작하지 않는다. 없으면 null.
- gpqa: "GPQA Diamond" 점수(%)
- swe: "SWE-bench Verified" 점수(%)
- simpleqa: "SimpleQA" 또는 "SimpleQA Verified" 점수(%)
답은 JSON 배열 하나로만: [{"model":"모델 이름","gpqa":숫자|null,"swe":숫자|null,"simpleqa":숫자|null}]
점수가 하나도 없으면 [] 를 답한다.

발표문:
${text.slice(0, 14000)}`;

// 돌려주는 값: { 모델키: { reasoning, coding, knowledge, link } }
export async function getSelfReported({ firstRun = false, save = true } = {}) {
  const { DCU_LLM_API_KEY, DCU_LLM_BASE_URL, DCU_LLM_MODEL } = process.env;
  if (!DCU_LLM_API_KEY || !DCU_LLM_BASE_URL || !DCU_LLM_MODEL) return null; // 주소·모델 이름까지 있어야 돈다
  const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
  const days = firstRun ? 30 : 3;
  const lists = await Promise.all([...FEEDS.map((f) => getNews(f, days).catch(() => [])), anthropicLinks().catch(() => [])]);
  const posts = lists.flat().filter((p) => p.link && !(p.link in cache)).slice(0, 8); // 하루 최대 8개 글만 새로 읽는다
  for (const p of posts) {
    try {
      const text = htmlToText(await fetchText(p.link, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 30000 }));
      if (!/GPQA|SWE-bench|SimpleQA/i.test(text)) { cache[p.link] = []; continue; }
      const raw = await askLlm(PROMPT(text), { think: false, timeout: 120000 });
      if (raw == null) continue; // AI가 답하지 못하면 다음 날 다시 읽는다
      const arr = JSON.parse(String(raw || '[]').replace(/^```(json)?|```$/g, '').trim());
      cache[p.link] = Array.isArray(arr) ? arr : [];
    } catch (e) {
      if (e instanceof KeyBlockedError) throw e; // 키가 막힌 건 위로 알린다
    }
  }
  if (save) {
    fs.mkdirSync(path.dirname(CACHE), { recursive: true });
    fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));
  }
  const out = {};
  const num = (v) => (typeof v === 'number' && v > 0 && v <= 100 ? v : null);
  for (const [link, arr] of Object.entries(cache)) {
    for (const r of arr || []) {
      if (!r?.model) continue;
      const k = modelKey(r.model);
      out[k] ||= { link };
      out[k].reasoning ??= num(r.gpqa);
      out[k].coding ??= num(r.swe);
      out[k].knowledge ??= num(r.simpleqa);
    }
  }
  return out;
}
