-- 디스코드에서 슬랙으로 바꾸면서(2026-12-08) 사용자 번호 칸 이름을 바꾼다. 여러 번 실행해도 되게 썼다.
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'briefs' and column_name = 'discord_id') then
    alter table public.briefs rename column discord_id to slack_id;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'briefs' and column_name = 'slack_id') then
    alter table public.briefs add column slack_id text;
  end if;
end $$;
-- 예전 디스코드 번호는 슬랙에서 쓸 수 없으니 비운다
update public.briefs set slack_id = null where slack_id is not null and slack_id !~ '^[UW][A-Z0-9]{6,14}$';
