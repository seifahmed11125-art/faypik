-- Planning allowance only. No gate changes, no grant to existing users, no receipt reset.
update private.commercial_plans set monthly_free_credits=40 where id='free';
