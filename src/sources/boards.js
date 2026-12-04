// 지역 게시판: 구미시청·경상북도청 고시공고에서 "사람이 신청하는 공고"만 골라 정책 목록에 붙인다.
// 게시판 글은 정해진 칸이 없어 대상·마감을 글에서 어림으로 뽑는다. 그래서 모두 needCheck(원문 확인 필요)로 표시한다.
// 한 번 읽은 글은 data/boards.json 에 적어 두고 다시 읽지 않는다(기관 서버에 부담을 주지 않게).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, fetchText, daysBetween } from '../util.js';

const CACHE = path.join(ROOT, 'data', 'boards.json');
const WINDOW_DAYS = 14; // 목록은 최근 14일치까지만 본다
const MAX_PAGES = 8; // 게시판 하나에 목록 8쪽까지
const MAX_DETAIL = 20; // 하루에 새로 여는 본문은 게시판마다 20건까지
const KEEP_DAYS = 60; // 적어 둔 글은 60일 뒤 지운다
const NO_DEADLINE_DAYS = 30; // 마감일을 못 찾은 글은 올라온 지 30일까지만 보여 준다

// 사람이 신청하는 공고에 흔한 낱말 / 행정 절차 공고에 흔한 낱말
const WANT = /모집|지원\s*사업|신청|접수|참여자|참가자|입주자|수강생|교육생|장학|채용|일자리|청년|바우처|수당|공모/;
const SKIP = /공시송달|행정처분|과태료|과징금|입찰|낙찰|평가위원|평가\s*결과|결과\s*(공고|발표|안내)|합격자|선정\s*결과|입법예고|열람|도시관리계획|도시계획|지형도면|분묘|수용|보상|체납|압류|말소|직권|청문|용역|제안서|위원회|위원\s*(공개)?\s*모집|감정평가|결정\(|인가|허가|준공|사업시행|방치|견인|반송|주민등록|취소|이장|통장|후보자|운영\s*기관|수탁\s*기관|수행\s*기관|보조\s*사업자|사업자\s*모집|참여\s*(대학|기업|업체|기관)|민간위탁|수상작|담배|자문단|폐업/;

export const wanted = (title) => WANT.test(title) && !SKIP.test(title);

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'", middot: '·', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };
export function plain(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#?\w+);/g, (m, k) => ENT[k] ?? (k[0] === '#' ? String.fromCodePoint(Number(k.slice(1)) || 32) : ' '))
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,)」』·])/g, '$1') // 도청 글은 "2026 년 ( 금 )" 처럼 띄어져 온다
    .replace(/([(「『·])\s+/g, '$1')
    .replace(/(\d)\s+(년|월|일|호|명|세)(?![가-힣])/g, '$1$2')
    .trim();
}

// 본문 앞머리의 "경상북도 공고 제2026-1호" 와 제목 되풀이를 떼어 낸다
export function tidyBody(body, title) {
  let t = String(body || '').replace(/^[가-힣()\s]{0,30}공고\s*제\s*[\d\s-]+호\s*/, '');
  const bare = (x) => x.replace(/[\s「」『』()]/g, '');
  for (let n = Math.min(t.length, title.length + 20); n >= 8; n--) {
    if (bare(t.slice(0, n)) === bare(title)) { t = t.slice(n); break; }
  }
  return t.trim();
}

// ── 구미시청 ──
const GUMI = 'https://www.gumi.go.kr/portal/saeol/gosi';
export function parseGumiList(html) {
  const out = [];
  for (const [, row] of String(html).matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const no = row.match(/notAncmtMgtNo=(\d+)/)?.[1];
    const date = row.match(/list_date">\s*(\d{4}-\d{2}-\d{2})/)?.[1];
    const title = plain(row.match(/<a [^>]*data-action[^>]*>([\s\S]*?)<\/a>/)?.[1]);
    if (!no || !date || !title) continue;
    out.push({ id: 'gumi-' + no, title, dept: plain(row.match(/list_dept">([\s\S]*?)<\/td>/)?.[1]), date, link: `${GUMI}/view.do?notAncmtMgtNo=${no}&mid=0401040000` });
  }
  return out;
}
export function parseGumiBody(html) {
  const t = plain(String(html).slice(String(html).indexOf('<body')));
  return t.match(/담당 부서\s+[^()]{1,30}\([\d-]+\)\s*([\s\S]*?)\s*(첨부 파일|목록 페이지 만족도)/)?.[1]?.trim() || '';
}

// ── 경상북도청 ──
const GB = 'https://www.gb.go.kr/page/10109/67.do?pageDtlOrdrNo=1&boardMngNo=71&searchBoardMngNo=71';
export function parseGbList(html) {
  const out = [];
  for (const [, row] of String(html).matchAll(/<tr\s*>([\s\S]*?)<\/tr>/g)) {
    const no = row.match(/boardList\.view\('(\d+)'\)/)?.[1];
    const date = [...row.matchAll(/>\s*(\d{4}-\d{2}-\d{2})\s*</g)].pop()?.[1];
    const title = plain(String(row.match(/<p class="except">([\s\S]*?)<\/p>/)?.[1] || '').replace(/<span class="new_label">[\s\S]*?<\/span>/, ''));
    if (!no || !date || !title) continue;
    out.push({ id: 'gb-' + no, title, dept: plain(row.match(/cell_dept"[^>]*>([\s\S]*?)<\/td>/)?.[1]), date, link: `${GB}&importUrl=/board/view.do&boardNo=${no}` });
  }
  return out;
}
export function parseGbBody(html) {
  const t = plain(String(html).slice(String(html).indexOf('<body')));
  return t.match(/행정전화\s+[\d-]*\s*(?:첨부파일)?\s*([\s\S]*?)\s*목록 본 공공저작물/)?.[1]?.trim() || '';
}

const BOARDS = [
  { key: 'gumi', agency: '구미시', source: '구미시청 고시공고', match: /구미/, listUrl: (p) => `${GUMI}/list.do?seCode=01&mid=0401040000&page=${p}`, parseList: parseGumiList, parseBody: parseGumiBody },
  { key: 'gb', agency: '경상북도', source: '경상북도청 고시공고', match: /경상북도|경북/, listUrl: (p) => `${GB}&importUrl=/board/list.do&pageIndex=${p}`, parseList: parseGbList, parseBody: parseGbBody },
];

// 본문에서 접수·신청·모집 기간의 끝 날짜를 찾는다. "2026. 12. 16.(수) ~ 12. 18.(금)" 처럼 뒤쪽에 연도가 없으면 앞의 연도를 잇는다.
// 돌려주는 값: "2026.12.18" 같은 글, 못 찾으면 ''
export function boardDeadline(body, postDate) {
  const seg = String(body).match(/(?:접\s*수|신\s*청|모\s*집|공\s*모|응\s*모)\s*(?:(?:기\s*간|기\s*한|마\s*감)\s*[:：]?|[:：])\s*([\s\S]{0,90})/)?.[1];
  if (!seg) return '';
  const cutAt = seg.search(/\d\s*\.\s*[가-힣]{2,}\s*[:：]|※/); // 다음 항목("3. 모집대상 :")이 시작되면 거기서 끊는다
  const s = cutAt > 0 ? seg.slice(0, cutAt + 1) : seg;
  let year = Number(String(postDate).slice(0, 4));
  let last = null;
  for (const m of s.matchAll(/(?:(20\d{2})\s*[.\-/년]\s*)?(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*(?:[.일]|\(|~|$|\s)/g)) {
    if (m[1]) year = Number(m[1]);
    const mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
    let y = year;
    if (last && !m[1] && mo < last.mo) y = last.y + 1; // 12월 → 1월로 넘어가는 기간
    last = { y, mo, d };
  }
  return last ? `${last.y}.${String(last.mo).padStart(2, '0')}.${String(last.d).padStart(2, '0')}` : '';
}

// 본문에서 "모집대상 : …" 같은 줄을 찾는다. 없으면 ''
export function boardTarget(body) {
  const m = String(body).match(/(?:모\s*집|지\s*원|신\s*청|참\s*가|참\s*여|응\s*모)\s*(?:대\s*상|자\s*격)\s*[:：]\s*([\s\S]{0,160})/);
  if (!m) return '';
  const cutAt = m[1].search(/\s\d{1,2}\s*\.\s*[가-힣]/);
  return (cutAt > 0 ? m[1].slice(0, cutAt) : m[1]).trim();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// profile.regions 에 있는 지역의 게시판만 읽는다. 돌려주는 값: { items, problems }
export async function getBoardPosts(profile, today, { save = true, fetcher = fetchText } = {}) {
  const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
  const problems = [];
  for (const b of BOARDS) {
    if (!profile.regions.some((r) => b.match.test(r))) continue;
    try {
      let opened = 0;
      pages: for (let page = 1; page <= MAX_PAGES; page++) {
        const rows = b.parseList(await fetcher(b.listUrl(page), { timeout: 30000 }));
        if (!rows.length) {
          if (page === 1) throw new Error('목록을 읽지 못했어요(게시판 모양이 바뀐 것 같아요)');
          break;
        }
        for (const r of rows) {
          if (daysBetween(r.date, today) > WINDOW_DAYS) break pages;
          if (cache[r.id]) continue;
          if (!wanted(r.title)) { cache[r.id] = { skip: 1, date: r.date }; continue; }
          if (opened >= MAX_DETAIL) continue; // 남은 것은 다음 날 연다
          opened++;
          await sleep(300);
          const body = b.parseBody(await fetcher(r.link, { timeout: 30000 }));
          cache[r.id] = { board: b.key, title: r.title, dept: r.dept, date: r.date, link: r.link, body: tidyBody(body, r.title).slice(0, 1500) };
        }
        await sleep(300);
      }
    } catch (e) {
      problems.push(`${b.source}: ${e.message}`);
    }
  }
  for (const [id, c] of Object.entries(cache)) if (daysBetween(c.date, today) > KEEP_DAYS) delete cache[id];
  if (save) {
    fs.mkdirSync(path.dirname(CACHE), { recursive: true });
    fs.writeFileSync(CACHE, JSON.stringify(cache));
  }
  const items = [];
  for (const [id, c] of Object.entries(cache)) {
    if (c.skip || !wanted(c.title)) continue;
    const b = BOARDS.find((x) => x.key === c.board);
    if (!b || !profile.regions.some((r) => b.match.test(r))) continue;
    const deadlineText = boardDeadline(c.body, c.date);
    if (!deadlineText && daysBetween(c.date, today) > NO_DEADLINE_DAYS) continue;
    const target = boardTarget(c.body);
    items.push({
      id,
      title: c.title,
      agency: b.agency,
      region: b.agency,
      target: target || c.body.slice(0, 350),
      targetText: target || '공고문에서 확인해 주세요',
      criteria: target ? c.body.slice(0, 250) : '',
      summary: c.body ? c.body.slice(0, 110) + (c.body.length > 110 ? '…' : '') : `${c.dept} 공고 (${c.date} 게시)`,
      field: '',
      deadlineText,
      link: c.link,
      source: b.source,
      needCheck: true,
      fromBoard: true,
    });
  }
  return { items, problems };
}
