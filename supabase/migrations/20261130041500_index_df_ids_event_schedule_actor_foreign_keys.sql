create index if not exists df_ids_event_schedules_created_by_idx
  on public.df_ids_event_schedules (created_by)
  where created_by is not null;

create index if not exists df_ids_event_schedules_updated_by_idx
  on public.df_ids_event_schedules (updated_by)
  where updated_by is not null;
