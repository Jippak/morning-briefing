// "지금 소식 받기" 버튼이 부르는 함수.
// 로그인한 사람인지 확인하고, 누른 간격과 하루 횟수를 제한한 뒤, GitHub 실행(refresh.yml)을 한 번 부탁한다.
// GitHub 토큰은 이 함수의 비밀 값(GH_DISPATCH_PAT)에만 있고 페이지로는 나가지 않는다.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const COOLDOWN = 90; // 한 사람이 다시 누를 수 있기까지(초)
const USER_DAY = 20; // 한 사람이 하루에 누를 수 있는 횟수
const ALL_DAY = 80; // 모두 합쳐 하루에 돌릴 수 있는 횟수

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const token = (req.headers.get('Authorization') || '').replace('Bearer ', '');
  const { data: got, error: authError } = await admin.auth.getUser(token);
  const user = got?.user;
  if (authError || !user) return json({ error: 'login' }, 401);

  const ident = (user.identities || []).find((i) => i.provider === 'discord');
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const idData = (ident?.identity_data || {}) as Record<string, unknown>;
  const discordId = String(idData.provider_id || idData.sub || meta.provider_id || meta.sub || '');
  const name = String((meta.custom_claims as Record<string, unknown> | undefined)?.global_name || meta.full_name || meta.name || '').slice(0, 60);

  const now = Date.now();
  const dayAgo = new Date(now - 86400 * 1000).toISOString();
  const { data: last } = await admin.from('briefs').select('created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1);
  if (last && last[0]) {
    const wait = Math.ceil(COOLDOWN - (now - new Date(last[0].created_at).getTime()) / 1000);
    if (wait > 0) return json({ error: 'cooldown', wait }, 429);
  }
  const mine = await admin.from('briefs').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', dayAgo);
  const all = await admin.from('briefs').select('id', { count: 'exact', head: true }).gte('created_at', dayAgo);
  if ((mine.count || 0) >= USER_DAY || (all.count || 0) >= ALL_DAY) return json({ error: 'daily' }, 429);

  const { data: row, error: insertError } = await admin.from('briefs').insert({ user_id: user.id, discord_id: /^[0-9]{5,25}$/.test(discordId) ? discordId : null, name }).select('id').single();
  if (insertError || !row) return json({ error: 'save' }, 500);

  const res = await fetch(`https://api.github.com/repos/${Deno.env.get('GH_REPO')}/actions/workflows/refresh.yml/dispatches`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('GH_DISPATCH_PAT')}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'morning-briefing' },
    body: JSON.stringify({ ref: 'main', inputs: { id: row.id } }),
  });
  if (!res.ok) {
    await admin.from('briefs').update({ status: 'error', payload: { error: 'GitHub가 실행을 받지 않았어요.' }, done_at: new Date().toISOString() }).eq('id', row.id);
    return json({ error: 'dispatch', status: res.status }, 502);
  }
  return json({ id: row.id, cooldown: COOLDOWN });
});
