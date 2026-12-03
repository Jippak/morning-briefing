// 카카오톡 "나에게 보내기". 연결 정보가 없으면(공용 PC 시험) outbox 폴더에 글로 남긴다.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, clip } from './util.js';

const TOKEN_FILE = path.join(ROOT, 'data', 'kakao-token.json');

function readToken() {
  return fs.existsSync(TOKEN_FILE) ? JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8')) : null;
}

export function saveToken(t) {
  fs.mkdirSync(path.dirname(TOKEN_FILE), { recursive: true });
  fs.writeFileSync(TOKEN_FILE, JSON.stringify({ ...t, saved_at: Date.now() }, null, 2));
}

// 연결이 약 2달마다 끊기지 않게, 보낼 때마다 새 출입증으로 바꾼다
async function refresh(token) {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: process.env.KAKAO_REST_API_KEY,
    refresh_token: token.refresh_token,
  });
  if (process.env.KAKAO_CLIENT_SECRET) body.set('client_secret', process.env.KAKAO_CLIENT_SECRET);
  const res = await fetch('https://kauth.kakao.com/oauth/token', { method: 'POST', body });
  if (!res.ok) throw new Error(`카카오 연결 갱신 실패 HTTP ${res.status} (npm run kakao-login 으로 다시 로그인)`);
  const t = await res.json();
  const merged = { ...token, ...t }; // 새 refresh_token 이 없으면 예전 것을 그대로 쓴다
  saveToken(merged);
  return merged;
}

export async function sendToMe({ title, body, url }) {
  const text = clip(`${title}\n\n${body}`, 195); // 카톡 기본 메시지는 약 200자
  const token = readToken();
  if (!token || !process.env.KAKAO_REST_API_KEY) {
    const dir = path.join(ROOT, 'outbox');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}.txt`);
    fs.writeFileSync(file, `${text}\n\n[전체 보기] ${url}\n`);
    console.log(`\n[카톡 대신 저장] ${path.relative(ROOT, file)}\n${text}\n[전체 보기] ${url}`);
    return { sent: false, file };
  }
  const fresh = await refresh(token);
  const template = {
    object_type: 'text',
    text,
    link: { web_url: url, mobile_web_url: url },
    button_title: '전체 보기',
  };
  const res = await fetch('https://kapi.kakao.com/v2/api/talk/memo/default/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fresh.access_token}` },
    body: new URLSearchParams({ template_object: JSON.stringify(template) }),
  });
  if (!res.ok) throw new Error(`카톡 보내기 실패 HTTP ${res.status}: ${await res.text()}`);
  return { sent: true };
}
