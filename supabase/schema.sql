create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  source_language text,
  transcription_status text not null default 'WAITING',
  transcription_error text,
  subtitle_mode int not null default 0,
  better_mode int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists transcript_segments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects(id) on delete cascade,
  text text not null,
  start_ms bigint not null,
  end_ms bigint not null,
  confidence real not null default 1
);

create table if not exists translations (
  id uuid primary key default gen_random_uuid(),
  segment_id uuid not null references transcript_segments(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  target_language text not null,
  text text not null,
  start_ms bigint not null,
  end_ms bigint not null,
  model text not null,
  created_at timestamptz not null default now()
);

create table if not exists render_jobs (
  project_id uuid primary key references projects(id) on delete cascade,
  status text not null default 'WAITING',
  progress real not null default 0,
  stage_label text not null default '',
  completed_parts int not null default 0,
  total_parts int not null default 0,
  output_path text,
  srt_path text,
  error_message text,
  updated_at bigint not null default 0
);
