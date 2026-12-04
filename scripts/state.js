// 노트북 없이(GitHub에서) 돌릴 때 쓰는 보관함.
// data 폴더(보낸 기록, 카카오 토큰, AI 판정 기록)와 profile.json(내 조건)을 한 덩어리로 묶어 암호로 잠근 뒤
// 저장소의 state 가지에 state.enc 한 파일로 올린다. 저장소가 공개여도 암호(STATE_KEY) 없이는 읽을 수 없다.
// 쓰는 법: node scripts/state.js push   (지금 PC의 것을 잠가서 올리기)
//          node scripts/state.js pull   (내려받아 풀기)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { ROOT, loadEnv } from '../src/util.js';

const BRANCH = 'state';
const FILE = 'state.enc';
const MAGIC = Buffer.from('MB1');

// { '경로': Buffer } 묶음을 암호로 잠근다 (AES-256-GCM, 암호는 scrypt 로 늘린다)
export function lock(files, pass) {
  const plain = zlib.gzipSync(JSON.stringify(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, Buffer.from(v).toString('base64')]))));
  const salt = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', crypto.scryptSync(pass, salt, 32), iv);
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([MAGIC, salt, iv, c.getAuthTag(), body]);
}

export function unlock(buf, pass) {
  if (!buf.subarray(0, 3).equals(MAGIC)) throw new Error('보관 파일 모양이 아니에요');
  const salt = buf.subarray(3, 19), iv = buf.subarray(19, 31), tag = buf.subarray(31, 47);
  const d = crypto.createDecipheriv('aes-256-gcm', crypto.scryptSync(pass, salt, 32), iv);
  d.setAuthTag(tag);
  let plain;
  try {
    plain = Buffer.concat([d.update(buf.subarray(47)), d.final()]);
  } catch {
    throw new Error('암호(STATE_KEY)가 맞지 않아요');
  }
  return Object.fromEntries(Object.entries(JSON.parse(zlib.gunzipSync(plain))).map(([k, v]) => [k, Buffer.from(v, 'base64')]));
}

function collect() {
  const files = {};
  const dir = path.join(ROOT, 'data');
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) files['data/' + f] = fs.readFileSync(path.join(dir, f));
  const prof = path.join(ROOT, 'profile.json');
  if (fs.existsSync(prof)) files['profile.json'] = fs.readFileSync(prof);
  return files;
}

const git = (args, opts = {}) => execFileSync('git', args, { cwd: ROOT, ...opts });

function push(pass) {
  const files = collect();
  const blob = git(['hash-object', '-w', '--stdin'], { input: lock(files, pass) }).toString().trim();
  const tree = git(['mktree'], { input: `100644 blob ${blob}\t${FILE}\n` }).toString().trim();
  const commit = git(['commit-tree', tree, '-m', '보관함 갱신'], { env: { ...process.env, GIT_AUTHOR_NAME: 'Jippak', GIT_AUTHOR_EMAIL: '358983604+Jippak@users.noreply.github.com', GIT_COMMITTER_NAME: 'Jippak', GIT_COMMITTER_EMAIL: '358983604+Jippak@users.noreply.github.com' } }).toString().trim();
  git(['push', '--force', '--quiet', 'origin', `${commit}:refs/heads/${BRANCH}`], { stdio: 'inherit' });
  console.log(`보관함에 올렸어요 (파일 ${Object.keys(files).length}개)`);
}

function pull(pass) {
  try {
    git(['fetch', '--quiet', 'origin', BRANCH], { stdio: 'pipe' });
  } catch {
    return console.log('보관함이 아직 없어요. 처음 도는 것으로 보고 넘어가요.');
  }
  const files = unlock(git(['show', `FETCH_HEAD:${FILE}`], { maxBuffer: 256 * 1024 * 1024 }), pass);
  for (const [name, buf] of Object.entries(files)) {
    if (!/^(data\/[A-Za-z0-9._-]+\.json|profile\.json)$/.test(name)) continue; // 정해진 자리 밖에는 쓰지 않는다
    const to = path.join(ROOT, name);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, buf);
  }
  console.log(`보관함을 풀었어요 (파일 ${Object.keys(files).length}개)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT, 'scripts', 'state.js')) {
  loadEnv();
  const pass = process.env.STATE_KEY;
  if (!pass) { console.error('STATE_KEY 가 없어요'); process.exit(1); }
  const cmd = process.argv[2];
  if (cmd === 'push') push(pass);
  else if (cmd === 'pull') pull(pass);
  else { console.error('push 또는 pull 을 적어 주세요'); process.exit(1); }
}
