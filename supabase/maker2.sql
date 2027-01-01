-- ============================================================
-- 민왕 게임 공방(/make) 2차 · 로그인, 친구, 채팅, 코딩 작품
-- maker.sql을 먼저 실행한 뒤 실행해요. 여러 번 실행해도 안전해요.
-- 로그인은 별명 + 숫자 비밀번호뿐이에요(이메일·전화번호를 받지 않아요).
-- 비밀번호와 로그인 열쇠는 그대로 저장하지 않고 바꾼 값(해시)만 저장해요.
-- ============================================================

create table if not exists public.mk_users (
  id         text primary key,                 -- 친구 코드 (6글자)
  ts         timestamptz not null default now(),
  nick       text not null check (char_length(nick) between 2 and 10),
  avatar     text not null default '🐱' check (char_length(avatar) between 1 and 8),
  salt       text not null,
  pin_hash   text not null,
  vid        text,
  fails      int not null default 0,
  lock_until timestamptz,
  banned     boolean not null default false
);
create table if not exists public.mk_sessions (
  tok_hash text primary key,
  uid      text not null references public.mk_users(id) on delete cascade,
  ts       timestamptz not null default now()
);
-- 친구: (a → b) 한 줄이 '신청', 서로 ok=true 두 줄이면 '친구'
create table if not exists public.mk_friends (
  a text not null, b text not null, ok boolean not null default false,
  seen bigint not null default 0,              -- a가 b의 말을 어디까지 읽었나
  ts timestamptz not null default now(),
  primary key (a, b)
);
create index if not exists mk_friends_b on public.mk_friends (b);
create table if not exists public.mk_msgs (
  id bigserial primary key, ts timestamptz not null default now(),
  s text not null, r text not null,            -- 보낸 사람, 받는 사람
  txt text not null check (char_length(txt) between 1 and 200),
  reported boolean not null default false
);
create index if not exists mk_msgs_pair on public.mk_msgs (least(s, r), greatest(s, r), id);
create index if not exists mk_msgs_s on public.mk_msgs (s, ts desc);

alter table public.mk_games add column if not exists uid text;
alter table public.mk_games add column if not exists code text check (code is null or char_length(code) <= 600000);
alter table public.mk_games add column if not exists listed boolean not null default true;
alter table public.mk_games drop constraint if exists mk_games_tpl_check;
alter table public.mk_games add constraint mk_games_tpl_check check (tpl in ('stack','run','catch','js','html','scratch','entry'));
create index if not exists mk_games_uid on public.mk_games (uid, ts desc);

alter table public.mk_users    enable row level security;
alter table public.mk_sessions enable row level security;
alter table public.mk_friends  enable row level security;
alter table public.mk_msgs     enable row level security;
-- 관리자만 표를 직접 봐요 (신고된 대화 확인, 코딩 작품 공개 허용 등)
drop policy if exists mk_users_adm on public.mk_users;
create policy mk_users_adm on public.mk_users for all to authenticated using (public.mw_is_admin()) with check (public.mw_is_admin());
drop policy if exists mk_friends_adm on public.mk_friends;
create policy mk_friends_adm on public.mk_friends for select to authenticated using (public.mw_is_admin());
drop policy if exists mk_msgs_adm on public.mk_msgs;
create policy mk_msgs_adm on public.mk_msgs for select to authenticated using (public.mw_is_admin());

create or replace function public.mk_hash(t text) returns text
language sql immutable set search_path = public as $$ select encode(sha256(convert_to(coalesce(t,''), 'UTF8')), 'hex') $$;

-- 로그인 열쇠 → 사용자 번호 (없으면 null)
create or replace function public.mk_uid(p_tok text) returns text
language sql stable security definer set search_path = public as $$
  select s.uid from public.mk_sessions s join public.mk_users u on u.id = s.uid
  where p_tok is not null and s.tok_hash = public.mk_hash(p_tok) and not u.banned;
$$;
create or replace function public.mk_need(p_tok text) returns text
language plpgsql stable security definer set search_path = public as $$
declare v text := public.mk_uid(p_tok);
begin if v is null then raise exception 'no_login'; end if; return v; end $$;

create or replace function public.mk_session(p_uid text) returns json
language plpgsql security definer set search_path = public as $$
declare v_tok text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''); u public.mk_users;
begin
  insert into public.mk_sessions (tok_hash, uid) values (public.mk_hash(v_tok), p_uid);
  delete from public.mk_sessions where uid = p_uid and tok_hash not in
    (select tok_hash from public.mk_sessions where uid = p_uid order by ts desc limit 5);
  select * into u from public.mk_users where id = p_uid;
  return json_build_object('tok', v_tok, 'id', u.id, 'nick', u.nick, 'avatar', u.avatar);
end $$;

-- 새 계정 만들기
create or replace function public.mk_signup(p_nick text, p_avatar text, p_pin text, p_vid text)
returns json language plpgsql security definer set search_path = public as $$
declare v_id text; v_nick text := btrim(coalesce(p_nick,'')); v_salt text := replace(gen_random_uuid()::text, '-', '');
  c text := 'abcdefghjkmnpqrstuvwxyz23456789'; i int; n int := 0;
begin
  if char_length(v_nick) < 2 or char_length(v_nick) > 10 then raise exception 'bad_nick'; end if;
  if public.mk_bad(v_nick) then raise exception 'bad_word'; end if;
  if coalesce(p_pin,'') !~ '^[0-9]{4,6}$' then raise exception 'bad_pin'; end if;
  if p_vid is null or char_length(p_vid) < 8 or char_length(p_vid) > 40 then raise exception 'bad_vid'; end if;
  if char_length(coalesce(p_avatar,'')) < 1 or char_length(p_avatar) > 8 or p_avatar ~ '[<>&"'']' then raise exception 'bad_avatar'; end if;
  if (select count(*) from public.mk_users where vid = p_vid) >= 5 then raise exception 'too_many'; end if;
  loop
    v_id := '';
    for i in 1..6 loop v_id := v_id || substr(c, 1 + floor(random() * length(c))::int, 1); end loop;
    exit when not exists (select 1 from public.mk_users where id = v_id);
    n := n + 1; if n > 20 then raise exception 'id_fail'; end if;
  end loop;
  insert into public.mk_users (id, nick, avatar, salt, pin_hash, vid) values (v_id, v_nick, p_avatar, v_salt, public.mk_hash(v_salt || p_pin), p_vid);
  return public.mk_session(v_id);
end $$;

-- 로그인 (5번 틀리면 10분 쉬어요). 틀렸을 때는 {"err": ...}를 돌려줘요.
create or replace function public.mk_login(p_id text, p_pin text)
returns json language plpgsql security definer set search_path = public as $$
declare u public.mk_users;
begin
  select * into u from public.mk_users where id = lower(btrim(coalesce(p_id,'')));
  if u.id is null or u.banned then return json_build_object('err', 'bad_login'); end if;
  if u.lock_until is not null and u.lock_until > now() then return json_build_object('err', 'locked'); end if;
  if u.pin_hash <> public.mk_hash(u.salt || coalesce(p_pin,'')) then
    if u.fails + 1 >= 5 then update public.mk_users set fails = 0, lock_until = now() + interval '10 minutes' where id = u.id;
    else update public.mk_users set fails = fails + 1 where id = u.id; end if;
    return json_build_object('err', 'bad_login');
  end if;
  update public.mk_users set fails = 0, lock_until = null where id = u.id;
  return public.mk_session(u.id);
end $$;

create or replace function public.mk_logout(p_tok text) returns void
language sql security definer set search_path = public as $$
  delete from public.mk_sessions where tok_hash = public.mk_hash(p_tok);
$$;

-- 내 정보 + 안 읽은 말 수 + 받은 친구 신청 수
create or replace function public.mk_me(p_tok text) returns json
language plpgsql stable security definer set search_path = public as $$
declare me text := public.mk_need(p_tok);
begin
  return (select json_build_object('id', u.id, 'nick', u.nick, 'avatar', u.avatar,
    'unread', (select count(*) from public.mk_friends f join public.mk_msgs m on m.s = f.b and m.r = f.a and m.id > f.seen where f.a = me and f.ok),
    'reqs', (select count(*) from public.mk_friends f where f.b = me and not f.ok))
    from public.mk_users u where u.id = me);
end $$;

create or replace function public.mk_avatar_set(p_tok text, p_avatar text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := public.mk_need(p_tok);
begin
  if char_length(coalesce(p_avatar,'')) < 1 or char_length(p_avatar) > 8 or p_avatar ~ '[<>&"'']' then raise exception 'bad_avatar'; end if;
  update public.mk_users set avatar = p_avatar where id = me;
end $$;

-- 친구 신청 (상대가 먼저 신청했으면 바로 친구가 돼요) → 'sent' | 'ok'
create or replace function public.mk_friend_add(p_tok text, p_id text) returns text
language plpgsql security definer set search_path = public as $$
declare me text := public.mk_need(p_tok); t text := lower(btrim(coalesce(p_id,''))); f public.mk_friends;
begin
  if t = me then raise exception 'self'; end if;
  if not exists (select 1 from public.mk_users where id = t and not banned) then raise exception 'no_user'; end if;
  select * into f from public.mk_friends where a = me and b = t;
  if f.a is not null then return case when f.ok then 'ok' else 'sent' end; end if;
  if exists (select 1 from public.mk_friends where a = t and b = me) then
    update public.mk_friends set ok = true where a = t and b = me;
    insert into public.mk_friends (a, b, ok) values (me, t, true);
    return 'ok';
  end if;
  if (select count(*) from public.mk_friends where a = me and not ok) >= 30 then raise exception 'too_many'; end if;
  insert into public.mk_friends (a, b) values (me, t);
  return 'sent';
end $$;

-- 친구 끊기 · 신청 거절 · 신청 취소
create or replace function public.mk_friend_remove(p_tok text, p_id text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := public.mk_need(p_tok); t text := lower(btrim(coalesce(p_id,'')));
begin
  delete from public.mk_friends where (a = me and b = t) or (a = t and b = me);
end $$;

create or replace function public.mk_friends_list(p_tok text) returns json
language plpgsql stable security definer set search_path = public as $$
declare me text := public.mk_need(p_tok);
begin
  return json_build_object(
    'friends', (select coalesce(json_agg(x order by x.unread desc, x.nick), '[]'::json) from (
      select u.id, u.nick, u.avatar,
        (select count(*) from public.mk_msgs m where m.s = f.b and m.r = me and m.id > f.seen) as unread
      from public.mk_friends f join public.mk_users u on u.id = f.b where f.a = me and f.ok and not u.banned) x),
    'got', (select coalesce(json_agg(json_build_object('id', u.id, 'nick', u.nick, 'avatar', u.avatar)), '[]'::json)
      from public.mk_friends f join public.mk_users u on u.id = f.a where f.b = me and not f.ok and not u.banned),
    'sent', (select coalesce(json_agg(json_build_object('id', u.id, 'nick', u.nick, 'avatar', u.avatar)), '[]'::json)
      from public.mk_friends f join public.mk_users u on u.id = f.b where f.a = me and not f.ok));
end $$;

-- 채팅: 친구끼리만. 나쁜 말·연락처·링크·다른 앱으로 부르는 말은 보낼 수 없어요.
create or replace function public.mk_chat_send(p_tok text, p_to text, p_txt text) returns bigint
language plpgsql security definer set search_path = public as $$
declare me text := public.mk_need(p_tok); t text := lower(btrim(coalesce(p_to,''))); v text := btrim(coalesce(p_txt,'')); v_id bigint;
begin
  if char_length(v) < 1 or char_length(v) > 200 then raise exception 'bad_txt'; end if;
  if not exists (select 1 from public.mk_friends where a = me and b = t and ok) then raise exception 'not_friend'; end if;
  if public.mk_bad(v) then raise exception 'bad_word'; end if;
  if regexp_replace(v, '[\s\-\.]', '', 'g') ~ '[0-9]{7,}'
     or v ~* '(https?:|www\.|\.com|\.net|\.kr|\.io|@|카톡|카카오|오픈채팅|인스타|디엠|텔레그램|디스코드|라인아이디|전화번호|핸드폰번호|집주소|사는곳|비밀번호)'
  then raise exception 'no_contact'; end if;
  if (select count(*) from public.mk_msgs where s = me and ts > now() - interval '1 minute') >= 20 then raise exception 'slow'; end if;
  insert into public.mk_msgs (s, r, txt) values (me, t, v) returning id into v_id;
  return v_id;
end $$;

create or replace function public.mk_chat_list(p_tok text, p_with text, p_after bigint default 0) returns json
language plpgsql security definer set search_path = public as $$
declare me text := public.mk_need(p_tok); t text := lower(btrim(coalesce(p_with,''))); r json;
begin
  if not exists (select 1 from public.mk_friends where a = me and b = t and ok) then raise exception 'not_friend'; end if;
  select coalesce(json_agg(x order by x.id), '[]'::json) into r from (
    select m.id, (m.s = me) as me, m.txt, m.ts from public.mk_msgs m
    where least(m.s, m.r) = least(me, t) and greatest(m.s, m.r) = greatest(me, t) and m.id > coalesce(p_after, 0)
    order by m.id desc limit 80) x;
  update public.mk_friends set seen = greatest(seen, coalesce((select max(id) from public.mk_msgs where s = t and r = me), 0)) where a = me and b = t;
  return r;
end $$;

create or replace function public.mk_chat_report(p_tok text, p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare me text := public.mk_need(p_tok);
begin update public.mk_msgs set reported = true where id = p_id and r = me; end $$;

-- 프로필 (게임 목록: 공개 작품 + 나·친구에게는 친구 공개 작품까지)
create or replace function public.mk_profile(p_id text, p_tok text default null) returns json
language plpgsql stable security definer set search_path = public as $$
declare me text := public.mk_uid(p_tok); t text := lower(btrim(coalesce(p_id,''))); v_rel text; u public.mk_users;
begin
  select * into u from public.mk_users where id = t and not banned;
  if u.id is null then return null; end if;
  v_rel := case
    when me is null then 'guest' when me = t then 'me'
    when exists (select 1 from public.mk_friends where a = me and b = t and ok) then 'ok'
    when exists (select 1 from public.mk_friends where a = me and b = t) then 'sent'
    when exists (select 1 from public.mk_friends where a = t and b = me) then 'got' else 'none' end;
  return json_build_object('id', u.id, 'nick', u.nick, 'avatar', u.avatar, 'rel', v_rel,
    'games', (select coalesce(json_agg(x order by x.ts desc), '[]'::json) from (
      select g.id, g.tpl, g.title, g.nick, g.cfg, g.likes, g.plays, g.remixes, g.ts, g.listed
      from public.mk_games g where g.uid = t and not g.hidden and (g.listed or v_rel in ('me','ok'))
      order by g.ts desc limit 60) x));
end $$;

-- 게임 올리기 (2차): 로그인했으면 내 계정에 붙고, 코딩 작품(js·html·scratch·entry)은 로그인해야 올릴 수 있어요.
-- 코딩 작품은 처음에는 주소를 아는 사람과 친구에게만 보여요(listed=false). 관리자가 확인하고 listed를 켜면 모두에게 보여요.
drop function if exists public.mk_publish(text,text,text,jsonb,text,text);
create or replace function public.mk_publish(p_tpl text, p_title text, p_nick text, p_cfg jsonb, p_parent text, p_vid text, p_tok text default null, p_code text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_id text; v_title text := btrim(coalesce(p_title,'')); v_nick text := btrim(coalesce(p_nick,''));
  me text := public.mk_uid(p_tok); v_coded boolean := p_tpl in ('js','html','scratch','entry'); v_cfg jsonb := p_cfg; v_code text := null;
  c text := 'abcdefghijkmnpqrstuvwxyz23456789'; i int; n int := 0;
begin
  if p_tpl not in ('stack','run','catch','js','html','scratch','entry') then raise exception 'bad_tpl'; end if;
  if me is not null then select nick into v_nick from public.mk_users where id = me; end if;
  if v_coded and me is null then raise exception 'no_login'; end if;
  if char_length(v_title) < 1 or char_length(v_title) > 24 then raise exception 'bad_title'; end if;
  if char_length(v_nick) < 1 or char_length(v_nick) > 10 then raise exception 'bad_nick'; end if;
  if p_vid is null or char_length(p_vid) < 8 or char_length(p_vid) > 40 then raise exception 'bad_vid'; end if;
  if p_tpl in ('js','html') then
    if p_code is null or char_length(p_code) < 1 then raise exception 'bad_code'; end if;
    if char_length(p_code) > 600000 then raise exception 'too_big'; end if;
    v_code := p_code;
    -- 민왕월드 게임을 복사해 고친 작품이면 어떤 게임에서 왔는지만 남겨요
    v_cfg := case when coalesce(p_cfg->>'from','') ~ '^mw:[a-z0-9-]{1,30}$' then jsonb_build_object('from', p_cfg->>'from') else '{}'::jsonb end;
  elsif p_tpl in ('scratch','entry') then
    if coalesce(p_cfg->>'pid','') !~ '^[0-9a-f]{1,40}$' then raise exception 'bad_link'; end if;
    v_cfg := jsonb_build_object('pid', p_cfg->>'pid');
  end if;
  if jsonb_typeof(v_cfg) is distinct from 'object' or octet_length(v_cfg::text) > 2000 then raise exception 'bad_cfg'; end if;
  if public.mk_bad(v_title) or public.mk_bad(v_nick) then raise exception 'bad_word'; end if;
  if (select count(*) from public.mk_games where vid = p_vid and ts > now() - interval '1 day') >= 30 then raise exception 'too_many'; end if;
  if p_parent is not null and not exists (select 1 from public.mk_games where id = p_parent) then p_parent := null; end if;
  loop
    v_id := '';
    for i in 1..7 loop v_id := v_id || substr(c, 1 + floor(random() * length(c))::int, 1); end loop;
    exit when not exists (select 1 from public.mk_games where id = v_id);
    n := n + 1; if n > 20 then raise exception 'id_fail'; end if;
  end loop;
  insert into public.mk_games (id, tpl, title, nick, cfg, parent, vid, uid, code, listed)
    values (v_id, p_tpl, v_title, v_nick, v_cfg, p_parent, p_vid, me, v_code, not v_coded);
  if p_parent is not null then update public.mk_games set remixes = remixes + 1 where id = p_parent; end if;
  return v_id;
end $$;

drop function if exists public.mk_get(text,text);
create or replace function public.mk_get(p_id text, p_vid text default null, p_tok text default null)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object('id', g.id, 'tpl', g.tpl, 'title', g.title, 'nick', g.nick, 'cfg', g.cfg, 'code', g.code,
    'parent', g.parent, 'likes', g.likes, 'plays', g.plays, 'remixes', g.remixes, 'ts', g.ts, 'listed', g.listed, 'uid', g.uid,
    'avatar', (select u.avatar from public.mk_users u where u.id = g.uid),
    'liked', exists (select 1 from public.mk_likes l where l.game = g.id and l.vid = p_vid),
    'mine', g.vid = p_vid or g.uid = public.mk_uid(p_tok))
  from public.mk_games g where g.id = p_id and not g.hidden;
$$;

drop function if exists public.mk_list(text,int,text);
create or replace function public.mk_list(p_sort text default 'new', p_limit int default 24, p_vid text default null, p_tok text default null)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x), '[]'::json) from (
    select g.id, g.tpl, g.title, g.nick, g.cfg, g.likes, g.plays, g.remixes, g.ts, g.listed
    from public.mk_games g
    where not g.hidden and case when p_sort = 'mine' then (g.vid = p_vid or g.uid = public.mk_uid(p_tok)) else g.listed end
    order by case when p_sort = 'hot' then g.likes * 3 + g.plays + g.remixes * 5 else 0 end desc, g.ts desc
    limit least(greatest(coalesce(p_limit, 24), 1), 60)
  ) x;
$$;

revoke all on function public.mk_hash(text), public.mk_uid(text), public.mk_need(text), public.mk_session(text) from public, anon, authenticated;
revoke all on function public.mk_signup(text,text,text,text), public.mk_login(text,text), public.mk_logout(text), public.mk_me(text),
  public.mk_avatar_set(text,text), public.mk_friend_add(text,text), public.mk_friend_remove(text,text), public.mk_friends_list(text),
  public.mk_chat_send(text,text,text), public.mk_chat_list(text,text,bigint), public.mk_chat_report(text,bigint), public.mk_profile(text,text),
  public.mk_publish(text,text,text,jsonb,text,text,text,text), public.mk_get(text,text,text), public.mk_list(text,int,text,text) from public;
grant execute on function public.mk_signup(text,text,text,text), public.mk_login(text,text), public.mk_logout(text), public.mk_me(text),
  public.mk_avatar_set(text,text), public.mk_friend_add(text,text), public.mk_friend_remove(text,text), public.mk_friends_list(text),
  public.mk_chat_send(text,text,text), public.mk_chat_list(text,text,bigint), public.mk_chat_report(text,bigint), public.mk_profile(text,text),
  public.mk_publish(text,text,text,jsonb,text,text,text,text), public.mk_get(text,text,text), public.mk_list(text,int,text,text) to anon, authenticated;

-- ============================================================
-- 사이트 안에서 AI에게 부탁하기 (api/make-ai.js가 불러요)
-- 로그인한 사람만, 한 사람 하루 5번 · 모두 합쳐 하루 100번까지. 숫자를 바꾸려면 아래 함수의 숫자를 고쳐요.
-- ============================================================
create table if not exists public.mk_ai_log (
  id bigserial primary key, ts timestamptz not null default now(),
  uid text not null, kind text, n_in int
);
create index if not exists mk_ai_log_uid on public.mk_ai_log (uid, ts desc);
create index if not exists mk_ai_log_ts on public.mk_ai_log (ts desc);
alter table public.mk_ai_log enable row level security;
drop policy if exists mk_ai_log_adm on public.mk_ai_log;
create policy mk_ai_log_adm on public.mk_ai_log for select to authenticated using (public.mw_is_admin());

create or replace function public.mk_ai_begin(p_tok text, p_kind text, p_in int) returns json
language plpgsql security definer set search_path = public as $$
declare me text := public.mk_need(p_tok); v_used int; v_user_max int := 5; v_all_max int := 100;
begin
  select count(*) into v_used from public.mk_ai_log where uid = me and ts > now() - interval '1 day';
  if v_used >= v_user_max then raise exception 'ai_limit'; end if;
  if (select count(*) from public.mk_ai_log where ts > now() - interval '1 day') >= v_all_max then raise exception 'ai_busy'; end if;
  insert into public.mk_ai_log (uid, kind, n_in) values (me, left(coalesce(p_kind,''), 8), least(greatest(coalesce(p_in, 0), 0), 1000000));
  return json_build_object('left', v_user_max - v_used - 1);
end $$;
revoke all on function public.mk_ai_begin(text,text,int) from public;
grant execute on function public.mk_ai_begin(text,text,int) to anon, authenticated;
