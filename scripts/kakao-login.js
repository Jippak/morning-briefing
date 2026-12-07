// 카카오 "나에게 보내기" 처음 연결 (노트북에서 한 번만). 공용 PC에서는 실행하지 않는다.
// 1) .env 에 KAKAO_REST_API_KEY 를 넣고  2) npm run kakao-login  3) 뜨는 주소로 로그인하면 끝.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { loadEnv } from '../src/util.js';
import { saveToken } from '../src/kakao.js';

loadEnv();
const key = process.env.KAKAO_REST_API_KEY;
const redirect = process.env.KAKAO_REDIRECT_URI || 'http://localhost:5174/callback';
if (!key) {
  console.error('.env 에 KAKAO_REST_API_KEY 가 없어요.');
  process.exit(1);
}

const authUrl = `https://kauth.kakao.com/oauth/authorize?response_type=code&scope=talk_message&client_id=${key}&redirect_uri=${encodeURIComponent(redirect)}`;
const port = Number(new URL(redirect).port || 80);

http
  .createServer(async (req, res) => {
    const code = new URL(req.url, redirect).searchParams.get('code');
    if (!code) return res.end('code 없음');
    const body = new URLSearchParams({ grant_type: 'authorization_code', client_id: key, redirect_uri: redirect, code });
    if (process.env.KAKAO_CLIENT_SECRET) body.set('client_secret', process.env.KAKAO_CLIENT_SECRET);
    const r = await fetch('https://kauth.kakao.com/oauth/token', { method: 'POST', body });
    const t = await r.json();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (!t.refresh_token) {
      res.end('연결 실패: ' + (t.error_description || r.status));
      console.error('연결 실패', t.error, t.error_description);
    } else {
      saveToken(t);
      res.end('카카오 연결 완료. 이 창은 닫아도 됩니다.');
      console.log('카카오 연결 완료 (data/kakao-token.json, GitHub에 올라가지 않음)');
    }
    process.exit(0);
  })
  .listen(port, () => {
    console.log(`브라우저를 열었어요. 안 열리면 이 주소를 직접 열어 카카오 로그인을 해 주세요:\n${authUrl}`);
    // Windows 에서는 기본 브라우저로 바로 연다
    if (process.platform === 'win32') spawn('rundll32', ['url.dll,FileProtocolHandler', authUrl], { detached: true, stdio: 'ignore' }).unref();
  });
