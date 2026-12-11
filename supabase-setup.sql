-- Выполнить целиком в Supabase → SQL Editor → New query → Run.
create table if not exists public.site_content (
  id integer primary key check (id = 1),
  content jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.site_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.site_content enable row level security;
alter table public.site_admins enable row level security;

-- Проверка администратора выполняется безопасной функцией с правами владельца.
create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.site_admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to authenticated;

-- Публичные посетители могут только читать опубликованный контент.
drop policy if exists "Public can read site content" on public.site_content;
create policy "Public can read site content" on public.site_content
for select to anon, authenticated using (true);

-- Изменять контент могут только UUID, внесённые в site_admins.
drop policy if exists "Admins can insert site content" on public.site_content;
create policy "Admins can insert site content" on public.site_content
for insert to authenticated with check (
  public.is_site_admin()
);
drop policy if exists "Admins can update site content" on public.site_content;
create policy "Admins can update site content" on public.site_content
for update to authenticated using (
  public.is_site_admin()
) with check (
  public.is_site_admin()
);

-- Таблица администраторов не доступна для чтения/изменения через клиентский API.
revoke all on public.site_admins from anon, authenticated;
revoke all on public.site_content from anon, authenticated;
grant select on public.site_content to anon, authenticated;
grant insert, update on public.site_content to authenticated;

insert into public.site_content (id, content) values (1, '{
  "title":"Твой следующий ход — к победе!",
  "intro":"Открой для себя мир шахмат: учись думать стратегически, находи единомышленников и становись сильнее с каждой партией.",
  "teacher":"Шевченко Светлана Николаевна",
  "teacherRole":"Руководитель шахматного кружка",
  "days":["СРЕДА","ПЯТНИЦА"],
  "time":"16:00–17:30",
  "room":"304",
  "announcement":"Приходи знакомиться с шахматами, тренироваться и находить новых друзей.",
  "poster":"assets/poster.jpg"
}'::jsonb) on conflict (id) do nothing;

-- Создать публичное хранилище для афиши.
insert into storage.buckets (id, name, public)
values ('club-media', 'club-media', true)
on conflict (id) do update set public = true;

-- Любой может просматривать публичную афишу.
drop policy if exists "Public can view club media" on storage.objects;
create policy "Public can view club media" on storage.objects
for select to anon, authenticated using (bucket_id = 'club-media');

-- Загружать/удалять афишу могут только администраторы из site_admins.
drop policy if exists "Admins can upload club media" on storage.objects;
create policy "Admins can upload club media" on storage.objects
for insert to authenticated with check (
  bucket_id = 'club-media' and public.is_site_admin()
);
drop policy if exists "Admins can delete club media" on storage.objects;
create policy "Admins can delete club media" on storage.objects
for delete to authenticated using (
  bucket_id = 'club-media' and public.is_site_admin()
);
