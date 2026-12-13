-- Portrait placements (1080x1350) need a 4:5 ratio. The models already accept an explicit size;
-- this only widens the quote constraint so a campaign draft can be quoted and generated.
alter table private.generation_quotes drop constraint if exists generation_quotes_ratio_check;
alter table private.generation_quotes add constraint generation_quotes_ratio_check
  check (ratio in ('1:1', '4:5', '16:9', '9:16'));