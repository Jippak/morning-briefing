// GitHub 예약 실행의 문지기.
// GitHub는 예약을 몇 시간씩 늦게 돌리는 날이 있다(2026-12-21~25에는 7시 예약이 10~12시에 돌았다).
// 그래서 새벽부터 여러 번 예약해 두고, 아침에 먼저 깨어난 하나만 SEND_AT 까지 기다렸다가 보낸다.
// 쓰는 법: node scripts/gate.js check   (보낼 차례인지 GITHUB_OUTPUT 에 go=true/false 로 적는다)
//          node scripts/gate.js wait    (SEND_AT 까지 기다린다. 이미 지났으면 바로 끝난다)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, kstNow } from '../src/util.js';

export const SEND_AT = 7 * 60 + 50; // 오전 7시 50분에 만들기 시작 → 8시 전에 도착
export const WAIT_MAX = 100; // 너무 일찍 깨어나면(6시 10분 전) 기다리지 않고 다음 예약에 맡긴다

// minutes: 한국 시각 0시부터 지난 분
export function decide({ minutes, today, state = {}, busy = false }) {
  if (minutes < SEND_AT - WAIT_MAX) return { go: false, why: '아직 일러서 다음 예약에 맡겨요' };
  if (state.lastSent === today) return { go: false, why: '오늘은 이미 보냈어요' };
  if (state.lastFailed === today) return { go: false, why: '오늘은 만들다 멈춰서 이미 알렸어요' };
  if (busy) return { go: false, why: '먼저 깨어난 실행이 맡고 있어요' };
  return { go: true, why: '이번 실행이 보내요' };
}

export const waitMinutes = (minutes) => Math.min(WAIT_MAX, Math.max(0, SEND_AT - minutes));

const kstMinutes = (now = Date.now()) => { const k = new Date(now + 9 * 3600e3); return k.getUTCHours() * 60 + k.getUTCMinutes(); };

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT, 'scripts', 'gate.js')) {
  const minutes = kstMinutes();
  if (process.argv[2] === 'wait') {
    const m = waitMinutes(minutes);
    console.log(m ? `오전 7시 50분까지 ${m}분 기다려요` : '기다리지 않고 바로 시작해요');
    await new Promise((r) => setTimeout(r, m * 60e3));
  } else {
    const file = path.join(ROOT, 'data', 'state.json');
    const state = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    const r = decide({ minutes, today: kstNow().date, state, busy: process.env.BUSY === '1' });
    console.log(r.why);
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `go=${r.go}\n`);
  }
}
