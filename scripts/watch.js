// 켜 둔 창 하나로 매일 7시에 브리핑을 돌린다 (예약 작업을 등록하지 않는 방식).
// 5분마다 실행기를 부르고, 실행기는 7시 전이거나 오늘 이미 보냈으면 그냥 끝난다.
// 창을 닫으면 멈춘다. 공용 PC 주말 수집용(2026-12-03~12-08).
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from '../src/util.js';

const EVERY = 5 * 60 * 1000;
function tick() {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'src', 'run.js')], { cwd: ROOT, encoding: 'utf8' });
  const out = (r.stdout + r.stderr).trim();
  if (!/아직 7시 전|이미 보냄/.test(out)) console.log(`\n[${new Date().toLocaleString('ko-KR')}]\n${out}`);
}
console.log('아침 브리핑 대기 중이에요. 매일 오전 7시가 지나면 두 브리핑을 만들어 보내요(8시 무렵 도착). 이 창을 닫으면 멈춰요.');
tick();
setInterval(tick, EVERY);
