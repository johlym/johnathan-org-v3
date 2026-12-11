# Cloudflare Setup — EmDash + Astro (single Worker)

Ops runbook after the Payload → EmDash migration. The public site and CMS
admin now live in **one** Worker: `johnathan-org-frontend`.

## Architecture

| Resource | Purpose |
|----------|---------|
| Worker `johnathan-org-frontend` | Astro SSR + EmDash (`/_emdash/admin`) |
| D1 `johnathan-org-emdash` | EmDash content/schema |
| R2 `johnathan-org-media` | Media library |
| Custom domains | `johnathan.org`, `www.johnathan.org` |

Admin: `https://johnathan.org/_emdash/admin`

Legacy Payload Worker `johnathan-org-cms` / `cms.johnathan.org` can be
kept briefly as rollback, then deleted.

## 1. Provision infrastructure

Infrastructure already provisioned (2026-07-30):

| Resource | ID / name |
|----------|-----------|
| D1 `johnathan-org-emdash` | `8656333c-aafb-4a71-9be2-c45fd43b92d9` |
| R2 `johnathan-org-media` | created |
| Worker | `johnathan-org-frontend` |
| workers.dev | `https://johnathan-org-frontend.jelyman1450.workers.dev` |
| Secret | `EMDASH_ENCRYPTION_KEY` set |
| KV | `SESSION` — Astro sessions, declared in `wrangler.jsonc` |
| Images | `IMAGES` — on-demand transforms, declared in `wrangler.jsonc` |

Bindings live in [`wrangler.jsonc`](wrangler.jsonc) at the repo root:
`DB` → D1, `MEDIA` → R2, `SESSION` → KV, `IMAGES` → Images, cron `* * * * *`, `worker_loaders` for plugins.

Optional: enable public access on the R2 bucket (or attach `media.johnathan.org`)
and set `PUBLIC_MEDIA_URL` for the build.

Enable Cloudflare Image Resizing on the `johnathan.org` zone if not already on.

## 2. Secrets

```bash
# From the repo root (this is the Astro app; there is no astro-frontend/ subdir)

# EmDash plugin secret encryption (already set on the Worker)
# npx emdash secrets generate | pnpm exec wrangler secret put EMDASH_ENCRYPTION_KEY

# Raindrop proxy — still needed (copy from old Payload Worker secrets)
pnpm exec wrangler secret put RAINDROP_API_TEST_TOKEN

# Bento transactional email (magic links, invites, comment notifications)
pnpm exec wrangler secret put BENTO_SITE_UUID
pnpm exec wrangler secret put BENTO_PUBLISHABLE_KEY
pnpm exec wrangler secret put BENTO_SECRET_KEY
```

## 3. Deploy status

Worker is deployed. Custom domain already hits the EmDash Worker
(`server-timing` includes EmDash runtime). Admin redirects to setup:

`https://johnathan.org/_emdash/admin` → `/_emdash/admin/setup`

**Your next interactive step:** complete the Setup Wizard (create admin
user). Seed from `.emdash/seed.json` applies on first boot when the DB
is empty.

## EmDash 1.4 upgrade

This app moved from EmDash `0.37.0` to `1.4.0`. That jump adds core
migrations `075` through `091`, including `079_datetime_normalization`,
which rewrites every datetime value on content rows and revisions.

Deploying the new Worker before those migrations are applied makes the
site answer `503` until they finish. A Worker will not run
`079_datetime_normalization` itself when the database is large. Apply
the migrations from the CLI first, against a backup of D1
`johnathan-org-emdash`.

```bash
# Export D1 (dashboard Time Travel or `wrangler d1 export`) and copy the R2 bucket.
# Keep the current EMDASH_ENCRYPTION_KEY. A JSON content export is not a backup.

pnpm build
export CLOUDFLARE_API_TOKEN=...   # token with D1 Edit
export CLOUDFLARE_ACCOUNT_ID=...  # account that owns the D1 database

pnpm emdash:migrate:status
# Confirm the printed account and database UUID
# 8656333c-aafb-4a71-9be2-c45fd43b92d9, then:
pnpm emdash:migrate
pnpm exec wrangler deploy   # same build; do not rebuild in between
pnpm emdash:migrate:check
```

`emdash migrate` talks to remote D1 only. Local `pnpm dev` applies the
same migrations to the Miniflare database on startup.

## EmDash 1.7 / Astro 7 upgrade

This app is moving from EmDash `1.4.0` to `1.7.1` and from Astro `6.4.8`
to `7.5.0`. The package adds core migrations `092` through `100`.
Production migration mode is `check`, so the Worker will not apply them
on the first request. `092_plugin_kv_options` copies plugin KV and needs
a quiet database while it runs. `095_plugin_storage_unique_scope` needs
the same window if a plugin declares unique storage indexes; it stops
without deleting data when it finds duplicate values.

Do not deploy this build until D1 has a restorable backup (Time Travel or
`wrangler d1 export`), R2 has a copy, and `EMDASH_ENCRYPTION_KEY` is
still the key that encrypted plugin settings. A JSON content export is
not a backup. Apply the migrations, then deploy this same build:

```bash
pnpm build
export CLOUDFLARE_API_TOKEN=...   # token with D1 Edit
export CLOUDFLARE_ACCOUNT_ID=...  # account that owns the D1 database

pnpm emdash:migrate:status
# Confirm account and database UUID 8656333c-aafb-4a71-9be2-c45fd43b92d9.
# Pending: 092_plugin_kv_options, 093_menu_item_orphans,
# 094_media_usage_file_url_reindex, 095_plugin_storage_unique_scope,
# 096_revision_kind_and_editors, 097_room_storage, 098_user_last_login,
# 099_editorial_comments, 100_options_prefix_index.
pnpm emdash:migrate
pnpm exec wrangler deploy   # same build; do not rebuild in between
pnpm emdash:migrate:check
```

The first deploy of this build also provisions the `SESSION` KV namespace
and the `IMAGES` binding if they are not already on the Worker. Co-editing
stays off; no Durable Object binding is added.

There are no reference fields in this content model, so the 1.4
reference-to-relation conversion has nothing to bind. Cache hints no
longer include an automatic `Last-Modified`; this site's Workers cache
provider already sets `Cache-Control` from the route rules and only
emits `Last-Modified` when a hint actually has one.

Redeploy after later code changes, once migrations for that build are
already applied:

```bash
pnpm run deploy
```

## 4. Import Payload content

With EmDash running locally or against production:

```bash
# Create an API token in EmDash admin (content + schema + menus + settings)

PAYLOAD_API_URL=https://cms.johnathan.org \
EMDASH_URL=https://johnathan.org \
EMDASH_TOKEN=... \
pnpm run migrate:payload

# Rehearse first with:
# DRY_RUN=1 pnpm run migrate:payload
```

Verify public URLs, `/links`, resume embeds, RSS, sitemap.

## 5. Domains

Dashboard → Workers → `johnathan-org-frontend` → Custom Domains → ensure
`johnathan.org` and `www.johnathan.org` are attached.

**Decommissioned (2026-07-30):** Worker `johnathan-org-cms` and D1
`johnathan-org` deleted. Custom domain `cms.johnathan.org` removed with
the Worker. R2 bucket `payload-d1` kept for now in case any migrated
content still references legacy media URLs.

## 6. Post-migration: import legacy Markdown posts

Done — MD posts were imported into EmDash and the file-based
`src/content/posts/` collection / dual-source blog layer was removed.
The import script remains under `scripts/import-md-posts/` (source tree
is in git history if you need to re-run from a checkout of that path).

## 7. Local development

Every Astro command (`dev`, `build`, `check`) runs under `@astrojs/cloudflare` / **workerd**, not Node (`astro.config.mjs` sets `useCloudflareBindings = true`). The native `better-sqlite3` adapter cannot load in workerd, so local D1 and R2 come from **miniflare** via `wrangler.jsonc`. Do not expect `./data.db` or `./uploads`.

```bash
pnpm install
pnpm dev
# → http://localhost:4321
# → http://localhost:4321/_emdash/admin
```

First boot runs the EmDash setup wizard. Seed from `.emdash/seed.json` applies when the D1 database is empty. Edge HTML cache (`Astro.cache` / Workers Caching) is **production-only** — `Astro.cache` is undefined under `astro dev` (`src/lib/route-cache.ts`). Astro 7 uses Vite 8, so the old Vite 7.3.6 override is gone. Production migration mode is `check`: deploy this build only after a restorable D1 backup and `pnpm emdash:migrate` against `johnathan-org-emdash`. Local `astro dev` still migrates the local D1.

## Notes

- **Full-page edge cache:** Workers Caching is enabled (`cache.enabled` in
  `wrangler.jsonc`) with Astro route rules + `workersCache` provider
  (`src/cache/`). Anonymous HTML is cached at the edge (`Cf-Cache-Status: HIT`
  means the Worker did not run). Browser TTL stays short (60s); edge TTL is
  1 hour with stale-while-revalidate up to 1 day. Local `pnpm dev` does not
  exercise this path.
- **Automatic purge on EmDash writes:** publish / update / unpublish / delete
  already call Astro `cache.invalidate({ tags: [collection, id] })`. The
  provider maps that to Workers `cache.purge({ tags })`, so the post/page,
  blog index, home, RSS, and sitemap refresh without a Deploy Hook.
- Preview / `?_edit` responses are never cached (`private, no-store` / route
  cache opt-out). Visual editing uses `toolbar: "client"` so cached anonymous
  HTML still shows an Edit pill for logged-in editors.
- Scheduled publish requires the Worker cron trigger (already in wrangler);
  the scheduled handler also purges tags for anything it publishes.
- Optional later: KV object cache (`objectCache: kvCache(...)`), D1 read replicas.
- Email: `bentoEmail` plugin (`src/plugins/bento-email.ts`). After deploy,
  activate under **Admin → Extensions**, then select it under **Settings → Email**.
  `from` in `astro.config.mjs` must match a Bento Author.

### Verifying cache

```bash
# First request — miss (Worker runs)
curl -sI https://johnathan.org/ | grep -iE 'cf-cache-status|cache-control|cloudflare-cdn-cache-control|cache-tag'

# Second request — hit (Worker skipped)
curl -sI https://johnathan.org/ | grep -i cf-cache-status
```

After publishing a post in `/_emdash/admin`, the next request for that URL
(and list pages tagged `posts`) should miss once, then hit again.
