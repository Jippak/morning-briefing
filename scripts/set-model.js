// AI 모델 바꾸기: .env 의 CLAUDE_MODEL 줄을 고친다. "모델 바꾸기.bat"을 더블클릭하면 돈다.
// 쓰는 법: node scripts/set-model.js        (번호로 고르기)
//          node scripts/set-model.js haiku  (바로 바꾸기)
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { ROOT } from '../src/util.js';

export const CHOICES = [
  { key: 'opus', name: 'Opus 5.5', note: '가장 꼼꼼함, 사용량 많음 (기본)' },
  { key: 'sonnet', name: 'Sonnet 5.5', note: '균형' },
  { key: 'haiku', name: 'Haiku 5.5', note: '가장 빠르고 사용량 적음' },
];

// .env 글에서 CLAUDE_MODEL 줄을 바꾸거나, 없으면 끝에 붙인다
export function setModelLine(text, key) {
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
  const i = lines.findIndex((l) => /^\s*CLAUDE_MODEL\s*=/.test(l));
  if (i >= 0) lines[i] = 'CLAUDE_MODEL=' + key;
  else {
    if (lines[lines.length - 1] === '') lines.pop();
    lines.push('CLAUDE_MODEL=' + key, '');
  }
  return lines.join(nl);
}

export const currentModel = (text) => (text.match(/^ *CLAUDE_MODEL *= *([A-Za-z0-9.-]+)/m)?.[1] || 'opus');

async function main() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return console.log('.env 파일이 없어요. .env.example 을 복사해 .env 로 만든 뒤 다시 해 주세요.');
  const text = fs.readFileSync(file, 'utf8');
  let pick = process.argv[2];
  if (!pick) {
    console.log('지금 모델: ' + currentModel(text) + '\n');
    CHOICES.forEach((c, i) => console.log(`${i + 1}. ${c.name} - ${c.note}`));
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    pick = (await rl.question('\n번호를 누르고 Enter (그냥 Enter 는 그대로 두기): ')).trim();
    rl.close();
    if (!pick) return console.log('바꾸지 않았어요.');
  }
  const c = CHOICES[Number(pick) - 1] || CHOICES.find((x) => x.key === pick.toLowerCase());
  if (!c) return console.log('모르는 모델이에요. opus, sonnet, haiku 가운데 하나를 골라 주세요.');
  fs.writeFileSync(file, setModelLine(text, c.key));
  console.log(`\n${c.name} 로 바꿨어요. 다음 브리핑부터 쓰여요.\n모델이 바뀌면 다음 브리핑 때 정책을 처음부터 다시 판정해서 몇 분 더 걸려요.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT, 'scripts', 'set-model.js')) await main();
