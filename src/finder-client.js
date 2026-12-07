// 지원금 찾기 화면에서 도는 코드. find.html 안에 그대로 들어간다.
// 정책 한 줄: [0 id, 1 이름, 2 요약, 3 대상, 4 내용, 5 기관, 6 시군구 번호(-1=시·도 전체), 7 분야, 8 지원유형들, 9 신청기한,
//             10 나이 시작, 11 나이 끝, 12 성별, 13 소득, 14 개인 특성, 15 개인 '해당 없음', 16 가구 특성, 17 가구 '해당 없음', 18 조회수, 19 상세 주소]
// 화면 구성: 꼭 필요한 조건 다섯 가지(사는 곳, 나이, 결혼, 자녀, 하는 일)를 먼저 받고, 나머지는 '더 자세한 조건'에 접어 둔다.
// 결과는 세 묶음으로 나눈다: 내 조건을 콕 집은 지원 / 우리 지역 지원 / 누구나 신청할 수 있는 지원.
(function () {
  var M = JSON.parse(document.getElementById('finder-meta').textContent);
  var KEY = 'finder-conditions-v3', STEP = 5;
  var DEFAULT_TYPES = ['현금', '현금(감면)', '이용권', '현금(장학금)'];
  var TYPE_LABEL = { '현금': '현금 지원', '현금(감면)': '감면·할인', '이용권': '이용권(바우처)', '현금(장학금)': '장학금', '현금(융자)': '대출·융자', '현금(보험)': '보험', '현물': '물품', '기타(교육)': '교육', '기타(상담)': '상담', '서비스(의료)': '의료 서비스', '서비스(돌봄)': '돌봄 서비스', '서비스(일자리)': '일자리 서비스' };
  var JOBS = 3; // M.person 의 앞 세 가지(구직자, 근로자, 대학생)는 '하는 일'로 먼저 묻는다
  // 결혼·자녀는 정부 조건표에 없어서, 정책 이름과 요약의 낱말로 거른다
  var RE_MARRY = /결혼|신혼|혼인|예비부부|웨딩|난임/;
  var RE_KIDS = /출산|임신|임산부|산모|육아|양육|보육|영유아|신생아|자녀|다자녀|어린이집|아동수당|출생|아이돌봄|입학/;
  var S = { sido: -1, sgg: -1, age: '', marry: 0, kids: 0, gender: 0, size: 1, income: '', person: 0, home: 0, types: null, field: -1, q: '', sort: 'fit' };
  // 처음 온 사람에게는 사이트 주인의 조건을 채워서 보여 준다(빈 화면 대신 예시). 한 번이라도 고치거나 지우면 그 사람의 조건을 쓴다
  var saved = null, sample = false;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* 저장을 못 읽어도 그냥 쓴다 */ }
  if (saved) { for (var k in S) if (k in saved) S[k] = saved[k]; }
  else if (M.defaults) { for (var d in M.defaults) S[d] = M.defaults[d]; sample = true; }
  if (!Array.isArray(S.types)) S.types = M.types.map(function (t, i) { return DEFAULT_TYPES.indexOf(t) >= 0 ? i : -1; }).filter(function (i) { return i >= 0; });
  var SHOW = { fit: STEP, local: STEP, all: STEP };
  // 묶음마다 5건씩 보여 주고 '더 보기'로 5건씩 늘린다. '접기'는 처음 5건으로 되돌린다
  var cache = {}, rows = [], form = document.getElementById('form');
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    for (var a in attrs || {}) { if (a === 'text') n.textContent = attrs[a]; else n.setAttribute(a, attrs[a]); }
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function save() { if (sample) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 사생활 보호 창 등 */ } }

  // 소득 구간: 가구원 수와 월 소득(만 원)으로 기준 중위소득의 몇 %인지 계산한다. 비워 두면 소득으로는 거르지 않는다.
  function incomePct() {
    if (S.income === '' || isNaN(Number(S.income))) return null;
    return Math.round((Number(S.income) * 10000) / M.median.won[Math.min(Math.max(S.size, 1), 6) - 1] * 100);
  }
  function band(p) { return p <= 50 ? 0 : p <= 75 ? 1 : p <= 100 ? 2 : p <= 200 ? 3 : 4; }
  var BAND_TEXT = ['50% 이하', '51~75%', '76~100%', '101~200%', '200% 초과'];
  var FIELD_PREG = M.fields.indexOf('임신·출산');

  // 주인 조건 예시를 보는 동안에는 AI가 주인 조건과 하나씩 비교해 고른 정책만 보여 준다(지원 정책 페이지와 같은 결과).
  // 방문자가 조건을 하나라도 바꾸면 그때부터는 조건표로 거른다.
  function picked(r) { return sample && M.picks ? M.picks[r[0]] : null; }
  // 분야를 뺀 나머지 조건으로 거른다(분야별 건수를 세려고 분야는 따로 본다)
  function matches(r) {
    if (sample && M.picks) return Boolean(M.picks[r[0]]) && !(S.q && (r[1] + ' ' + r[2] + ' ' + r[5]).indexOf(S.q) < 0);
    if (S.types.length && !r[8].some(function (t) { return S.types.indexOf(t) >= 0; })) return false;
    if (S.age !== '' && (Number(S.age) < r[10] || Number(S.age) > r[11])) return false;
    if (S.gender && r[12] && !(r[12] & S.gender)) return false;
    var p = incomePct();
    if (p !== null && r[13] && !(r[13] & (1 << band(p)))) return false;
    // 개인 특성: 정책이 특정 대상만 받는데 내가 고른 것과 하나도 안 겹치면 뺀다. '해당 없음'이 켜진 정책은 누구나 대상이다.
    if ((r[14] || r[15]) && !r[15] && !(r[14] & S.person)) return false;
    if ((r[16] || r[17]) && !r[17] && !(r[16] & S.home)) return false;
    var text = r[1] + ' ' + r[2];
    if (S.marry === 1 && RE_MARRY.test(text)) return false;
    if (S.kids === 1 && (RE_KIDS.test(text) || (r[7] === FIELD_PREG && !RE_MARRY.test(text)))) return false;
    if (S.q && (text + ' ' + r[5]).indexOf(S.q) < 0) return false;
    return true;
  }
  var isFit = function (r) { return (!r[15] && (r[14] & S.person)) || (!r[17] && (r[16] & S.home)) || (S.age !== '' && r[11] - r[10] <= 30); };
  // 어느 묶음에 넣을지: 내 조건을 콕 집은 것이 먼저, 그다음 우리 지역, 나머지는 누구나
  function bucket(r) { return isFit(r) ? 'fit' : r._loc ? 'local' : 'all'; }
  function rank(r) { var p = picked(r); return p ? (p[0] === 0 ? 100 : 0) : 0; }
  function score(r) {
    var s = 0;
    if (!r[15] && (r[14] & S.person)) s += 30;
    if (!r[17] && (r[16] & S.home)) s += 30;
    if (S.age !== '' && r[11] - r[10] <= 30) s += 15;
    if (r._loc === 2) s += 14; else if (r._loc === 1) s += 9;
    if (incomePct() !== null && r[13] && r[13] !== 31) s += 8;
    return s + rank(r) + Math.min(r[18], 200000) / 200000 * 6;
  }
  function fitTags(r) {
    var t = [];
    M.person.forEach(function (name, i) { if (!r[15] && (r[14] & S.person & (1 << i))) t.push(name + ' 대상'); });
    M.home.forEach(function (name, i) { if (!r[17] && (r[16] & S.home & (1 << i))) t.push(name + ' 대상'); });
    if (r[10] > 0 || r[11] < 100) t.push('만 ' + (r[10] > 0 ? r[10] : 0) + (r[11] < 100 ? '~' + r[11] + '세' : '세 이상'));
    if (r[13] && r[13] !== 31) { var hi = 0; for (var i = 0; i < 5; i++) if (r[13] & (1 << i)) hi = i; if (hi < 4) t.push('중위소득 ' + BAND_TEXT[hi].replace(/^.*~/, '').replace(' 이하', '') + ' 이하'); }
    return t.slice(0, 4);
  }

  function card(r) {
    var url = typeof r[19] === 'number' ? 'https://plus.gov.kr/portal/benefitV2/benefitTotalSrvcList/benefitSrvcDtl?svcSeq=' + r[19] + '&bnefType=all&svcId=' + encodeURIComponent(r[0]) : (/^https?:/.test(r[19]) ? r[19] : 'https://www.gov.kr');
    var tags = el('div', { class: 'tags' }, [el('span', { class: 'tag loc', text: r._loc ? r[5] : '전국' }), el('span', { class: 'tag', text: M.fields[r[7]] })]
      .concat(r[8].slice(0, 1).map(function (t) { return el('span', { class: 'tag', text: TYPE_LABEL[M.types[t]] || M.types[t] }); }))
      .concat(picked(r) ? [el('span', { class: 'tag ai', text: picked(r)[0] === 0 ? 'AI 판단: 해당' : 'AI 판단: 확인 필요' })] : [])
      .concat(fitTags(r).map(function (t) { return el('span', { class: 'tag fit', text: t }); })));
    var dl = el('dl', {}, []);
    [['대상', r[3]], ['내용', r[4]], ['신청', r[9] || '원문에서 확인']].forEach(function (p) { if (p[1]) { dl.appendChild(el('dt', { text: p[0] })); dl.appendChild(el('dd', { text: p[1] })); } });
    var why = picked(r) && picked(r)[1] ? el('p', { class: 'why' }, [el('b', { text: 'AI 판단' }), document.createTextNode(picked(r)[1])]) : null;
    return el('article', { class: 'card' }, [tags, el('h3', { text: r[1] }), r[2] ? el('p', { text: r[2] }) : null, why, dl,
      el('a', { class: 'go', href: url, target: '_blank', rel: 'noopener', text: '자세히 보기 · 신청 방법' })]);
  }

  var GROUPS = [['fit', '내 조건을 콕 집은 지원', '나이, 하는 일, 가구 상황이 나와 맞는 사람만 받는 지원이에요.'], ['local', '우리 지역 지원', '사는 곳의 시·도, 시·군·구가 주는 지원이에요.'], ['all', '누구나 신청할 수 있는 지원', '전국 어디서나 조건이 넓은 지원이에요.']];
  function ready() { return S.sido >= 0 && S.age !== ''; }

  function render() {
    var list = $('list'), base = rows.filter(matches);
    // 분야별 건수와 분야 고르기
    var counts = M.fields.map(function () { return 0; });
    base.forEach(function (r) { counts[r[7]]++; });
    var cats = $('cats'); cats.textContent = '';
    var mk = function (i, name, n) {
      var b = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(S.field === i), text: name + ' ' + n.toLocaleString('ko-KR') });
      b.addEventListener('click', function () { S.field = i; SHOW = { fit: STEP, local: STEP, all: STEP }; save(); render(); });
      return b;
    };
    cats.appendChild(mk(-1, '전체', base.length));
    M.fields.forEach(function (name, i) { if (counts[i]) cats.appendChild(mk(i, name, counts[i])); });
    if (S.field >= 0 && !counts[S.field]) S.field = -1;
    var found = S.field < 0 ? base : base.filter(function (r) { return r[7] === S.field; });
    if (S.sort === 'hot') found.sort(function (a, b) { return b[18] - a[18]; });
    else { found.forEach(function (r) { r._s = score(r); }); found.sort(function (a, b) { return b._s - a._s || b[18] - a[18]; }); }

    $('count').textContent = '';
    $('count').appendChild(document.createTextNode('조건에 맞는 지원 '));
    $('count').appendChild(el('b', { text: found.length.toLocaleString('ko-KR') }));
    $('count').appendChild(document.createTextNode('건'));
    $('note').textContent = S.sido < 0 ? '전국 공통 정책만 보고 있어요' : '전국 + ' + M.sidos[S.sido] + (S.sgg >= 0 ? ' ' + M.sggs[S.sido][S.sgg] : '');
    list.textContent = '';
    if (sample) list.appendChild(el('div', { class: 'guide', text: '지금은 사이트 주인의 조건(' + M.sidos[S.sido] + (S.sgg >= 0 ? ' ' + M.sggs[S.sido][S.sgg] : '') + ', 만 ' + S.age + '세)으로 채워 둔 예시예요.' + (M.picks ? ' 정부 조건표로 먼저 거른 뒤, AI가 주인의 조건과 하나씩 비교해서 받을 수 있어 보이는 것만 남겼어요.' : '') + ' 왼쪽에서 내 조건으로 바꾸면 바로 다시 나눠 드려요.' }));
    if (!ready()) list.appendChild(el('div', { class: 'guide', text: '왼쪽의 "꼭 필요한 조건"에서 사는 곳과 나이를 넣으면 나에게 맞게 나눠 드려요. 지금은 넣은 조건만으로 거른 결과예요.' }));
    if (!found.length) list.appendChild(el('div', { class: 'empty', text: '지금 조건에 맞는 지원이 없어요. 지원 종류를 더 고르거나 조건을 조금 풀어 보세요.' }));
    GROUPS.forEach(function (g) {
      var items = found.filter(function (r) { return bucket(r) === g[0]; });
      if (!items.length) return;
      var head = el('div', { class: 'group', id: 'grp-' + g[0] }, [el('h3', {}, [document.createTextNode(g[1] + ' '), el('b', { text: items.length.toLocaleString('ko-KR') })]), el('p', { text: g[2] })]);
      list.appendChild(head);
      items.slice(0, SHOW[g[0]]).forEach(function (r) { list.appendChild(card(r)); });
      if (items.length > SHOW[g[0]]) {
        var more = el('button', { type: 'button', class: 'more', text: '이 묶음 더 보기 (' + (items.length - SHOW[g[0]]).toLocaleString('ko-KR') + '건 남음)' });
        more.addEventListener('click', function () { SHOW[g[0]] += STEP; render(); });
        list.appendChild(more);
      }
      if (SHOW[g[0]] > STEP && items.length > STEP) {
        var fold = el('button', { type: 'button', class: 'more fold', text: '접기' });
        fold.addEventListener('click', function () { SHOW[g[0]] = STEP; render(); var h = document.getElementById('grp-' + g[0]); if (h) h.scrollIntoView({ block: 'start' }); });
        list.appendChild(fold);
      }
    });
    var p = incomePct(), hint = $('inc-hint');
    if (hint) hint.textContent = p === null ? '소득을 비워 두면 소득으로는 거르지 않아요.' : M.median.year + '년 기준 중위소득의 약 ' + p + '% (' + BAND_TEXT[band(p)] + ' 구간)';
  }

  function load(key) {
    if (cache[key]) return Promise.resolve(cache[key]);
    return fetch('data/finder-' + key + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) { cache[key] = d; return d; });
  }
  function refresh() {
    save();
    var jobs = [load('nation')];
    if (S.sido >= 0) jobs.push(load(S.sido));
    $('count').textContent = '불러오는 중…';
    Promise.all(jobs).then(function (d) {
      var local = (d[1] || []).filter(function (r) { return r[6] < 0 || S.sgg < 0 || r[6] === S.sgg; });
      d[0].forEach(function (r) { r._loc = 0; });
      local.forEach(function (r) { r._loc = r[6] < 0 ? 1 : 2; });
      rows = d[0].concat(local);
      render();
    }).catch(function () { $('count').textContent = '자료를 불러오지 못했어요. 잠시 뒤 새로 고쳐 주세요.'; });
  }
  function change(fn, reload) { return function (e) { sample = false; fn(e); SHOW = { fit: STEP, local: STEP, all: STEP }; if (reload) refresh(); else { save(); render(); } }; }

  // 여러 개 고르는 버튼 묶음
  function chipGroup(names, get, toggle, labelOf) {
    return el('div', { class: 'chips' }, names.map(function (name, i) {
      var b = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(get(i)), text: labelOf ? labelOf(name) : name });
      b.addEventListener('click', change(function () { toggle(i); b.setAttribute('aria-pressed', String(get(i))); }));
      return b;
    }));
  }
  // 하나만 고르는 버튼 묶음
  function pickOne(names, get, set) {
    var box = el('div', { class: 'chips' });
    names.forEach(function (name, i) {
      var b = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(get() === i), text: name });
      b.addEventListener('click', change(function () { set(i); [].forEach.call(box.children, function (c, j) { c.setAttribute('aria-pressed', String(j === i)); }); }));
      box.appendChild(b);
    });
    return box;
  }
  function field(title, small, kids) { return el('fieldset', {}, [el('legend', {}, [document.createTextNode(title), small ? el('small', { text: small }) : null])].concat(kids)); }
  function options(sel, names, first, value) {
    sel.textContent = '';
    sel.appendChild(el('option', { value: '-1', text: first }));
    names.forEach(function (n, i) { sel.appendChild(el('option', { value: String(i), text: n })); });
    sel.value = String(value);
  }

  function build() {
    form.textContent = '';
    form.appendChild(el('p', { class: 'step', text: '꼭 필요한 조건' }));
    var sido = el('select', { id: 'sido', 'aria-label': '시·도' }), sgg = el('select', { id: 'sgg', 'aria-label': '시·군·구' });
    options(sido, M.sidos, '시·도 선택', S.sido);
    options(sgg, S.sido >= 0 ? M.sggs[S.sido] : [], '시·군·구 전체', S.sgg);
    sido.addEventListener('change', change(function () { S.sido = Number(sido.value); S.sgg = -1; options(sgg, S.sido >= 0 ? M.sggs[S.sido] : [], '시·군·구 전체', -1); }, true));
    sgg.addEventListener('change', change(function () { S.sgg = Number(sgg.value); }, true));
    form.appendChild(field('1. 사는 곳', '', [el('div', { class: 'row' }, [sido, sgg])]));

    var age = el('input', { type: 'number', id: 'age', min: '0', max: '120', inputmode: 'numeric', placeholder: '예: 30', value: S.age, 'aria-label': '만 나이' });
    age.addEventListener('input', change(function () { S.age = age.value; }));
    form.appendChild(field('2. 만 나이', '', [age]));
    form.appendChild(field('3. 결혼', '', [pickOne(['상관없이 보기', '미혼', '기혼·결혼 예정'], function () { return S.marry; }, function (i) { S.marry = i; })]));
    form.appendChild(field('4. 자녀', '', [pickOne(['상관없이 보기', '없음', '있음·임신 중'], function () { return S.kids; }, function (i) { S.kids = i; })]));
    form.appendChild(field('5. 하는 일', '모두 고르기', [chipGroup(M.person.slice(0, JOBS), function (i) { return !!(S.person & (1 << i)); }, function (i) { S.person ^= 1 << i; })]));

    var more = el('details', { class: 'adv' }, [el('summary', { text: '더 자세한 조건 (소득, 가구 상황, 지원 종류)' })]);
    if (S.income !== '' || S.home || S.gender || (S.person >> JOBS)) more.setAttribute('open', '');
    var size = el('select', { id: 'size', 'aria-label': '가구원 수' });
    [1, 2, 3, 4, 5, 6].forEach(function (n) { size.appendChild(el('option', { value: String(n), text: n + '인 가구' + (n === 6 ? ' 이상' : '') })); });
    size.value = String(S.size);
    size.addEventListener('change', change(function () { S.size = Number(size.value); }));
    var inc = el('input', { type: 'number', id: 'income', min: '0', inputmode: 'numeric', placeholder: '월 소득 (만 원)', value: S.income, 'aria-label': '가구 월 소득, 만 원' });
    inc.addEventListener('input', change(function () { S.income = inc.value; }));
    more.appendChild(field('가구와 소득', '가구 전체 월 소득', [el('div', { class: 'row' }, [size, inc]), el('p', { class: 'hint', id: 'inc-hint' })]));
    more.appendChild(field('우리 집 상황', '모두 고르기', [chipGroup(M.home, function (i) { return !!(S.home & (1 << i)); }, function (i) { S.home ^= 1 << i; })]));
    more.appendChild(field('그 밖에 해당하는 것', '모두 고르기', [chipGroup(M.person.slice(JOBS), function (i) { return !!(S.person & (1 << (i + JOBS))); }, function (i) { S.person ^= 1 << (i + JOBS); })]));
    more.appendChild(field('성별', '', [pickOne(['상관없이 보기', '남성', '여성'], function () { return S.gender; }, function (i) { S.gender = i; })]));
    more.appendChild(field('받고 싶은 지원 종류', '', [chipGroup(M.types, function (i) { return S.types.indexOf(i) >= 0; }, function (i) { var at = S.types.indexOf(i); if (at >= 0) S.types.splice(at, 1); else S.types.push(i); }, function (n) { return TYPE_LABEL[n] || n; }),
      el('p', { class: 'hint', text: '하나도 고르지 않으면 모든 종류를 보여 줘요.' })]));
    form.appendChild(more);
    var reset = el('button', { type: 'button', class: 'reset', text: '조건 모두 지우기' });
    // 지우면 주인의 예시가 다시 채워지지 않게, 빈 조건을 저장해 둔다
    reset.addEventListener('click', function () { try { localStorage.setItem(KEY, JSON.stringify({ sido: -1, sgg: -1, age: '', marry: 0, kids: 0, gender: 0, size: 1, income: '', person: 0, home: 0, field: -1, q: '', sort: 'fit' })); } catch (e) { /* 넘어간다 */ } location.reload(); });
    form.appendChild(reset);
  }

  build();
  $('q').value = S.q; $('sort').value = S.sort;
  $('q').addEventListener('input', change(function () { S.q = $('q').value.trim(); }));
  $('sort').addEventListener('change', change(function () { S.sort = $('sort').value; }));
  refresh();
})();
