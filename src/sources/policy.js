// 지원 정책: 정부 데이터 창구(보조금24 공공서비스 정보) + 지역 게시판.
// 키(DATA_GO_KR_KEY)가 없으면 [예시] 가짜 자료로 돈다. 가짜 자료는 제목에 [예시]가 붙는다.
import { fetchJson, kstNow, daysBetween } from '../util.js';
import { getBoardPosts } from './boards.js';

// "2026.12.31", "2026-12-31", "~ 12. 31." 같은 글에서 마감일을 찾는다. 못 찾으면 null(상시 등).
export function parseDeadline(text, today) {
  if (!text) return null;
  const all = [...String(text).matchAll(/(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/g)];
  if (!all.length) return null;
  const [, y, m, d] = all[all.length - 1];
  const date = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  return isNaN(Date.parse(date)) ? null : date;
}

function matchesProfile(p, profile) {
  // 시·도·군·구가 낸 정책이 아니면 전국 정책으로 본다 (고용노동부, 국토교통부 등)
  const isLocal = /(특별시|광역시|특별자치|도$|시$|군$|구$)/.test(p.agency.trim());
  // 도 단위(경상북도)는 도청이 낸 정책만, 시 단위(구미시)는 그 시가 낸 정책만. 같은 도의 다른 시·군(김천시 등)은 뺀다
  const a = p.agency.trim();
  const regionOk = profile.regions.some((r) =>
    r === '전국' ? !isLocal
    : /도$/.test(r) ? a.startsWith(r) && !/\S+(시|군)$/.test(a.slice(r.length).trim())
    : a.includes(r.replace(/(시|군)$/, ''))
  );
  const words = [...profile.status, ...profile.interests];
  const targetOk = words.some((w) => (p.target + p.title + p.summary).includes(w));
  return regionOk && targetOk;
}

async function fromGov24() {
  const key = process.env.DATA_GO_KR_KEY;
  // 공공데이터포털 "행정안전부_대한민국 공공서비스(혜택) 정보" /gov24/v3/serviceList (2026-12-03 문서 확인)
  // 전체가 1만 건 가까이라 1,000건씩 끝까지 받는다(하루 약 10번 호출, 개발 계정 한도 1만 번).
  const rows = [];
  for (let page = 1; page <= 30; page++) {
    const url = `https://api.odcloud.kr/api/gov24/v3/serviceList?page=${page}&perPage=1000&returnType=JSON&serviceKey=${encodeURIComponent(key)}`;
    const d = await fetchJson(url, { timeout: 60000 });
    const got = d.data || [];
    rows.push(...got);
    if (!got.length || rows.length >= (d.totalCount || d.matchCount || 0)) break;
  }
  return rows
    .filter((r) => !r['사용자구분'] || /개인|가구/.test(r['사용자구분'])) // 법인·소상공인 전용은 뺀다
    .map((r) => ({
      id: 'gov24-' + r['서비스ID'],
      title: r['서비스명'],
      agency: r['소관기관명'] || '',
      region: r['소관기관명'] || '',
      target: r['지원대상'] || '',
      criteria: r['선정기준'] || '',
      summary: r['서비스목적요약'] || r['지원내용'] || '',
      field: r['서비스분야'] || '',
      deadlineText: r['신청기한'] || '',
      link: r['상세조회URL'] || 'https://www.gov.kr',
      source: '보조금24',
      needCheck: false,
    }));
}

function demoPolicies(today) {
  const plus = (n) => new Date(Date.parse(today) + n * 86400000).toISOString().slice(0, 10).replace(/-/g, '.');
  return [
    { id: 'demo-1', title: '[예시] 구미시 청년 월세 지원', agency: '구미시', region: '구미시', target: '19~34세 청년 1인 가구', summary: '월세 일부를 최대 12개월 지원', deadlineText: `~ ${plus(3)}`, link: 'https://www.gumi.go.kr', source: '[예시] 구미시 게시판', needCheck: true },
    { id: 'demo-2', title: '[예시] 경상북도 청년 구직 활동비', agency: '경상북도', region: '경상북도', target: '미취업 청년, 구직자', summary: '구직 활동에 드는 비용 지원', deadlineText: `${plus(20)}까지`, link: 'https://www.gb.go.kr', source: '[예시] 정부 데이터 창구', needCheck: false },
    { id: 'demo-3', title: '[예시] 국민내일배움카드 (교육생 훈련비)', agency: '고용노동부', region: '전국', scope: '전국', target: '구직자, 교육생', summary: '직업 훈련비 지원', deadlineText: '상시 신청', link: 'https://www.work24.go.kr', source: '[예시] 정부 데이터 창구', needCheck: false },
    { id: 'demo-4', title: '[예시] 마감 지난 지원 사업 (걸러져야 함)', agency: '구미시', region: '구미시', target: '청년', summary: '이 줄은 마감이 지나 브리핑에 나오면 안 됨', deadlineText: `~ ${plus(-2)}`, link: 'https://www.gumi.go.kr', source: '[예시] 구미시 게시판', needCheck: true },
    { id: 'demo-5', title: '[예시] 서울시 청년 지원 (지역이 달라 걸러져야 함)', agency: '서울특별시', region: '서울', target: '청년', summary: '지역 조건이 안 맞음', deadlineText: `~ ${plus(10)}`, link: 'https://www.seoul.go.kr', source: '[예시]', needCheck: false },
  ];
}

// 돌려주는 값: 오늘 기준 아직 신청 가능하고 내 조건에 맞는 정책 목록 (마감 지난 것 제외)
export async function getPolicies(profile, { demo = false } = {}) {
  const today = kstNow().date;
  const useDemo = demo || !process.env.DATA_GO_KR_KEY;
  const raw = useDemo ? demoPolicies(today) : await fromGov24();
  // 구미시청·경상북도청 고시공고 게시판 (2026-12-04). 게시판이 막혀도 보조금24 자료는 그대로 쓴다.
  let boardProblems = [];
  if (!useDemo) {
    try {
      const b = await getBoardPosts(profile, today);
      raw.push(...b.items);
      boardProblems = b.problems;
    } catch (e) {
      boardProblems = ['지역 게시판: ' + e.message];
    }
  }
  return {
    isDemo: useDemo,
    problems: boardProblems,
    items: raw
      .map((p) => {
        const deadline = parseDeadline(p.deadlineText, today);
        return { ...p, deadline, dLeft: deadline ? daysBetween(today, deadline) : null };
      })
      .filter((p) => p.dLeft === null || p.dLeft >= 0) // 마감 지난 공고는 뺀다
      // 게시판 글은 제목으로 이미 골랐고 본문이 짧아, 낱말 검색 없이 AI 판정으로 넘긴다
      .filter((p) => p.fromBoard || matchesProfile(p, profile)),
  };
}
