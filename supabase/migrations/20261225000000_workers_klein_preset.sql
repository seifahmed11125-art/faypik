-- Widen only the preset domain. No permit, grant or launch approval is issued.
alter table private.workers_ai_permits
  drop constraint workers_ai_permits_preset_check,
  add constraint workers_ai_permits_preset_check
    check (preset in ('flux-schnell-4-v1','flux-klein-4b-t2i-v1'));
