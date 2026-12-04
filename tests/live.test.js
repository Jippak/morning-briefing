import test from 'node:test';
import assert from 'node:assert/strict';
import { seal, makeCode, cleanPat } from '../scripts/live-setup.js';

const b64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));
// 페이지의 스크립트와 같은 순서로 푼다 (브라우저의 WebCrypto 와 같은 기능)
async function open(box, pass) {
  const k0 = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(box.salt), iterations: box.iter, hash: 'SHA-256' }, k0, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(box.iv) }, k, b64(box.ct)));
}

test('seal: 브라우저 방식으로 풀리고, 암호가 틀리면 풀리지 않는다', async () => {
  const box = seal('github_pat_TESTTOKEN', 'ABCD-EFGH-JKLM', 1000);
  assert.equal(JSON.stringify(box).includes('TESTTOKEN'), false);
  assert.equal(await open(box, 'ABCD-EFGH-JKLM'), 'github_pat_TESTTOKEN');
  await assert.rejects(open(box, 'ABCD-EFGH-JKLN'));
});

test('makeCode·cleanPat', () => {
  assert.match(makeCode(), /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  const t = 'github_pat_' + 'aB3_'.repeat(20);
  assert.equal(cleanPat(' ' + t + '\r\n'), t);
  assert.equal(cleanPat('sk-ant-oat01-xxxx'), null);
});
