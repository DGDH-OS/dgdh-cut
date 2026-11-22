// Pure keuzelogica voor het actieve bedrijf (contract 1. OPS/SUITE-SSO-ORG-CONTRACT.md par. 2). Geen IO.
// De cookie `suite-organization` is een voorkeur, nooit autorisatie: lidmaatschap + recht beslissen.

export const SUITE_ORG_COOKIE = "suite-organization";
export const CUT_APP_SLUG = "cut";

export type OrgRight = { status: string; expires_at: string | null };
export type SuiteUserOrg = {
	organization_id: string;
	name: string;
	slug: string;
	type: string; // client | dgdh | owned
	role: string;
	rights: OrgRight[]; // suite.entitlements-rijen voor app_slug cut
};

export type OrgChoice =
	| { kind: "ok"; active: SuiteUserOrg; options: SuiteUserOrg[]; viewAs?: { client: string } }
	| { kind: "no-access"; org: SuiteUserOrg | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** dgdh/owned zijn altijd ontgrendeld; client-orgs hebben een actief of lopend recht nodig dat niet verlopen is. */
export function hasRight(org: SuiteUserOrg, now = Date.now()): boolean {
	if (org.type === "dgdh" || org.type === "owned") return true;
	return org.rights.some(
		(r) =>
			(r.status === "active" || r.status === "trialing") &&
			(r.expires_at === null || Date.parse(r.expires_at) > now),
	);
}

export const entitledOrgs = (orgs: SuiteUserOrg[], now?: number) =>
	orgs.filter((o) => hasRight(o, now));

/** Voorkeur uit de cookie als die een bedrijf met recht is; anders het eerste bedrijf met recht; anders geen toegang. */
export function chooseActiveOrg(
	orgs: SuiteUserOrg[],
	preferred: string | null | undefined,
	now?: number,
): OrgChoice {
	const options = entitledOrgs(orgs, now);
	const wanted = isUuid(preferred) ? preferred.toLowerCase() : null;
	const active = (wanted && options.find((o) => o.organization_id.toLowerCase() === wanted)) || options[0];
	if (active) return { kind: "ok", active, options };
	const named = (wanted && orgs.find((o) => o.organization_id.toLowerCase() === wanted)) || orgs[0] || null;
	return { kind: "no-access", org: named };
}

/** Banner, een plek zodat pagina en test overeenkomen. */
export const viewAsBanner = (client: string) => `Je bekijkt ${client} als DGDH (alleen lezen)`;

/**
 * Is de cookie een kandidaat voor "Bekijk als klant"? Alleen als hij een geldige uuid is die NIET bij een eigen
 * lidmaatschap hoort (leden gaan het gewone pad). De beslissing zelf is suite.can_view_as in de database.
 */
export function viewAsCandidate(orgs: SuiteUserOrg[], preferred: string | null | undefined): string | null {
	if (!isUuid(preferred)) return null;
	const wanted = preferred.toLowerCase();
	return orgs.some((o) => o.organization_id.toLowerCase() === wanted) ? null : wanted;
}

/** Alleen-lezen weergave: de staff-gebruiker is geen lid, rol is altijd viewer. Pure opbouw van de keuze. */
export function viewAsChoice(org: { organization_id: string; name: string; slug: string; type: string; entitled: boolean }): OrgChoice {
	const active: SuiteUserOrg = {
		organization_id: org.organization_id,
		name: org.name,
		slug: org.slug,
		type: org.type,
		role: "viewer",
		rights: [],
	};
	if (!org.entitled) return { kind: "no-access", org: active };
	return { kind: "ok", active, options: [active], viewAs: { client: org.name } };
}

export const isViewAs = (c: OrgChoice | undefined | null): boolean => c?.kind === "ok" && !!c.viewAs;

/**
 * Padregel in de alleen-lezen staff-weergave. Alles behalve GET/HEAD is geweigerd; de render- en engine-paden (uploads, renders,
 * jobs) helemaal; de editor en de agent-inbox (importeren schrijft in de browser van de staff) gaan terug naar het overzicht.
 */
export function viewAsPathVerdict(method: string, pathname: string): "allow" | "deny" | "to-projects" {
	const m = method.toUpperCase();
	if (m !== "GET" && m !== "HEAD") return "deny";
	if (pathname === "/api/engine" || pathname.startsWith("/api/engine/")) return "deny";
	if (pathname === "/api/export" || pathname.startsWith("/api/export/")) return "deny";
	if (pathname === "/editor" || pathname.startsWith("/editor/")) return "to-projects";
	if (pathname === "/agent" || pathname.startsWith("/agent/")) return "to-projects";
	return "allow";
}
