-- Keep the BGB participant status values aligned with the IDS registration UI.
-- The UI records main/primary and reserve participation separately.
alter table public.df_bgb_match_participants
  drop constraint if exists df_bgb_match_participants_participation_status_check;

alter table public.df_bgb_match_participants
  add constraint df_bgb_match_participants_participation_status_check
  check (
    participation_status is null
    or participation_status = any (
      array['utama'::text, 'cadangan'::text, 'participating'::text, 'not_participating'::text]
    )
  );

comment on constraint df_bgb_match_participants_participation_status_check
  on public.df_bgb_match_participants
  is 'Supports IDS main/reserve participation labels and legacy participation values.';
