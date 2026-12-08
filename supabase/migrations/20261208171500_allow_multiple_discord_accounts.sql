alter table public.discord_account_links
  drop constraint if exists discord_account_links_user_id_key;

create or replace function public.redeem_discord_link_code(
  p_token_hash text,
  p_discord_user_id text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  linked_user_id uuid;
  existing_user_id uuid;
begin
  if p_token_hash is null
    or p_discord_user_id is null
    or p_token_hash !~ '^[0-9a-f]{64}$'
    or p_discord_user_id !~ '^[0-9]{17,20}$' then
    raise exception 'Invalid Discord link code or user ID';
  end if;

  select user_id into linked_user_id
  from public.discord_link_codes
  where token_hash = p_token_hash
    and used_at is null
    and expires_at > now()
  for update;

  if linked_user_id is null then
    raise exception 'Invalid or expired Discord link code';
  end if;

  update public.discord_link_codes
  set used_at = now()
  where token_hash = p_token_hash;

  insert into public.discord_account_links (discord_user_id, user_id)
  values (p_discord_user_id, linked_user_id)
  on conflict (discord_user_id) do nothing;

  select user_id into existing_user_id
  from public.discord_account_links
  where discord_user_id = p_discord_user_id;

  if existing_user_id <> linked_user_id then
    raise exception 'Discord account is already linked to another app account';
  end if;

  return linked_user_id;
end;
$$;

revoke all on function public.redeem_discord_link_code(text, text)
  from public, anon, authenticated;
grant execute on function public.redeem_discord_link_code(text, text)
  to service_role;
