# DGDH CUT (studio.dgdh-os.com) status

Laatst bijgewerkt: 2026-11-09

## Suite-SSO + bedrijfskeuze (contract 1. OPS/SUITE-SSO-ORG-CONTRACT.md): LIVE
- Klik in Suite = direct `/projects` (proxy: `/` is geen landing meer). `cut.dgdh-os.com/` redirect (gate `redirect_exact`) naar studio.
- Autorisatie: `src/proxy.ts` + `src/lib/suite-auth/{org,context,workspace}.ts`: sessie aal2, lidmaatschap `suite.organization_members` en recht `suite.entitlements` (app `cut`; dgdh/owned altijd). Cookie `suite-organization` is alleen voorkeur.
- Geen recht: `/geen-toegang` (NL, link naar Suite); API's 403 JSON. Fout in controle: 503 (fail closed).
- Tenant per organisatie: `public.cut_workspaces` (auto-onboarding, idempotent). Agent-keys, usage en server-projecten hebben nu `org` = organisatie-uuid (was user-id; alle oude cut-keys waren al ingetrokken).
- Bedrijfswisselaar: `BedrijfBalk` in layouts van `/projects` en `/agent` (alleen bij 2+ bedrijven met recht), POST naar `id.dgdh-os.com/api/organization`. Niet in de editor zelf.
- Machine-paden (`/api/mcp`, `/api/v1/tools|usage`, `/api/agent/*` met key) ongewijzigd. Bewijs: `docs/evidence/suite-sso-20261109/`.

## Deploy
- Image `dgdh-cut-web:20261109b-d08ded28` (commits 3883521c, d08ded28 op branch feat/suite-sso-org), lokaal gebouwd (amd64), `docker load` + `compose up --no-build` in `/opt/dgdh-cut-web`.
- Rollback app: `CUT_IMAGE_TAG=20261106g-5bd636be` in `/opt/dgdh-cut-web/.env` (backup `.env.bak-pre-20261109a`), dan `docker compose -f docker-compose.prod.yml up -d --no-build`. Beide vorige images worden vastgehouden door gestopte containers `dgdh-cut-web-rollback-*` (disk-guard prunet ongebruikte images bij >=85%).
- Rollback gate: Worker `dgdh-suite-gate` versie `6a9bc42c-847d-428f-b137-e6a5cca89195` (was actief, deployment 094f1831); nu `3cc78ead-61e1-47d9-a1ba-c7c4da907f15`. Alleen additief: `redirect_exact` voor `cut.dgdh-os.com` `/`.
- DB: `src/lib/agent-keys/schema-v3-workspaces.sql` (toegepast).

## Open
- Suite-tegel verwijst nog naar cut.dgdh-os.com (werkt via redirect); mooier is tegel-URL studio.dgdh-os.com.
- Engine (cut.dgdh-os.com) blijft alleen voor org-type dgdh, zonder eigen auth.
- Hetzner-schijf zat op 93-99% tijdens deploy.

- 2026-11-09, Hermes-subagent, agent-surface-gaten (branch agent-gaps-20261109, niet gepusht/gedeployed): upload_media_from_url SSRF-veilig (safe-fetch.ts, 20 bun-tests), tenant_slug weg uit publish_to_social. Open: media-bin per org (A2). Zie 1. OPS/AGENT-SURFACE-GAPS-20261109.md.
- 2026-11-10, Hermes-subagent (stream B), **SSRF-fix + tenant_slug LIVE**: image `dgdh-cut-web:20261110a-5a2f0b69` lokaal gebouwd (amd64), geladen, `CUT_IMAGE_TAG` in `/opt/dgdh-cut-web/.env` (backup `.env.bak-pre-20261110a`) en `docker compose -f docker-compose.prod.yml up -d --no-build`, healthy. Live smoke (tijdelijke key, ingetrokken): 401 zonder/foute key, `list_media` 200, `upload_media_from_url` met http, 169.254.169.254 en localhost = 422 (URL not allowed). Geen DB-migratie. main = 5a2f0b69. **Rollback:** `CUT_IMAGE_TAG=20261109b-d08ded28` in `.env` en dezelfde compose-opdracht (image staat nog op de server). Open: A2 media-bin per org, A4.

- 2026-11-10 — Hermes — Maison Claire live: main 7027cfdd, image dgdh-cut-web:claire-7027cfdd container dgdh-cut-web-web-20261110T150637. /api/health 200, SSO 307, MCP 401. Docker-build slaagde (bestaande typefouten blokkeerden niet). Rollback: start dgdh-cut-web-web-1 (image 20261110a-5a2f0b69) en stop de nieuwe.
- 2026-11-10 — Grok — logo variant 01 live: main 535e26e2 image dgdh-cut-web:logo-535e26e2 container dgdh-cut-web-web-20261110T161221. Favicon/icon.svg/OG/icon-192 200 hash=bron ≠ oud. SSO 307, MCP 401, others/fal.svg ongewijzigd. Rollback: start dgdh-cut-web-web-20261110T150637 (claire-7027cfdd) en stop de nieuwe.

- 2026-11-10 18:40 — Hermes — Header+footer-lockup (mark 32px + alleen "CUT") LIVE: code 05ba0d30+66e982ca (branch brand-claire-20261110, lokaal), image dgdh-cut-web:header2-66e982ca container dgdh-cut-web-web-20261110T173737. Rollback: container ...T172429 (header-05ba0d30), ...T161221 (logo-535e26e2, oude lockup). Verified: /api/health 200, / 307, MCP 401, bundel bevat geen "DGDH CUT"-lockup meer. Header zelf achter Suite-login: niet ingelogd gemeten.

- 2026-11-10 20:45, Hermes: NAVFIX app-shell live: commit 77707446, image dgdh-cut-web:navfix-77707446, container dgdh-cut-web-web-20261110T194224. Bedrijfsbalk = topbar 56px met lockup (mark + CUT), projecten-toolbar 56px, controls 32px. Shell-gate ingelogd 4/4 groen. Rollback: start dgdh-cut-web-web-20261110T173737 (header2-66e982ca), stop de nieuwe. Rapport 1. OPS/REBRAND-20261110/NAVFIX-g1-RAPPORT.md

- 2026-11-10 lockup: DG/DH-tegel lockup (dgdh-lockup.css, GALERIE-norm) live, ingelogd gemeten 1440/390 licht/donker ok. Rapport 1. OPS/REBRAND-20261110/UITROL-LOCKUP-L3-RAPPORT.md

- 2026-11-10 22:25 — Hermes — UITROL-MCP-DEPLOY: OAuth + PRM + openapi.json LIVE (image mcp-502e6a59, daarna overgenomen door navfix2-dfa2340f met dezelfde code). Proxy laat PRM publiek (anders 307). MCP-client 23/23: key+OAuth, write (project), 403, org-isolatie, revoke=401. Rollback container dgdh-cut-web-web-20261110T201512 (lockup-e0493c99). Rapport 1. OPS/REBRAND-20261110/UITROL-MCP-DEPLOY-RAPPORT.md

- 2026-11-10 — NAVFIX2: gebruikersmenu (thema/uitloggen in één menu), bedrijfswisselaar pills/select, donkere lockup-tegel (Vanilla Silk #EEE2D4 + Cherry-letters), EEN actieve markering (alleen onderlijn). Live.
- 2026-11-22 18:58 - builder - Cut: Bekijk als klant LIVE (alleen lezen voor DGDH-staff via suite.can_view_as). Commit 59f3d97f op main, image dgdh-cut-web:viewas-59f3d97f, container dgdh-cut-web-web-1 op dgdh-os, migratie schema-v4-view-as.sql toegepast (public.cut_view_as_org, cut_log_view_as_open, alleen service_role). Live e2e 27/27 (staff ziet klantdata + banner, schrijven 403 op keys/agent/export/engine/feedback, editor+agent terug naar overzicht, klant X met vreemde cookie niets, staff eigen org ongewijzigd, 390px geen overflow). Rollback: CUT_IMAGE_TAG=navfix2-dfa2340f (image getagd rollback-navfix2-dfa2340f; .env backup .env.bak-pre-20261122-viewas), dan docker compose -f docker-compose.prod.yml up -d --no-build. Bewijs: e2e/view-as-live.mjs, ~/.hermes/cache/scratch/viewas-apps/cut/.
