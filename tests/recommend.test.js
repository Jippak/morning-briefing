import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePicks, tableText, getRecommendations, ASK_MODELS, PURPOSES } from '../src/recommend.js';
import { askSection } from '../src/ask-section.js';
import { readMeta } from '../src/summarize.js';

const models = [
  { company: 'Anthropic', name: 'Claude A', inputUsd: 3, outputUsd: 15 },
  { company: 'OpenAI', name: 'GPT B', inputUsd: 1, outputUsd: 8 },
  { company: 'Google', name: 'Gemini C', inputUsd: 0.5, outputUsd: 2 },
];
const names = models.map((m) => m.name);

test('parsePicks: 표에 있는 이름만 3개까지, 겹치면 한 번만', () => {
  const raw = '답: {"picks":[{"name":"Claude A","reason":"코딩 점수가 높음"},{"name":"없는 모델","reason":"x"},{"name":"Claude A","reason":"또"},{"name":"GPT B","reason":"값이 쌈"}],"note":"코딩 점수 우선"}';
  const got = parsePicks(raw, names);
  assert.deepEqual(got.picks.map((p) => p.name), ['Claude A', 'GPT B']);
  assert.equal(got.note, '코딩 점수 우선');
  assert.equal(parsePicks('모르겠어요', names), null);
  assert.equal(parsePicks('{"picks":[{"name":"없는 모델","reason":"x"}]}', names), null);
});

test('tableText: 점수가 없으면 - 로 적는다', () => {
  const t = tableText(models, {});
  assert.equal(t.split('\n').length, 4);
  assert.ok(t.includes('Anthropic | Claude A | 3 | 15 | - | - | - | -'));
});

test('readMeta: 토큰·시간·환산 금액을 꺼낸다', () => {
  const m = readMeta(JSON.stringify({ usage: { input_tokens: 2, cache_creation_input_tokens: 100, cache_read_input_tokens: 50, output_tokens: 7 }, total_cost_usd: 0.0123, duration_ms: 2100, modelUsage: { 'claude-opus-5-5': {} } }));
  assert.deepEqual(m, { input: 152, output: 7, costUsd: 0.0123, ms: 2100, model: 'claude-opus-5-5' });
  assert.deepEqual(readMeta('깨진 글'), { input: 0, output: 0, costUsd: 0, ms: 0, model: '' });
});

test('getRecommendations: 모델 3개 × 용도 4개를 묻고 쓴 양을 함께 적는다', async () => {
  process.env.AI = 'claude';
  const asked = [];
  const ask = async (prompt, { model }) => {
    asked.push(model);
    return { text: '{"picks":[{"name":"GPT B","reason":"이유"}],"note":"기준"}', input: 100, output: 20, ms: 1500, costUsd: 0.01 };
  };
  const rec = await getRecommendations(models, {}, { save: false, ask });
  assert.equal(asked.length, ASK_MODELS.length * PURPOSES.length);
  assert.deepEqual(rec.haiku.cheap, { picks: [{ name: 'GPT B', reason: '이유' }], note: '기준', input: 100, output: 20, ms: 1500, costUsd: 0.01 });
});

test('askSection: 추천이 없으면 그리지 않고, AI가 쓴 글은 태그로 풀리지 않는다', () => {
  assert.equal(askSection(null), '');
  const rec = { opus: { coding: { picks: [{ name: 'GPT B', reason: '</script><b>x' }], note: 'n', input: 1, output: 1, ms: 1, costUsd: 0.001 } } };
  const html = askSection(rec, { rate: 1400, usage: { calls: 3, input: 10, output: 5, costUsd: 0.5 } });
  assert.ok(html.includes('data-m="opus"'));
  assert.equal(html.includes('data-m="haiku"'), false);
  assert.equal(html.split('</script>').length, 3); // 자료 하나, 스크립트 하나
  assert.ok(html.includes('3번 물었고'));
});
