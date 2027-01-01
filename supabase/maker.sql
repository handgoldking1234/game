-- ============================================================
-- 민왕 게임 공방(/make) · 아이들이 만든 게임 저장·공유
-- Supabase(iux-cloud) SQL Editor에서 한 번 실행해요. 여러 번 실행해도 안전해요.
-- 표는 밖에서 직접 읽고 쓸 수 없고, 아래 함수로만 드나들어요.
-- 이름·연락처는 모으지 않아요. 기기별 익명 ID(vid)와 별명만 써요.
-- ============================================================

create table if not exists public.mk_games (
  id      text primary key,
  ts      timestamptz not null default now(),
  tpl     text not null check (tpl in ('stack','run','catch')),
  title   text not null check (char_length(title) between 1 and 24),
  nick    text not null check (char_length(nick) between 1 and 10),
  cfg     jsonb not null check (jsonb_typeof(cfg) = 'object' and octet_length(cfg::text) <= 2000),
  parent  text,                       -- 고쳐 만들기(리믹스)의 원래 게임
  vid     text not null,              -- 만든 기기의 익명 ID
  likes   int not null default 0,
  plays   int not null default 0,
  remixes int not null default 0,
  reports int not null default 0,
  hidden  boolean not null default false
);
create index if not exists mk_games_ts    on public.mk_games (ts desc);
create index if not exists mk_games_likes on public.mk_games (likes desc, ts desc);
create index if not exists mk_games_vid   on public.mk_games (vid, ts desc);

create table if not exists public.mk_likes (
  game text not null, vid text not null, ts timestamptz not null default now(),
  primary key (game, vid)
);
create table if not exists public.mk_reports (
  game text not null, vid text not null, why text, ts timestamptz not null default now(),
  primary key (game, vid)
);
-- '말로 고치기' 요청 모음 (AI 연결 전, 아이들이 어떤 말을 하는지 모아 둬요)
create table if not exists public.mk_wishes (
  id bigserial primary key, ts timestamptz not null default now(),
  vid text not null, tpl text, txt text not null check (char_length(txt) between 1 and 100)
);
create index if not exists mk_wishes_vid on public.mk_wishes (vid, ts desc);
-- 제목·별명에 쓸 수 없는 말
create table if not exists public.mk_badwords (w text primary key);

alter table public.mk_games    enable row level security;
alter table public.mk_likes    enable row level security;
alter table public.mk_reports  enable row level security;
alter table public.mk_wishes   enable row level security;
alter table public.mk_badwords enable row level security;

-- 관리자(mw_admins에 있는 이메일)만 표를 직접 봐요
drop policy if exists mk_games_adm on public.mk_games;
create policy mk_games_adm on public.mk_games for all to authenticated using (public.mw_is_admin()) with check (public.mw_is_admin());
drop policy if exists mk_reports_adm on public.mk_reports;
create policy mk_reports_adm on public.mk_reports for select to authenticated using (public.mw_is_admin());
drop policy if exists mk_wishes_adm on public.mk_wishes;
create policy mk_wishes_adm on public.mk_wishes for select to authenticated using (public.mw_is_admin());
drop policy if exists mk_badwords_adm on public.mk_badwords;
create policy mk_badwords_adm on public.mk_badwords for all to authenticated using (public.mw_is_admin()) with check (public.mw_is_admin());

insert into public.mk_badwords (w) values
  ('시발'),('씨발'),('씨바'),('ㅅㅂ'),('ㅆㅂ'),('병신'),('ㅂㅅ'),('개새'),('새끼'),('좆'),('존나'),('졸라'),
  ('지랄'),('ㅈㄹ'),('미친놈'),('미친년'),('꺼져'),('죽어'),('죽여'),('자살'),('섹스'),('야동'),('보지'),('자지'),
  ('fuck'),('shit'),('sex'),('bitch'),('porn')
on conflict do nothing;

-- 나쁜 말이 들어 있나? (띄어쓰기·기호를 빼고 봐요)
create or replace function public.mk_bad(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.mk_badwords b
    where position(b.w in lower(regexp_replace(coalesce(t,''), '[\s\.\-_\*\!\?~,]', '', 'g'))) > 0
  );
$$;

-- 게임 올리기 → 새 게임 번호를 돌려줘요
create or replace function public.mk_publish(p_tpl text, p_title text, p_nick text, p_cfg jsonb, p_parent text, p_vid text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_id text; v_title text := btrim(coalesce(p_title,'')); v_nick text := btrim(coalesce(p_nick,''));
  c text := 'abcdefghijkmnpqrstuvwxyz23456789'; i int; n int := 0;
begin
  if p_tpl not in ('stack','run','catch') then raise exception 'bad_tpl'; end if;
  if char_length(v_title) < 1 or char_length(v_title) > 24 then raise exception 'bad_title'; end if;
  if char_length(v_nick) < 1 or char_length(v_nick) > 10 then raise exception 'bad_nick'; end if;
  if p_vid is null or char_length(p_vid) < 8 or char_length(p_vid) > 40 then raise exception 'bad_vid'; end if;
  if jsonb_typeof(p_cfg) is distinct from 'object' or octet_length(p_cfg::text) > 2000 then raise exception 'bad_cfg'; end if;
  if public.mk_bad(v_title) or public.mk_bad(v_nick) then raise exception 'bad_word'; end if;
  if (select count(*) from public.mk_games where vid = p_vid and ts > now() - interval '1 day') >= 30 then raise exception 'too_many'; end if;
  if p_parent is not null and not exists (select 1 from public.mk_games where id = p_parent) then p_parent := null; end if;
  loop
    v_id := '';
    for i in 1..7 loop v_id := v_id || substr(c, 1 + floor(random() * length(c))::int, 1); end loop;
    exit when not exists (select 1 from public.mk_games where id = v_id);
    n := n + 1; if n > 20 then raise exception 'id_fail'; end if;
  end loop;
  insert into public.mk_games (id, tpl, title, nick, cfg, parent, vid) values (v_id, p_tpl, v_title, v_nick, p_cfg, p_parent, p_vid);
  if p_parent is not null then update public.mk_games set remixes = remixes + 1 where id = p_parent; end if;
  return v_id;
end $$;

-- 게임 하나 불러오기 (가려진 게임은 안 보여요)
create or replace function public.mk_get(p_id text, p_vid text default null)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('id', g.id, 'tpl', g.tpl, 'title', g.title, 'nick', g.nick, 'cfg', g.cfg,
    'parent', g.parent, 'likes', g.likes, 'plays', g.plays, 'remixes', g.remixes, 'ts', g.ts,
    'liked', exists (select 1 from public.mk_likes l where l.game = g.id and l.vid = p_vid),
    'mine', g.vid = p_vid)
  from public.mk_games g where g.id = p_id and not g.hidden;
$$;

-- 목록 (p_sort: new 최신 | hot 인기 | mine 내가 만든 것)
create or replace function public.mk_list(p_sort text default 'new', p_limit int default 24, p_vid text default null)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x), '[]'::json) from (
    select g.id, g.tpl, g.title, g.nick, g.cfg, g.likes, g.plays, g.remixes, g.ts
    from public.mk_games g
    where not g.hidden and (p_sort <> 'mine' or g.vid = p_vid)
    order by case when p_sort = 'hot' then g.likes * 3 + g.plays + g.remixes * 5 else 0 end desc, g.ts desc
    limit least(greatest(coalesce(p_limit, 24), 1), 60)
  ) x;
$$;

create or replace function public.mk_play(p_id text) returns void
language sql security definer set search_path = public as $$
  update public.mk_games set plays = plays + 1 where id = p_id and not hidden;
$$;

-- 좋아요 켜기/끄기 (기기 하나에 한 번)
create or replace function public.mk_like(p_id text, p_vid text)
returns json language plpgsql security definer set search_path = public as $$
declare v_on boolean; v_n int;
begin
  if p_vid is null or char_length(p_vid) < 8 or char_length(p_vid) > 40 then raise exception 'bad_vid'; end if;
  if not exists (select 1 from public.mk_games where id = p_id and not hidden) then raise exception 'no_game'; end if;
  if exists (select 1 from public.mk_likes where game = p_id and vid = p_vid) then
    delete from public.mk_likes where game = p_id and vid = p_vid; v_on := false;
  else
    insert into public.mk_likes (game, vid) values (p_id, p_vid); v_on := true;
  end if;
  update public.mk_games set likes = (select count(*) from public.mk_likes where game = p_id) where id = p_id returning likes into v_n;
  return json_build_object('on', v_on, 'likes', v_n);
end $$;

-- 신고 (서로 다른 기기 3곳에서 신고하면 자동으로 가려요)
create or replace function public.mk_report(p_id text, p_vid text, p_why text)
returns void language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  if p_vid is null or char_length(p_vid) < 8 or char_length(p_vid) > 40 then raise exception 'bad_vid'; end if;
  insert into public.mk_reports (game, vid, why) values (p_id, p_vid, left(coalesce(p_why,''), 40)) on conflict do nothing;
  select count(*) into v_n from public.mk_reports where game = p_id;
  update public.mk_games set reports = v_n, hidden = hidden or v_n >= 3 where id = p_id;
end $$;

-- '말로 고치기' 요청 남기기 (하루 20개까지)
create or replace function public.mk_wish(p_vid text, p_tpl text, p_txt text)
returns void language plpgsql security definer set search_path = public as $$
declare v text := btrim(coalesce(p_txt,''));
begin
  if p_vid is null or char_length(p_vid) < 8 or char_length(p_vid) > 40 then raise exception 'bad_vid'; end if;
  if char_length(v) < 1 or char_length(v) > 100 then raise exception 'bad_txt'; end if;
  if (select count(*) from public.mk_wishes where vid = p_vid and ts > now() - interval '1 day') >= 20 then raise exception 'too_many'; end if;
  insert into public.mk_wishes (vid, tpl, txt) values (p_vid, left(coalesce(p_tpl,''), 10), v);
end $$;

revoke all on function public.mk_bad(text) from public, anon, authenticated;
revoke all on function public.mk_publish(text,text,text,jsonb,text,text), public.mk_get(text,text), public.mk_list(text,int,text),
  public.mk_play(text), public.mk_like(text,text), public.mk_report(text,text,text), public.mk_wish(text,text,text) from public;
grant execute on function public.mk_publish(text,text,text,jsonb,text,text), public.mk_get(text,text), public.mk_list(text,int,text),
  public.mk_play(text), public.mk_like(text,text), public.mk_report(text,text,text), public.mk_wish(text,text,text) to anon, authenticated;
