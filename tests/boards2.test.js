import test from 'node:test';
import assert from 'node:assert/strict';
import { wanted, plain, boardDeadline, tidyBody } from '../src/sources/boards.js';

test('wanted: 단체·사업자 대상과 이장·통장 모집은 뺀다', () => {
  const out = [
    '산동읍 이장 후보자 모집 공고(신당7리)',
    '초등돌봄 지원사업 운영기관 모집 공고',
    '민간위탁 수탁기관 모집 재공고',
    '보조사업자 모집 공고',
    '인권작품 공모전 수상작 공고',
    '담배소매인 폐업신고 수리 및 지정신청 공고',
    '천원의 아침밥 사업 참여 대학 모집',
  ];
  for (const t of out) assert.equal(wanted(t), false, t);
  assert.equal(wanted('기간제 근로자 채용 공고'), true);
  assert.equal(wanted('영구임대아파트 예비입주자 추가모집 공고'), true);
});

test('boardDeadline: "원서접수 :" 처럼 기간 낱말이 없는 줄', () => {
  const body = '2. 근무기간 : 2027. 1. 1.(금) ~ 2027. 6. 30.(수) 3. 원서접수 : 2026. 11. 30.(월) ~ 2026. 12. 11.(금) 4. 접수방법 : 방문, 우편';
  assert.equal(boardDeadline(body, '2026-11-30'), '2026.12.11');
  assert.equal(boardDeadline('4. 접수방법 : 방문, 우편 5. 세부내용 : 첨부파일 참조', '2026-11-30'), '');
});

test('plain·tidyBody: 띄어진 글과 앞머리 정리', () => {
  assert.equal(plain('2026 년 12 월 3 일 ( 금 ) 「 상생 」 모집합니다 .'), '2026년 12월 3일 (금) 「상생」 모집합니다.');
  assert.equal(
    tidyBody('경상북도 공고 제2026-2052호 『2027년 SNS 서포터즈』 모집 공고 경상북도의 정책을 알립니다.', '2027년 SNS 서포터즈 모집 공고'),
    '경상북도의 정책을 알립니다.'
  );
  assert.equal(tidyBody('그냥 본문입니다.', '제목'), '그냥 본문입니다.');
});
