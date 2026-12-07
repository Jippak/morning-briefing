// 카카오톡 연결 시험: "나에게 보내기"로 짧은 글 한 통을 보낸다. (GitHub 에서 mode=kakao 로 돌린다)
import { loadEnv } from '../src/util.js';
import { sendToMe, kakaoReady } from '../src/kakao.js';

loadEnv();
if (!kakaoReady()) {
  console.error('카카오 연결이 없어요. 노트북에서 "카카오 다시 로그인.bat"을 먼저 눌러 주세요.');
  process.exit(1);
}
const where = process.env.GITHUB_ACTIONS ? 'GitHub 서버' : '노트북';
const base = (process.env.PAGES_BASE_URL || 'https://www.gov.kr').replace(/[/]$/, '');
const r = await sendToMe({ title: '[아침 브리핑] 카카오톡 연결 시험', body: `${where}에서 보낸 시험 메시지예요. 이 글이 보이면 노트북이 꺼져 있어도 카톡이 와요.`, url: base + '/index.html' });
console.log(r.sent === false ? '보내지 못했어요' : `카카오톡으로 보냈어요 (${where})`);
