import test from 'node:test';
import assert from 'node:assert/strict';
import { digest, ruleLines, parseLines } from '../scripts/refresh-live.js';
import { embed, blocks, esc } from '../src/slack.js';

const now = Date.parse('2026-12-06T03:00:00Z');
const m = (name, hoursAgo, out) => ({ name, company: 'OpenAI', released: '2026-12-05', created: now / 1000 - hoursAgo * 3600, inputUsd: 1, outputUsd: out });

test('digest: 최근 24시간·7일 개수와 가장 새 모델 3개', () => {
  const d = digest([m('A', 2, 10), m('B', 30, 0.4), m('C', 100, 0), m('D', 300, 5)], [{ title: 't', link: 'l', source: 's', date: '2026-12-05' }], now);
  assert.equal(d.count24h, 1);
  assert.equal(d.count7d, 3);
  assert.deepEqual(d.newest.map((x) => x.name), ['A', 'B', 'C']);
  const lines = ruleLines(d);
  assert.equal(lines.length, 3);
  assert.ok(lines[0].includes('1개'));
  assert.ok(lines[1].includes('$10.00'));
});

test('parseLines: 세 줄이 아니면 쓰지 않는다', () => {
  assert.deepEqual(parseLines('답 {"lines":["가","나","다"]}'), ['가', '나', '다']);
  assert.equal(parseLines('{"lines":["가"]}'), null);
  assert.equal(parseLines('모르겠어요'), null);
});

test('embed: 긴 글은 자르고 줄을 이어 붙인다', () => {
  const e = embed({ title: '제목', lines: ['가', '나'], fields: [{ name: 'n', value: '' }] });
  assert.deepEqual(e.lines, ['가', '나']);
  assert.ok(blocks(e)[0].elements[0].text.includes('*제목*'));
  assert.equal(blocks(e)[1].elements[0].text, '가\n나');
  assert.ok(blocks(e)[2].text.text.endsWith('-'));
  // 그림은 https 주소일 때만 붙는다
  const p = blocks(embed({ title: 't', fields: [{ name: 'a', value: 'b', image: 'https://example.com/a.png' }, { name: 'c', value: 'd', image: 'C:/x.png' }] }));
  assert.equal(p[1].accessory.image_url, 'https://example.com/a.png');
  assert.equal(p[2].type, 'divider'); // 항목 사이의 선은 어느 화면에서나 한 줄인 구분선 블록
  assert.equal(p[3].accessory, undefined);
  assert.equal(esc('<!here> & <@U1>'), '&lt;!here&gt; &amp; &lt;@U1&gt;');
});

test('소식 제목의 한국어 한 줄은 개수가 맞을 때만 쓴다', async () => {
  const { parseKo } = await import('../scripts/refresh-live.js');
  assert.deepEqual(parseKo('{"lines":["a","b","c"],"ko":["첫 소식","둘째  소식"]}', 2), ['첫 소식', '둘째 소식']);
  assert.equal(parseKo('{"lines":[],"ko":["하나"]}', 2), null);
  assert.equal(parseKo('엉뚱한 답', 2), null);
  assert.equal(parseKo('{"ko":[]}', 0), null);
});
