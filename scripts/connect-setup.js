// 디스코드·수파베이스 연결 준비물 받기: 값을 복사하면 알아채서 .env 에 적는다.
// 값은 화면에 찍지 않는다. 이미 받은 값은 건너뛰므로, 빠진 것만 다시 받을 때도 이 파일을 돌리면 된다.
// 쓰는 법: node scripts/connect-setup.js        (빠진 것만)
//          node scripts/connect-setup.js 다시   (전부 다시)
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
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

// 복사만 하면 알아챈다: 클립보드를 지켜보다가, 준비물 모양에 맞는 값이 복사되면 바로 받아 적는다.
// 검은 창을 누르거나 Enter 를 칠 필요가 없다. 창을 마우스로 누르면 '선택 모드'가 되어
// 복사해 둔 값이 바뀌거나 창이 멈출 수 있어서, 창을 건드리지 않아도 되게 만들었다.
const WATCH = "$l='';while($true){$c=Get-Clipboard -Raw;if($c -ne $l){$l=$c;[Console]::Out.WriteLine([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([string]$c)))};Start-Sleep -Milliseconds 400}";

async function main() {
  const file = path.join(ROOT, '.env');
  const again = Boolean(process.argv[2]);
  const done = new Set();
  const missing = () => ITEMS.filter((i) => !done.has(i.key) && (again || !has(fs.readFileSync(file, 'utf8'), i.key)));
  if (!missing().length) {
    console.log('다섯 가지를 이미 모두 받았어요. Claude에게 "넣었어"라고 알려 주세요.');
    return;
  }
  console.log('이 창은 그대로 두고, 아래 값을 하나씩 "복사"만 해 주세요. 순서는 상관없어요.');
  console.log('복사하면 이 창이 알아채고 [받았어요]라고 적어요.');
  console.log('이 창을 마우스로 누르거나, 글자를 치거나, 붙여 넣을 필요는 없어요.\n');
  console.log('아직 없는 것:');
  for (const i of missing()) console.log(`  - ${i.name} (${i.hint})`);
  console.log('\n기다리는 중…\n');

  const ps = spawn('powershell', ['-NoProfile', '-Command', WATCH], { stdio: ['ignore', 'pipe', 'ignore'] });
  const stop = () => { try { ps.kill(); } catch { /* 이미 끝남 */ } };
  process.on('SIGINT', () => { stop(); process.exit(0); });
  for await (const line of readline.createInterface({ input: ps.stdout })) {
    let raw = '';
    try { raw = Buffer.from(line.trim(), 'base64').toString('utf8'); } catch { continue; }
    const item = missing().find((i) => valid(i, raw));
    if (!item) continue;
    fs.writeFileSync(file, setLine(fs.readFileSync(file, 'utf8'), item.key, valid(item, raw)));
    done.add(item.key);
    const left = missing();
    console.log(`[받았어요] ${item.name}${left.length ? `   (남은 것: ${left.map((i) => i.name).join(', ')})` : ''}`);
    if (!left.length) break;
  }
  stop();
  try { execFileSync('powershell', ['-NoProfile', '-Command', 'Set-Clipboard -Value " "']); } catch { /* 못 비워도 넘어간다 */ }
  console.log('\n다섯 가지를 모두 받았어요. 복사해 둔 것은 지웠어요. Claude에게 "넣었어"라고 알려 주세요.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
