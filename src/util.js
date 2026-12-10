// 공통 도구: 설정 읽기, 인터넷에서 가져오기, 날짜(한국 시각), HTML 글자 처리
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// .env 파일을 읽어 process.env 에 넣는다 (따로 설치할 것 없이)
export function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

export function loadProfile() {
  const real = path.join(ROOT, 'profile.json');
  const example = path.join(ROOT, 'profile.example.json');
  const file = fs.existsSync(real) ? real : example;
  return { ...JSON.parse(fs.readFileSync(file, 'utf8')), _isExample: file === example };
}

// 오류 글에 주소를 실을 때는 물음표 뒤(열쇠가 들어 있을 수 있다)를 뗀다.
// 2026-12-07: 정부 자료 서버가 500을 내자 serviceKey 가 든 주소가 오류 글에 실려 공개 페이지에 올라간 적이 있다.
export const safeUrl = (url) => String(url).split('?')[0];

export async function fetchText(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: { 'User-Agent': 'morning-briefing-agent/0.1', ...(opts.headers || {}) },
    signal: AbortSignal.timeout(opts.timeout || 20000),
  });
  if (!res.ok) {
    const err = new Error(`${safeUrl(url)} → HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.text();
}

export async function fetchJson(url, opts) {
  return JSON.parse(await fetchText(url, opts));
}

// 한국 시각 기준 날짜·시각
export function kstNow(date = new Date()) {
  const k = new Date(date.getTime() + 9 * 3600 * 1000);
  return {
    date: k.toISOString().slice(0, 10),
    hour: k.getUTCHours(),
    label: `${k.getUTCFullYear()}년 ${k.getUTCMonth() + 1}월 ${k.getUTCDate()}일`,
  };
}

export function daysBetween(fromDate, toDate) {
  return Math.round((Date.parse(toDate) - Date.parse(fromDate)) / 86400000);
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function clip(text, max) {
  return text.length <= max ? text : text.slice(0, max - 1) + '…';
}

// 카카오톡 목록은 칸이 좁다(2026-12-11 사용자 화면으로 잼). 한글 한 자를 2, 영문·숫자·빈칸을 1로 센 너비로
// 머리글 한 줄 약 30, 제목 두 줄 약 44, 설명 한 줄 약 22 까지 보이고 넘으면 잘린다. 아래 값은 여유를 둔 것이다.
export const KAKAO = { header: 28, title: 38, desc: 20 };
export const tw = (text) => [...String(text || '')].reduce((n, ch) => n + (/[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60]/.test(ch) ? 2 : 1), 0);
// 너비 max 안에 들어가게 줄인다. 되도록 낱말 사이에서 끊고 … 를 붙인다
export function fit(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (tw(t) <= max) return t;
  let out = '';
  for (const ch of t) { if (tw(out + ch) > max - 1) break; out += ch; }
  const sp = out.lastIndexOf(' ');
  if (sp > 0 && tw(out.slice(0, sp)) >= max / 2) out = out.slice(0, sp);
  return out.replace(/[\s,·:\-—(\[]+$/, '') + '…';
}

// 출처 하나가 막혀도 나머지는 계속 돌게 감싼다
export async function safe(name, fn, fallback, problems) {
  try {
    return await fn();
  } catch (e) {
    problems.push(`${name}: ${String(e.message).replace(/\?\S*/g, '')}`); // 주소의 물음표 뒤(열쇠)는 싣지 않는다
    return fallback;
  }
}
