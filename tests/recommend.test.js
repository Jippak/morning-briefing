import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTaskPicks, tableText, getTaskPicks, rulePicks, TASKS } from '../src/recommend.js';
import { askSection, monthUsd, priceLevel } from '../src/ask-section.js';
import { readMeta } from '../src/summarize.js';

const models = [
  { company: 'Anthropic', name: 'Claude A', released: '2026-11-01', inputUsd: 3, outputUsd: 15 },
  { company: 'OpenAI', name: 'GPT B', released: '2026-10-01', inputUsd: 1, outputUsd: 8 },
  { company: 'Google', name: 'Gemini C', released: '2026-09-01', inputUsd: 0.5, outputUsd: 2 },
];
const names = models.map((m) => m.name);
const answer = (extra = {}) => JSON.stringify({ ...Object.fromEntries(TASKS.map((t) => [t.key, [{ name: 'Claude A', why: '글을 잘 써요' }, { name: '없는 모델', why: 'x' }, { name: 'Claude A', why: '또' }, { name: 'GPT B', why: '값이 싸요' }]])), ...extra });

test('parseTaskPicks: 표에 있는 이름만, 겹치면 한 번만, 일마다 채운다', () => {
  const got = parseTaskPicks('답: ' + answer(), names);
  assert.deepEqual(Object.keys(got), TASKS.filter((t) => !t.image).map((t) => t.key));
  assert.deepEqual(got.coding.map((p) => p.name), ['Claude A', 'GPT B']);
  // 그림 일은 그림 모델 표에 있는 이름만 받는다
  const withImage = parseTaskPicks(answer({ image: [{ name: 'Claude A', why: '글 모델이라 안 됨' }, { name: 'Banana X', why: '그림을 잘 그려요' }] }), names, ['Banana X']);
  assert.deepEqual(withImage.image.map((p) => p.name), ['Banana X']);
  assert.deepEqual(Object.keys(withImage), TASKS.map((t) => t.key));
  assert.equal(parseTaskPicks('모르겠어요', names), null);
  assert.equal(parseTaskPicks(answer({ daily: [{ name: '없는 모델', why: 'x' }] }), names), null);
});

test('tableText: 점수가 없으면 - 로 적는다', () => {
  const t = tableText(models, {});
  assert.equal(t.split('\n').length, 4);
  assert.ok(t.includes('Anthropic | Claude A | 2026-11-01 | 3 | 15 | - | - | - | -'));
});

test('readMeta: 토큰·시간·환산 금액을 꺼낸다', () => {
  const m = readMeta(JSON.stringify({ usage: { input_tokens: 2, cache_creation_input_tokens: 100, cache_read_input_tokens: 50, output_tokens: 7 }, total_cost_usd: 0.0123, duration_ms: 2100, modelUsage: { 'claude-opus-5-5': {} } }));
  assert.equal(m.input, 152);
  assert.equal(m.output, 7);
});

test('getTaskPicks: AI 답을 쓰고, 답이 엉터리면 점수 규칙으로 넘어간다', async () => {
  process.env.AI = 'claude';
  const ok = await getTaskPicks(models, {}, { save: false, ask: async () => ({ text: answer() }) });
  assert.equal(ok.by, 'ai');
  assert.equal(ok.picks.writing[0].name, 'Claude A');
  const scores = { 'claude a': { overall: 60 }, 'gpt b': { overall: 50 }, 'gemini c': { overall: 40 } };
  const bad = await getTaskPicks(models, scores, { save: false, ask: async () => ({ text: '음…' }) });
  assert.ok(bad === null || bad.by === 'rule');
});

test('rulePicks: 점수가 있는 모델이 셋보다 적으면 고르지 않는다', () => {
  assert.equal(rulePicks(models, {}), null);
});

test('askSection: 일 버튼과 답을 그리고, AI가 쓴 글은 그대로 풀지 않는다', () => {
  const picks = Object.fromEntries(TASKS.map((t) => [t.key, [{ name: 'Claude A', why: '<b>굵게</b> 잘해요' }, { name: 'GPT B', why: '값이 싸요' }]]));
  const html = askSection({ by: 'ai', picks }, { rate: 1400, models, logo: () => '' });
  assert.equal((html.match(/data-task="/g) || []).length, TASKS.length - 1);
  assert.equal((html.match(/data-panel="/g) || []).length, TASKS.length - 1);
  const img = { company: 'Google', name: 'Banana X', image: true, released: '2026-10-01', inputUsd: 1, outputUsd: 7 };
  const html2 = askSection({ by: 'ai', picks: { ...picks, image: [{ name: 'Banana X', why: '그림을 잘 그려요' }] } }, { rate: 1400, models: [...models, img], logo: () => '' });
  assert.equal((html2.match(/data-task="/g) || []).length, TASKS.length);
  assert.ok(html2.includes('그림을 만드는 모델'));
  assert.equal(TASKS[0].key, 'daily');
  assert.equal(TASKS.at(-1).key, 'coding');
  assert.ok(html.includes('&lt;b&gt;굵게'));
  assert.ok(!html.includes('<b>굵게'));
  assert.equal(askSection(null), '');
});

test('monthUsd, priceLevel: 한 달 어림값과 세 단계', () => {
  assert.equal(monthUsd({ inputUsd: 10, outputUsd: 20 }), 12);
  assert.equal(priceLevel(1), '값이 싼 편');
  assert.equal(priceLevel(5), '값은 보통');
  assert.equal(priceLevel(12), '값이 비싼 편');
});
