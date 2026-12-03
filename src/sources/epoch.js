// 제3자 측정 점수: Epoch AI 공개 자료 (키 필요 없음, CC BY 4.0, 출처 표시 필수)
// 질문 59 (2026-12-03): 추론·지식 점수를 Epoch 값으로 먼저 채우고, 없을 때만 회사 발표값을 쓴다.
//  - 추론: GPQA Diamond (박사 수준 과학 문제)
//  - 코딩: SWE-bench Verified (실제 코드 고치기)
//  - 지식: SimpleQA Verified (사실 질문에 정확히 답하기)
// 자료는 https://epoch.ai/data/benchmark_data.zip 하나로 온다(약 2MB). 설치할 패키지 없이 직접 푼다.
import zlib from 'node:zlib';

const ZIP = 'https://epoch.ai/data/benchmark_data.zip';
const FILES = { reasoning: 'gpqa_diamond.csv', coding: 'swe_bench_verified.csv', knowledge: 'simpleqa_verified.csv' };

// 모델 이름을 비교하기 쉬운 모양으로: "GPT-6.2 Sol" / "gpt-6.2-sol_max" → "gpt-6-2-sol"
export function modelKey(name) {
  return String(name)
    .toLowerCase()
    .replace(/^[a-z0-9 .-]+:\s*/, '') // "OpenAI: GPT…" 같은 앞머리
    .replace(/\(.*?\)/g, '') // "(Max)" 같은 괄호
    .split('_')[0] // Epoch 의 "_max", "_xhigh" 같은 추론 강도
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// zip 안에서 원하는 파일만 꺼낸다 (중앙 목록을 읽고 압축을 푼다)
function unzip(buf, wanted) {
  let eocd = buf.length - 22;
  while (eocd >= 0 && buf.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) throw new Error('Epoch zip 모양이 이상해요');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = {};
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10);
    const size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen).split('/').pop();
    if (wanted.includes(name)) {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      out[name] = (method === 8 ? zlib.inflateRawSync(data) : data).toString('utf8');
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

// 따옴표 안의 쉼표·줄바꿈을 지키는 CSV 읽기
function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// 돌려주는 값: { 모델키: { reasoning, coding, knowledge } } 점수는 0~100
export async function getEpochScores() {
  const res = await fetch(ZIP, { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`Epoch 자료 HTTP ${res.status}`);
  const files = unzip(Buffer.from(await res.arrayBuffer()), Object.values(FILES));
  const out = {};
  for (const [field, file] of Object.entries(FILES)) {
    if (!files[file]) continue;
    for (const r of parseCsv(files[file])) {
      const id = r['Model version'] || '';
      if (/fallback/i.test(id)) continue;
      const v = Number(r['mean_score']);
      if (!Number.isFinite(v)) continue;
      const k = modelKey(id);
      out[k] ||= {};
      // 같은 모델의 여러 추론 강도 가운데 가장 높은 값
      out[k][field] = Math.max(out[k][field] ?? 0, Math.round(v * 1000) / 10);
    }
  }
  return out;
}
