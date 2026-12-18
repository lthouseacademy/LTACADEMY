-- ადმინის სტატისტიკის გვერდისთვის (Supabase -> SQL Editor -> Run).
-- ერთხელ გაუშვით. თავიდან გაშვებაც უსაფრთხოა.
--
-- რატომ ფუნქციები და არა პირდაპირი SELECT-ები: ახლა RLS-ის გამო ადმინს მხოლოდ საკუთარი
-- profiles სტრიქონი ჩანს, ხოლო ელ.ფოსტის დადასტურება და ბოლო შესვლა auth.users-შია.
-- ფუნქციები security definer-ია და თვითონ ამოწმებს, რომ გამომძახებელი ადმინია,
-- ამიტომ ჩვეულებრივ მომხმარებელს არაფერს დააბრუნებს.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ერთი სტრიქონი ყველა მომხმარებელზე (auth.users-ის მიხედვით, profiles-ის გარეშეც)
create or replace function public.admin_users_overview()
returns table (
  id uuid,
  full_name text,
  email text,
  role text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  email_confirmed_at timestamptz,
  lessons_done integer,
  last_progress_at timestamptz,
  total_seconds bigint,
  course_ids jsonb,
  per_module jsonb
)
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    u.id,
    coalesce(p.full_name, u.raw_user_meta_data ->> 'full_name'),
    coalesce(p.email, u.email),
    coalesce(p.role, 'user'),
    u.created_at,
    u.last_sign_in_at,
    u.email_confirmed_at,
    coalesce(lp.cnt, 0)::integer,
    lp.last_at,
    coalesce(ts.secs, 0)::bigint,
    coalesce(en.ids, '[]'::jsonb),
    coalesce(pm.data, '[]'::jsonb)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join lateral (
    select count(*) as cnt, max(x.completed_at) as last_at
    from public.lesson_progress x
    where x.user_id = u.id
  ) lp on true
  left join lateral (
    select sum(t.total_seconds) as secs
    from public.time_sessions t
    where t.user_id = u.id
  ) ts on true
  left join lateral (
    select jsonb_agg(e.course_id) as ids
    from public.enrollments e
    where e.user_id = u.id
  ) en on true
  left join lateral (
    select jsonb_agg(jsonb_build_object('m', g.module_id, 'd', g.d)) as data
    from (
      select l.module_id, count(*) as d
      from public.lesson_progress x
      join public.lessons l on l.id = x.lesson_id
      where x.user_id = u.id
      group by l.module_id
    ) g
  ) pm on true
  where public.is_admin()
  order by u.created_at desc;
$$;

-- ერთი მომხმარებლის დეტალები (რომელი გაკვეთილი როდის გაიარა, დრო მოდულებზე, კურსზე ჩაწერა)
create or replace function public.admin_user_detail(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, auth
as $$
  select case when public.is_admin() then jsonb_build_object(
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object('lesson_id', x.lesson_id, 'completed_at', x.completed_at)
                       order by x.completed_at)
      from public.lesson_progress x where x.user_id = p_user_id
    ), '[]'::jsonb),
    'enrollments', coalesce((
      select jsonb_agg(jsonb_build_object('course_id', e.course_id, 'created_at', e.created_at))
      from public.enrollments e where e.user_id = p_user_id
    ), '[]'::jsonb),
    'time', coalesce((
      select jsonb_agg(jsonb_build_object('module_id', s.module_id, 'seconds', s.secs))
      from (
        select t.module_id, sum(t.total_seconds) as secs
        from public.time_sessions t where t.user_id = p_user_id group by t.module_id
      ) s
    ), '[]'::jsonb)
  ) else null end;
$$;

revoke all on function public.admin_users_overview() from public, anon;
revoke all on function public.admin_user_detail(uuid) from public, anon;
grant execute on function public.admin_users_overview() to authenticated;
grant execute on function public.admin_user_detail(uuid) to authenticated;
