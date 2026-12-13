-- Filuma launch plans: free, lite, starter, creator, studio.
-- The paid tiers replace the old pro/premium placeholders. Existing references are preserved by
-- renaming plan ids with ON UPDATE CASCADE instead of deleting rows. No customer data is removed.

alter table private.commercial_plans drop constraint if exists commercial_plans_id_check;

-- The old offer check only allows ('pro','premium'), so it must be removed before plan rows are
-- renamed with cascade. It is rebuilt with the new plan ids at the end of this migration.
alter table private.billing_offers drop constraint if exists billing_offers_check;

alter table private.billing_offers drop constraint if exists billing_offers_plan_id_fkey;
alter table private.billing_offers add constraint billing_offers_plan_id_fkey
  foreign key (plan_id) references private.commercial_plans(id) on update cascade;

alter table private.billing_orders drop constraint if exists billing_orders_entitlement_fkey;
alter table private.billing_orders add constraint billing_orders_entitlement_fkey
  foreign key (entitlement) references private.commercial_plans(id) on update cascade;

alter table private.billing_subscriptions drop constraint if exists billing_subscriptions_plan_id_fkey;
alter table private.billing_subscriptions add constraint billing_subscriptions_plan_id_fkey
  foreign key (plan_id) references private.commercial_plans(id) on update cascade;

update private.commercial_plans set id = 'starter' where id = 'pro';
update private.commercial_plans set id = 'studio' where id = 'premium';

insert into private.commercial_plans (id, monthly_free_credits, daily_jobs, active_jobs, storage_bytes)
values ('lite', 0, 15, 1, 1073741824),
       ('creator', 0, 60, 2, 5368709120)
on conflict (id) do nothing;

-- Limits mirror lib/pricing.ts. A one-time welcome grant replaces the old monthly free allowance.
update private.commercial_plans set monthly_free_credits = 100, daily_jobs = 10, active_jobs = 1, storage_bytes = 26214400 where id = 'free';
update private.commercial_plans set monthly_free_credits = 0, daily_jobs = 15, active_jobs = 1, storage_bytes = 1073741824 where id = 'lite';
update private.commercial_plans set monthly_free_credits = 0, daily_jobs = 30, active_jobs = 1, storage_bytes = 2147483648 where id = 'starter';
update private.commercial_plans set monthly_free_credits = 0, daily_jobs = 60, active_jobs = 2, storage_bytes = 5368709120 where id = 'creator';
update private.commercial_plans set monthly_free_credits = 0, daily_jobs = 120, active_jobs = 3, storage_bytes = 21474836480 where id = 'studio';

alter table private.billing_offers add constraint billing_offers_check check (
  (kind = 'credits' and plan_id is null and period_days is null and provider_plan_id is null and renewal_method_id is null)
  or (kind = 'subscription' and plan_id is not null and plan_id in ('lite', 'starter', 'creator', 'studio')
    and period_days is not null and period_days between 7 and 365
    and provider_plan_id is not null and provider_plan_id > 0
    and renewal_method_id is not null and renewal_method_id > 0)
);

alter table private.commercial_plans add constraint commercial_plans_id_check
  check (id in ('free', 'lite', 'starter', 'creator', 'studio'));
