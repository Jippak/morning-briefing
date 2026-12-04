import test from 'node:test';
import assert from 'node:assert/strict';
import { lock, unlock } from '../scripts/state.js';

test('lock·unlock: 잠갔다 풀면 그대로이고, 암호가 틀리면 못 푼다', () => {
  const files = { 'data/state.json': Buffer.from('{"lastSent":"2026-12-04"}'), 'profile.json': Buffer.from('{"birthYear":1996}') };
  const box = lock(files, 'pw');
  assert.equal(box.includes(Buffer.from('lastSent')), false);
  const back = unlock(box, 'pw');
  assert.equal(back['data/state.json'].toString(), '{"lastSent":"2026-12-04"}');
  assert.equal(back['profile.json'].toString(), '{"birthYear":1996}');
  assert.throws(() => unlock(box, 'wrong'), /암호/);
  assert.throws(() => unlock(Buffer.from('xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'), 'pw'), /모양/);
});

test('cleanToken: 줄바꿈이 섞여도 토큰을 알아보고, 다른 글자는 거른다', async () => {
  const { cleanToken } = await import('../scripts/set-claude-token.js');
  const t = 'sk-ant-oat01-' + 'Ab3_-'.repeat(20);
  assert.equal(cleanToken(t.slice(0, 40) + '\r\n  ' + t.slice(40) + '\n'), t);
  assert.equal(cleanToken('AB12-CD34'), null);
  assert.equal(cleanToken(''), null);
});
