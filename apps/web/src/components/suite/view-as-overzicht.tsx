import { effective, monthStartIso } from "@/lib/agent-keys/billing";
import { getStore } from "@/lib/agent-keys/store";
import { listProjects } from "@/services/agent-import/server-store";

/**
 * Alleen-lezen overzicht van de CUT-gegevens die de server per bedrijf bewaart (agent-inbox, sleutels, verbruik).
 * De bewerkprojecten van gewone gebruikers staan lokaal in hun browser en zijn voor DGDH-staff niet zichtbaar.
 * Geen knoppen die schrijven, geen sleutelgeheimen (alleen naam en prefix).
 */
export async function ViewAsOverzicht({ org, client }: { org: string; client: string }) {
	const [projects, keys, usage] = await Promise.all([
		listProjects({ org, via: "viewas" }).catch(() => null),
		getStore().listByOrg(org).catch(() => null),
		getStore().listUsage({ org }, monthStartIso()).catch(() => null),
	]);
	const eff = usage ? effective(usage).filter((e) => e.status === "ok" && e.eff !== "pending" && e.eff !== "voided") : [];
	const eur = eff.reduce((a, e) => a + e.eur, 0);
	return (
		<main className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-8 sm:px-8" data-testid="view-as-overzicht">
			<header className="flex flex-col gap-1">
				<p className="text-bronze-text text-xs uppercase tracking-widest">DGDH CUT</p>
				<h1 className="text-2xl font-medium tracking-tight">{client}</h1>
				<p className="text-muted-foreground text-sm">Alleen lezen. Bewerken, uploaden en renderen is uitgeschakeld in deze weergave.</p>
			</header>

			<section aria-labelledby="va-projecten" className="flex flex-col gap-3">
				<h2 id="va-projecten" className="text-lg font-medium">Projecten op de server</h2>
				{projects === null ? (
					<p className="text-muted-foreground text-sm">Projecten konden niet worden geladen.</p>
				) : projects.length === 0 ? (
					<p className="text-muted-foreground text-sm" data-testid="va-projecten-leeg">Nog geen projecten op de server.</p>
				) : (
					<ul className="divide-border border-border divide-y rounded-md border" data-testid="va-projecten">
						{projects.map((p) => (
							<li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
								<span className="min-w-0 break-words font-medium">{p.name}</span>
								<span className="text-muted-foreground">{Math.round(p.duration)} s, {p.mediaCount} media, {p.createdAt.slice(0, 10)}</span>
							</li>
						))}
					</ul>
				)}
			</section>

			<section aria-labelledby="va-keys" className="flex flex-col gap-3">
				<h2 id="va-keys" className="text-lg font-medium">Agent-sleutels</h2>
				{keys === null ? (
					<p className="text-muted-foreground text-sm">Sleutels konden niet worden geladen.</p>
				) : keys.length === 0 ? (
					<p className="text-muted-foreground text-sm" data-testid="va-keys-leeg">Geen sleutels.</p>
				) : (
					<ul className="divide-border border-border divide-y rounded-md border" data-testid="va-keys">
						{keys.map((k) => (
							<li key={k.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm">
								<span className="min-w-0 break-words font-medium">{k.name}</span>
								<span className="text-muted-foreground break-all">{k.key_prefix}… {k.revoked_at ? "(ingetrokken)" : "(actief)"}</span>
							</li>
						))}
					</ul>
				)}
			</section>

			<section aria-labelledby="va-verbruik" className="flex flex-col gap-1">
				<h2 id="va-verbruik" className="text-lg font-medium">Verbruik deze maand</h2>
				<p className="text-muted-foreground text-sm" data-testid="va-verbruik">
					{usage === null ? "Verbruik kon niet worden geladen." : `${eff.length} aanroepen, EUR ${eur.toFixed(2)}`}
				</p>
			</section>
		</main>
	);
}
