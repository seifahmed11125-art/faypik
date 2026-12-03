# Codex instructions
Read MASTER_BLUEPRINT.md and README.md first. index.html is the approved-direction **UI prototype**, not production. Preserve visual hierarchy and original identity, not exact pixel copying from competitors. Build in small reviewed milestones. Do not treat illustrative prices or model families as activated commercial offers. Do not create production resources, incur charges, register domains, migrate a remote database, or deploy without explicit approval. Do not request secrets in chat; use environment variable names and secure dashboards. Never commit secrets. No fake generation/payment success; use explicit mocks only in local test mode. Verify current official docs, merchant/provider eligibility and license rights before each integration. Use pinned dependencies and lockfiles. For each task report tests actually run, gaps, files changed, risks, and next step. Start with Phase 1 foundation only: convert prototype into Next.js/TS components, create route layouts, design tokens, localization structure, mock fixture boundaries, accessible responsive UI, test setup, .env.example with placeholder names and a Supabase local migration plan. Do not enable paid provider calls or checkout yet. Run lint/typecheck/build/Playwright and report failures transparently. Keep the prototype intact as reference. All paid workflows must share server-side quote, ledger and authorization services, including MCP. No production release until launch gates are satisfied.

## V0.2 update
Read VISUAL_UPGRADE.md and model-catalog.json before implementation. They supersede generic model-family labels in the original blueprint.


Use VISUAL_UPGRADE_V03.md as the latest design direction; it supersedes the V0.2 color and copy choices. Preserve all honest prototype and integration boundaries.

## v0.5 brand handoff
Read BRAND_SYSTEM.md and use `brand/` assets. faypik is the creatively approved identity; do not redesign it or substitute a generic logo. `index.html` is the latest visual reference. Begin Phase 1 as described above. Preserve the model catalog and honest demo boundaries. No live integration, charges or deployment without approval.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## v0.8 commercial checkpoint

The owner authorized implementation of commercial functionality and private review updates. Use DEPLOYMENT.md for staging and launch gates. Rebuild the existing private review Site after each reviewed milestone and include the same URL and version in the handoff. The Sites source checkout is separate from the commercial application at `/workspace/sites/faypik-preview`. Use the existing hosting manifest and keep the same audience. Maintain the paid service flags off until the owner has approved the specific activation and staging checks have passed.
