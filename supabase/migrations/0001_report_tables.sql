-- 0001_report_tables.sql

create table report_days (
  id bigint generated always as identity primary key,
  site text not null,
  date date not null,
  revenue jsonb,
  impressions jsonb,
  total_ad_requests bigint not null default 0,
  analytics jsonb,
  impressions_sold bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (site, date)
);
create index report_days_date_idx on report_days (date);

create table report_settings (
  id bigint generated always as identity primary key,
  key text not null unique,
  value jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table report_days enable row level security;
alter table report_settings enable row level security;

create policy "authenticated select report_days" on report_days for select using (auth.role() = 'authenticated');
create policy "authenticated insert report_days" on report_days for insert with check (auth.role() = 'authenticated');
create policy "authenticated update report_days" on report_days for update using (auth.role() = 'authenticated');
create policy "authenticated delete report_days" on report_days for delete using (auth.role() = 'authenticated');

create policy "authenticated select report_settings" on report_settings for select using (auth.role() = 'authenticated');
create policy "authenticated insert report_settings" on report_settings for insert with check (auth.role() = 'authenticated');
create policy "authenticated update report_settings" on report_settings for update using (auth.role() = 'authenticated');
create policy "authenticated delete report_settings" on report_settings for delete using (auth.role() = 'authenticated');

insert into storage.buckets (id, name, public) values ('raw-uploads', 'raw-uploads', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('exports', 'exports', false) on conflict (id) do nothing;

create policy "authenticated read raw-uploads" on storage.objects for select using (bucket_id = 'raw-uploads' and auth.role() = 'authenticated');
create policy "authenticated write raw-uploads" on storage.objects for insert with check (bucket_id = 'raw-uploads' and auth.role() = 'authenticated');
create policy "authenticated update raw-uploads" on storage.objects for update using (bucket_id = 'raw-uploads' and auth.role() = 'authenticated');
create policy "authenticated delete raw-uploads" on storage.objects for delete using (bucket_id = 'raw-uploads' and auth.role() = 'authenticated');

create policy "authenticated read exports" on storage.objects for select using (bucket_id = 'exports' and auth.role() = 'authenticated');
create policy "authenticated write exports" on storage.objects for insert with check (bucket_id = 'exports' and auth.role() = 'authenticated');
create policy "authenticated update exports" on storage.objects for update using (bucket_id = 'exports' and auth.role() = 'authenticated');
create policy "authenticated delete exports" on storage.objects for delete using (bucket_id = 'exports' and auth.role() = 'authenticated');
