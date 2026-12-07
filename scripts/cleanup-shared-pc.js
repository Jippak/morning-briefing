// 공용 PC에서 주말 수집을 마친 뒤 비밀 값을 지운다. 노트북으로 옮긴 다음에 실행한다.
// 지우는 것: .env(키), profile.json(내 조건)
// 남기는 것: docs(브리핑 페이지), data/state.json(쌓인 기록)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../src/util.js';

for (const rel of ['.env', 'profile.json']) {
  const f = path.join(ROOT, rel);
  if (fs.existsSync(f)) {
    fs.rmSync(f);
    console.log(`지움: ${rel}`);
  } else console.log(`없음: ${rel}`);
}
