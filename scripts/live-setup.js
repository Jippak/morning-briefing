// 시연 버튼 켜기: GitHub에서 만든 실행 전용 토큰을 시연 암호로 잠가 docs/data/live.json 에 넣는다.
// 페이지는 암호가 맞을 때만 그 토큰을 풀어 "Claude에게 지금 묻기"를 연다. 토큰과 암호는 화면에 토큰은 찍지 않고 암호만 보여 준다.
// 쓰는 법: 토큰을 복사한 뒤 node scripts/live-setup.js   /   끄기: node scripts/live-setup.js off
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { ROOT, loadEnv } from '../src/util.js';

const REPO = 'Jippak/morning-briefing';
const FILE = path.join(ROOT, 'docs', 'data', 'live.json');
const ITER = 600000;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 헷갈리는 글자(I, O, 0, 1)는 뺐다

export function makeCode() {
  const b = crypto.randomBytes(12);
  const c = [...b].map((x) => ABC[x % 32]).join('');
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
}

// 브라우저(WebCrypto)가 풀 수 있는 모양으로 잠근다: PBKDF2-SHA256 → AES-256-GCM, 꼬리표는 암호문 뒤에 붙인다
export function seal(token, code, iter = ITER) {
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', crypto.pbkdf2Sync(code, salt, iter, 32, 'sha256'), iv);
  const ct = Buffer.concat([c.update(token, 'utf8'), c.final(), c.getAuthTag()]);
  return { v: 1, repo: REPO, iter, salt: salt.toString('base64'), iv: iv.toString('base64'), ct: ct.toString('base64') };
}

export const cleanPat = (text) => {
  const t = String(text || '').split(/\s+/).join('');
  return /^github_pat_[A-Za-z0-9_]{40,}$/.test(t) ? t : null;
};

const git = (args) => execFileSync('git', args, { cwd: ROOT, stdio: 'inherit' });
function publish(msg) {
  git(['add', '-A', 'docs/data']);
  try { git(['commit', '-q', '-m', msg, '--', 'docs/data']); } catch { return; }
  git(['push', '-q']);
}
function setEnv(name, value) {
  const f = path.join(ROOT, '.env');
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter((l) => !l.startsWith(name + '='));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  if (value) lines.push(`${name}=${value}`);
  fs.writeFileSync(f, lines.join('\n') + '\n');
}

async function main() {
  loadEnv();
  if (process.argv[2] === 'off') {
    if (fs.existsSync(FILE)) fs.rmSync(FILE);
    setEnv('LIVE_CODE', '');
    publish('시연 버튼 끄기');
    return console.log('시연 버튼을 껐어요. GitHub 사이트에서 토큰도 지워 주세요.');
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let token = null;
  for (let i = 0; i < 5 && !token; i++) {
    await rl.question('\nGitHub에서 만든 토큰(github_pat_ 로 시작)을 복사한 뒤, 여기서 Enter 를 눌러 주세요: ');
    let raw = '';
    try { raw = execFileSync('powershell', ['-NoProfile', '-Command', 'Get-Clipboard -Raw'], { encoding: 'utf8' }); } catch { /* 아래에서 다시 묻는다 */ }
    token = cleanPat(raw);
    if (!token) console.log('복사된 것이 토큰이 아니에요. github_pat_ 부터 끝까지 다시 복사해 주세요.');
  }
  rl.close();
  if (!token) { process.exitCode = 1; return console.log('토큰을 읽지 못했어요.'); }
  const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/ask.yml`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } });
  if (!res.ok) { process.exitCode = 1; return console.log(`이 토큰으로는 실행 목록을 볼 수 없어요 (${res.status}). 저장소 선택과 Actions 권한을 확인해 주세요.`); }
  const code = makeCode();
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(seal(token, code)));
  setEnv('LIVE_CODE', code);
  try { execFileSync('powershell', ['-NoProfile', '-Command', 'Set-Clipboard -Value " "']); } catch { /* 못 비워도 넘어간다 */ }
  publish('시연 버튼 켜기');
  const base = (process.env.PAGES_BASE_URL || '').replace(/\/$/, '');
  console.log(`\n시연 버튼을 켰어요.\n\n시연 암호: ${code}\n암호가 든 링크: ${base}/now.html#k=${code}\n\n이 링크를 받은 사람은 암호를 넣지 않아도 바로 "Claude에게 지금 묻기"를 누를 수 있어요.\n암호는 .env 의 LIVE_CODE 에도 적어 뒀어요. 페이지에 반영되기까지 1~2분 걸려요.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
