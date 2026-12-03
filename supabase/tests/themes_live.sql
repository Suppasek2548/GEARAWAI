-- D-30 — Theme Management security test on the real project, ROLLBACK-ONLY (same pattern as D-24).
-- Throw-away users are created inside one DO block that always ends with RAISE EXCEPTION, so every change
-- (users, themes, preferences — and the migration itself in the dry run) is undone.
--
-- After the migration is applied:
--   npx supabase db query --remote --yes -f supabase/tests/themes_live.sql
-- Before it is applied (dry run — the migration is executed inside the same rolled-back block):
--   node supabase/tests/themes_dry_run.mjs <out.sql>   then run <out.sql> the same way (write it outside the repo)
-- Expects the state right after the migration (the 3 seeded themes). Result is in the error text:
--   THEME_RESULTS total=… pass=… [failed test names]
do $t$
declare
  res   jsonb := '[]'::jsonb;
  u_a   constant uuid := '00000000-0000-0000-0000-0000000000a3';  -- member A
  u_b   constant uuid := '00000000-0000-0000-0000-0000000000b3';  -- member B
  u_d   constant uuid := '00000000-0000-0000-0000-0000000000d3';  -- admin
  u_s   constant uuid := '00000000-0000-0000-0000-0000000000e3';  -- suspended member
  t_dark uuid; t_light uuid; t_lav uuid; t_draft uuid; t_dup uuid; t_new uuid;
  tok jsonb; n int; ok boolean; msg text;
begin
  begin
    -- @@MIGRATION@@

    select id, tokens into t_dark, tok from public.themes where key = 'dark';
    select id into t_light from public.themes where key = 'light';
    select id into t_lav from public.themes where key = 'lavender-light';
    select count(*) into n from public.themes;
    res := res || jsonb_build_object('t','precondition: 3 seeded themes','pass', n = 3 and t_dark is not null
                                      and t_light is not null and t_lav is not null);
    select count(*) into n from public.themes where is_default;
    res := res || jsonb_build_object('t','seed: one default = Original Dark','pass',
      n = 1 and (select is_default and is_system from public.themes where id = t_dark));

    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
    values
      ('00000000-0000-0000-0000-000000000000', u_a, 'authenticated', 'authenticated', 'themetest.a@example.com', '', '{}', '{"full_name":"Theme A"}', now(), now()),
      ('00000000-0000-0000-0000-000000000000', u_b, 'authenticated', 'authenticated', 'themetest.b@example.com', '', '{}', '{"full_name":"Theme B"}', now(), now()),
      ('00000000-0000-0000-0000-000000000000', u_d, 'authenticated', 'authenticated', 'themetest.d@example.com', '', '{}', '{"full_name":"Theme Admin"}', now(), now()),
      ('00000000-0000-0000-0000-000000000000', u_s, 'authenticated', 'authenticated', 'themetest.s@example.com', '', '{}', '{"full_name":"Theme Suspended"}', now(), now());
    update public.profiles set role = 'admin' where id = u_d;
    update public.profiles set account_status = 'suspended' where id = u_s;

    -- 1. privileges (no client write path at all)
    res := res || jsonb_build_object('t','no INSERT/UPDATE/DELETE grant on themes','pass',
      not has_table_privilege('authenticated', 'public.themes', 'INSERT, UPDATE, DELETE')
      and not has_table_privilege('anon', 'public.themes', 'INSERT, UPDATE, DELETE'));
    res := res || jsonb_build_object('t','no INSERT/UPDATE/DELETE grant on preferences','pass',
      not has_table_privilege('authenticated', 'public.user_theme_preferences', 'INSERT, UPDATE, DELETE')
      and not has_table_privilege('anon', 'public.user_theme_preferences', 'SELECT, INSERT, UPDATE, DELETE'));
    res := res || jsonb_build_object('t','created_by / updated_by not readable','pass',
      not has_column_privilege('anon', 'public.themes', 'created_by', 'SELECT')
      and not has_column_privilege('authenticated', 'public.themes', 'updated_by', 'SELECT'));
    res := res || jsonb_build_object('t','anon cannot execute any theme RPC','pass',
      not has_function_privilege('anon', 'public.set_my_theme(uuid)', 'EXECUTE')
      and not has_function_privilege('anon', 'public.admin_delete_theme(uuid, uuid)', 'EXECUTE')
      and not has_function_privilege('anon', 'public.admin_set_default_theme(uuid)', 'EXECUTE'));
    res := res || jsonb_build_object('t','internal helpers not executable by clients','pass',
      not has_function_privilege('authenticated', 'public._theme_normalize_tokens(jsonb)', 'EXECUTE')
      and not has_function_privilege('authenticated', 'public._themes_guard()', 'EXECUTE'));

    -- 2. admin creates a Draft and a Duplicate → 5 of 5, then a 6th is refused (both RPCs)
    perform set_config('role', 'authenticated', true); perform set_config('request.jwt.claim.sub', u_d::text, true);
    t_draft := public.admin_create_theme('t-draft', 'ทดสอบ Draft', null, 'dark', tok);
    t_dup := public.admin_duplicate_theme(t_dark, 't-dup', 'ทดสอบ Duplicate');
    select count(*) into n from public.themes;
    res := res || jsonb_build_object('t','admin sees all 5 (draft included)','pass', n = 5);
    res := res || jsonb_build_object('t','new themes start as Draft, not system','pass',
      (select bool_and(status = 'draft' and not is_system and not is_default) from public.themes where id in (t_draft, t_dup)));
    begin perform public.admin_create_theme('t-six', 'six', null, 'dark', tok); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_LIMIT'; end;
    res := res || jsonb_build_object('t','6th create refused (THEME_LIMIT)','pass', ok);
    begin perform public.admin_duplicate_theme(t_dark, 't-six', 'six'); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_LIMIT'; end;
    res := res || jsonb_build_object('t','6th duplicate refused (THEME_LIMIT)','pass', ok);

    -- 3. Original Dark is locked
    begin perform public.admin_update_theme(t_dark, 'x', null, 'dark', tok, 12, 8, 'none'); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_SYSTEM_LOCKED'; end;
    res := res || jsonb_build_object('t','system theme cannot be edited','pass', ok);
    begin perform public.admin_set_theme_status(t_dark, 'disabled'); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_SYSTEM_LOCKED'; end;
    res := res || jsonb_build_object('t','system theme cannot be disabled','pass', ok);
    begin perform public.admin_delete_theme(t_dark); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_SYSTEM_LOCKED'; end;
    res := res || jsonb_build_object('t','system theme cannot be deleted','pass', ok);

    -- 4. input validation
    perform public.admin_update_theme(t_draft, ' แก้ชื่อ ', '', 'light', jsonb_set(tok, '{canvas}', '" #ABCDEF "'), 0, 24, 'lg');
    res := res || jsonb_build_object('t','update normalises colour (trim + lower case)','pass',
      (select tokens->>'canvas' = '#abcdef' and name = 'แก้ชื่อ' and description is null and radius_card = 0
              and radius_btn = 24 and key = 't-draft' from public.themes where id = t_draft));
    begin perform public.admin_update_theme(t_draft, 'x', null, 'dark', tok - 'canvas', 12, 8, 'none'); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_INVALID_TOKENS'; end;
    res := res || jsonb_build_object('t','missing token refused','pass', ok);
    begin perform public.admin_update_theme(t_draft, 'x', null, 'dark', tok || '{"evil":"#000000"}', 12, 8, 'none'); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_INVALID_TOKENS'; end;
    res := res || jsonb_build_object('t','extra token refused','pass', ok);
    begin perform public.admin_update_theme(t_draft, 'x', null, 'dark', jsonb_set(tok, '{canvas}', '"red;}body{x:y"'), 12, 8, 'none'); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_INVALID_TOKENS'; end;
    res := res || jsonb_build_object('t','non-hex value (CSS injection) refused','pass', ok);
    begin perform public.admin_update_theme(t_draft, 'x', null, 'dark', tok, 25, 8, 'none'); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_INVALID_INPUT'; end;
    res := res || jsonb_build_object('t','radius 25 refused','pass', ok);
    begin perform public.admin_update_theme(t_draft, 'x', null, 'dark', tok, 12, 8, 'xl'); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_INVALID_INPUT'; end;
    res := res || jsonb_build_object('t','unknown shadow level refused','pass', ok);
    begin perform public.admin_update_theme(t_draft, '   ', null, 'dark', tok, 12, 8, 'none'); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_INVALID_INPUT'; end;
    res := res || jsonb_build_object('t','blank name refused','pass', ok);

    -- 5. guests and members: Published only, read-only, cannot reach admin RPCs
    perform set_config('role', 'anon', true); perform set_config('request.jwt.claim.sub', '', true);
    select count(*) into n from public.themes;
    res := res || jsonb_build_object('t','anon sees only the 3 Published','pass', n = 3);
    begin select count(created_by) into n from public.themes; ok := false;
    exception when insufficient_privilege then ok := true; end;
    res := res || jsonb_build_object('t','anon cannot read created_by','pass', ok);
    begin perform public.set_my_theme(t_light); ok := false;
    exception when insufficient_privilege then ok := true; end;
    res := res || jsonb_build_object('t','anon cannot call set_my_theme','pass', ok);

    perform set_config('role', 'authenticated', true); perform set_config('request.jwt.claim.sub', u_a::text, true);
    select count(*) into n from public.themes;
    res := res || jsonb_build_object('t','member sees only the 3 Published','pass', n = 3);
    begin insert into public.themes (key, name, base_mode, tokens) values ('t-hack', 'h', 'dark', tok); ok := false;
    exception when insufficient_privilege then ok := true; end;
    res := res || jsonb_build_object('t','member cannot INSERT a theme','pass', ok);
    begin update public.themes set name = 'hack' where id = t_light; ok := false;
    exception when insufficient_privilege then ok := true; end;
    res := res || jsonb_build_object('t','member cannot UPDATE a theme','pass', ok);
    begin delete from public.themes where id = t_light; ok := false;
    exception when insufficient_privilege then ok := true; end;
    res := res || jsonb_build_object('t','member cannot DELETE a theme','pass', ok);
    begin perform public.admin_create_theme('t-m', 'm', null, 'dark', tok); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'FORBIDDEN'; end;
    res := res || jsonb_build_object('t','member cannot create (FORBIDDEN)','pass', ok);
    begin perform public.admin_set_default_theme(t_light); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'FORBIDDEN'; end;
    res := res || jsonb_build_object('t','member cannot set the Default (FORBIDDEN)','pass', ok);
    begin perform public.admin_set_theme_status(t_dup, 'published'); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'FORBIDDEN'; end;
    res := res || jsonb_build_object('t','member cannot publish (FORBIDDEN)','pass', ok);
    begin perform public.admin_delete_theme(t_light); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'FORBIDDEN'; end;
    res := res || jsonb_build_object('t','member cannot delete (FORBIDDEN)','pass', ok);
    begin perform * from public.admin_theme_usage(); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'FORBIDDEN'; end;
    res := res || jsonb_build_object('t','member cannot read usage (FORBIDDEN)','pass', ok);

    -- 6. member preference: own row only, Published themes only
    begin perform public.set_my_theme(t_draft); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_NOT_AVAILABLE'; end;
    res := res || jsonb_build_object('t','member cannot pick a Draft','pass', ok);
    begin perform public.set_my_theme(gen_random_uuid()); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_NOT_AVAILABLE'; end;
    res := res || jsonb_build_object('t','member cannot pick an unknown id','pass', ok);
    perform public.set_my_theme(t_lav);
    perform public.set_my_theme(t_lav);   -- upsert: second call keeps one row
    select count(*) into n from public.user_theme_preferences where user_id = u_a and theme_id = t_lav;
    res := res || jsonb_build_object('t','A saves Lavender (one row)','pass', n = 1);
    begin insert into public.user_theme_preferences (user_id, theme_id) values (u_b, t_lav); ok := false;
    exception when insufficient_privilege then ok := true; end;
    res := res || jsonb_build_object('t','A cannot write a preference row directly','pass', ok);
    begin update public.user_theme_preferences set theme_id = t_light; ok := false;
    exception when insufficient_privilege then ok := true; end;
    res := res || jsonb_build_object('t','A cannot UPDATE preferences directly','pass', ok);

    perform set_config('request.jwt.claim.sub', u_b::text, true);
    select count(*) into n from public.user_theme_preferences;
    res := res || jsonb_build_object('t','B cannot see A''s preference','pass', n = 0);
    perform public.set_my_theme(t_light);
    select count(*) into n from public.user_theme_preferences;
    res := res || jsonb_build_object('t','B sees only own preference','pass', n = 1);

    perform set_config('request.jwt.claim.sub', u_s::text, true);
    begin perform public.set_my_theme(t_light); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'ACCOUNT_SUSPENDED'; end;
    res := res || jsonb_build_object('t','suspended member cannot save a theme','pass', ok);

    -- 7. Default: only via the RPC, only a Published theme, always exactly one
    perform set_config('request.jwt.claim.sub', u_d::text, true);
    begin perform public.admin_set_default_theme(t_draft); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_NOT_PUBLISHED'; end;
    res := res || jsonb_build_object('t','Draft cannot become the Default','pass', ok);
    perform public.admin_set_default_theme(t_lav);
    res := res || jsonb_build_object('t','Default switched to Lavender (exactly one)','pass',
      (select count(*) = 1 and bool_and(id = t_lav) from public.themes where is_default));
    begin perform public.admin_set_theme_status(t_lav, 'disabled'); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_DEFAULT_LOCKED'; end;
    res := res || jsonb_build_object('t','Default cannot be disabled','pass', ok);
    begin perform public.admin_delete_theme(t_lav); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_DEFAULT_LOCKED'; end;
    res := res || jsonb_build_object('t','Default cannot be deleted','pass', ok);
    perform public.admin_set_default_theme(t_dark);
    res := res || jsonb_build_object('t','Default back to Original Dark','pass',
      (select count(*) = 1 and bool_and(id = t_dark) from public.themes where is_default));

    -- 8. usage + disabling keeps the user's choice
    select users into n from public.admin_theme_usage() where theme_id = t_lav;
    res := res || jsonb_build_object('t','usage: Lavender has 1 user','pass', n = 1);
    select users into n from public.admin_theme_usage() where theme_id is null;
    -- expected value read as the owner role: the admin's own RLS view shows only the admin's preference row
    perform set_config('role', 'none', true);
    res := res || jsonb_build_object('t','usage: followers of Default counted','pass', n =
      (select count(*) from public.profiles pr where not exists
         (select 1 from public.user_theme_preferences q where q.user_id = pr.id and q.theme_id is not null)));
    perform set_config('role', 'authenticated', true);
    n := public.admin_set_theme_status(t_lav, 'disabled');
    perform set_config('role', 'none', true);
    res := res || jsonb_build_object('t','disable returns user count, keeps the choice','pass', n = 1 and
      (select theme_id = t_lav from public.user_theme_preferences where user_id = u_a));
    perform set_config('role', 'authenticated', true);
    perform public.admin_set_theme_status(t_lav, 'published');

    -- 9. delete: target checks, preferences moved or reset in the same transaction
    begin perform public.admin_delete_theme(t_lav, t_draft); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_MOVE_TARGET_INVALID'; end;
    res := res || jsonb_build_object('t','cannot move users to a Draft','pass', ok);
    begin perform public.admin_delete_theme(t_lav, t_lav); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_MOVE_TARGET_INVALID'; end;
    res := res || jsonb_build_object('t','cannot move users to the deleted theme','pass', ok);
    perform set_config('role', 'none', true);
    res := res || jsonb_build_object('t','refused delete changed nothing','pass',
      exists (select 1 from public.themes where id = t_lav)
      and (select theme_id = t_lav from public.user_theme_preferences where user_id = u_a));
    perform set_config('role', 'authenticated', true);
    n := public.admin_delete_theme(t_lav, t_light);
    perform set_config('role', 'none', true);
    res := res || jsonb_build_object('t','delete Lavender → A moved to Light','pass', n = 1
      and not exists (select 1 from public.themes where id = t_lav)
      and (select theme_id = t_light from public.user_theme_preferences where user_id = u_a));
    perform set_config('role', 'authenticated', true);
    n := public.admin_delete_theme(t_light);
    perform set_config('role', 'none', true);
    res := res || jsonb_build_object('t','delete Light → A and B follow the Default','pass', n = 2
      and (select count(*) = 2 and bool_and(theme_id is null) from public.user_theme_preferences where user_id in (u_a, u_b)));
    perform set_config('role', 'authenticated', true);
    t_new := public.admin_create_theme('t-new', 'ใหม่', null, 'light', tok, 8, 4, 'md');   -- 4 of 5
    res := res || jsonb_build_object('t','freed slot can be used again','pass', t_new is not null);
    begin perform public.admin_create_theme('t-dup', 'dup key', null, 'dark', tok); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg in ('THEME_KEY_TAKEN', 'THEME_LIMIT'); end;
    res := res || jsonb_build_object('t','duplicate key or full refused','pass', ok);

    -- 10. guard trigger also blocks direct SQL (dashboard / owner role), not only the RPCs
    perform set_config('role', 'none', true);
    begin update public.themes set tokens = jsonb_set(tokens, '{canvas}', '"#000000"') where id = t_dark; ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_SYSTEM_LOCKED'; end;
    res := res || jsonb_build_object('t','direct SQL: system theme locked','pass', ok);
    begin delete from public.themes where id = t_dark; ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_SYSTEM_LOCKED'; end;
    res := res || jsonb_build_object('t','direct SQL: system theme not deletable','pass', ok);
    begin update public.themes set is_default = false where id = t_dark; ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_DEFAULT_RPC_ONLY'; end;
    res := res || jsonb_build_object('t','direct SQL: Default only via RPC','pass', ok);
    begin update public.themes set key = 'renamed' where id = t_new; ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_KEY_LOCKED'; end;
    res := res || jsonb_build_object('t','direct SQL: key immutable','pass', ok);
    insert into public.themes (key, name, base_mode, tokens) values ('t-five', 'five', 'dark', tok);   -- 5 of 5
    begin insert into public.themes (key, name, base_mode, tokens) values ('t-six', 'six', 'dark', tok); ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_LIMIT'; end;
    res := res || jsonb_build_object('t','direct SQL: 6th theme refused','pass', ok);
    begin update public.themes set status = 'draft' where id = t_dark; ok := false;
    exception when others then get stacked diagnostics msg = message_text; ok := msg = 'THEME_SYSTEM_LOCKED'; end;
    res := res || jsonb_build_object('t','direct SQL: system theme stays Published','pass', ok);

    perform set_config('role', 'none', true);
  exception when others then
    get stacked diagnostics msg = message_text;
    res := res || jsonb_build_object('t','ABORT','pass', false, 'err', msg);
  end;
  raise exception 'THEME_RESULTS total=% pass=% %',
    jsonb_array_length(res),
    (select count(*) from jsonb_array_elements(res) e where (e->>'pass')::boolean),
    (select jsonb_agg(coalesce(e->>'t', '') || coalesce(': ' || (e->>'err'), '')) from jsonb_array_elements(res) e
      where not (e->>'pass')::boolean);
end
$t$;
