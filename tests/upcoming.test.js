import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanUpcoming, kindOf, firstFit, getUpcoming } from '../src/sources/upcoming.js';
import { tw } from '../src/util.js';

const ans = (arr) => JSON.stringify(arr);

test('kindOf: 회사 사이트는 공식, 언론사는 보도, 그 밖은 빈칸', () => {
  assert.equal(kindOf('https://www.anthropic.com/news/x'), '공식');
  assert.equal(kindOf('https://api-docs.deepseek.com/news/a'), '공식');
  assert.equal(kindOf('https://www.reuters.com/tech/a'), '보도');
  assert.equal(kindOf('https://news.sulat.com/2026/12/07/grok'), '');
  assert.equal(kindOf('https://fakeopenai.com/a'), '');
});

test('cleanUpcoming: 공식·보도는 주소로 정하고, 믿을 수 없는 사이트와 이미 나온 모델은 뺀다', () => {
  const released = [{ name: 'GPT-5.5' }];
  const out = cleanUpcoming('설명 글\n' + ans([
    { company: 'xAI', name: 'Grok 9', when: '시기 미정', kind: '공식', desc: '소문', source: 'https://news.sulat.com/a' },
    { company: 'OpenAI', name: 'GPT-5.5', when: '12월 중', kind: '공식', desc: '이미 나옴', source: 'https://openai.com/a' },
    { company: 'DeepSeek', name: 'DeepSeek V5', when: '2027년 1분기', kind: '공식', desc: '다음 주력', source: 'https://www.reuters.com/a' },
    { company: 'Google', name: 'Gemini 4 Ultra', when: '12월 중', kind: '보도', desc: '최상위 모델', source: 'https://blog.google/a' },
    { company: 'Nobody', name: 'X', when: '곧', kind: '공식', desc: '', source: 'https://openai.com/b' },
  ]), released);
  // DeepSeek V5 는 3사가 아니고 rival(3사와 맞먹는다는 근거)이 없어서 빠진다
  assert.deepEqual(out.items.map((u) => [u.name, u.kind]), [['Gemini 4 Ultra', '공식']]);
});

test('cleanUpcoming: 답이 JSON 이 아니면 null, 빈 배열은 빈 목록', () => {
  assert.equal(cleanUpcoming('모르겠어요'), null);
  assert.deepEqual(cleanUpcoming('[]'), { items: [], news: [] });
});

test('firstFit: 너비 안에 드는 첫 글을 고르고, 다 넘으면 null', () => {
  assert.equal(firstFit(['아주아주아주아주아주 긴 글입니다', '짧은 글'], 10), '짧은 글');
  assert.equal(firstFit(['넘치는 글자들'], 4), null);
  assert.ok(tw(firstFit(['2027년 1분기 · 보도 외 2', '2027년 1분기'], 20)) <= 20);
});

test('getUpcoming: 검색이 막히면 14일 안의 저장 목록을 쓰고, 그사이 나온 모델은 뺀다', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { ROOT } = await import('../src/util.js');
  const file = path.join(ROOT, 'data', 'upcoming.json');
  const had = fs.existsSync(file) ? fs.readFileSync(file) : null;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ at: 1000, items: [{ company: 'OpenAI', name: 'GPT-6', when: '곧', kind: '공식', desc: '', source: 'https://openai.com/a' }, { company: 'Google', name: 'Gemini 5', when: '곧', kind: '보도', desc: '', source: 'https://www.theverge.com/a' }] }));
    const r = await getUpcoming({ released: [{ name: 'GPT-6' }], today: '2026-12-14', save: false, ask: async () => null, now: 1000 + 86400000 });
    assert.equal(r.cached, true);
    assert.deepEqual(r.items.map((u) => u.name), ['Gemini 5']);
    await assert.rejects(getUpcoming({ released: [], today: '2026-12-14', save: false, ask: async () => null, now: 1000 + 15 * 86400000 }));
  } finally {
    if (had) fs.writeFileSync(file, had); else fs.rmSync(file, { force: true });
  }
});

test('getUpcoming: 새 결과와 지난 목록을 합치고, 오래된 것과 나온 모델은 뺀다', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { ROOT } = await import('../src/util.js');
  const file = path.join(ROOT, 'data', 'upcoming.json');
  const had = fs.existsSync(file) ? fs.readFileSync(file) : null;
  const day = 86400000, now = 100 * day;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ at: now - day, items: [
      { company: 'xAI', name: 'Grok 5', when: '곧', kind: '공식', desc: '', rival: '3사 최상위와 비슷한 점수 발표', source: 'https://x.ai/a', seen: now - 3 * day },
      { company: 'DeepSeek', name: 'DeepSeek V9', when: '곧', kind: '공식', desc: '', source: 'https://deepseek.com/a', seen: now - day },
      { company: 'Meta', name: 'Llama 6', when: '곧', kind: '보도', desc: '', source: 'https://www.reuters.com/a', seen: now - 20 * day },
      { company: 'OpenAI', name: 'GPT-6', when: '곧', kind: '공식', desc: '', source: 'https://openai.com/a', seen: now - day },
    ] }));
    const ask = async () => JSON.stringify([{ company: 'Google', name: 'Gemini 5', when: '12월 중', desc: '', source: 'https://blog.google/a' }]);
    const r = await getUpcoming({ released: [{ name: 'GPT-6' }], today: 'x', save: false, ask, now });
    assert.deepEqual(r.items.map((x) => x.name), ['Gemini 5', 'Grok 5']);
  } finally {
    if (had) fs.writeFileSync(file, had); else fs.rmSync(file, { force: true });
  }
});

test('cleanUpcoming: 다른 회사는 rival 근거가 있어야 하고, 큰 소식은 최근 3일·믿을 만한 주소만', () => {
  const out = cleanUpcoming(JSON.stringify({
    upcoming: [
      { company: 'xAI', name: 'Grok 6', when: '1월', desc: '', rival: 'GPT-6.3급 점수를 발표', source: 'https://x.ai/news/grok-6' },
      { company: 'Meta', name: 'Llama 7', when: '1월', desc: '', source: 'https://ai.meta.com/blog/a' },
    ],
    news: [
      { company: 'DeepSeek', date: '2026-12-13', title: 'DeepSeek V5 공개', short: 'DeepSeek V5 공개', source: 'https://www.reuters.com/a' },
      { company: 'xAI', date: '2026-12-01', title: '오래된 소식', short: '오래됨', source: 'https://x.ai/b' },
      { company: 'Mistral', date: '2026-12-14', title: '작은 사이트', short: 'x', source: 'https://blog.example.com/c' },
      { company: 'OpenAI', date: '2026-12-14', title: '3사는 여기서 받지 않음', short: 'x', source: 'https://openai.com/d' },
    ],
  }), [], { today: '2026-12-14' });
  assert.deepEqual(out.items.map((u) => u.name), ['Grok 6']);
  assert.equal(out.items[0].rival, 'GPT-6.3급 점수를 발표');
  assert.deepEqual(out.news.map((n) => [n.source, n.title, n.minor, n.major]), [['DeepSeek', 'DeepSeek V5 공개', true, true]]);
});

test('keepMajor: 3사 소식은 두고, 다른 회사 소식은 major 일 때만 남긴다', async () => {
  const { keepMajor, attachNews } = await import('../src/summarize.js');
  const news = [{ source: 'OpenAI', title: 'a', summary: '' }, { source: 'Mistral', title: 'b', summary: '', minor: true }, { source: 'Mistral', title: 'c', summary: '', minor: true }];
  const got = keepMajor(attachNews(news, JSON.stringify([{ ko: '가', short: '가' }, { ko: '나', short: '나', major: false }, { ko: '다', short: '다', major: true }])));
  assert.deepEqual(got.map((n) => n.title), ['a', 'c']);
  // AI가 답하지 못하면 다른 회사 소식은 싣지 않는다
  assert.deepEqual(keepMajor(news).map((n) => n.title), ['a']);
});

test('parseAnthropic: 뉴스 페이지에서 날짜·주소·제목·요약을 꺼낸다', async () => {
  const { parseAnthropic } = await import('../src/sources/news.js');
  const html = '<p><a href="/news/announcements">Announcements</a></p><time>Dec 5, 2026</time></header><a class="x" href="/news/joint-statement"><h3 class="h">Joint statement on cryptography</h3><p class="b">We&#x27;re publishing a statement.</p></a>';
  const got = parseAnthropic(html);
  assert.equal(got.length, 1);
  assert.equal(got[0].link, 'https://www.anthropic.com/news/joint-statement');
  assert.equal(got[0].title, 'Joint statement on cryptography');
  assert.equal(got[0].summary, "We're publishing a statement.");
  assert.equal(got[0].date.toISOString().slice(0, 10), '2026-12-05');
});
