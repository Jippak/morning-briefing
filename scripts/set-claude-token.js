// Claude 토큰을 GitHub 비밀 칸에 넣는다. 붙여 넣지 않아도 되게, 복사해 둔 것(클립보드)을 읽어서 모양을 확인한 뒤 넣는다.
// 토큰 글자는 화면에 찍지 않는다. 넣은 뒤에는 클립보드를 비운다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import readline from 'node:readline/promises';
import { execFileSync } from 'node:child_process';

const GH = fs.existsSync('C:/Program Files/GitHub CLI/gh.exe') ? 'C:/Program Files/GitHub CLI/gh.exe' : 'gh';
const REPO = 'Jippak/morning-briefing';

// 줄이 넘어가며 섞인 빈칸·줄바꿈을 빼고, 토큰 모양이면 돌려준다
export function cleanToken(text) {
  const t = String(text || '').split(/\s+/).join('');
  return /^sk-ant-oat[A-Za-z0-9_-]{60,}$/.test(t) ? t : null;
}

const clip = () => execFileSync('powershell', ['-NoProfile', '-Command', 'Get-Clipboard -Raw'], { encoding: 'utf8' });

async function main() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  for (let i = 0; i < 5; i++) {
    await rl.question('\n위에 나온 sk-ant-oat 로 시작하는 긴 글자를 마우스로 끝까지 끌어서 고르고 Enter 로 복사한 뒤,\n여기서 Enter 를 한 번 더 눌러 주세요: ');
    let raw = '';
    try { raw = clip(); } catch { /* 클립보드를 못 읽으면 아래에서 다시 묻는다 */ }
    const token = cleanToken(raw);
    if (!token) {
      const n = raw.split(/\s+/).join('').length;
      console.log(`\n복사된 것이 토큰이 아니에요 (지금 복사된 글자 수: ${n}). sk-ant-oat 부터 맨 끝 글자까지 다시 골라 주세요.`);
      continue;
    }
    execFileSync(GH, ['secret', 'set', 'CLAUDE_CODE_OAUTH_TOKEN', '-R', REPO], { input: token, stdio: ['pipe', 'pipe', 'inherit'] });
    try { execFileSync('powershell', ['-NoProfile', '-Command', 'Set-Clipboard -Value " "']); } catch { /* 못 비워도 넘어간다 */ }
    console.log(`\n토큰을 넣었어요 (글자 수 ${token.length}). 복사해 둔 것은 지웠어요.`);
    rl.close();
    return;
  }
  rl.close();
  console.log('\n다섯 번 해도 안 됐어요. 이 창의 글을 Claude에게 알려 주세요(토큰 글자는 빼고).');
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
