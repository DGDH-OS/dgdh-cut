import { BedrijfBalk } from "@/components/suite/bedrijf-balk";
import { ViewAsOverzicht } from "@/components/suite/view-as-overzicht";
import { orgContextFromCookies } from "@/lib/suite-auth/context";

export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: React.ReactNode }) {
	// Bekijk als klant: server-side overzicht i.p.v. de lokale (browser)projecten van de staff-gebruiker.
	const ctx = await orgContextFromCookies().catch(() => null);
	if (ctx?.choice.kind === "ok" && ctx.choice.viewAs) {
		return (
			<>
				<BedrijfBalk />
				<ViewAsOverzicht org={ctx.choice.active.organization_id} client={ctx.choice.viewAs.client} />
			</>
		);
	}
	return (
		<>
			<BedrijfBalk />
			{children}
		</>
	);
}
