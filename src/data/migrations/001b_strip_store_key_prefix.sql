-- ============================================================
-- Migration 001b — Strip ws-<id>- prefix from user_data.store_key
-- Run AFTER 001 and BEFORE deploying the new client.
--
-- Background: the previous (prefix-only) workspace scheme wrote rows
-- with store_keys like 'ws-default-produlog-data'. Now that team_id
-- carries the isolation, store_key should be the clean base key
-- ('produlog-data') — otherwise the new client cannot find its rows.
--
-- Dedup rule: for each (team_id, stripped_store_key), keep the row
-- with the newest updated_at. This handles the case where a user has
-- BOTH a legacy clean-key row AND a ws-prefixed row for the same data.
--
-- Safe to run multiple times: rows already clean are no-ops.
-- ============================================================

-- 1. Rank all rows by (team_id, stripped_key) and delete older duplicates.
with ranked as (
  select
    id,
    row_number() over (
      partition by team_id, regexp_replace(store_key, '^ws-[^-]+-', '')
      order by updated_at desc nulls last, id desc
    ) as rn
  from public.user_data
)
delete from public.user_data
where id in (select id from ranked where rn > 1);

-- 2. Strip the prefix on the remaining (now-unique) rows.
update public.user_data
set store_key = regexp_replace(store_key, '^ws-[^-]+-', '')
where store_key like 'ws-%';

-- Verify — should return 0:
--   SELECT count(*) FROM user_data WHERE store_key LIKE 'ws-%';
--
-- And rows should be unique per (team_id, store_key):
--   SELECT team_id, store_key, count(*)
--   FROM user_data
--   GROUP BY team_id, store_key
--   HAVING count(*) > 1;
