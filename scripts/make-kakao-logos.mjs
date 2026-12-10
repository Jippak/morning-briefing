// 카톡 목록에 쓸 "회사 로고 한 개" 그림을 만든다 (한 번만 돌리면 됨, 로고를 바꿨을 때만 다시).
// docs/img/<로고>.png 는 칸을 꽉 채워 카톡과 슬랙에서 너무 크게 보였다(2026-12-11 사용자). 그래서 둘레에 여백을 둔
// docs/img/k-logo-<로고>.png (640×640, 로고는 가운데 SIZE%)를 따로 만든다. 카톡과 슬랙이 함께 쓴다.
// 만드는 법: Edge 를 화면 없이 띄워 사진을 찍는다(따로 설치할 것 없음, Windows 전용).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../src/util.js';
import { BRAND_LIST } from '../src/pages.js';

const SIZE = 64; // 로고가 차지하는 너비(%). 더 작게 보이게 하려면 이 숫자를 줄인다
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const OUT = path.join(ROOT, 'docs', 'img');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'klogo-'));
let n = 0;
for (const file of new Set(BRAND_LIST.map(([, f]) => f))) {
  const svg = fs.readFileSync(path.join(ROOT, 'src', 'logos', file + '.svg'), 'utf8');
  const html = path.join(tmp, file + '.html');
  fs.writeFileSync(html, `<!DOCTYPE html><html><head><style>
html,body{margin:0;width:640px;height:640px;background:transparent;overflow:hidden}
body{display:flex;align-items:center;justify-content:center}
svg{width:${SIZE}%;height:${SIZE}%}
</style></head><body>${svg}</body></html>`);
  execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000', '--window-size=640,640', `--user-data-dir=${path.join(tmp, 'p')}`, `--screenshot=${path.join(OUT, `k-logo-${file}.png`)}`, pathToFileURL(html).href], { stdio: 'ignore' });
  n++;
}
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
console.log(`카톡용 로고 ${n}개를 docs/img 에 만들었어요 (크기 ${SIZE}%)`);
