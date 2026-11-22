import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { isAgentApiPath } from "./config";

// Structuurtest: elke schrijvende route (POST/PUT/PATCH/DELETE) is dicht voor de alleen-lezen staff-weergave.
//  - Niet-agent paden lopen door de proxy (viewAsPathVerdict weigert alles behalve GET/HEAD).
//  - Agent-paden omzeilen de proxy: /api/agent/* moet authenticateAgentAccess gebruiken (weigert schrijven in view-as),
//    de overige (key/OAuth) gebruiken authenticate en kennen geen sessie, dus ook geen view-as.
const API = join(import.meta.dir, "../../app/api");
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : n === "route.ts" ? [join(d, n)] : []));
const routes = walk(API).map((f) => ({ f, path: "/api/" + relative(API, f).replace(/\/?route\.ts$/, ""), src: readFileSync(f, "utf8") }));
const writes = routes.filter((r) => /export\s+(async\s+)?function\s+(POST|PUT|PATCH|DELETE)\b/.test(r.src));

describe("view-as: schrijvende routes", () => {
	test("er zijn schrijvende routes gevonden", () => expect(writes.length).toBeGreaterThan(3));
	for (const r of writes) {
		test(`${r.path}`, () => {
			if (!isAgentApiPath(r.path)) return; // proxy-pad: afgedekt door viewAsPathVerdict
			if (r.path.startsWith("/api/agent/")) expect(r.src).toContain("authenticateAgentAccess");
			else expect(r.src).toMatch(/authenticate\(|verifyBearer|runTool/);
			expect(r.src).not.toContain("orgContextFromRequest");
		});
	}
	test("/api/v1/keys gebruikt het schrijfpad voor POST en DELETE", () => {
		const k = routes.find((r) => r.path === "/api/v1/keys")!;
		expect((k.src.match(/owner\(request, \{ write: true \}\)/g) ?? []).length).toBe(2);
	});
});
