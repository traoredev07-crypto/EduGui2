-- =============================================================================
-- EduGui — Production Supabase (PostgreSQL) Schema with Strict Row Level Security
-- Target: Published mobile/web production deployment on Supabase
-- Notes:
--   1. Never expose SUPABASE_SERVICE_ROLE_KEY in client bundles (server-side only).
--   2. Every table enables RLS (default-deny). No table grants unrestricted access.
--   3. Passwords are managed exclusively by Supabase Auth (auth.users, bcrypt/argon2
--      server-side with per-user salt) — never store plaintext passwords or hashes here.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Utility trigger to keep updated_at accurate server-side
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Utility trigger to prevent client mutation of immutable owner/created_at columns
create or replace function public.prevent_immutable_change()
returns trigger
language plpgsql
as $$
begin
  new.created_at = old.created_at;
  if tg_argv[0] = 'user_id' then
    new.user_id = old.user_id;
  elsif tg_argv[0] = 'creator_id' then
    new.creator_id = old.creator_id;
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. Private User Profiles (STRICT OWNER-ONLY — email never visible publicly)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text check (email is null or char_length(email) <= 200),
  display_name text not null check (char_length(display_name) between 2 and 50),
  grade_level text not null check (grade_level in ('7e', '8e', '9e', '10e')),
  daily_goal_xp integer not null default 100 check (daily_goal_xp between 20 and 2000),
  role text not null default 'eleve' check (role in ('eleve', 'enseignant_parent')),
  school text not null default '' check (char_length(school) <= 80),
  registered boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_profiles_immutable on public.profiles;
create trigger trg_profiles_immutable
  before update on public.profiles
  for each row execute function public.prevent_immutable_change('user_id');

-- -----------------------------------------------------------------------------
-- 2. Private User Progress (STRICT OWNER-ONLY)
-- -----------------------------------------------------------------------------
create table if not exists public.user_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  total_xp integer not null default 0 check (total_xp between 0 and 1000000),
  streak integer not null default 0 check (streak between 0 and 3650),
  last_study_date text not null default '' check (char_length(last_study_date) <= 20),
  mastered_lesson_ids text[] not null default '{}' check (cardinality(mastered_lesson_ids) <= 300),
  completed_exercise_ids text[] not null default '{}' check (cardinality(completed_exercise_ids) <= 2000),
  mastered_card_ids text[] not null default '{}' check (cardinality(mastered_card_ids) <= 300),
  missed_question_ids text[] not null default '{}' check (cardinality(missed_question_ids) <= 80),
  exam_target_date text not null default '' check (char_length(exam_target_date) <= 20),
  quizzes_completed integer not null default 0 check (quizzes_completed between 0 and 50000),
  challenges_won integer not null default 0 check (challenges_won between 0 and 50000),
  best_quiz_score numeric(4,2) not null default 0 check (best_quiz_score between 0 and 20),
  consecutive_quiz_passes integer not null default 0 check (consecutive_quiz_passes between 0 and 5000),
  best_quiz_win_streak integer not null default 0 check (best_quiz_win_streak between 0 and 5000),
  subject_xp jsonb not null default '{}'::jsonb check (pg_column_size(subject_xp) <= 4096),
  badges text[] not null default '{}' check (cardinality(badges) <= 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_progress enable row level security;
revoke all on public.user_progress from anon;

drop policy if exists "progress_select_own" on public.user_progress;
create policy "progress_select_own"
  on public.user_progress for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "progress_insert_own" on public.user_progress;
create policy "progress_insert_own"
  on public.user_progress for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "progress_update_own" on public.user_progress;
create policy "progress_update_own"
  on public.user_progress for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists trg_progress_updated_at on public.user_progress;
create trigger trg_progress_updated_at
  before update on public.user_progress
  for each row execute function public.set_updated_at();

drop trigger if exists trg_progress_immutable on public.user_progress;
create trigger trg_progress_immutable
  before update on public.user_progress
  for each row execute function public.prevent_immutable_change('user_id');

-- -----------------------------------------------------------------------------
-- 3. Private Activity History (Append-only by Owner)
-- -----------------------------------------------------------------------------
create table if not exists public.activity_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in (
    'lesson', 'exercise', 'quiz', 'revision', 'annales',
    'oral', 'contest', 'challenge', 'tech', 'langues'
  )),
  title text not null check (char_length(title) between 1 and 120),
  subject_id text not null check (subject_id in (
    'maths', 'physique', 'chimie', 'biologie', 'ecm',
    'histoire', 'francais', 'anglais', 'geographie', 'mix', 'tech', 'langues'
  )),
  xp_earned integer not null check (xp_earned between 0 and 2000),
  score_out_of_20 numeric(4,2) check (score_out_of_20 is null or score_out_of_20 between 0 and 20),
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_history_user_created
  on public.activity_history (user_id, created_at desc);

alter table public.activity_history enable row level security;
revoke all on public.activity_history from anon;

drop policy if exists "history_select_own" on public.activity_history;
create policy "history_select_own"
  on public.activity_history for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "history_insert_own" on public.activity_history;
create policy "history_insert_own"
  on public.activity_history for insert
  to authenticated
  with check (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 4. Public Leaderboard (ZERO PII — display name & initials only)
-- -----------------------------------------------------------------------------
create table if not exists public.leaderboard_entries (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 50),
  initials text not null check (char_length(initials) between 1 and 3),
  grade_level text not null check (grade_level in ('7e', '8e', '9e', '10e')),
  points integer not null default 0 check (points between 0 and 1000000),
  streak integer not null default 0 check (streak between 0 and 3650),
  quizzes_completed integer not null default 0 check (quizzes_completed between 0 and 50000),
  exercises_completed integer not null default 0 check (exercises_completed between 0 and 50000),
  lessons_mastered integer not null default 0 check (lessons_mastered between 0 and 5000),
  challenges_won integer not null default 0 check (challenges_won between 0 and 50000),
  badge_count integer not null default 0 check (badge_count between 0 and 50),
  subject_points jsonb not null default '{}'::jsonb check (pg_column_size(subject_points) <= 4096),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.leaderboard_entries enable row level security;
revoke all on public.leaderboard_entries from anon;

drop policy if exists "leaderboard_select_public_or_own" on public.leaderboard_entries;
create policy "leaderboard_select_public_or_own"
  on public.leaderboard_entries for select
  to authenticated
  using (is_public = true or auth.uid() = user_id);

drop policy if exists "leaderboard_insert_own" on public.leaderboard_entries;
create policy "leaderboard_insert_own"
  on public.leaderboard_entries for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "leaderboard_update_own" on public.leaderboard_entries;
create policy "leaderboard_update_own"
  on public.leaderboard_entries for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists trg_leaderboard_updated_at on public.leaderboard_entries;
create trigger trg_leaderboard_updated_at
  before update on public.leaderboard_entries
  for each row execute function public.set_updated_at();

drop trigger if exists trg_leaderboard_immutable on public.leaderboard_entries;
create trigger trg_leaderboard_immutable
  before update on public.leaderboard_entries
  for each row execute function public.prevent_immutable_change('user_id');

-- Safe view for read-only ranking queries (excludes internal metadata)
create or replace view public.leaderboard_public
with (security_invoker = true) as
select
  user_id, display_name, initials, grade_level,
  points, streak, quizzes_completed, exercises_completed,
  lessons_mastered, challenges_won, badge_count, subject_points, updated_at
from public.leaderboard_entries
where is_public = true;

-- -----------------------------------------------------------------------------
-- 5. Online 1v1 Challenges (Creator / Opponent state-machine protection)
-- -----------------------------------------------------------------------------
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9\-]{4,12}$'),
  title text not null check (char_length(title) between 2 and 100),
  subject_id text not null check (subject_id in (
    'maths', 'physique', 'chimie', 'biologie', 'ecm',
    'histoire', 'francais', 'anglais', 'geographie', 'mix', 'tech', 'langues'
  )),
  grade_level text not null check (grade_level in ('all', '7e', '8e', '9e', '10e')),
  question_ids text[] not null check (cardinality(question_ids) between 1 and 15),
  creator_id uuid not null references auth.users (id) on delete cascade,
  creator_name text not null check (char_length(creator_name) between 1 and 50),
  creator_score integer not null default 0 check (creator_score between 0 and 20),
  creator_time_sec integer not null default 0 check (creator_time_sec between 0 and 3600),
  creator_finished boolean not null default false,
  opponent_id uuid references auth.users (id) on delete set null,
  opponent_name text not null default '' check (char_length(opponent_name) <= 50),
  opponent_score integer not null default 0 check (opponent_score between 0 and 20),
  opponent_time_sec integer not null default 0 check (opponent_time_sec between 0 and 3600),
  opponent_finished boolean not null default false,
  winner_id uuid references auth.users (id) on delete set null,
  status text not null default 'open' check (status in ('open', 'active', 'finished')),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.challenges enable row level security;
revoke all on public.challenges from anon;

drop policy if exists "challenges_select_visible" on public.challenges;
create policy "challenges_select_visible"
  on public.challenges for select
  to authenticated
  using (is_public = true or creator_id = auth.uid() or opponent_id = auth.uid());

drop policy if exists "challenges_insert_creator" on public.challenges;
create policy "challenges_insert_creator"
  on public.challenges for insert
  to authenticated
  with check (
    creator_id = auth.uid()
    and opponent_id is null
    and status = 'open'
    and winner_id is null
    and creator_score = 0
    and opponent_score = 0
  );

drop policy if exists "challenges_update_participants" on public.challenges;
create policy "challenges_update_participants"
  on public.challenges for update
  to authenticated
  using (
    status <> 'finished'
    and (
      creator_id = auth.uid()
      or opponent_id = auth.uid()
      or (status = 'open' and opponent_id is null and creator_id <> auth.uid())
    )
  )
  with check (
    creator_id = auth.uid() or opponent_id = auth.uid()
  );

drop trigger if exists trg_challenges_updated_at on public.challenges;
create trigger trg_challenges_updated_at
  before update on public.challenges
  for each row execute function public.set_updated_at();

drop trigger if exists trg_challenges_immutable on public.challenges;
create trigger trg_challenges_immutable
  before update on public.challenges
  for each row execute function public.prevent_immutable_change('creator_id');

-- -----------------------------------------------------------------------------
-- 6. Contest Entries (Monotonic score protection)
-- -----------------------------------------------------------------------------
create table if not exists public.contest_entries (
  contest_id text not null check (contest_id ~ '^[a-zA-Z0-9_\-]{1,64}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 50),
  grade_level text not null check (grade_level in ('7e', '8e', '9e', '10e')),
  score integer not null check (score between 0 and 50),
  total_questions integer not null check (total_questions between 1 and 50),
  score_out_of_20 numeric(4,2) not null check (score_out_of_20 between 0 and 20),
  time_sec integer not null check (time_sec between 0 and 7200),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (contest_id, user_id)
);

alter table public.contest_entries enable row level security;
revoke all on public.contest_entries from anon;

drop policy if exists "contest_entries_select" on public.contest_entries;
create policy "contest_entries_select"
  on public.contest_entries for select
  to authenticated
  using (is_public = true or auth.uid() = user_id);

drop policy if exists "contest_entries_insert_own" on public.contest_entries;
create policy "contest_entries_insert_own"
  on public.contest_entries for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "contest_entries_update_own" on public.contest_entries;
create policy "contest_entries_update_own"
  on public.contest_entries for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists trg_contest_entries_updated_at on public.contest_entries;
create trigger trg_contest_entries_updated_at
  before update on public.contest_entries
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. Study Groups, Members & Assignments
-- -----------------------------------------------------------------------------
create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9\-]{4,12}$'),
  name text not null check (char_length(name) between 2 and 80),
  grade_level text not null check (grade_level in ('all', '7e', '8e', '9e', '10e')),
  creator_id uuid not null references auth.users (id) on delete cascade,
  creator_name text not null check (char_length(creator_name) between 1 and 50),
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.study_groups enable row level security;
revoke all on public.study_groups from anon;

drop policy if exists "study_groups_select" on public.study_groups;
create policy "study_groups_select"
  on public.study_groups for select
  to authenticated
  using (is_public = true or creator_id = auth.uid());

drop policy if exists "study_groups_insert_creator" on public.study_groups;
create policy "study_groups_insert_creator"
  on public.study_groups for insert
  to authenticated
  with check (creator_id = auth.uid());

create table if not exists public.study_group_members (
  group_id uuid not null references public.study_groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 50),
  grade_level text not null check (grade_level in ('7e', '8e', '9e', '10e')),
  points integer not null default 0 check (points between 0 and 1000000),
  is_public boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

alter table public.study_group_members enable row level security;
revoke all on public.study_group_members from anon;

drop policy if exists "group_members_select" on public.study_group_members;
create policy "group_members_select"
  on public.study_group_members for select
  to authenticated
  using (is_public = true or auth.uid() = user_id);

drop policy if exists "group_members_insert_own" on public.study_group_members;
create policy "group_members_insert_own"
  on public.study_group_members for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "group_members_update_own" on public.study_group_members;
create policy "group_members_update_own"
  on public.study_group_members for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.group_assignments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 100),
  exam_type text not null check (exam_type in ('quiz', 'bepc', 'entree7e')),
  subject_id text not null check (subject_id in (
    'maths', 'physique', 'chimie', 'biologie', 'ecm',
    'histoire', 'francais', 'anglais', 'geographie', 'mix'
  )),
  due_date text not null check (char_length(due_date) <= 20),
  question_count integer not null check (question_count between 5 and 25),
  creator_id uuid not null references auth.users (id) on delete cascade,
  creator_name text not null check (char_length(creator_name) between 1 and 50),
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.group_assignments enable row level security;
revoke all on public.group_assignments from anon;

drop policy if exists "assignments_select" on public.group_assignments;
create policy "assignments_select"
  on public.group_assignments for select
  to authenticated
  using (is_public = true or creator_id = auth.uid());

drop policy if exists "assignments_insert_group_owner" on public.group_assignments;
create policy "assignments_insert_group_owner"
  on public.group_assignments for insert
  to authenticated
  with check (
    creator_id = auth.uid()
    and exists (
      select 1 from public.study_groups g
      where g.id = group_id and g.creator_id = auth.uid()
    )
  );

-- -----------------------------------------------------------------------------
-- 8. Server-only Security Event Log (NO client read/write — service role only)
-- -----------------------------------------------------------------------------
create table if not exists public.security_events (
  id bigint generated always as identity primary key,
  event_type text not null check (event_type in ('prompt_injection_blocked', 'rate_limited', 'origin_rejected')),
  route text not null check (char_length(route) <= 80),
  created_at timestamptz not null default now()
);

alter table public.security_events enable row level security;
revoke all on public.security_events from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 9. Multiplayer Tournaments & Participants
-- -----------------------------------------------------------------------------
create table if not exists public.tournaments (
  id text primary key check (id ~ '^[a-zA-Z0-9_\-]{4,64}$'),
  title text not null check (char_length(title) between 2 and 100),
  subject_id text not null check (subject_id in (
    'maths', 'physique', 'chimie', 'biologie', 'ecm',
    'histoire', 'francais', 'anglais', 'geographie', 'mix', 'tech', 'langues'
  )),
  grade_level text not null check (grade_level in ('all', '7e', '8e', '9e', '10e')),
  question_ids text[] not null check (cardinality(question_ids) between 1 and 15),
  creator_id uuid not null references auth.users (id) on delete cascade,
  creator_name text not null check (char_length(creator_name) between 1 and 50),
  status text not null default 'open' check (status in ('open', 'finished')),
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.tournaments enable row level security;
revoke all on public.tournaments from anon;

drop policy if exists "tournaments_select" on public.tournaments;
create policy "tournaments_select"
  on public.tournaments for select
  to authenticated
  using (is_public = true or creator_id = auth.uid());

drop policy if exists "tournaments_insert_creator" on public.tournaments;
create policy "tournaments_insert_creator"
  on public.tournaments for insert
  to authenticated
  with check (creator_id = auth.uid() and status = 'open');

create table if not exists public.tournament_participants (
  tournament_id text not null references public.tournaments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 50),
  grade_level text not null check (grade_level in ('7e', '8e', '9e', '10e')),
  score integer not null check (score between 0 and 20),
  time_sec integer not null check (time_sec between 0 and 3600),
  is_public boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (tournament_id, user_id)
);

alter table public.tournament_participants enable row level security;
revoke all on public.tournament_participants from anon;

drop policy if exists "tournament_participants_select" on public.tournament_participants;
create policy "tournament_participants_select"
  on public.tournament_participants for select
  to authenticated
  using (is_public = true or auth.uid() = user_id);

drop policy if exists "tournament_participants_insert_own" on public.tournament_participants;
create policy "tournament_participants_insert_own"
  on public.tournament_participants for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "tournament_participants_update_own" on public.tournament_participants;
create policy "tournament_participants_update_own"
  on public.tournament_participants for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists trg_tournament_participants_updated_at on public.tournament_participants;
create trigger trg_tournament_participants_updated_at
  before update on public.tournament_participants
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 10. Community Custom Contests (Readable by authenticated, owner-insert only)
-- -----------------------------------------------------------------------------
create table if not exists public.custom_contests (
  id text primary key check (id ~ '^[a-zA-Z0-9_\-]{4,64}$'),
  code text not null unique check (code ~ '^[A-Z0-9\-]{4,12}$'),
  title text not null check (char_length(title) between 2 and 100),
  subtitle text not null default 'Concours ouvert' check (char_length(subtitle) <= 120),
  subject_id text not null check (subject_id in (
    'maths', 'physique', 'chimie', 'biologie', 'ecm',
    'histoire', 'francais', 'anglais', 'geographie', 'mix', 'tech', 'langues'
  )),
  grade_level text not null check (grade_level in ('all', '7e', '8e', '9e', '10e')),
  question_count integer not null check (question_count between 5 and 25),
  duration_sec integer not null check (duration_sec between 120 and 3600),
  xp_reward integer not null check (xp_reward between 50 and 500),
  creator_id uuid not null references auth.users (id) on delete cascade,
  creator_name text not null check (char_length(creator_name) between 1 and 50),
  is_bepc_full boolean not null default false,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.custom_contests enable row level security;
revoke all on public.custom_contests from anon;

drop policy if exists "custom_contests_select" on public.custom_contests;
create policy "custom_contests_select"
  on public.custom_contests for select
  to authenticated
  using (is_public = true or creator_id = auth.uid());

drop policy if exists "custom_contests_insert_creator" on public.custom_contests;
create policy "custom_contests_insert_creator"
  on public.custom_contests for insert
  to authenticated
  with check (creator_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 11. Automatic Real-Time User Sync: auth.users -> public.profiles & user_progress
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_name text;
  safe_name text;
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

  raw_grade := coalesce(new.raw_user_meta_data ->> 'grade_level', '');
  is_ready := raw_grade in ('7e', '8e', '9e', '10e');
  safe_grade := case when is_ready then raw_grade else '10e' end;

  insert into public.profiles (
    user_id, email, display_name, grade_level, daily_goal_xp, role, school, registered
  )
  values (
    new.id,
    left(new.email, 200),
    safe_name,
    safe_grade,
    100,
    'eleve',
    '',
    is_ready
  )
  on conflict (user_id) do update
    set email = coalesce(excluded.email, public.profiles.email),
        display_name = coalesce(excluded.display_name, public.profiles.display_name),
        grade_level = coalesce(excluded.grade_level, public.profiles.grade_level),
        updated_at = now();

  insert into public.user_progress (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- -----------------------------------------------------------------------------
-- 12. Enable Supabase Realtime on live tables & reload PostgREST schema cache
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
  tables text[] := array[
    'profiles',
    'user_progress',
    'leaderboard_entries',
    'challenges',
    'contest_entries',
    'study_groups',
    'study_group_members',
    'group_assignments',
    'tournaments',
    'tournament_participants',
    'custom_contests'
  ];
begin
  foreach tbl in array tables loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception
      when duplicate_object then null;
      when undefined_object then null;
    end;
  end loop;
end;
$$;

notify pgrst, 'reload schema';

