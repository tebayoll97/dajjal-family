create index if not exists df_event_occurrences_created_by_idx
  on public.df_event_occurrences (created_by) where created_by is not null;
create index if not exists df_event_attendance_marked_by_idx
  on public.df_event_attendance (marked_by) where marked_by is not null;
create index if not exists df_member_point_transactions_created_by_idx
  on public.df_member_point_transactions (created_by) where created_by is not null;