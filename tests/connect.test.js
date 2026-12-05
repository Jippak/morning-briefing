import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, valid, setLine } from '../scripts/connect-setup.js';

const item = (k) => ITEMS.find((i) => i.key === k);

test('valid: 준비물 모양 확인', () => {
  assert.ok(valid(item('DISCORD_WEBHOOK_URL'), ' https://discord.com/api/webhooks/123456789012345678/abc_DEF-123\r\n'));
  assert.equal(valid(item('DISCORD_WEBHOOK_URL'), 'https://example.com/api/webhooks/1/abc'), null);
  assert.ok(valid(item('DISCORD_INVITE_URL'), 'https://discord.gg/AbCd123'));
  assert.ok(valid(item('DISCORD_CLIENT_ID'), '123456789012345678'));
  assert.equal(valid(item('DISCORD_CLIENT_ID'), 'abc'), null);
  assert.ok(valid(item('GH_DISPATCH_PAT'), 'github_pat_' + 'aB3_'.repeat(15)));
});

test('setLine: 있는 줄은 바꾸고 없으면 붙인다', () => {
  assert.equal(setLine('A=1\nK=old\n', 'K', 'new'), 'A=1\nK=new\n');
  assert.equal(setLine('A=1\r\n', 'K', 'v'), 'A=1\r\nK=v\r\n');
});
