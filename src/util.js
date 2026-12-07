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

// 출처 하나가 막혀도 나머지는 계속 돌게 감싼다
export async function safe(name, fn, fallback, problems) {
  try {
    return await fn();
  } catch (e) {
    problems.push(`${name}: ${String(e.message).replace(/\?\S*/g, '')}`); // 주소의 물음표 뒤(열쇠)는 싣지 않는다
    return fallback;
  }
}
