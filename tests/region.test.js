import test from 'node:test';
import assert from 'node:assert/strict';
import { regionOk } from '../src/sources/policy.js';

const me = { regions: ['전국', '경상북도', '구미시'] };
const ok = (agency, agencyType) => regionOk({ agency, agencyType }, me);

test('regionOk: 중앙 부처와 전국 공공기관은 넣는다', () => {
  assert.equal(ok('고용노동부', '중앙행정기관'), true);
  assert.equal(ok('인천국제공항공사', '공공기관'), true);
  assert.equal(ok('서울올림픽기념국민체육진흥공단', '공공기관'), true);
});

test('regionOk: 다른 지역의 공단·재단·교육청은 뺀다', () => {
  for (const a of ['고양도시관리공사', '보령시시설관리공단', '제주에너지공사', '영천시시설관리공단']) assert.equal(ok(a, '지방공기업'), false, a);
  for (const a of ['재단법인양천문화재단', '재단법인안산인재육성재단', '경상북도포항의료원', '성주군별고을장학회']) assert.equal(ok(a, '지방출자_출연기관'), false, a);
  assert.equal(ok('경기도교육청', '교육청'), false);
});

test('regionOk: 경북·구미 기관은 넣는다', () => {
  assert.equal(ok('경상북도문화관광공사', '지방공기업'), true);
  assert.equal(ok('재단법인경상북도인재평생교육재단', '지방출자_출연기관'), true);
  assert.equal(ok('경상북도교육청', '교육청'), true);
  assert.equal(ok('구미시설공단', '지방공기업'), true);
  assert.equal(ok('경상북도', '광역시도'), true);
  assert.equal(ok('경상북도 구미시', '시군구'), true);
});

test('regionOk: 다른 시·도와 같은 도의 다른 시·군은 뺀다', () => {
  assert.equal(ok('경상북도 김천시', '시군구'), false);
  assert.equal(ok('서울특별시 종로구', '시군구'), false);
  assert.equal(ok('경상남도', '광역시도'), false);
});

test('regionOk: 유형을 모르면 이름으로 짐작한다', () => {
  assert.equal(ok('고용노동부', ''), true);
  assert.equal(ok('구미시', ''), true);
  assert.equal(ok('서울특별시', ''), false);
});
