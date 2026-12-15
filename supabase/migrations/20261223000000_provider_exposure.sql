-- Stop older workers before applying. Only the new dispatch transaction can consume a lease.
alter table private.generation_jobs
  add column dispatch_authorized_at timestamptz,
  add column cost_proposal integer check (cost_proposal >= 0),
  add column cost_proposer uuid,
  add column cost_confirmer uuid,
  add column exposure_floor integer not null default 0 check (exposure_floor >= 0),
  add constraint independent_cost_review check (
    cost_confirmer is null or (cost_proposer is not null and cost_confirmer <> cost_proposer
      and verified_cost_microusd is not null and usage_verified_at is not null)
  );

-- Old leases and terminal failures have no definitive dispatch timestamp.
-- Retain exposure even for historical cancellations with evidence of a claim.
update private.generation_jobs set dispatch_authorized_at=created_at
where mode='live' and (attempts<>0 or state not in ('reserved','canceled')
  or provider_request_id is not null or provider_billable_units is not null
  or verified_cost_microusd is not null or lease_token is not null);
