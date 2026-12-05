// 디스코드·수파베이스 연결 준비물 받기: 값을 하나씩 "복사한 뒤 Enter"로 받아 .env 에 적는다.
// 값은 화면에 찍지 않는다. 이미 받은 값은 건너뛰므로, 빠진 것만 다시 받을 때도 이 파일을 돌리면 된다.
// 쓰는 법: node scripts/connect-setup.js        (빠진 것만)
//          node scripts/connect-setup.js 다시   (전부 다시)
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { ROOT } from '../src/util.js';

// 정규식에는 역슬래시를 쓰지 않는다([.] [/] 로 적는다)
export const ITEMS = [
  { key: 'DISCORD_WEBHOOK_URL', name: '디스코드 웹후크 주소', hint: 'https://discord.com/api/webhooks/ 로 시작해요', re: /^https:[/][/](discord|discordapp|canary[.]discord|ptb[.]discord)[.]com[/]api[/]webhooks[/][0-9]+[/][A-Za-z0-9_-]+$/ },
  { key: 'DISCORD_INVITE_URL', name: '디스코드 서버 초대 링크', hint: 'https://discord.gg/ 로 시작해요', re: /^https:[/][/]discord[.](gg|com[/]invite)[/][A-Za-z0-9-]+$/ },
  { key: 'DISCORD_CLIENT_ID', name: '디스코드 앱의 Client ID', hint: '숫자만 17~20자리예요', re: /^[0-9]{17,20}$/ },
  { key: 'DISCORD_CLIENT_SECRET', name: '디스코드 앱의 Client Secret', hint: '영문과 숫자가 섞인 32자쯤이에요', re: /^[A-Za-z0-9_-]{24,48}$/ },
  { key: 'GH_DISPATCH_PAT', name: 'GitHub 토큰', hint: 'github_pat_ 로 시작해요', re: /^github_pat_[A-Za-z0-9_]{40,}$/ },
];

export const clean = (text) => String(text || '').split(/\s+/).join('');
export const valid = (item, text) => (item.re.test(clean(text)) ? clean(text) : null);

// .env 글에서 KEY=값 줄을 바꾸거나 끝에 붙인다
export function setLine(text, key, value) {
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/).filter((l) => !l.startsWith(key + '='));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  lines.push(`${key}=${value}`, '');
  return lines.join(nl);
}

const has = (text, key) => new RegExp('^' + key + '=.+', 'm').test(text);

async function main() {
  const file = path.join(ROOT, '.env');
  const again = Boolean(process.argv[2]);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let got = 0;
  for (const item of ITEMS) {
    if (!again && has(fs.readFileSync(file, 'utf8'), item.key)) { console.log(`- ${item.name}: 이미 받았어요`); continue; }
    for (let i = 0; i < 5; i++) {
      const a = (await rl.question(`\n[${item.name}] ${item.hint}\n복사한 뒤 여기서 Enter 를 눌러 주세요 (나중에 하려면 s 를 치고 Enter): `)).trim();
      if (a.toLowerCase() === 's') { console.log('  건너뛰었어요.'); break; }
      let raw = '';
      try { raw = execFileSync('powershell', ['-NoProfile', '-Command', 'Get-Clipboard -Raw'], { encoding: 'utf8' }); } catch { /* 아래에서 다시 묻는다 */ }
      const v = valid(item, raw);
      if (!v) { console.log(`  복사된 것이 ${item.name} 모양이 아니에요 (글자 수 ${clean(raw).length}). 다시 복사해 주세요.`); continue; }
      fs.writeFileSync(file, setLine(fs.readFileSync(file, 'utf8'), item.key, v));
      console.log('  받았어요.');
      got++;
      break;
    }
  }
  rl.close();
  try { execFileSync('powershell', ['-NoProfile', '-Command', 'Set-Clipboard -Value " "']); } catch { /* 못 비워도 넘어간다 */ }
  const left = ITEMS.filter((i) => !has(fs.readFileSync(file, 'utf8'), i.key)).map((i) => i.name);
  console.log(left.length ? `\n아직 없는 것: ${left.join(', ')}` : '\n다섯 가지를 모두 받았어요. Claude에게 "넣었어"라고 알려 주세요.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
