// 정책 자격 판정 (질문 58, 2026-12-03): 낱말 검색으로 걸린 정책을 AI(Claude)가 내 조건과 비교해
// "해당 / 확인 필요 / 해당 안 됨" 으로 나눈다. "해당 안 됨"은 브리핑에서 뺀다.
// 같은 정책은 한 번만 판정하도록 data/judgments.json 에 쌓는다. 내 조건(profile.json)이 바뀌면 처음부터 다시 판정한다.
// AI 판단은 틀릴 수 있어 페이지에 "AI 판단, 신청 전 원문 확인" 을 함께 적는다.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT, kstNow } from './util.js';
import { askLlm, aiOn, aiModel, aiProblem } from './summarize.js';

const CACHE = path.join(ROOT, 'data', 'judgments.json');
const BATCH = 20; // 한 번 물을 때 정책 20건씩
const PARALLEL = 4; // 동시에 4번까지 묻는다

const cut = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);

function personText(profile) {
  const age = profile.birthYear ? Number(kstNow().date.slice(0, 4)) - profile.birthYear : null;
  return [
    age ? `${profile.birthYear}년생(만 ${age - 1}~${age}세)` : '',
    `사는 곳: ${profile.regions.filter((r) => r !== '전국').join(' ')}`,
    `상황: ${profile.status.join(', ')}`,
    `관심: ${profile.interests.join(', ')}`,
    profile.exclude?.length ? `받고 싶지 않은 것: ${profile.exclude.join(', ')}` : '',
    profile.notes ? `기타: ${profile.notes}` : '',
  ].filter(Boolean).join(' / ');
}

const PROMPT = (person, items) => `너는 정부 지원 정책 자격을 미리 걸러 주는 도우미다.
사람: ${person}
아래 정책마다 이 사람이 신청 대상일 수 있는지 판정해라.
- "해당": 모든 대상 조건이 주어진 정보만으로 분명히 맞는다.
- "확인 필요": 소득·재산·재직·주택 여부처럼 주어진 정보로 알 수 없는 조건이 하나라도 있으면 반드시 이것. 맞을 가능성은 있다.
- "해당 안 됨": 나이·지역·대상(예: 노인, 장애인, 임산부, 농업인, 사업자, 특정 직업 종사자)이 분명히 다르다.
결혼·소득·재산·주택·재직처럼 누구에게나 있을 수 있는데 사람 정보에 없는 것은 "해당 안 됨"의 근거로 쓰지 말고 "확인 필요"로 둔다.
반대로 특수한 신분·직업·처지(군인, 국가유공자, 농어업인, 선원, 장애인, 환자, 다문화가족, 북한이탈주민, 한부모, 부모·보호자, 사업자, 피해자 등)는 사람 정보에 적혀 있지 않으면 해당하지 않는 것으로 보고 "해당 안 됨"으로 둔다.
이유는 한국어 한 줄(40자 이내)로, 주어진 글에 있는 조건만 근거로 쓴다.
사람 정보에 "받고 싶지 않은 것"이 적혀 있으면, 정책의 주된 내용이 그 종류일 때 조건이 맞더라도 "해당 안 됨"으로 두고 이유에 "원하지 않는 종류"라고 적는다.
답은 JSON 배열 하나로만: [{"id":"정책id","v":"해당|확인 필요|해당 안 됨","r":"이유"}]

정책:
${items.map((p) => JSON.stringify({ id: p.id, 이름: cut(p.title, 60), 기관: cut(p.agency, 30), 대상: cut(p.target, 350), 기준: cut(p.criteria, 250) })).join('\n')}`;

function parse(raw) {
  const m = String(raw || '').match(/\[[\s\S]*\]/);
  if (!m) return [];
  try {
    return JSON.parse(m[0]);
  } catch {
    return [];
  }
}

// items 에 verdict, reason 을 붙여 돌려준다. AI를 못 쓰면 null (낱말 검색 결과를 그대로 쓴다)
export async function judgePolicies(items, profile, { save = true, log = () => {} } = {}) {
  if (!aiOn()) return null;
  const person = personText(profile);
  const tag = crypto.createHash('sha1').update(person + 'claude:' + aiModel() + ':v2').digest('hex').slice(0, 10);
  let cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
  if (cache._tag !== tag) cache = { _tag: tag }; // 내 조건이 바뀌면 새로 판정

  const todo = items.filter((p) => !cache[p.id]);
  const batches = [];
  for (let i = 0; i < todo.length; i += BATCH) batches.push(todo.slice(i, i + BATCH));
  if (batches.length) log(`정책 ${todo.length}건 AI 판정 중 (${batches.length}번 묻기)…`);
  let next = 0;
  async function worker() {
    while (next < batches.length && !aiProblem()) {
      const b = batches[next++];
      try {
        const out = parse(await askLlm(PROMPT(person, b), { timeout: 180000 }));
        for (const r of out) {
          if (r?.id && b.some((p) => p.id === r.id) && ['해당', '확인 필요', '해당 안 됨'].includes(r.v)) cache[r.id] = { v: r.v, r: cut(r.r, 60) };
        }
      } catch {
        // 오류는 건너뛰고 다음 날 다시 판정한다
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  if (save) {
    fs.mkdirSync(path.dirname(CACHE), { recursive: true });
    fs.writeFileSync(CACHE, JSON.stringify(cache));
  }
  // 아직 판정 못 한 정책은 "확인 필요"로 남긴다(빠뜨리지 않게)
  return items.map((p) => ({ ...p, verdict: cache[p.id]?.v || '확인 필요', reason: cache[p.id]?.r || 'AI 판정을 아직 못 했어요' }));
}
