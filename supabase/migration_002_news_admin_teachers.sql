-- ISM Digital Museum · Migration 002
-- Мэдээ (news), хэрэглэгчийн эрх удирдлага, багш нарын нэмэлт талбар + бодит өгөгдөл.
-- schema.sql-г өмнө нь ажиллуулсан бол ЗӨВХӨН энэ файлыг SQL Editor дээр ажиллуулна.
-- Олон удаа ажиллуулахад аюулгүй (idempotent).

-- ========== PROFILES: email багана (админ хэрэглэгчдийг танихад) ==========
alter table public.profiles add column if not exists email text;

update public.profiles p set email = u.email
from auth.users u where u.id = p.id and p.email is null;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)), new.email);
  return new;
end; $$;

-- Админ өөрийнхөө эрхийг хасаж чадахгүй (системд админгүй болохоос сэргийлнэ)
create or replace function public.protect_role() returns trigger
language plpgsql as $$
begin
  if new.role is distinct from old.role then
    -- SQL Editor (postgres/service_role) дээрээс өөрчлөхийг зөвшөөрнө; API-аар (anon/authenticated) бол зөвхөн админ
    if current_user not in ('anon', 'authenticated') then
      null;
    elsif not public.is_admin() then
      new.role := old.role;
    elsif old.id = auth.uid() and new.role <> 'admin' then
      raise exception 'Өөрийн админ эрхийг хасах боломжгүй.';
    end if;
  end if;
  if current_user in ('anon', 'authenticated') then
    new.email := old.email; -- email-ийг хэрэглэгч өөрөө өөрчлөхгүй
  end if;
  return new;
end; $$;

-- ========== TEACHERS: нэмэлт талбар ==========
alter table public.teachers add column if not exists email text;
alter table public.teachers add column if not exists room text;
alter table public.teachers add column if not exists profile_url text;
alter table public.teachers add column if not exists sort_order int not null default 100;

-- ========== NEWS ==========
create table if not exists public.news (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text,
  body text,
  cover_image_url text,
  is_published boolean not null default true,
  is_pinned boolean not null default false,
  author_id uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end; $$;

drop trigger if exists news_touch on public.news;
create trigger news_touch before update on public.news
  for each row execute function public.touch_updated_at();

alter table public.news enable row level security;

drop policy if exists "news read" on public.news;
drop policy if exists "news admin insert" on public.news;
drop policy if exists "news admin update" on public.news;
drop policy if exists "news admin delete" on public.news;
-- Нийтлэгдсэн мэдээг бүгд, ноорогийг зөвхөн админ харна
create policy "news read" on public.news for select using (is_published or public.is_admin());
create policy "news admin insert" on public.news for insert with check (public.is_admin());
create policy "news admin update" on public.news for update using (public.is_admin()) with check (public.is_admin());
create policy "news admin delete" on public.news for delete using (public.is_admin());

-- ========== SEED: тэнхимийн багш нар ==========
-- photo_url хоосон бол сайт default зураг (/default-avatar.png) харуулна.
insert into public.teachers (name, position, email, room, profile_url, sort_order)
select v.name, v.position, v.email, v.room, v.profile_url, v.sort_order
from (values
  ('Н.Саранчимэг',   'Тэнхимийн эрхлэгч',  'saranchimeg.n@ufe.edu.mn',   'B702',  'https://infosys.ufe.edu.mn/teacher/1199', 1),
  ('Д.Анхтуяа',      'Дэд профессор',      'ankhtuya.d@ufe.edu.mn',      '102',   'https://infosys.ufe.edu.mn/teacher/2394', 2),
  ('Ш.Ганболд',      'Зөвлөх багш',        'ganbold.sh@ufe.edu.mn',      'B702',  'https://infosys.ufe.edu.mn/teacher/650',  3),
  ('Г.Эрдэнэцэцэг',  'Ахлах багш',         'erdenetsetseg.g@ufe.edu.mn', 'C-403', 'https://infosys.ufe.edu.mn/teacher/1260', 10),
  ('Д.Хулан',        'Ахлах багш',         'khulan.d@ufe.edu.mn',        'B401',  'https://infosys.ufe.edu.mn/teacher/1311', 10),
  ('Л.Эрдэнэсайхан', 'Ахлах багш',         'erdenesaikhan.l@ufe.edu.mn', 'B702',  'https://infosys.ufe.edu.mn/teacher/2413', 10),
  ('Ц.Гүндэгмаа',    'Ахлах багш',         'gundegmaa.ts@ufe.edu.mn',    'B702',  'https://infosys.ufe.edu.mn/teacher/690',  10),
  ('Б.Бат-Оргил',    'Ахлах багш',         'bat-orgil.b@ufe.edu.mn',     'B702',  'https://infosys.ufe.edu.mn/teacher/1170', 10),
  ('Б.Гэрэлтцолмон', 'Багш',               'gerelttsolmon.b@ufe.edu.mn', null,    'https://infosys.ufe.edu.mn/teacher/5794', 20),
  ('Н.Хөгжилт',      'Багш',               'hugejiletu.n@ufe.edu.mn',    null,    'https://infosys.ufe.edu.mn/teacher/5843', 20),
  ('А.Бямбабаяр',    'Дадлагажигч багш',   'byambabayar.a@ufe.edu.mn',   null,    'https://infosys.ufe.edu.mn/teacher/6162', 30)
) as v(name, position, email, room, profile_url, sort_order)
where not exists (select 1 from public.teachers t where t.email = v.email);

-- ========== SEED: жишээ мэдээ ==========
insert into public.news (title, summary, body, is_pinned)
select 'ISM Digital Museum нээгдлээ',
       'Тэнхимийн түүх, багш нар, оюутны бүтээлийг нэг дор үзэх дижитал музей ажиллаж эхэллээ.',
       'Оюутнууд бүртгүүлээд өөрсдийн бүтээлийг нэмэх боломжтой. Админ нь мэдээ, арга хэмжээ, багш нарын мэдээллийг удирдана.',
       true
where not exists (select 1 from public.news);

-- ========== ADMIN ОЛГОХ ==========
-- Эхний админыг SQL-ээр олгоно, дараагийнхыг сайтын Админ → Хэрэглэгчид табаас:
-- update public.profiles set role = 'admin' where email = 'ТАНЫ@EMAIL';
