-- "სად გაჩერდა" მომხმარებელი თითო კურსში (Supabase -> SQL Editor -> Run).
-- ინახება ბაზაში, ამიტომ სხვა კომპიუტერიდან ან ტელეფონიდან შესვლისასაც იგივე ადგილიდან გაგრძელდება.
-- თავიდან გაშვებაც უსაფრთხოა.

create table if not exists public.course_position (
  user_id    uuid not null references auth.users(id) on delete cascade,
  course_id  uuid not null references public.courses(id) on delete cascade,
  lesson_id  uuid not null references public.lessons(id) on delete cascade,
  updated_at timestamptz not null default now(),
  primary key (user_id, course_id)
);

alter table public.course_position enable row level security;

drop policy if exists "course_position_select_own" on public.course_position;
drop policy if exists "course_position_insert_own" on public.course_position;
drop policy if exists "course_position_update_own" on public.course_position;
drop policy if exists "course_position_delete_own" on public.course_position;

create policy "course_position_select_own" on public.course_position
  for select to authenticated using (user_id = auth.uid());
create policy "course_position_insert_own" on public.course_position
  for insert to authenticated with check (user_id = auth.uid());
create policy "course_position_update_own" on public.course_position
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "course_position_delete_own" on public.course_position
  for delete to authenticated using (user_id = auth.uid());
