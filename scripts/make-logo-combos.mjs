// 카톡 목록 첫 줄에 쓸 "로고 여러 개 묶음" 그림을 만든다 (한 번만 돌리면 됨, 로고를 바꿨을 때만 다시).
// 회사 7곳 가운데 2~3곳을 고른 모든 조합을 docs/img/combo-<회사들>.png 로 저장한다(640×640).
// 만드는 법: Edge 를 화면 없이 띄워 로고를 그린 뒤 사진을 찍는다(따로 설치할 것 없음, Windows 전용).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { ROOT } from '../src/util.js';
import { BRAND_LIST } from '../src/pages.js';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const OUT = path.join(ROOT, 'docs', 'img');
const svg = (file) => fs.readFileSync(path.join(ROOT, 'src', 'logos', file + '.svg'), 'utf8');

// 놓는 자리(원의 가운데, 지름): 3개는 삼각형, 2개는 대각선
const SPOTS = {
  2: [[245, 245, 330], [395, 395, 330]],
  3: [[215, 225, 290], [425, 225, 290], [320, 420, 290]],
};

function page(list) {
  const spots = SPOTS[list.length];
  const badges = list
    .map(([, file], i) => {
      const [x, y, d] = spots[i];
      return `<div class="b" style="left:${x - d / 2}px;top:${y - d / 2}px;width:${d}px;height:${d}px;z-index:${i}">${svg(file)}</div>`;
    })
    .join('');
  return `<!DOCTYPE html><html><head><style>
html,body{margin:0;width:640px;height:640px;background:transparent;overflow:hidden}
.b{position:absolute;border-radius:50%;background:#fff;box-shadow:0 0 0 6px #fff,0 6px 24px rgba(0,0,0,.18);display:flex;align-items:center;justify-content:center}
.b svg{width:56%;height:56%}
</style></head><body>${badges}</body></html>`;
}

function combos(arr, k, start = 0, cur = [], out = []) {
  if (cur.length === k) return out.push([...cur]), out;
  for (let i = start; i < arr.length; i++) combos(arr, k, i + 1, [...cur, arr[i]], out);
  return out;
}

const port = 9300 + Math.floor(Math.random() * 500);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let list;
for (let i = 0; i < 50 && !list; i++) { await sleep(200); try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch {} }
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const wait = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d.result); wait.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Emulation.setDeviceMetricsOverride', { width: 640, height: 640, deviceScaleFactor: 1, mobile: false });
await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
await send('Page.enable');

let n = 0;
fs.mkdirSync(OUT, { recursive: true });
for (const k of [2, 3]) {
  for (const c of combos(BRAND_LIST, k)) {
    await send('Page.navigate', { url: 'data:text/html;base64,' + Buffer.from(page(c)).toString('base64') });
    await sleep(400);
    const r = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(OUT, `combo-${c.map(([s]) => s).join('-')}.png`), Buffer.from(r.data, 'base64'));
    n++;
  }
}
ws.close();
edge.kill();
await sleep(300);
try { fs.rmSync(prof, { recursive: true, force: true }); } catch {}
console.log(`묶음 그림 ${n}개를 docs/img 에 만들었어요`);
