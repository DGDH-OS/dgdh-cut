import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { viewAsChoice, type OrgChoice } from "./org";

// "Bekijk als klant" (22-11-2026). Beslisregel: suite.can_view_as(org) onder de JWT van de gebruiker (staff + aal2,
// doelorg client/owned). Daarna leveren public.cut_view_as_org / cut_log_view_as_open (service_role) orgnaam, recht en
// het auditspoor. Fail closed: elke twijfel (regel zegt nee, audit faalt, geen env) is null. Nooit een member-/workspace-rij.
const TTL_MS = 15_000;
const cache = new Map<string, { at: number; choice: OrgChoice | null }>();

export const appHost = () => {
	try {
		return new URL(process.env.CUT_APP_URL ?? "").host;
	} catch {
		return "studio.dgdh-os.com";
	}
};

async function rpc<T>(fn: string, body: Record<string, unknown>): Promise<T | null> {
	const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
	const sr = process.env.CUT_SUPABASE_SERVICE_ROLE_KEY;
	if (!url || !sr) return null;
	const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
		method: "POST",
		headers: { apikey: sr, authorization: `Bearer ${sr}`, "content-type": "application/json" },
		body: JSON.stringify(body),
		cache: "no-store",
	});
	if (!res.ok) throw new Error(`${fn} ${res.status}`);
	return (await res.json().catch(() => null)) as T | null;
}

/** null = geen view-as (gewoon pad); anders de alleen-lezen keuze (ok of no-access zonder recht). */
export async function resolveViewAs(client: SupabaseClient, userId: string, orgId: string): Promise<OrgChoice | null> {
	const key = `${userId}:${orgId}`;
	const hit = cache.get(key);
	if (hit && Date.now() - hit.at < TTL_MS) return hit.choice;
	let choice: OrgChoice | null = null;
	try {
		const can = await client.schema("suite").rpc("can_view_as", { p_org: orgId });
		if (!can.error && can.data === true) {
			const rows = await rpc<{ organization_id: string; name: string; slug: string; type: string; entitled: boolean }[]>(
				"cut_view_as_org",
				{ p_org: orgId },
			);
			const org = rows?.[0];
			if (org) {
				const c = viewAsChoice(org);
				if (c.kind === "ok") await rpc("cut_log_view_as_open", { p_actor: userId, p_org: orgId, p_host: appHost() }); // geen audit = geen toegang
				choice = c;
			}
		}
	} catch {
		choice = null; // fail closed: val terug op het gewone pad
	}
	cache.set(key, { at: Date.now(), choice });
	return choice;
}
