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
