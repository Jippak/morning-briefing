// 노트북 없이 돌리기 준비: .env 의 키를 GitHub 저장소의 Secrets 로 옮기고, 보관함을 처음 올린다.
// GitHub 도구(gh)에 로그인되어 있어야 한다. 키 값은 화면에 찍지 않는다.
// 쓰는 법: node scripts/cloud-setup.js
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { ROOT, loadEnv } from '../src/util.js';

const SECRETS = ['STATE_KEY', 'KAKAO_REST_API_KEY', 'KAKAO_CLIENT_SECRET', 'KAKAO_REDIRECT_URI', 'DATA_GO_KR_KEY', 'AA_API_KEY'];
const VARS = ['PAGES_BASE_URL', 'CLAUDE_MODEL'];

const GH = fs.existsSync('C:/Program Files/GitHub CLI/gh.exe') ? 'C:/Program Files/GitHub CLI/gh.exe' : 'gh';
const gh = (args, input) => execFileSync(GH, args, { cwd: ROOT, input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] }).toString().trim();

const envFile = path.join(ROOT, '.env');
if (!fs.existsSync(envFile)) { console.error('.env 파일이 없어요.'); process.exit(1); }
// 보관함 암호가 없으면 새로 만들어 .env 끝에 적는다
if (!/^STATE_KEY=.+/m.test(fs.readFileSync(envFile, 'utf8'))) {
  fs.appendFileSync(envFile, `\n# 보관함 암호 (노트북 없이 돌릴 때 기록을 잠그는 데 쓴다. 지우거나 바꾸면 보관함을 못 푼다)\nSTATE_KEY=${crypto.randomBytes(32).toString('base64url')}\n`);
  console.log('보관함 암호를 새로 만들어 .env 에 적었어요.');
}
loadEnv();

try {
  gh(['auth', 'status']);
} catch {
  console.error('GitHub 도구에 로그인되어 있지 않아요. 먼저 "gh auth login" 을 해 주세요.');
  process.exit(1);
}
const repo = gh(['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner']);
console.log('저장소: ' + repo);

for (const name of SECRETS) {
  const v = process.env[name];
  if (!v) { console.log(`- ${name}: .env 에 값이 없어 건너뜀`); continue; }
  gh(['secret', 'set', name, '-R', repo], v);
  console.log(`- ${name}: 넣었어요`);
}
for (const name of VARS) {
  const v = process.env[name];
  if (!v) continue;
  gh(['variable', 'set', name, '-R', repo, '--body', v]);
  console.log(`- ${name}: 넣었어요 (공개되어도 되는 값)`);
}
const have = gh(['secret', 'list', '-R', repo]);
console.log(/CLAUDE_CODE_OAUTH_TOKEN/.test(have) ? '- CLAUDE_CODE_OAUTH_TOKEN: 이미 있어요' : '- CLAUDE_CODE_OAUTH_TOKEN: 아직 없어요. 이어서 토큰을 넣어 주세요.');

execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'state.js'), 'push'], { cwd: ROOT, stdio: 'inherit' });
console.log('\n준비가 끝났어요.');
