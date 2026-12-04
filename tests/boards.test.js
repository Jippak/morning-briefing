import test from 'node:test';
import assert from 'node:assert/strict';
import { wanted, plain, parseGumiList, parseGbList, boardDeadline, boardTarget } from '../src/sources/boards.js';

test('wanted: 사람이 신청하는 공고만', () => {
  assert.equal(wanted('2027년 상반기「구미영스퀘어」공유오피스 입주자 모집'), true);
  assert.equal(wanted('청년 월세 지원사업 신청 안내'), true);
  assert.equal(wanted('폐기물관리법 위반 과태료 부과 공시송달 공고'), false);
  assert.equal(wanted('제안서 평가위원회 평가위원(후보자) 모집 공고'), false);
  assert.equal(wanted('종합건설사업자 행정처분 공고'), false);
  assert.equal(wanted('도시관리계획 결정(변경) 고시'), false);
});

test('plain: 태그와 특수 글자를 걷어낸다', () => {
  assert.equal(plain('<b>가&amp;나</b>&nbsp;다 <script>x()</script>'), '가&나 다');
});

test('parseGumiList', () => {
  const html = `<tbody> <tr> <td class="list_num">20534</td> <td class="list_notice_num">구미시 공고 <br/> 제2026-3369호</td> <td class="taL list_tit"> <a href="#" data-action="/portal/saeol/gosi/view.do?notAncmtMgtNo=75116&mid=0401040000" onclick="req.post(this); return false;"> 공유오피스 입주자 모집 <img alt="새글" src="x.gif"/> </a> </td> <td class="list_file"></td> <td class="list_dept">인구청년과</td> <td class="list_date">2026-12-04</td> </tr></tbody>`;
  const rows = parseGumiList(html);
  assert.equal(rows.length, 1);
  assert.deepEqual({ ...rows[0], link: undefined }, { id: 'gumi-75116', title: '공유오피스 입주자 모집', dept: '인구청년과', date: '2026-12-04', link: undefined });
  assert.match(rows[0].link, /view\.do\?notAncmtMgtNo=75116/);
});

test('parseGbList', () => {
  const html = `<tbody> <tr > <td class="pointer" onclick="boardList.view('1657791');"> 1465 </td> <td class="pointer"> <a href="javascript:;" class="board_title" onclick="boardList.view('1657791');"> <p class="except"> 청년 창업 지원사업 참여자 모집 <span class="new_label">NEW</span> </p> </a> </td> <td class="pointer cell_dept" onclick="boardList.view('1657791');"><span> 청년정책과 </span></td> <td class="pointer" onclick="boardList.view('1657791');"> 5 </td> <td class="pointer" onclick="boardList.view('1657791');"> 2026-12-04 </td> </tr></tbody>`;
  const rows = parseGbList(html);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'gb-1657791');
  assert.equal(rows[0].title, '청년 창업 지원사업 참여자 모집');
  assert.equal(rows[0].dept, '청년정책과');
  assert.equal(rows[0].date, '2026-12-04');
  assert.match(rows[0].link, /boardNo=1657791/);
});

test('boardDeadline: 기간의 끝 날짜', () => {
  const body = '1. 공고기간 : 2026. 12. 4.(금) ~ 12. 18.(금) 2. 접수기간 : 2026. 12. 16.(수) ~ 12. 18.(금) 18:00까지 3. 모집대상 : 19세~39세 이하 청년';
  assert.equal(boardDeadline(body, '2026-12-04'), '2026.12.18');
  assert.equal(boardDeadline('신청기간: 2026. 12. 20. ~ 2027. 1. 10.', '2026-12-04'), '2027.01.10');
  assert.equal(boardDeadline('모집기간 : 12. 20.(일) ~ 1. 10.(일)', '2026-12-04'), '2027.01.10');
  assert.equal(boardDeadline('신청 기간 : 2026 년 12 월 5 일 ~ 12 월 19 일', '2026-12-04'), '2026.12.19');
  assert.equal(boardDeadline('기간 이야기가 없는 글', '2026-12-04'), '');
});

test('boardTarget: 대상 줄', () => {
  const body = '2. 접수기간 : 2026. 12. 16. ~ 12. 18. 3. 모집대상 : 19세~39세 이하 청년 예비창업자 4. 모집규모 : 3실';
  assert.equal(boardTarget(body), '19세~39세 이하 청년 예비창업자');
  assert.equal(boardTarget('대상 이야기가 없는 글'), '');
});
