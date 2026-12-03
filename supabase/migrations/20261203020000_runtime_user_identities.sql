-- The administration service uses this projection of the managed Auth table.
create view private.runtime_user_identities
with (security_barrier = true, security_invoker = false)
as
select id, email, email_confirmed_at
from auth.users;

alter view private.runtime_user_identities owner to postgres;
revoke all on private.runtime_user_identities from public, anon, authenticated, service_role;
