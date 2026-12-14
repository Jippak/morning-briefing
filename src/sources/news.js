// 개발사 공식 소식. 새 글 알림 주소(RSS)를 읽으므로 사이트 디자인이 바뀌어도 잘 안 깨진다.
// 2026-12-14 사용자 요청: 공식 소식은 3사(Anthropic·OpenAI·Google) 위주로, 범위는 최근 3일.
// 다른 회사(minor) 소식은 3사에 버금가는 소식일 때만 싣는다. 그 판단은 summarize.js 의 koreanNews 에서 Claude가 한다.
// Anthropic 은 RSS 가 없어 뉴스 페이지(anthropic.com/news)의 글 목록을 직접 읽는다.
// xAI·DeepSeek·Meta 는 페이지를 바로 읽을 수 없어(화면을 브라우저에서 그림) 출시 예정 검색(upcoming.js) 때 함께 찾는다.
import { fetchText } from '../util.js';

export const NEWS_DAYS = 3;

export const FEEDS = [
  { source: 'Anthropic', url: 'https://www.anthropic.com/news', type: 'anthropic' },
  { source: 'OpenAI', url: 'https://openai.com/news/rss.xml' },
  { source: 'Google', url: 'https://blog.google/technology/ai/rss/' },
  { source: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml' },
  { source: 'Mistral', url: 'https://mistral.ai/news/rss', minor: true },
];

const MODEL_WORDS = /(model|GPT|Gemini|Claude|Llama|Grok|Mistral|DeepSeek|reasoning|release|launch|introduc|모델)/i;
const unent = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

function pick(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  if (!m) return '';
  return unent(m[1].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').trim());
}

// Anthropic 뉴스 페이지: <time>Dec 5, 2026</time> 다음에 글 주소, 제목(h3 등), 요약(p)이 온다
export function parseAnthropic(html) {
  const out = [], seen = new Set();
  const re = /<time[^>]*>([A-Z][a-z]{2} \d{1,2}, \d{4})<\/time>[\s\S]{0,1500}?href="(\/[^"#?]+)"[^>]*>\s*<(?:h\d|span|div)[^>]*>([^<]{6,200})<\/(?:h\d|span|div)>(?:\s*<p[^>]*>([^<]{0,400})<\/p>)?/g;
  for (const m of html.matchAll(re)) {
    const link = 'https://www.anthropic.com' + m[2];
    if (seen.has(link) || /^\/news\/(announcements|product|policy|research|societal-impacts)$/.test(m[2])) continue;
    seen.add(link);
    out.push({ title: unent(m[3].trim()), link, date: new Date(m[1] + ' UTC'), summary: unent((m[4] || '').trim()).slice(0, 300) });
  }
  return out;
}

function parseRss(xml) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([block]) => ({
    title: pick(block, 'title'),
    link: pick(block, 'link'),
    date: new Date(pick(block, 'pubDate')),
    summary: pick(block, 'description').slice(0, 300),
  }));
}

// 최근 days 일 안의 글 중 모델 소식으로 보이는 것만
export async function getNews(feed, days = NEWS_DAYS, now = Date.now()) {
  const text = await fetchText(feed.url, { headers: feed.type === 'anthropic' ? { 'User-Agent': 'Mozilla/5.0 (morning-briefing-agent)' } : {} });
  // '최근 3일' = 오늘을 빼고 3일 전 날짜의 0시(UTC)부터. 9시에 돌아도 사흘 전 아침 글이 빠지지 않게 날짜로 자른다
  const since = Math.floor(now / 86400000) * 86400000 - days * 86400000;
  return (feed.type === 'anthropic' ? parseAnthropic(text) : parseRss(text))
    .filter((n) => !isNaN(n.date) && n.date.getTime() >= since && MODEL_WORDS.test(n.title + n.summary))
    .map((n) => ({ ...n, source: feed.source, minor: !!feed.minor, date: n.date.toISOString().slice(0, 10) }));
}
