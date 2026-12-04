import test from 'node:test';
import assert from 'node:assert/strict';
import { readAnswer, blockReason, AiBlockedError, askLlm, aiOn, aiModel } from '../src/summarize.js';

const ok = (result) => ({ code: 0, out: JSON.stringify({ is_error: false, result }), err: '' });

test('readAnswer: 정상 답은 글자만 꺼낸다', () => {
  assert.equal(readAnswer(ok('  안녕  ')), '안녕');
  assert.equal(readAnswer(ok('')), null);
});

test('readAnswer: 로그인·한도 문제는 AiBlockedError, 그 밖은 보통 오류', () => {
  assert.throws(() => readAnswer({ code: 1, out: JSON.stringify({ is_error: true, result: 'Invalid API key · Please run /login' }), err: '' }), AiBlockedError);
  assert.throws(() => readAnswer({ code: 1, out: '', err: 'Claude usage limit reached' }), AiBlockedError);
  assert.throws(() => readAnswer({ code: 1, out: 'boom', err: '' }), (e) => !(e instanceof AiBlockedError));
});

test('blockReason: 쉬운 말로 이유를 알려 준다', () => {
  assert.match(blockReason('Please run /login'), /로그인/);
  assert.match(blockReason('usage limit reached'), /한도/);
  assert.equal(blockReason('something else'), null);
});

test('askLlm: 꺼져 있으면 묻지 않고, 켜져 있으면 답을 돌려준다', async () => {
  let calls = 0;
  const run = async () => { calls++; return ok('답'); };
  delete process.env.AI;
  assert.equal(aiOn(), false);
  assert.equal(await askLlm('q', { run }), null);
  assert.equal(calls, 0);
  process.env.AI = 'claude';
  delete process.env.CLAUDE_MODEL;
  assert.equal(aiModel(), 'opus');
  assert.equal(await askLlm('q', { run }), '답');
  assert.equal(calls, 1);
});

test('askLlm: 한 번 막히면 null 을 주고 그 뒤로는 다시 묻지 않는다', async () => {
  process.env.AI = 'claude';
  let calls = 0;
  const bad = async () => { calls++; return { code: 1, out: '', err: 'Please run /login' }; };
  assert.equal(await askLlm('q', { run: bad }), null);
  assert.equal(await askLlm('q', { run: bad }), null);
  assert.equal(calls, 1);
});
