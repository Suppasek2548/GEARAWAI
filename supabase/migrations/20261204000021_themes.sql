-- 0021 — Theme Management (D-30): theme templates (at most 5) + each user's own theme choice.
--
-- Security layers (each one blocks bad writes on its own; nothing relies on the client):
--   1. Privileges: no INSERT / UPDATE / DELETE grant on either table for anon or authenticated. Every write
--      goes through the SECURITY DEFINER RPCs below. Column-level SELECT hides created_by / updated_by.
--   2. RLS: guests and members read Published themes only; a user reads only their own preference row.
--   3. RPCs: _assert_admin() for every admin action; set_my_theme() only ever writes auth.uid()'s row.
--      Each RPC runs in one transaction, so a failed step leaves nothing half-done.
--   4. Constraints: token contract (exact keys, lowercase #rrggbb), radius 0–24, shadow level, one Default,
--      Default and system themes must be Published.
--   5. Guard trigger (safety net for any other write path): 5-theme limit under an advisory lock, system theme
--      locked, key immutable, Default only changeable through admin_set_default_theme(), Default/system
--      theme not deletable.
-- Token keys are the same list as lib/theme-tokens.ts (tests/theme-tokens.test.mjs keeps them identical).

create type public.theme_status as enum ('draft', 'published', 'disabled');

-- ---------------------------------------------------------------------------------------------
-- Token contract
-- ---------------------------------------------------------------------------------------------
create or replace function public._theme_token_keys() returns text[]
language sql immutable set search_path = '' as $$
  select array[
    'canvas', 'canvas-alt', 'surface', 'elevated', 'line',
    'ink', 'ink-soft', 'ink-muted', 'on-primary', 'on-accent',
    'brand-primary', 'primary-hover', 'brand-secondary', 'brand-accent', 'highlight', 'highlight-bg', 'on-highlight',
    'card', 'card-border', 'action', 'action-hover', 'on-action', 'btn-secondary',
    'input', 'input-border', 'input-text', 'focus', 'dropdown', 'modal', 'link',
    'success', 'warning', 'danger', 'info'
  ]::text[]
$$;

-- true when p_tokens has exactly the contract keys and every value is a lowercase #rrggbb string
create or replace function public._theme_tokens_valid(p_tokens jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case
    when jsonb_typeof(p_tokens) is distinct from 'object' then false
    else (select coalesce(array_agg(k order by k), '{}'::text[]) from jsonb_object_keys(p_tokens) k)
           = (select array_agg(k order by k) from unnest(public._theme_token_keys()) k)
         and not exists (select 1 from jsonb_each(p_tokens) e
                          where jsonb_typeof(e.value) <> 'string' or (e.value #>> '{}') !~ '^#[0-9a-f]{6}$')
  end
$$;

-- trims + lowercases the values, then raises THEME_INVALID_TOKENS unless the result passes the contract
create or replace function public._theme_normalize_tokens(p_tokens jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare v jsonb;
begin
  if jsonb_typeof(p_tokens) is distinct from 'object' then raise exception 'THEME_INVALID_TOKENS'; end if;
  select jsonb_object_agg(e.key, case when jsonb_typeof(e.value) = 'string'
                                      then to_jsonb(lower(btrim(e.value #>> '{}'))) else e.value end)
    into v from jsonb_each(p_tokens) e;
  if v is null or not public._theme_tokens_valid(v) then raise exception 'THEME_INVALID_TOKENS'; end if;
  return v;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------------------------
create table public.themes (
  id            uuid primary key default gen_random_uuid(),
  -- used as <html data-theme="…"> and in localStorage; "system" is reserved for the OS-follow option
  key           text not null unique check (key ~ '^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$' and key <> 'system'),
  name          text not null check (char_length(btrim(name)) between 1 and 60),
  description   text check (description is null or char_length(description) <= 200),
  base_mode     text not null check (base_mode in ('dark', 'light')),   -- color-scheme, toaster, charts
  tokens        jsonb not null check (public._theme_tokens_valid(tokens)),
  radius_card   smallint not null default 12 check (radius_card between 0 and 24),
  radius_btn    smallint not null default 8 check (radius_btn between 0 and 24),
  shadow_level  text not null default 'none' check (shadow_level in ('none', 'sm', 'md', 'lg')),
  status        public.theme_status not null default 'draft',
  is_default    boolean not null default false,
  is_system     boolean not null default false,    -- Original Dark: cannot be edited, disabled or deleted
  created_by    uuid default auth.uid() references public.profiles(id) on delete set null,
  updated_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint themes_default_is_published check (not is_default or status = 'published'),
  constraint themes_system_is_published check (not is_system or status = 'published')
);
create unique index themes_one_default on public.themes ((true)) where is_default;
create trigger themes_updated_at before update on public.themes
  for each row execute function public.set_updated_at();

-- one row per user who has made a choice; no row or theme_id null = follow the site Default
create table public.user_theme_preferences (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  theme_id    uuid references public.themes(id) on delete set null,   -- safety net; deletes go through the RPC
  updated_at  timestamptz not null default now()
);
create index user_theme_preferences_theme_idx on public.user_theme_preferences(theme_id);
create trigger user_theme_preferences_updated_at before update on public.user_theme_preferences
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------------------------
-- Seed: 3 of the 5 slots. Original Dark / Premium Minimal Light = the exact values in app/globals.css
-- (checked by tests/theme-tokens.test.mjs). Inserted before the guard trigger exists.
-- ---------------------------------------------------------------------------------------------
insert into public.themes
  (key, name, description, base_mode, tokens, radius_card, radius_btn, shadow_level, status, is_default, is_system)
values
  ('dark', 'Original Dark', 'ธีมมืดดั้งเดิมของ GEARAWAI (ธีมระบบ แก้ไข ปิด หรือลบไม่ได้ ใช้ Duplicate เพื่อสร้างธีมมืดใหม่)', 'dark',
   '{"canvas":"#0a0b1e","canvas-alt":"#12143a","surface":"#12143a","elevated":"#1a1d4d","line":"#2a2f6b",
     "ink":"#ffffff","ink-soft":"#c9cde8","ink-muted":"#8b93c9","on-primary":"#ffffff","on-accent":"#ffffff",
     "brand-primary":"#1f06ac","primary-hover":"#1f06ac","brand-secondary":"#0f42c0","brand-accent":"#5882e8",
     "highlight":"#e3ef4f","highlight-bg":"#e3ef4f","on-highlight":"#0a0b1e",
     "card":"#12143a","card-border":"#2a2f6b","action":"#e3ef4f","action-hover":"#e3ef4f","on-action":"#0a0b1e",
     "btn-secondary":"#0f42c0","input":"#0a0b1e","input-border":"#2a2f6b","input-text":"#ffffff","focus":"#e3ef4f",
     "dropdown":"#12143a","modal":"#12143a","link":"#5882e8",
     "success":"#34d399","warning":"#fbbf24","danger":"#f87171","info":"#5882e8"}'::jsonb,
   12, 8, 'none', 'published', true, true),

  ('light', 'Premium Minimal Light', 'ธีมสว่างโทนเทาและขาวแบบมินิมอล (D-28)', 'light',
   '{"canvas":"#f5f5f5","canvas-alt":"#ffffff","surface":"#ffffff","elevated":"#e5e5e5","line":"#d4d4d8",
     "ink":"#27272a","ink-soft":"#52525b","ink-muted":"#6f6f78","on-primary":"#ffffff","on-accent":"#27272a",
     "brand-primary":"#1f06ac","primary-hover":"#0f42c0","brand-secondary":"#0f42c0","brand-accent":"#5882e8",
     "highlight":"#1f06ac","highlight-bg":"#e3ef4f","on-highlight":"#0a0b1e",
     "card":"#ffffff","card-border":"#d4d4d8","action":"#1f06ac","action-hover":"#0f42c0","on-action":"#ffffff",
     "btn-secondary":"#0f42c0","input":"#f5f5f5","input-border":"#d4d4d8","input-text":"#27272a","focus":"#1f06ac",
     "dropdown":"#ffffff","modal":"#ffffff","link":"#0f42c0",
     "success":"#166534","warning":"#92400e","danger":"#b91c1c","info":"#5882e8"}'::jsonb,
   12, 8, 'sm', 'published', false, false),

  ('lavender-light', 'Lavender Light', 'ธีมสว่างโทนลาเวนเดอร์ ปุ่มหลักสีน้ำเงิน Highlight สีม่วง', 'light',
   '{"canvas":"#fff7f7","canvas-alt":"#ffffff","surface":"#ffffff","elevated":"#f3ebf9","line":"#d4d4d8",
     "ink":"#27272a","ink-soft":"#52525b","ink-muted":"#6b6b74","on-primary":"#ffffff","on-accent":"#27272a",
     "brand-primary":"#1230ae","primary-hover":"#0d2486","brand-secondary":"#6c48c5","brand-accent":"#c68fe6",
     "highlight":"#6c48c5","highlight-bg":"#6c48c5","on-highlight":"#ffffff",
     "card":"#ffffff","card-border":"#d4d4d8","action":"#1230ae","action-hover":"#0d2486","on-action":"#ffffff",
     "btn-secondary":"#6c48c5","input":"#fff7f7","input-border":"#d4d4d8","input-text":"#27272a","focus":"#1230ae",
     "dropdown":"#ffffff","modal":"#ffffff","link":"#1230ae",
     "success":"#166534","warning":"#92400e","danger":"#b91c1c","info":"#6c48c5"}'::jsonb,
   12, 8, 'sm', 'published', false, false);

-- ---------------------------------------------------------------------------------------------
-- Guard trigger (created after the seed)
-- ---------------------------------------------------------------------------------------------
-- SECURITY DEFINER so the count is never narrowed by the caller's RLS view of the table
create or replace function public._themes_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- serialises concurrent creates: the second waits, then counts the first one's committed row
    perform pg_advisory_xact_lock(hashtext('public.themes:limit'));
    if (select count(*) from public.themes) >= 5 then raise exception 'THEME_LIMIT'; end if;
    if new.is_system then raise exception 'THEME_SYSTEM_LOCKED'; end if;
    if new.is_default then raise exception 'THEME_DEFAULT_RPC_ONLY'; end if;
    return new;

  elsif tg_op = 'UPDATE' then
    if new.key is distinct from old.key then raise exception 'THEME_KEY_LOCKED'; end if;
    if new.is_system is distinct from old.is_system then raise exception 'THEME_SYSTEM_LOCKED'; end if;
    if old.is_system and (new.name, new.description, new.base_mode, new.tokens, new.radius_card, new.radius_btn,
                          new.shadow_level, new.status)
                         is distinct from
                         (old.name, old.description, old.base_mode, old.tokens, old.radius_card, old.radius_btn,
                          old.shadow_level, old.status) then
      raise exception 'THEME_SYSTEM_LOCKED';
    end if;
    if new.is_default is distinct from old.is_default
       and coalesce(current_setting('gw.theme_default_change', true), '') <> 'on' then
      raise exception 'THEME_DEFAULT_RPC_ONLY';
    end if;
    return new;

  else  -- DELETE
    if old.is_system then raise exception 'THEME_SYSTEM_LOCKED'; end if;
    if old.is_default then raise exception 'THEME_DEFAULT_LOCKED'; end if;
    return old;
  end if;
end $$;

create trigger themes_guard before insert or update or delete on public.themes
  for each row execute function public._themes_guard();

-- ---------------------------------------------------------------------------------------------
-- Member RPC
-- ---------------------------------------------------------------------------------------------
-- The caller's own choice only (there is no user id parameter). null = follow the site Default.
create or replace function public.set_my_theme(p_theme_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  perform 1 from public.profiles where id = v_uid and account_status = 'active';
  if not found then raise exception 'ACCOUNT_SUSPENDED'; end if;
  if p_theme_id is not null then
    -- FOR SHARE: a concurrent delete / disable waits for us, or we see its result
    perform 1 from public.themes where id = p_theme_id and status = 'published' for share;
    if not found then raise exception 'THEME_NOT_AVAILABLE'; end if;
  end if;
  insert into public.user_theme_preferences (user_id, theme_id) values (v_uid, p_theme_id)
  on conflict (user_id) do update set theme_id = excluded.theme_id;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Admin RPCs
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_create_theme(
  p_key text, p_name text, p_description text, p_base_mode text, p_tokens jsonb,
  p_radius_card integer default 12, p_radius_btn integer default 8, p_shadow_level text default 'none')
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform public._assert_admin();
  perform pg_advisory_xact_lock(hashtext('public.themes:limit'));
  if (select count(*) from public.themes) >= 5 then raise exception 'THEME_LIMIT'; end if;
  begin
    insert into public.themes (key, name, description, base_mode, tokens, radius_card, radius_btn, shadow_level,
                               created_by, updated_by)
    values (lower(btrim(p_key)), btrim(p_name), nullif(btrim(p_description), ''), p_base_mode,
            public._theme_normalize_tokens(p_tokens), p_radius_card, p_radius_btn, p_shadow_level,
            auth.uid(), auth.uid())
    returning id into v_id;
  exception
    when unique_violation then raise exception 'THEME_KEY_TAKEN';
    when check_violation or not_null_violation or numeric_value_out_of_range then raise exception 'THEME_INVALID_INPUT';
  end;
  return v_id;
end $$;

-- copies colours, radius and shadow of any theme (Original Dark included) into a new Draft
create or replace function public.admin_duplicate_theme(p_source_id uuid, p_key text, p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare src public.themes; v_id uuid;
begin
  perform public._assert_admin();
  perform pg_advisory_xact_lock(hashtext('public.themes:limit'));
  if (select count(*) from public.themes) >= 5 then raise exception 'THEME_LIMIT'; end if;
  select * into src from public.themes where id = p_source_id;
  if not found then raise exception 'THEME_NOT_FOUND'; end if;
  begin
    insert into public.themes (key, name, description, base_mode, tokens, radius_card, radius_btn, shadow_level,
                               created_by, updated_by)
    values (lower(btrim(p_key)), btrim(p_name), src.description, src.base_mode, src.tokens, src.radius_card,
            src.radius_btn, src.shadow_level, auth.uid(), auth.uid())
    returning id into v_id;
  exception
    when unique_violation then raise exception 'THEME_KEY_TAKEN';
    when check_violation or not_null_violation or numeric_value_out_of_range then raise exception 'THEME_INVALID_INPUT';
  end;
  return v_id;
end $$;

-- edits a non-system theme (a Published theme changes for its users on save); the key never changes
create or replace function public.admin_update_theme(
  p_id uuid, p_name text, p_description text, p_base_mode text, p_tokens jsonb,
  p_radius_card integer, p_radius_btn integer, p_shadow_level text)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.themes;
begin
  perform public._assert_admin();
  select * into t from public.themes where id = p_id for update;
  if not found then raise exception 'THEME_NOT_FOUND'; end if;
  if t.is_system then raise exception 'THEME_SYSTEM_LOCKED'; end if;
  begin
    update public.themes
       set name = btrim(p_name), description = nullif(btrim(p_description), ''), base_mode = p_base_mode,
           tokens = public._theme_normalize_tokens(p_tokens), radius_card = p_radius_card,
           radius_btn = p_radius_btn, shadow_level = p_shadow_level, updated_by = auth.uid()
     where id = p_id;
  exception when check_violation or not_null_violation or numeric_value_out_of_range then raise exception 'THEME_INVALID_INPUT';
  end;
end $$;

-- draft / published / disabled. Users who chose a theme that is not Published see the Default until it is
-- published again (their choice is kept). Returns how many users have chosen this theme.
create or replace function public.admin_set_theme_status(p_id uuid, p_status public.theme_status)
returns integer language plpgsql security definer set search_path = '' as $$
declare t public.themes; v_n int;
begin
  perform public._assert_admin();
  if p_status is null then raise exception 'THEME_INVALID_STATUS'; end if;
  select * into t from public.themes where id = p_id for update;
  if not found then raise exception 'THEME_NOT_FOUND'; end if;
  if t.is_system then raise exception 'THEME_SYSTEM_LOCKED'; end if;
  if t.is_default and p_status <> 'published' then raise exception 'THEME_DEFAULT_LOCKED'; end if;
  update public.themes set status = p_status, updated_by = auth.uid() where id = p_id;
  select count(*) into v_n from public.user_theme_preferences where theme_id = p_id;
  return v_n;
end $$;

-- the only way to change the Default: old and new swap in one transaction, so there is always exactly one
create or replace function public.admin_set_default_theme(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare t public.themes;
begin
  perform public._assert_admin();
  perform pg_advisory_xact_lock(hashtext('public.themes:default'));
  select * into t from public.themes where id = p_id for update;
  if not found then raise exception 'THEME_NOT_FOUND'; end if;
  if t.status <> 'published' then raise exception 'THEME_NOT_PUBLISHED'; end if;
  if t.is_default then return; end if;
  perform set_config('gw.theme_default_change', 'on', true);
  update public.themes set is_default = false, updated_by = auth.uid() where is_default;
  update public.themes set is_default = true, updated_by = auth.uid() where id = p_id;
  perform set_config('gw.theme_default_change', 'off', true);
end $$;

-- Deletes a theme and moves the users who chose it, in one transaction:
--   p_move_to null → they follow the site Default again; otherwise → that Published theme.
-- Returns how many users were moved. Default and system themes cannot be deleted.
create or replace function public.admin_delete_theme(p_id uuid, p_move_to uuid default null)
returns integer language plpgsql security definer set search_path = '' as $$
declare t public.themes; v_n int;
begin
  perform public._assert_admin();
  select * into t from public.themes where id = p_id for update;
  if not found then raise exception 'THEME_NOT_FOUND'; end if;
  if t.is_system then raise exception 'THEME_SYSTEM_LOCKED'; end if;
  if t.is_default then raise exception 'THEME_DEFAULT_LOCKED'; end if;
  if p_move_to is not null then
    if p_move_to = p_id then raise exception 'THEME_MOVE_TARGET_INVALID'; end if;
    perform 1 from public.themes where id = p_move_to and status = 'published' for share;
    if not found then raise exception 'THEME_MOVE_TARGET_INVALID'; end if;
  end if;
  update public.user_theme_preferences set theme_id = p_move_to where theme_id = p_id;
  get diagnostics v_n = row_count;
  delete from public.themes where id = p_id;
  return v_n;
end $$;

-- users per theme (theme_id) + one row with theme_id null = users who follow the site Default
create or replace function public.admin_theme_usage()
returns table (theme_id uuid, users bigint) language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform public._assert_admin();
  return query
    select t.id, count(p.user_id)
      from public.themes t left join public.user_theme_preferences p on p.theme_id = t.id
     group by t.id
    union all
    select null::uuid, count(*)
      from public.profiles pr
     where not exists (select 1 from public.user_theme_preferences q
                        where q.user_id = pr.id and q.theme_id is not null);
end $$;

-- ---------------------------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------------------------
alter table public.themes enable row level security;
alter table public.user_theme_preferences enable row level security;

create policy themes_read on public.themes for select
  using (status = 'published' or public.is_admin());
create policy user_theme_preferences_read on public.user_theme_preferences for select
  using (user_id = auth.uid());
-- no INSERT / UPDATE / DELETE policies: direct writes are refused even if a grant were added by mistake

-- ---------------------------------------------------------------------------------------------
-- Privileges (Supabase grants everything on new objects by default, so revoke first)
-- ---------------------------------------------------------------------------------------------
revoke all on public.themes, public.user_theme_preferences from anon, authenticated;
grant select (id, key, name, description, base_mode, tokens, radius_card, radius_btn, shadow_level, status,
              is_default, is_system, created_at, updated_at)
  on public.themes to anon, authenticated;
grant select (user_id, theme_id, updated_at) on public.user_theme_preferences to authenticated;

revoke all on function
  public._theme_token_keys(), public._theme_tokens_valid(jsonb), public._theme_normalize_tokens(jsonb),
  public._themes_guard(), public.set_my_theme(uuid),
  public.admin_create_theme(text, text, text, text, jsonb, integer, integer, text),
  public.admin_duplicate_theme(uuid, text, text),
  public.admin_update_theme(uuid, text, text, text, jsonb, integer, integer, text),
  public.admin_set_theme_status(uuid, public.theme_status),
  public.admin_set_default_theme(uuid),
  public.admin_delete_theme(uuid, uuid),
  public.admin_theme_usage()
  from public, anon, authenticated;

grant execute on function
  public.set_my_theme(uuid),
  public.admin_create_theme(text, text, text, text, jsonb, integer, integer, text),
  public.admin_duplicate_theme(uuid, text, text),
  public.admin_update_theme(uuid, text, text, text, jsonb, integer, integer, text),
  public.admin_set_theme_status(uuid, public.theme_status),
  public.admin_set_default_theme(uuid),
  public.admin_delete_theme(uuid, uuid),
  public.admin_theme_usage()
  to authenticated;   -- every admin_* function starts with _assert_admin()
