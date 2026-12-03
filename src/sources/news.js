// 개발사 공식 소식(RSS). 새 글 알림 주소를 읽으므로 사이트 디자인이 바뀌어도 잘 안 깨진다.
// Anthropic 은 RSS 가 없어(2026-12-03 확인) 중개 창구 목록으로 대신 잡는다.
import { fetchText } from '../util.js';

export const FEEDS = [
  { source: 'OpenAI', url: 'https://openai.com/news/rss.xml' },
  { source: 'Google', url: 'https://blog.google/technology/ai/rss/' },
  { source: 'Google DeepMind', url: 'https://deepmind.google/blog/rss.xml' },
];

const MODEL_WORDS = /(model|GPT|Gemini|Claude|Llama|Grok|Mistral|DeepSeek|reasoning|release|launch|모델)/i;

function pick(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  if (!m) return '';
  return m[1].replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').trim();
}

// 최근 days 일 안의 글 중 모델 소식으로 보이는 것만
export async function getNews(feed, days = 2) {
  const xml = await fetchText(feed.url);
  const since = Date.now() - days * 86400000;
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)]
    .map(([block]) => ({
      source: feed.source,
      title: pick(block, 'title'),
      link: pick(block, 'link'),
      date: new Date(pick(block, 'pubDate')),
      summary: pick(block, 'description').slice(0, 300),
    }))
    .filter((n) => !isNaN(n.date) && n.date.getTime() >= since && MODEL_WORDS.test(n.title + n.summary))
    .map((n) => ({ ...n, date: n.date.toISOString().slice(0, 10) }));
}
