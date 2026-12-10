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

// ── 소식 요약: 알림용 짧은 제목 ──
import { shortTitle, attachNews, SHORT_MAX } from '../src/summarize.js';

test('짧은 제목: 길면 낱말 사이에서 끊고 …를 붙인다', () => {
  assert.equal(shortTitle('GPT-5.5 출시'), 'GPT-5.5 출시');
  const long = shortTitle('구글 딥마인드가 새로운 추론 모델 제미나이 3.5 프로를 전 세계에 공개했다고 발표');
  assert.ok(long.length <= SHORT_MAX, long);
  assert.ok(long.endsWith('…'));
  assert.ok(!/\s…$/.test(long));
});

test('소식 요약 붙이기: 한 줄 요약과 짧은 제목을 함께 붙인다', () => {
  const news = [{ title: 'A' }, { title: 'B' }, { title: 'C' }];
  const got = attachNews(news, '```json\n[{"ko":"오픈AI가 새 추론 모델을 내놓았다","short":"오픈AI 새 추론 모델 공개"},"예전 모양의 한 줄 요약",{"ko":"","short":""}]\n```');
  assert.equal(got[0].ko, '오픈AI가 새 추론 모델을 내놓았다');
  assert.equal(got[0].short, '오픈AI 새 추론 모델 공개');
  assert.equal(got[1].ko, '예전 모양의 한 줄 요약');
  assert.equal(got[1].short, '예전 모양의 한 줄 요약');
  assert.deepEqual(got[2], { title: 'C' });
});

test('소식 요약 붙이기: AI가 길게 답해도 짧은 제목은 길이를 넘지 않고, 깨진 답이면 원래 소식 그대로', () => {
  const got = attachNews([{ title: 'A' }], JSON.stringify([{ ko: '요약', short: '아주 아주 길게 써 버린 알림 제목이라서 두 줄을 훌쩍 넘어가는 경우입니다' }]));
  assert.ok(got[0].short.length <= SHORT_MAX);
  const news = [{ title: 'A' }];
  assert.equal(attachNews(news, '죄송하지만 요약할 수 없어요'), news);
  assert.equal(attachNews(news, '{"ko":"배열이 아님"}'), news);
});

// ── 카카오톡 칸 너비에 맞추기 ──
import { tw, fit, KAKAO } from '../src/util.js';

test('너비 재기: 한글은 2, 영문·숫자·빈칸은 1', () => {
  assert.equal(tw('가나'), 4);
  assert.equal(tw('AI 4'), 4);
  assert.equal(tw('출력 $0.25'), 10);
});

test('너비 맞추기: 사용자 화면에서 잘렸던 글이 한도 안으로 들어온다', () => {
  for (const [text, max] of [
    ['가장 최근: Gemini 4 Neon Preview Experimental', KAKAO.desc],
    ['만 34세 이하 청년이면 누구나 신청할 수 있어요', KAKAO.desc],
    ['바로 받을 수 있어요: 청년 국가기술자격시험 응시료 지원 사업 안내', KAKAO.title],
    ['AI 모델 브리핑 · 2026년 12월 11일', KAKAO.header],
  ]) {
    const got = fit(text, max);
    assert.ok(tw(got) <= max, `${got} (${tw(got)} > ${max})`);
    assert.ok(got.endsWith('…'));
  }
  assert.equal(fit('조건만 확인하면 돼요', KAKAO.desc), '조건만 확인하면 돼요');
  assert.equal(fit('청년 국가기술자격시험 응시료 지원', KAKAO.title), '청년 국가기술자격시험 응시료 지원');
});
