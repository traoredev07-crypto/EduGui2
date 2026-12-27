-- =============================================================================
-- EduGui — Migration 0002: Pseudo uniqueness & referral fields on public.profiles
-- Allows multiple students to share the same display_name while keeping pseudo unique.
-- =============================================================================

alter table public.profiles
  add column if not exists pseudo text check (pseudo is null or (char_length(pseudo) between 3 and 24)),
  add column if not exists pseudo_key text check (pseudo_key is null or (char_length(pseudo_key) between 3 and 24)),
  add column if not exists referral_code text check (referral_code is null or char_length(referral_code) <= 24),
  add column if not exists referred_by_uid uuid references auth.users (id) on delete set null,
  add column if not exists referrals_count integer not null default 0 check (referrals_count >= 0),
  add column if not exists referral_bonus_xp integer not null default 0 check (referral_bonus_xp >= 0);

create unique index if not exists idx_profiles_pseudo_key_unique
  on public.profiles (pseudo_key)
  where pseudo_key is not null;

create index if not exists idx_profiles_referral_code
  on public.profiles (referral_code)
  where referral_code is not null;

-- Update auth.users -> public.profiles trigger to capture pseudo & referral_code in real time
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  safe_name text;
  raw_pseudo text;
  safe_pseudo text;
  safe_pseudo_key text;
  raw_ref text;
  safe_ref text;
  raw_grade text;
  safe_grade text;
  is_ready boolean;
begin
  raw_name := coalesce(
    new.raw_user_meta_data ->> 'display_name',
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'name',
    split_part(coalesce(new.email, 'Eleve'), '@', 1),
    'Eleve'
  );
  safe_name := left(trim(raw_name), 50);
  if char_length(safe_name) < 2 then
    safe_name := 'Eleve';
  end if;

  raw_pseudo := regexp_replace(coalesce(new.raw_user_meta_data ->> 'pseudo', ''), '^@+', '');
  if raw_pseudo ~ '^[a-zA-Z0-9][a-zA-Z0-9_.-]{2,23}$' then
    safe_pseudo := raw_pseudo;
    safe_pseudo_key := lower(raw_pseudo);
  else
    safe_pseudo := null;
    safe_pseudo_key := null;
  end if;

  raw_ref := trim(coalesce(new.raw_user_meta_data ->> 'referral_code', ''));
  safe_ref := case when raw_ref <> '' then left(upper(raw_ref), 24) else null end;

  raw_grade := coalesce(new.raw_user_meta_data ->> 'grade_level', '');
  is_ready := raw_grade in ('7e', '8e', '9e', '10e');
  safe_grade := case when is_ready then raw_grade else '10e' end;

  insert into public.profiles (
    user_id, email, display_name, pseudo, pseudo_key, referral_code,
    grade_level, daily_goal_xp, role, school, registered
  )
  values (
    new.id,
    left(new.email, 200),
    safe_name,
    safe_pseudo,
    safe_pseudo_key,
    safe_ref,
    safe_grade,
    100,
    'eleve',
    '',
    is_ready
  )
  on conflict (user_id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        display_name = coalesce(excluded.display_name, public.profiles.display_name),
        pseudo = coalesce(excluded.pseudo, public.profiles.pseudo),
        pseudo_key = coalesce(excluded.pseudo_key, public.profiles.pseudo_key),
        referral_code = coalesce(excluded.referral_code, public.profiles.referral_code),
        grade_level = coalesce(excluded.grade_level, public.profiles.grade_level),
        updated_at = now();

  insert into public.user_progress (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

notify pgrst, 'reload schema';
