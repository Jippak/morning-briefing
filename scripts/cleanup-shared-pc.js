// 공용 PC에서 주말 수집을 마친 뒤 비밀 값을 지운다. 노트북으로 옮긴 다음에 실행한다.
// 지우는 것: .env(키), data/kakao-token.json(카카오 연결), profile.json(내 조건)
// 남기는 것: docs(브리핑 페이지), data/state.json(쌓인 기록)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../src/util.js';

for (const rel of ['.env', 'data/kakao-token.json', 'profile.json']) {
  const f = path.join(ROOT, rel);
  if (fs.existsSync(f)) {
    fs.rmSync(f);
    console.log(`지움: ${rel}`);
  } else console.log(`없음: ${rel}`);
}
console.log('\n카카오 개발자 사이트(developers.kakao.com)의 "내 애플리케이션"에서 연결을 끊고 싶으면 앱을 지우거나 키를 재발급하세요.');
