# Faypik pre-implementation audit

Audit baseline is v0.7, reviewed December 3, 2026. The original HTML remains the design reference. The live-review Site is a separate browser preview.

| Area | Already present | Commercial gap |
| --- | --- | --- |
| Workspace | Next.js App Router, EN/AR layouts, approved artwork and brand, catalogue, local favorites and drafts, reviewable model prompts | Persist account-owned projects and files, provide a clear migration boundary for existing browser drafts |
| Identity | Supabase email signup/confirmation, password login and logout, server-side verified identity and personal workspace provisioning | Independent account area, recovery, profile controls, session hardening, admin MFA |
| Data | PostgreSQL migrations, users/workspaces/memberships/projects, RLS for exposed project data, private storage buckets | Versioned billing, admin authorization, usage policy, backups and launch migrations |
| Generation | PostgreSQL queue leases, tenant-scoped quotes, idempotent reserve/settle, sandbox fixtures, gated FLUX and Wan adapters, signed output downloads | Production eligibility, client-facing entitlements, rate limits, webhook/accounting reconciliation, verified vendor costs |
| Commerce | Indicative pricing display, no purchase or subscription code | Real merchant adapter, Free/Pro/Premium, checkouts and signed settlement, renewal and cancellation, configurable grants and credit packs |
| Operations | Local browser, SQL concurrency and Supabase end-to-end smoke tests | Automated commercial acceptance tests, CI/workflows, audit logs, commercial dashboard, monitoring and recovery procedures |
| Publication | Owner-only preview Site, baseline Next.js build and security headers | Private GitHub repository, production service topology, legal approval, monitoring, secure variables and commercial launch authorization |

The image and video workflows were verified through real local Supabase Auth and Storage using the explicit no-charge generation fixture mode. The original catalogue is an illustrative library. Model providers, licensing, merchant accounts and legal pages require separate launch validation. The current GitHub CLI credential failed authentication, and no usable GitHub remote or production secrets were present at audit time.

## Delivery order

1. Implement persistent account and access records, then attach the commercial catalogue and ledger to existing workspaces.
2. Implement server-side Paymob checkout, signed transaction processing and verified subscription lifecycle. Preserve the approved visual system throughout.
3. Exercise independent customer accounts, payment tamper and replay handling, credit balances and storage isolation locally. Package CI and the production handoff separately from the private review Site.
