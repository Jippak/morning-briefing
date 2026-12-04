import test from 'node:test';
import assert from 'node:assert/strict';
import { setModelLine, currentModel } from '../scripts/set-model.js';

test('setModelLine: 있는 줄은 바꾸고, 없으면 끝에 붙인다', () => {
  assert.equal(setModelLine('A=1\nCLAUDE_MODEL=sonnet\nB=2\n', 'opus'), 'A=1\nCLAUDE_MODEL=opus\nB=2\n');
  assert.equal(setModelLine('A=1\n', 'haiku'), 'A=1\nCLAUDE_MODEL=haiku\n');
  assert.equal(setModelLine('A=1\r\nCLAUDE_MODEL=\r\n', 'opus'), 'A=1\r\nCLAUDE_MODEL=opus\r\n');
});

test('currentModel: 비어 있으면 opus', () => {
  assert.equal(currentModel('CLAUDE_MODEL=haiku\n'), 'haiku');
  assert.equal(currentModel('A=1\n'), 'opus');
  assert.equal(currentModel('CLAUDE_MODEL=\nB=2\n'), 'opus');
});
