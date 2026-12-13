-- Advanced generation settings that the connected providers actually accept.
-- `seed` and `negative_prompt` are bound to the quote that was priced, so a retry cannot silently
-- change them after the user confirmed the offer.
alter table private.generation_quotes
  add column seed integer check (seed is null or seed between 0 and 2147483647),
  add column negative_prompt text check (negative_prompt is null or length(negative_prompt) between 1 and 500);
