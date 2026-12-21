// 지원금 찾기: 누구나 자기 조건을 고르면 바로 맞는 지원 정책이 걸러지는 페이지 (docs/find.html).
// 자료는 보조금24의 두 창구를 합친다.
//   serviceList        정책 이름·내용·기관·지원유형
//   supportConditions  정책마다 나이·성별·소득 구간·개인 특성·가구 특성 조건표(JA 코드)
// 조건표 코드의 뜻은 2026-12-07 실제 자료(10,898건)의 정책 이름으로 확인했다.
// 걸러 내는 일은 방문자 브라우저에서 한다. 고른 조건은 서버로 보내지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchJson, esc, clip } from './util.js';
import { ogTags, THEME_HEAD, THEME_BTN, THEME_FIX } from './theme.js';
import { messenger, accountMenu } from './messenger.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));

// 조건표 코드 → 화면에 보일 이름. 순서가 곧 비트 자리다(바꾸면 자료를 다시 만들어야 한다).
export const INCOME = ['JA0201', 'JA0202', 'JA0203', 'JA0204', 'JA0205']; // 0~50, 51~75, 76~100, 101~200, 200% 초과
export const PERSON = [
  ['JA0327', '구직자·미취업'], ['JA0326', '근로자·직장인'], ['JA0320', '대학생·대학원생'], ['JA0319', '고등학생'], ['JA0318', '중학생'], ['JA0317', '초등학생'],
  ['JA0328', '장애인'], ['JA0330', '질병·질환이 있음'], ['JA0329', '국가보훈대상자'], ['JA0301', '예비부부·난임'], ['JA0302', '임산부'], ['JA0303', '출산·입양'],
  ['JA0313', '농업인'], ['JA0314', '어업인'], ['JA0315', '축산업인'], ['JA0316', '임업인'],
];
export const PERSON_NONE = 'JA0322';
export const HOME = [
  ['JA0404', '1인 가구'], ['JA0412', '무주택'], ['JA0411', '다자녀 가구'], ['JA0403', '한부모·조손 가정'], ['JA0401', '다문화 가족'], ['JA0402', '북한이탈주민'], ['JA0413', '최근 전입'], ['JA0414', '3대 이상 함께 삶'],
];
export const HOME_NONE = 'JA0410';
// 2026년 기준 중위소득(월, 원). 보건복지부 고시. 해가 바뀌면 고친다.
export const MEDIAN = { year: 2026, won: [2564238, 4199292, 5359036, 6494738, 7556719, 8555952] };

const bits = (row, codes) => codes.reduce((m, c, i) => (row[c] === 'Y' ? m | (1 << i) : m), 0);

// 조건표 한 줄 → [나이 시작, 나이 끝, 성별, 소득, 개인, 개인 '해당 없음', 가구, 가구 '해당 없음']
export function condOf(row) {
  const n = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null);
  let lo = n(row.JA0110), hi = n(row.JA0111);
  if (hi === 0) hi = null;
  return [lo ?? 0, hi ?? 999, (row.JA0101 === 'Y' ? 1 : 0) | (row.JA0102 === 'Y' ? 2 : 0), bits(row, INCOME),
    bits(row, PERSON.map((p) => p[0])), row[PERSON_NONE] === 'Y' ? 1 : 0, bits(row, HOME.map((p) => p[0])), row[HOME_NONE] === 'Y' ? 1 : 0];
}

// 기관 이름과 유형으로 지역을 정한다. 돌려주는 값: { sido:'', sgg:'' }(전국) / { sido, sgg:'' }(시·도) / { sido, sgg }(시·군·구) / null(알 수 없음)
export function regionOf(agency, type, known) {
  const a = String(agency || '').trim();
  if (/중앙행정기관|공공기관/.test(type)) return { sido: '', sgg: '' };
  if (type === '시군구') {
    const i = a.indexOf(' ');
    return i > 0 ? { sido: a.slice(0, i), sgg: a.slice(i + 1).trim() } : null;
  }
  if (type === '광역시도') return { sido: a, sgg: '' };
  // 교육청·지방공기업·출연기관: 이름 안에서 아는 지역을 찾는다
  const sido = Object.keys(known).find((s) => a.startsWith(s)) || '';
  const hits = [];
  for (const s of sido ? [sido] : Object.keys(known)) for (const g of known[s]) if (g.length >= 3 && a.includes(g)) hits.push({ sido: s, sgg: g });
  if (hits.length === 1) return hits[0];
  if (sido) return { sido, sgg: '' };
  return null;
}

// 같은 날 정책 브리핑과 지원금 찾기가 같은 자료를 쓰므로 한 번 받은 것은 다시 받지 않는다
const fetched = new Map();
export function fetchAll(name) {
  if (!fetched.has(name)) fetched.set(name, fetchAllNow(name).catch((e) => { fetched.delete(name); throw e; }));
  return fetched.get(name);
}
async function fetchAllNow(name) {
  const key = process.env.DATA_GO_KR_KEY;
  const rows = [];
  let empty = 0;
  for (let page = 1; page <= 30; page++) {
    // 서버가 가끔 500을 낸다(2026-12-07). 잠깐 쉬고 두 번 더 해 본다
    let d = null;
    for (let tryNo = 0; ; tryNo++) {
      try { d = await fetchJson(`https://api.odcloud.kr/api/gov24/v3/${name}?page=${page}&perPage=1000&returnType=JSON&serviceKey=${encodeURIComponent(key)}`, { timeout: 60000 }); break; }
      catch (e) { if (tryNo >= 2) throw e; await new Promise((r) => setTimeout(r, 4000 * (tryNo + 1))); }
    }
    const got = d.data || [];
    // 2026-12-20 아침에 서버가 오류 없이 빈 목록을 줬다. 첫 쪽이 비면 30초 쉬고 두 번 더 받아 보고, 그래도 비면 실패로 본다
    if (page === 1 && !got.length) {
      if (++empty >= 3) throw new Error('정부24 자료가 비어 있어요(세 번 받아 봄)');
      await new Promise((r) => setTimeout(r, 30000));
      page = 0;
      continue;
    }
    rows.push(...got);
    if (!got.length || rows.length >= (d.totalCount || d.matchCount || 0)) break;
  }
  return rows;
}

const one = (s) => String(s || '').replace(/\s+/g, ' ').replace(/^[○\-ㆍ·\s]+/, '').trim();

// 받은 자료 두 묶음 → 지역별 파일 내용. (시험할 수 있게 받아 오는 일과 나눠 둔다)
// 내 조건 파일의 finder 칸 → 화면이 알아듣는 처음 값(번호와 비트). 이름이 자료에 없으면 그 칸은 비운다
export function finderDefaults(profile, meta, year) {
  const f = profile?.finder;
  if (!f || !f.sido) return null;
  const sido = meta.sidos.indexOf(f.sido);
  if (sido < 0) return null;
  const mask = (names, all) => (names || []).reduce((m, n) => (all.indexOf(n) >= 0 ? m | (1 << all.indexOf(n)) : m), 0);
  return {
    sido, sgg: meta.sggs[sido].indexOf(f.sgg), age: profile.birthYear ? String(year - profile.birthYear) : '', marry: Number(f.marry) || 0, kids: Number(f.kids) || 0,
    person: mask(f.person, meta.person), home: mask(f.home, meta.home), size: Number(f.size) || 1, income: String(f.income ?? ''),
  };
}

// 사업자·단체 조건(JA11~JA22)만 켜져 있고 개인·가구 특성은 하나도 없는 정책은 사람이 받는 지원이 아니라서 뺀다
// (예: 수산식품 가공설비 지원. 2026-12-07 실제 자료로 확인)
const BIZ = /^JA(11|12|21|22)/;
export const bizOnly = (r, c) => /법인|소상공인/.test(r['사용자구분'] || '') && Object.keys(c).some((k) => BIZ.test(k) && c[k] === 'Y')
  && !bits(c, PERSON.map((p) => p[0])) && !bits(c, HOME.map((p) => p[0]));

// 사이트 주인의 조건(profile.finder)에 조건표가 맞는 정책의 서비스ID. 규칙은 finder-client.js 의 matches 와 같다.
// 정책 브리핑이 이 정책들도 AI 판정에 넘겨서, 두 페이지가 같은 후보를 보게 한다.
const OWNER_TYPES = ['현금', '현금(감면)', '이용권', '현금(장학금)'];
const RE_MARRY = /결혼|신혼|혼인|예비부부|웨딩|난임/;
const RE_KIDS = /출산|임신|임산부|산모|육아|양육|보육|영유아|신생아|자녀|다자녀|어린이집|아동수당|출생|아이돌봄|입학/;
export function ownerMatchIds(list, conds, profile, date) {
  const { meta, files } = packFinder(list, conds, date);
  const S = finderDefaults(profile, meta, Number(date.slice(0, 4)));
  if (!S) return new Set();
  const types = meta.types.map((t, i) => (OWNER_TYPES.includes(t) ? i : -1)).filter((i) => i >= 0);
  const pct = S.income === '' || isNaN(Number(S.income)) ? null : Math.round(((Number(S.income) * 10000) / MEDIAN.won[Math.min(Math.max(S.size, 1), 6) - 1]) * 100);
  const band = pct === null ? -1 : pct <= 50 ? 0 : pct <= 75 ? 1 : pct <= 100 ? 2 : pct <= 200 ? 3 : 4;
  const preg = meta.fields.indexOf('임신·출산');
  const ok = (r) => {
    if (types.length && !r[8].some((t) => types.includes(t))) return false;
    if (S.age !== '' && (Number(S.age) < r[10] || Number(S.age) > r[11])) return false;
    if (band >= 0 && r[13] && !(r[13] & (1 << band))) return false;
    if ((r[14] || r[15]) && !r[15] && !(r[14] & S.person)) return false;
    if ((r[16] || r[17]) && !r[17] && !(r[16] & S.home)) return false;
    const text = r[1] + ' ' + r[2];
    if (S.marry === 1 && RE_MARRY.test(text)) return false;
    if (S.kids === 1 && (RE_KIDS.test(text) || (r[7] === preg && !RE_MARRY.test(text)))) return false;
    return true;
  };
  const rows = files.nation.concat((files[S.sido] || []).filter((r) => r[6] < 0 || S.sgg < 0 || r[6] === S.sgg));
  return new Set(rows.filter(ok).map((r) => r[0]));
}

export function packFinder(list, conds, date) {
  const condById = new Map(conds.map((c) => [c['서비스ID'], c]));
  const people = list.filter((r) => !r['사용자구분'] || /개인|가구/.test(r['사용자구분']));
  const known = {};
  for (const r of people) if (r['소관기관유형'] === '시군구') {
    const g = regionOf(r['소관기관명'], '시군구', {});
    if (g) (known[g.sido] ||= new Set()).add(g.sgg);
  }
  for (const r of people) if (r['소관기관유형'] === '광역시도') known[String(r['소관기관명']).trim()] ||= new Set();
  for (const s of Object.keys(known)) known[s] = [...known[s]].sort((a, b) => a.localeCompare(b, 'ko'));
  const sidos = Object.keys(known).sort((a, b) => a.localeCompare(b, 'ko'));
  const fields = [], types = [];
  const idx = (arr, v) => (arr.includes(v) ? arr.indexOf(v) : arr.push(v) - 1);
  const files = { nation: [] };
  sidos.forEach((_, i) => (files[i] = []));
  let skipped = 0;
  for (const r of people) {
    const c = condById.get(r['서비스ID']);
    const g = regionOf(r['소관기관명'], r['소관기관유형'] || '', known);
    if (!c || !g || (g.sido && !known[g.sido]) || bizOnly(r, c)) { skipped++; continue; }
    const url = String(r['상세조회URL'] || '');
    const seq = (url.match(/svcSeq=(\d+)/) || [])[1];
    const rec = [
      r['서비스ID'], one(r['서비스명']), clip(one(r['서비스목적요약']), 90), clip(one(r['지원대상']), 130), clip(one(r['지원내용']), 150), one(r['소관기관명']),
      g.sgg ? known[g.sido].indexOf(g.sgg) : -1, idx(fields, r['서비스분야'] || '기타'),
      String(r['지원유형'] || '기타').split('||').map((t) => idx(types, t.trim() || '기타')), clip(one(r['신청기한']), 60),
      ...condOf(c), Number(r['조회수']) || 0, seq ? Number(seq) : url,
    ];
    files[g.sido ? sidos.indexOf(g.sido) : 'nation'].push(rec);
  }
  const meta = {
    date, sidos, sggs: sidos.map((s) => known[s]), fields, types,
    person: PERSON.map((p) => p[1]), home: HOME.map((p) => p[1]), median: MEDIAN,
    counts: { nation: files.nation.length, sido: sidos.map((_, i) => files[i].length), total: people.length - skipped, skipped },
  };
  return { meta, files };
}

const CSS = `
@import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css");
:root{--bg:#F2F4F6;--card:#fff;--ink:#191F28;--sub:#4E5968;--mute:#8B95A1;--line:#E5E8EB;--blue:#3182F6;--blue-d:#1B64DA;--blue-l:#E8F3FF;--ok:#0A7B45;--ok-l:#E3F6EC;--chip:#F2F4F6;--nav-bg:rgba(255,255,255,.86);--shadow:0 1px 3px rgba(0,0,0,.04);color-scheme:light}
html[data-theme=dark]{--bg:#101013;--card:#1E1E24;--ink:#ECECEF;--sub:#B0B0B8;--mute:#80808A;--line:#2E2E36;--blue:#4593FC;--blue-d:#3182F6;--blue-l:rgba(69,147,252,.2);--ok:#4FD08B;--ok-l:rgba(79,208,139,.15);--chip:#2A2A32;--nav-bg:rgba(16,16,19,.86);--shadow:none;color-scheme:dark}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 "Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;word-break:keep-all;-webkit-font-smoothing:antialiased}
html.big body{font-size:20px}
a{color:inherit}
a:focus-visible,button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid var(--blue);outline-offset:2px;border-radius:10px}
.nav{position:sticky;top:0;z-index:20;height:56px;background:var(--nav-bg);-webkit-backdrop-filter:saturate(180%) blur(16px);backdrop-filter:saturate(180%) blur(16px);border-bottom:1px solid var(--line)}
.nav .in{max-width:1080px;margin:0 auto;height:100%;display:flex;align-items:center;justify-content:space-between;padding:0 20px;font-size:.9rem}
.nav b{font-size:1.05rem;font-weight:700}
.nav span{display:flex;gap:18px;align-items:center}
.nav a{text-decoration:none;color:var(--sub)}.nav a.on{color:var(--ink);font-weight:700}
.theme{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:none;color:var(--sub);font:inherit;font-size:.82rem;cursor:pointer;padding:5px 11px;border-radius:99px}
.wrap{max-width:1080px;margin:0 auto;padding:0 20px 80px}
.top{padding:34px 0 18px}
.top p{margin:0;color:var(--mute);font-size:.95rem;font-weight:600}
h1{font-size:clamp(1.7rem,4.4vw,2.3rem);line-height:1.3;letter-spacing:-.03em;margin:6px 0 8px;font-weight:700}
h1 em{font-style:normal;color:var(--blue)}
.top .lead{color:var(--sub);font-weight:400;font-size:1rem;max-width:44em}
.grid{display:grid;grid-template-columns:340px 1fr;gap:20px;align-items:start}
.form{background:var(--card);border-radius:22px;padding:8px 20px 18px;box-shadow:var(--shadow);position:sticky;top:72px;max-height:calc(100vh - 88px);overflow:auto}
fieldset{border:0;padding:14px 0;margin:0;border-bottom:1px solid var(--line)}
fieldset:last-of-type{border-bottom:0}
legend{font-weight:700;font-size:.95rem;padding:0;margin-bottom:8px}
legend small{font-weight:400;color:var(--mute);margin-left:6px}
.row{display:flex;gap:8px}
select,input[type=number],input[type=search]{width:100%;height:46px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font:inherit;font-size:.95rem;padding:0 12px;min-width:0}
label.f{display:block;font-size:.8rem;color:var(--mute);margin-bottom:4px}
.chips{display:flex;flex-wrap:wrap;gap:7px}
.chip{border:1px solid var(--line);background:var(--card);color:var(--sub);font:inherit;font-size:.88rem;padding:7px 13px;border-radius:99px;cursor:pointer;line-height:1.3}
.chip[aria-pressed=true]{background:var(--blue);border-color:var(--blue);color:#fff;font-weight:600}
.hint{margin:8px 0 0;font-size:.82rem;color:var(--sub);background:var(--chip);border-radius:10px;padding:8px 11px}
.reset{margin-top:14px;width:100%;height:44px;border:0;border-radius:12px;background:var(--chip);color:var(--sub);font:inherit;font-size:.9rem;cursor:pointer}
.head{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:4px 0 12px}
.head h2{margin:0;font-size:1.3rem;letter-spacing:-.02em}
.head h2 b{color:var(--blue);font-variant-numeric:tabular-nums}
.head .sub{color:var(--mute);font-size:.85rem}
.tools{display:flex;gap:8px;margin-bottom:14px}
.tools select{width:auto;flex:none}
.card{background:var(--card);border-radius:20px;padding:18px 20px;box-shadow:var(--shadow);margin-bottom:12px}
.card h3{margin:8px 0 4px;font-size:1.1rem;line-height:1.4;letter-spacing:-.01em}
.card p{margin:0;color:var(--sub);font-size:.93rem}
.card dl{margin:10px 0 0;display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:.88rem}
.card dt{color:var(--mute);white-space:nowrap}.card dd{margin:0;color:var(--sub)}
.tags{display:flex;flex-wrap:wrap;gap:6px}
.tag{font-size:.76rem;font-weight:600;padding:3px 9px;border-radius:7px;background:var(--chip);color:var(--sub)}
.tag.loc{background:var(--blue-l);color:var(--blue-d)}html[data-theme=dark] .tag.loc{color:var(--blue)}
.tag.fit{background:var(--ok-l);color:var(--ok)}
.tag.ai{background:var(--blue);color:#fff}
.card .why{margin-top:8px;font-size:.88rem;color:var(--sub);background:var(--chip);border-radius:10px;padding:8px 11px}
.card .why b{color:var(--ink);margin-right:6px}
.go{display:inline-flex;align-items:center;margin-top:12px;height:42px;padding:0 16px;border-radius:11px;background:var(--blue-l);color:var(--blue-d);font-weight:700;font-size:.9rem;text-decoration:none}
html[data-theme=dark] .go{color:var(--blue)}
.step{margin:14px 0 0;font-size:.8rem;font-weight:700;color:var(--blue)}
.cats{margin:0 0 16px}
.group{margin:22px 0 10px}.group:first-child{margin-top:0}
.group h3{margin:0;font-size:1.12rem;letter-spacing:-.02em}.group h3 b{color:var(--blue);font-variant-numeric:tabular-nums}
.group p{margin:2px 0 0;font-size:.86rem;color:var(--mute)}
.guide{background:var(--blue-l);color:var(--blue-d);border-radius:14px;padding:12px 16px;font-size:.9rem;margin-bottom:14px}
html[data-theme=dark] .guide{color:var(--blue)}
details.adv{border-top:1px solid var(--line);margin-top:4px}
details.adv summary{cursor:pointer;padding:14px 0;font-weight:700;font-size:.92rem;color:var(--sub)}
details.adv fieldset:first-of-type{padding-top:4px}
.more{margin-bottom:6px;width:100%;height:50px;border:0;border-radius:14px;background:var(--card);color:var(--ink);font:inherit;font-weight:700;cursor:pointer;box-shadow:var(--shadow)}
.more.fold{height:42px;background:none;box-shadow:none;color:var(--sub);font-weight:600}
.group{scroll-margin-top:76px}
.empty{background:var(--card);border-radius:20px;padding:34px 22px;text-align:center;color:var(--sub)}
footer{max-width:1080px;margin:0 auto;padding:0 20px 120px;color:var(--mute);font-size:.82rem;line-height:1.7}
@media (max-width:860px){.grid{grid-template-columns:1fr}.form{position:static;max-height:none}.nav .in{padding:0 14px}.nav b{font-size:.95rem}.nav span{gap:10px;font-size:.8rem}}
`;

export function renderFinder(meta, { docs }) {
  const client = fs.readFileSync(path.join(HERE, 'finder-client.js'), 'utf8');
  const html = `<!DOCTYPE html><html lang="ko" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>내 조건으로 지원금 찾기</title>${ogTags('내 조건으로 지원금 찾기', '사는 곳, 나이, 하는 일을 고르면 받을 수 있는 정부 지원금이 바로 나와요.')}${THEME_HEAD}<style>${CSS}</style></head><body>
<nav class="nav" aria-label="브리핑 메뉴"><div class="in"><b><a href="index.html" style="text-decoration:none">아침 브리핑</a></b><span><a href="now.html">AI 모델</a><a href="find.html" class="on">지원금 찾기</a>${accountMenu()}${THEME_BTN}</span></div></nav>
<div class="wrap">
<header class="top"><p>${esc(meta.date)} 기준 · 정부24 공공서비스 ${meta.counts.total.toLocaleString('ko-KR')}건</p>
<h1>내 조건을 고르면 <em>받을 수 있는 지원금</em>이 바로 나와요</h1>
<p class="lead">사는 곳, 나이, 결혼, 자녀, 하는 일 다섯 가지만 넣으면 맞는 지원을 세 묶음으로 나눠 보여 줘요. 고를 때마다 즉시 바뀌어요. 고른 조건은 이 기기에만 저장되고 어디로도 보내지 않아요.</p></header>
<div class="grid">
<form class="form" id="form" aria-label="내 조건" onsubmit="return false"></form>
<section aria-label="찾은 지원금">
<div class="head"><h2 id="count" aria-live="polite">불러오는 중…</h2><span class="sub" id="note"></span></div>
<div class="tools"><input type="search" id="q" placeholder="이름으로 더 좁히기 (예: 월세)" aria-label="이름으로 더 좁히기"><select id="sort" aria-label="정렬"><option value="fit">내 조건에 딱 맞는 순</option><option value="hot">많이 찾아본 순</option></select></div>
<div class="chips cats" id="cats" role="group" aria-label="분야별로 보기"></div>
<div id="list"></div>
</section></div></div>
<footer>자료는 행정안전부 "대한민국 공공서비스(혜택) 정보"(보조금24)이고, 정책마다 붙어 있는 나이·성별·소득 구간·개인 특성·가구 특성 조건표로 걸러요. 조건표는 기관이 입력한 값이라 실제 자격과 다를 수 있으니, 신청 전에 "자세히 보기"의 원문을 꼭 확인해 주세요. 결혼과 자녀는 조건표에 없어서 정책 이름과 요약의 낱말(결혼, 신혼, 출산, 육아 등)로 걸러요. 재산, 거주 기간처럼 조건표에 없는 기준은 걸러지지 않아요. 소득 구간은 ${meta.median.year}년 기준 중위소득으로 계산해요.</footer>
<script type="application/json" id="finder-meta">${JSON.stringify(meta).replace(/</g, '\\u003c')}</script>
<script>${THEME_FIX}</script><script>${client}</script>${messenger()}</body></html>`;
  fs.writeFileSync(path.join(docs, 'find.html'), html);
}

// 자료를 받아 docs/data/finder-*.json 과 docs/find.html 을 만든다. 돌려주는 값: 정책 수
// picks: 정책 브리핑에서 AI가 주인 조건에 맞다고 본 정책 { 서비스ID: [0 해당 | 1 확인 필요, 이유] }. 처음 화면(주인 조건 예시)은 이것만 보여 준다
export async function buildFinder({ docs, date, profile = null, picks = null, log = () => {} }) {
  if (!process.env.DATA_GO_KR_KEY) return 0;
  const [list, conds] = [await fetchAll('serviceList'), await fetchAll('supportConditions')];
  if (list.length < 1000 || conds.length < 1000) throw new Error(`지원금 찾기 자료가 너무 적어요 (${list.length}, ${conds.length})`);
  const { meta, files } = packFinder(list, conds, date);
  meta.defaults = finderDefaults(profile, meta, Number(date.slice(0, 4)));
  if (meta.defaults && picks && Object.keys(picks).length) meta.picks = picks;
  const dir = path.join(docs, 'data');
  fs.mkdirSync(dir, { recursive: true });
  for (const [k, rows] of Object.entries(files)) fs.writeFileSync(path.join(dir, `finder-${k}.json`), JSON.stringify(rows));
  renderFinder(meta, { docs });
  log(`지원금 찾기: ${meta.counts.total}건 (전국 ${meta.counts.nation}건, 시·도 ${meta.sidos.length}곳)`);
  return meta.counts.total;
}
