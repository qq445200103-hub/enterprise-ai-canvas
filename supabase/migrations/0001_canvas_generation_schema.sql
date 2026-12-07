create extension if not exists "pgcrypto";

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled',
  prompt text,
  cover_image_url text,
  status text not null default 'idle' check (status in ('idle', 'generating', 'succeeded', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.generation_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kie_task_id text,
  model text not null,
  mode text not null check (mode in ('text-to-image', 'image-to-image')),
  prompt text not null,
  status text not null default 'waiting',
  result_image_url text,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_assets (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('uploaded_image', 'generated_image')),
  url text not null,
  storage_path text,
  x numeric not null default 0,
  y numeric not null default 0,
  width numeric,
  height numeric,
  created_at timestamptz not null default now()
);

create index if not exists projects_user_updated_idx
  on public.projects(user_id, updated_at desc);

create index if not exists generation_tasks_project_idx
  on public.generation_tasks(project_id, created_at desc);

create index if not exists generation_tasks_kie_task_idx
  on public.generation_tasks(kie_task_id);

create index if not exists project_assets_project_idx
  on public.project_assets(project_id, created_at asc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

drop trigger if exists generation_tasks_set_updated_at on public.generation_tasks;
create trigger generation_tasks_set_updated_at
before update on public.generation_tasks
for each row execute function public.set_updated_at();

alter table public.projects enable row level security;
alter table public.generation_tasks enable row level security;
alter table public.project_assets enable row level security;

drop policy if exists "Users can read own projects" on public.projects;
create policy "Users can read own projects"
on public.projects for select
using (auth.uid() = user_id);

drop policy if exists "Users can insert own projects" on public.projects;
create policy "Users can insert own projects"
on public.projects for insert
with check (auth.uid() = user_id);

drop policy if exists "Users can update own projects" on public.projects;
create policy "Users can update own projects"
on public.projects for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can read own tasks" on public.generation_tasks;
create policy "Users can read own tasks"
on public.generation_tasks for select
using (auth.uid() = user_id);

drop policy if exists "Users can insert own tasks" on public.generation_tasks;
create policy "Users can insert own tasks"
on public.generation_tasks for insert
with check (auth.uid() = user_id);

drop policy if exists "Users can update own tasks" on public.generation_tasks;
create policy "Users can update own tasks"
on public.generation_tasks for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can read own assets" on public.project_assets;
create policy "Users can read own assets"
on public.project_assets for select
using (auth.uid() = user_id);

drop policy if exists "Users can insert own assets" on public.project_assets;
create policy "Users can insert own assets"
on public.project_assets for insert
with check (auth.uid() = user_id);

drop policy if exists "Users can update own assets" on public.project_assets;
create policy "Users can update own assets"
on public.project_assets for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'project-images',
  'project-images',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Users can read own project images" on storage.objects;
create policy "Users can read own project images"
on storage.objects for select
using (
  bucket_id = 'project-images'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "Users can upload own project images" on storage.objects;
create policy "Users can upload own project images"
on storage.objects for insert
with check (
  bucket_id = 'project-images'
  and auth.uid()::text = (storage.foldername(name))[1]
);
