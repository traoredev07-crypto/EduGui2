-- EduGui: Track per-lesson quiz completion for sequential lesson unlocking
alter table public.user_progress
  add column if not exists passed_lesson_quiz_ids text[] not null default '{}';

alter table public.user_progress
  drop constraint if exists user_progress_passed_lesson_quiz_ids_check;

alter table public.user_progress
  add constraint user_progress_passed_lesson_quiz_ids_check
  check (cardinality(passed_lesson_quiz_ids) <= 400);
