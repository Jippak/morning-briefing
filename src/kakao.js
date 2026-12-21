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

// 카카오 연결이 되어 있는지(주인이 '카카오 다시 로그인'을 해 둔 경우에만 참). 안 되어 있으면 카톡은 건너뛴다
export const kakaoReady = () => Boolean(readToken() && process.env.KAKAO_REST_API_KEY);

// 항목이 2개 이상인 list 가 있으면 목록형(제목 + 항목 2~3개 + 버튼 2개), 아니면 글자형으로 보낸다.
// 카톡 목록형은 항목이 2개보다 적으면 HTTP 400(failed to parse parameter)으로 거절된다(2026-12-20 지원금 0건인 날).
// kText 가 있으면(정부24 자료를 못 받은 날) 그 글을 그대로 쓴다
const dot = (s) => (/[.!?]$/.test(s) ? s : s + '.');
export async function sendToMe({ title, body, url, list, kText, kButton }) {
  const one = list && (list.kItems || list.items).length < 2 ? (list.kItems || list.items) : null;
  if (one) {
    body = one.map((i) => [i.title, i.desc].filter(Boolean).map(dot).join('\n')).join('\n\n');
    kButton = list.buttons[0]?.title;
    url = list.buttons[0]?.url || url;
    list = null;
  }
  const text = clip(`${title}\n\n${kText || body}`, 195); // 카톡 기본 메시지는 약 200자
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
  const link = (u) => ({ web_url: u, mobile_web_url: u });
  const template = list
    ? {
        object_type: 'list',
        header_title: clip(list.kHeader || list.header, 60),
        header_link: link(url),
        contents: (list.kItems || list.items).slice(0, 3).map((it) => ({
          title: clip(it.k?.title || it.title, 60),
          description: clip(it.k?.desc ?? it.desc ?? '', 60),
          ...(it.k?.image || it.image ? { image_url: it.k?.image || it.image, image_width: 640, image_height: 640 } : {}),
          link: link(it.url || url),
        })),
        buttons: list.buttons.slice(0, 2).map((b) => ({ title: b.title, link: link(b.url) })),
      }
    : { object_type: 'text', text, link: link(url), button_title: kButton || '전체 보기' };
  const res = await fetch('https://kapi.kakao.com/v2/api/talk/memo/default/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${fresh.access_token}` },
    body: new URLSearchParams({ template_object: JSON.stringify(template) }),
  });
  if (!res.ok) throw new Error(`카톡 보내기 실패 HTTP ${res.status}: ${await res.text()}`);
  return { sent: true };
}
