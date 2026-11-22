# DGDH CUT (dgdh-cut, Next.js app apps/web)

- Host: studio.dgdh-os.com (Hetzner `/opt/dgdh-cut-web`, compose, Traefik). cut.dgdh-os.com is de Engine (apart repo dgdh-cut-engine) achter de suite-gate; `/` daar gaat naar studio.
- Auth: Suite-cookie, `src/proxy.ts`. Org-keuze en recht: `src/lib/suite-auth/org.ts` (puur, getest), `context.ts` (server), `workspace.ts` (tenant `public.cut_workspaces`). Contract: `1. OPS/SUITE-SSO-ORG-CONTRACT.md`. Cookie is voorkeur, nooit autorisatie.
- `org` in agent-keys/usage/projecten = Suite organization_id.
- Nooit een route zonder sessie of key openzetten: machine-paden zijn `/api/mcp`, `/api/v1/*` (behalve keys), `/api/agent/*` (key of sessie), `/api/health`.
- Deploy: image lokaal bouwen (`docker buildx build --platform linux/amd64 --output type=docker,dest=...`), `cat tar | ssh dgdh-os docker load && compose up -d --no-build` in EEN ssh-commando (disk-guard prunet ongebruikte images). Rollback-punt eerst noteren.
- Teksten Nederlands, Atelier, geen em-dash, geen emoji.
- Agent-surface (10-11-2026 live): `upload_media_from_url` is SSRF-veilig (`safe-fetch.ts`), `publish_to_social` heeft geen `tenant_slug` meer. Live image tag `20261110a-5a2f0b69`, bouw lokaal.

- 22-11-2026 Bekijk als klant: DGDH-staff (aal2) met een klant-/owned-org in de Suite-cookie zonder lid te zijn ziet een alleen-lezen overzicht (server-projecten, sleutels op naam/prefix, verbruik) met banner. Beslissing alleen `suite.can_view_as` (`src/lib/suite-auth/view-as.ts`), audit via `public.cut_log_view_as_open` (schema-v4-view-as.sql), nooit workspace/member-rij, proxy weigert alles behalve GET/HEAD, engine/export/editor/agent dicht in die weergave. Rollback: `CUT_IMAGE_TAG=navfix2-dfa2340f` in /opt/dgdh-cut-web/.env, compose up -d --no-build.
