-- "지금 소식 받기" 요청 한 번이 한 줄. 누가 언제 눌렀는지와 결과를 적는다.
-- 여러 번 실행해도 되게 썼다.
create table if not exists public.briefs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  discord_id text,
  name text,
  status text not null default 'pending' check (status in ('pending', 'done', 'error')),
  payload jsonb,
  created_at timestamptz not null default now(),
  done_at timestamptz
);

create index if not exists briefs_user_time on public.briefs (user_id, created_at desc);
create index if not exists briefs_time on public.briefs (created_at desc);

-- 로그인한 사람은 자기 줄만 읽을 수 있다. 쓰기는 서버(함수와 GitHub 실행)만 한다.
alter table public.briefs enable row level security;
drop policy if exists "자기 요청만 읽기" on public.briefs;
create policy "자기 요청만 읽기" on public.briefs for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.briefs from anon, authenticated;
grant select on public.briefs to authenticated;
