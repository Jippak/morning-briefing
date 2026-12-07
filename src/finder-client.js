// 지원금 찾기 화면에서 도는 코드. find.html 안에 그대로 들어간다.
// 정책 한 줄: [0 id, 1 이름, 2 요약, 3 대상, 4 내용, 5 기관, 6 시군구 번호(-1=시·도 전체), 7 분야, 8 지원유형들, 9 신청기한,
//             10 나이 시작, 11 나이 끝, 12 성별, 13 소득, 14 개인 특성, 15 개인 '해당 없음', 16 가구 특성, 17 가구 '해당 없음', 18 조회수, 19 상세 주소]
(function () {
  var M = JSON.parse(document.getElementById('finder-meta').textContent);
  var KEY = 'finder-conditions-v1';
  var DEFAULT_TYPES = ['현금', '현금(감면)', '이용권', '현금(장학금)'];
  var TYPE_LABEL = { '현금': '현금 지원', '현금(감면)': '감면·할인', '이용권': '이용권(바우처)', '현금(장학금)': '장학금', '현금(융자)': '대출·융자', '현금(보험)': '보험', '현물': '물품', '기타(교육)': '교육', '기타(상담)': '상담', '서비스(의료)': '의료 서비스', '서비스(돌봄)': '돌봄 서비스', '서비스(일자리)': '일자리 서비스' };
  var S = { sido: -1, sgg: -1, age: '', gender: 0, size: 1, income: '', person: 0, home: 0, types: null, fields: 0, q: '', sort: 'fit', shown: 30 };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved) for (var k in S) if (k in saved && k !== 'shown') S[k] = saved[k]; } catch (e) { /* 저장을 못 읽어도 그냥 쓴다 */ }
  if (!Array.isArray(S.types)) S.types = M.types.map(function (t, i) { return DEFAULT_TYPES.indexOf(t) >= 0 ? i : -1; }).filter(function (i) { return i >= 0; });
  var cache = {}, rows = [], form = document.getElementById('form');
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    for (var a in attrs || {}) { if (a === 'text') n.textContent = attrs[a]; else if (a === 'on') for (var ev in attrs.on) n.addEventListener(ev, attrs.on[ev]); else n.setAttribute(a, attrs[a]); }
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 사생활 보호 창 등 */ } }

  // 소득 구간: 가구원 수와 월 소득(만 원)으로 기준 중위소득의 몇 %인지 계산한다. 비워 두면 소득으로는 거르지 않는다.
  function incomePct() {
    if (S.income === '' || isNaN(Number(S.income))) return null;
    return Math.round((Number(S.income) * 10000) / M.median.won[Math.min(Math.max(S.size, 1), 6) - 1] * 100);
  }
  function band(p) { return p <= 50 ? 0 : p <= 75 ? 1 : p <= 100 ? 2 : p <= 200 ? 3 : 4; }
  var BAND_TEXT = ['50% 이하', '51~75%', '76~100%', '101~200%', '200% 초과'];

  function matches(r) {
    if (S.types.length && !r[8].some(function (t) { return S.types.indexOf(t) >= 0; })) return false;
    if (S.fields && !(S.fields & (1 << r[7]))) return false;
    if (S.age !== '' && (Number(S.age) < r[10] || Number(S.age) > r[11])) return false;
    if (S.gender && r[12] && !(r[12] & S.gender)) return false;
    var p = incomePct();
    if (p !== null && r[13] && !(r[13] & (1 << band(p)))) return false;
    // 개인 특성: 정책이 특정 대상만 받는데 내가 고른 것과 하나도 안 겹치면 뺀다. '해당 없음'이 켜진 정책은 누구나 대상이다.
    if ((r[14] || r[15]) && !r[15] && !(r[14] & S.person)) return false;
    if ((r[16] || r[17]) && !r[17] && !(r[16] & S.home)) return false;
    if (S.q && (r[1] + ' ' + r[2] + ' ' + r[5]).indexOf(S.q) < 0) return false;
    return true;
  }
  // 내 조건에 딱 맞춘 정책일수록 위로: 나를 콕 집은 대상, 우리 동네, 좁은 나이 범위
  function score(r) {
    var s = 0;
    if (!r[15] && (r[14] & S.person)) s += 30;
    if (!r[17] && (r[16] & S.home)) s += 30;
    if (r[15] === 0 && r[14] === 0 && r[17] === 0 && r[16] === 0) s -= 5;
    if (S.age !== '' && r[11] - r[10] <= 30) s += 15;
    if (r._loc === 2) s += 14; else if (r._loc === 1) s += 9;
    if (incomePct() !== null && r[13] && r[13] !== 31) s += 8;
    return s + Math.min(r[18], 200000) / 200000 * 6;
  }
  function fitTags(r) {
    var t = [];
    M.person.forEach(function (name, i) { if (!r[15] && (r[14] & S.person & (1 << i))) t.push(name + ' 대상'); });
    M.home.forEach(function (name, i) { if (!r[17] && (r[16] & S.home & (1 << i))) t.push(name + ' 대상'); });
    if (r[10] > 0 || r[11] < 100) t.push('만 ' + (r[10] > 0 ? r[10] : 0) + (r[11] < 100 ? '~' + r[11] + '세' : '세 이상'));
    if (r[13] && r[13] !== 31) { var hi = 0; for (var i = 0; i < 5; i++) if (r[13] & (1 << i)) hi = i; t.push('중위소득 ' + (hi === 4 ? '제한 일부' : BAND_TEXT[hi].replace(/^.*~/, '').replace(' 이하', '') + ' 이하')); }
    return t.slice(0, 4);
  }

  function card(r) {
    var url = typeof r[19] === 'number' ? 'https://plus.gov.kr/portal/benefitV2/benefitTotalSrvcList/benefitSrvcDtl?svcSeq=' + r[19] + '&bnefType=all&svcId=' + encodeURIComponent(r[0]) : (/^https?:/.test(r[19]) ? r[19] : 'https://www.gov.kr');
    var tags = el('div', { class: 'tags' }, [el('span', { class: 'tag loc', text: r._loc ? r[5] : '전국' })]
      .concat(r[8].slice(0, 2).map(function (t) { return el('span', { class: 'tag', text: TYPE_LABEL[M.types[t]] || M.types[t] }); }))
      .concat(fitTags(r).map(function (t) { return el('span', { class: 'tag fit', text: t }); })));
    var dl = el('dl', {}, []);
    [['대상', r[3]], ['내용', r[4]], ['신청', r[9] || '원문에서 확인'], ['기관', r[5]]].forEach(function (p) { if (p[1]) { dl.appendChild(el('dt', { text: p[0] })); dl.appendChild(el('dd', { text: p[1] })); } });
    return el('article', { class: 'card' }, [tags, el('h3', { text: r[1] }), r[2] ? el('p', { text: r[2] }) : null, dl,
      el('a', { class: 'go', href: url, target: '_blank', rel: 'noopener', text: '자세히 보기 · 신청 방법' })]);
  }

  function render() {
    var list = $('list'), found = rows.filter(matches);
    if (S.sort === 'hot') found.sort(function (a, b) { return b[18] - a[18]; });
    else found.forEach(function (r) { r._s = score(r); }), found.sort(function (a, b) { return b._s - a._s || b[18] - a[18]; });
    $('count').textContent = '';
    $('count').appendChild(document.createTextNode('조건에 맞는 지원 '));
    $('count').appendChild(el('b', { text: found.length.toLocaleString('ko-KR') }));
    $('count').appendChild(document.createTextNode('건'));
    var where = S.sido < 0 ? '전국 공통 정책만 보고 있어요. 사는 곳을 고르면 지역 지원금이 더해져요.' : '전국 + ' + M.sidos[S.sido] + (S.sgg >= 0 ? ' ' + M.sggs[S.sido][S.sgg] : ' (시·군·구를 고르면 더 정확해요)');
    $('note').textContent = where;
    list.textContent = '';
    if (!found.length) list.appendChild(el('div', { class: 'empty', text: '지금 조건에 맞는 지원이 없어요. 지원 종류를 더 고르거나 조건을 조금 풀어 보세요.' }));
    found.slice(0, S.shown).forEach(function (r) { list.appendChild(card(r)); });
    $('more').hidden = found.length <= S.shown;
    $('more').textContent = '더 보기 (' + (found.length - S.shown).toLocaleString('ko-KR') + '건 남음)';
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
  function change(fn, reload) { return function (e) { fn(e); S.shown = 30; if (reload) refresh(); else { save(); render(); } }; }

  function chipGroup(names, get, toggle, labelOf) {
    return el('div', { class: 'chips' }, names.map(function (name, i) {
      var b = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(get(i)), text: labelOf ? labelOf(name) : name });
      b.addEventListener('click', change(function () { toggle(i); b.setAttribute('aria-pressed', String(get(i))); }));
      return b;
    }));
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
    var sido = el('select', { id: 'sido', 'aria-label': '시·도' }), sgg = el('select', { id: 'sgg', 'aria-label': '시·군·구' });
    options(sido, M.sidos, '시·도 선택', S.sido);
    options(sgg, S.sido >= 0 ? M.sggs[S.sido] : [], '시·군·구 전체', S.sgg);
    sido.addEventListener('change', change(function () { S.sido = Number(sido.value); S.sgg = -1; options(sgg, S.sido >= 0 ? M.sggs[S.sido] : [], '시·군·구 전체', -1); }, true));
    sgg.addEventListener('change', change(function () { S.sgg = Number(sgg.value); }, true));
    form.appendChild(field('사는 곳', '', [el('div', { class: 'row' }, [sido, sgg])]));

    var age = el('input', { type: 'number', id: 'age', min: '0', max: '120', inputmode: 'numeric', placeholder: '예: 30', value: S.age, 'aria-label': '만 나이' });
    age.addEventListener('input', change(function () { S.age = age.value; }));
    var G = ['전체', '남성', '여성'];
    form.appendChild(field('만 나이와 성별', '', [el('div', { class: 'row', style: 'margin-bottom:8px' }, [age]),
      chipGroup(G, function (i) { return S.gender === i; }, function (i) { S.gender = i; build(); })]));

    var size = el('select', { id: 'size', 'aria-label': '가구원 수' });
    [1, 2, 3, 4, 5, 6].forEach(function (n) { size.appendChild(el('option', { value: String(n), text: n + '인 가구' + (n === 6 ? ' 이상' : '') })); });
    size.value = String(S.size);
    size.addEventListener('change', change(function () { S.size = Number(size.value); }));
    var inc = el('input', { type: 'number', id: 'income', min: '0', inputmode: 'numeric', placeholder: '월 소득 (만 원)', value: S.income, 'aria-label': '가구 월 소득, 만 원' });
    inc.addEventListener('input', change(function () { S.income = inc.value; }));
    form.appendChild(field('가구와 소득', '가구 전체 월 소득', [el('div', { class: 'row' }, [size, inc]), el('p', { class: 'hint', id: 'inc-hint' })]));

    form.appendChild(field('나에게 해당하는 것', '모두 고르기', [chipGroup(M.person, function (i) { return !!(S.person & (1 << i)); }, function (i) { S.person ^= 1 << i; })]));
    form.appendChild(field('우리 집 상황', '모두 고르기', [chipGroup(M.home, function (i) { return !!(S.home & (1 << i)); }, function (i) { S.home ^= 1 << i; })]));
    form.appendChild(field('받고 싶은 지원 종류', '', [chipGroup(M.types, function (i) { return S.types.indexOf(i) >= 0; }, function (i) { var at = S.types.indexOf(i); if (at >= 0) S.types.splice(at, 1); else S.types.push(i); }, function (n) { return TYPE_LABEL[n] || n; }),
      el('p', { class: 'hint', text: '하나도 고르지 않으면 모든 종류를 보여 줘요.' })]));
    form.appendChild(field('분야', '안 고르면 전체', [chipGroup(M.fields, function (i) { return !!(S.fields & (1 << i)); }, function (i) { S.fields ^= 1 << i; })]));
    var reset = el('button', { type: 'button', class: 'reset', text: '조건 모두 지우기' });
    reset.addEventListener('click', function () { try { localStorage.removeItem(KEY); } catch (e) { /* 넘어간다 */ } location.reload(); });
    form.appendChild(reset);
  }

  build();
  $('q').value = S.q; $('sort').value = S.sort;
  $('q').addEventListener('input', change(function () { S.q = $('q').value.trim(); }));
  $('sort').addEventListener('change', change(function () { S.sort = $('sort').value; }));
  $('more').addEventListener('click', function () { S.shown += 30; render(); });
  refresh();
})();
