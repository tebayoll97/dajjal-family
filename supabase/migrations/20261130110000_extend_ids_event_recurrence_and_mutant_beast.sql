begin;
alter table public.df_ids_event_schedules
  drop constraint if exists df_ids_event_schedules_recurrence_check;
alter table public.df_ids_event_schedules
  add constraint df_ids_event_schedules_recurrence_check
  check (recurrence in ('none', 'weekly', 'biweekly', 'every3days'));

alter table public.df_ids_event_schedules
  drop constraint if exists df_ids_event_schedules_type_check;
alter table public.df_ids_event_schedules
  add constraint df_ids_event_schedules_type_check
  check (event_type in (
    'frankenstein_r1',
    'frankenstein_r2',
    'zombie_siege_r1',
    'zombie_siege_r2',
    'bgb',
    'capital_war',
    'svs',
    'mutant_beast'
  ));
commit;
