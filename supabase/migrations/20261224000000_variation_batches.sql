-- Only variation quotes have a batch. The original reviewed quote ID is the
-- batch identity. It can expire independently, so it is deliberately not an FK.
alter table private.generation_quotes
  add column variation_batch uuid,
  add column variation_slot smallint,
  add constraint variation_position check (
    (variation_batch is null and variation_slot is null) or
    (variation_batch is not null and variation_slot is not null and variation_slot between 1 and 3)
  );
create unique index generation_variation_slot on private.generation_quotes(variation_batch,variation_slot)
  where variation_batch is not null;
