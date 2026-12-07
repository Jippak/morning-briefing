import test from 'node:test';
import assert from 'node:assert/strict';
import { condOf, regionOf, packFinder, PERSON, HOME } from '../src/finder.js';

test('조건표 한 줄을 숫자 묶음으로 바꾼다', () => {
  const c = condOf({ JA0101: 'Y', JA0102: 'Y', JA0110: 19, JA0111: 34, JA0201: 'Y', JA0202: 'Y', JA0327: 'Y', JA0404: 'Y', JA0412: 'Y' });
  assert.deepEqual(c.slice(0, 4), [19, 34, 3, 3]);
  assert.equal(c[4], 1 << PERSON.findIndex((p) => p[0] === 'JA0327'));
  assert.equal(c[5], 0);
  assert.equal(c[6], (1 << HOME.findIndex((p) => p[0] === 'JA0404')) | (1 << HOME.findIndex((p) => p[0] === 'JA0412')));
});

test('나이 조건이 비었으면 제한 없음으로 본다', () => {
  assert.deepEqual(condOf({ JA0110: null, JA0111: 0 }).slice(0, 2), [0, 999]);
});

test('기관 이름으로 지역을 정한다', () => {
  const known = { 경상북도: ['구미시', '김천시'], 강원특별자치도: ['동해시'] };
  assert.deepEqual(regionOf('고용노동부', '중앙행정기관', known), { sido: '', sgg: '' });
  assert.deepEqual(regionOf('경상북도 구미시', '시군구', known), { sido: '경상북도', sgg: '구미시' });
  assert.deepEqual(regionOf('경상북도', '광역시도', known), { sido: '경상북도', sgg: '' });
  assert.deepEqual(regionOf('동해시시설관리공단', '지방공기업', known), { sido: '강원특별자치도', sgg: '동해시' });
  assert.deepEqual(regionOf('경상북도교육청', '교육청', known), { sido: '경상북도', sgg: '' });
  assert.equal(regionOf('어느재단', '지방출자_출연기관', known), null);
});

test('법인 전용은 빼고 지역별로 나눠 담는다', () => {
  const row = (id, name, type, who) => ({ 서비스ID: id, 서비스명: 'x' + id, 소관기관명: name, 소관기관유형: type, 사용자구분: who, 지원유형: '현금||이용권', 서비스분야: '주거·자립', 상세조회URL: 'https://a/b?svcSeq=7&svcId=' + id });
  const list = [row('1', '국토교통부', '중앙행정기관', '개인'), row('2', '경상북도 구미시', '시군구', '개인||가구'), row('3', '경상북도 구미시', '시군구', '법인/시설/단체'), row('4', '경상북도', '광역시도', '가구')];
  const { meta, files } = packFinder(list, list.map((r) => ({ 서비스ID: r.서비스ID, JA0410: 'Y' })), '2026-12-07');
  assert.deepEqual(meta.sidos, ['경상북도']);
  assert.equal(files.nation.length, 1);
  assert.equal(files[0].length, 2);
  assert.deepEqual(meta.types, ['현금', '이용권']);
  assert.equal(files[0].find((r) => r[0] === '2')[6], 0);
  assert.equal(files[0].find((r) => r[0] === '4')[6], -1);
  assert.equal(files.nation[0][19], 7);
});

test('내 조건 파일의 finder 칸을 화면의 처음 값으로 바꾼다', async () => {
  const { finderDefaults } = await import('../src/finder.js');
  const meta = { sidos: ['경기도', '경상북도'], sggs: [['수원시'], ['구미시', '김천시']], person: ['구직자·미취업', '근로자·직장인'], home: ['1인 가구', '무주택'] };
  const d = finderDefaults({ birthYear: 1996, finder: { sido: '경상북도', sgg: '구미시', marry: 1, kids: 1, person: ['구직자·미취업'], home: ['1인 가구', '무주택', '없는 것'], size: 1, income: '100' } }, meta, 2026);
  assert.deepEqual(d, { sido: 1, sgg: 0, age: '30', marry: 1, kids: 1, person: 1, home: 3, size: 1, income: '100' });
  assert.equal(finderDefaults({ finder: { sido: '' } }, meta, 2026), null);
  assert.equal(finderDefaults({}, meta, 2026), null);
});
