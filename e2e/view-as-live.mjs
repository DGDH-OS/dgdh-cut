// Live-test "Bekijk als klant" voor DGDH Cut (studio.dgdh-os.com). Tijdelijke gebruikers via suite_session.py.
// Gebruik: node e2e/view-as-live.mjs <staff.json> <klantK.json> <klantX.json> <K-org-uuid> <K-naam> <staff-eigen-org-naam> <outdir>
// Bewijst: staff (cookie = klant-org, geen lid) ziet serverdata read-only met banner; schrijven server-side geweigerd (proxy + routes);
// klant X met K in de cookie krijgt niets van K; klant K zelf geen banner; staff eigen org ongewijzigd; 390px zonder overflow.
import { mkdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { chromium } from "@playwright/test";

const [staffF, kF, xF, orgId, orgName, ownName, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const BASE = "https://studio.dgdh-os.com";
const ck = (f) => JSON.parse(readFileSync(f, "utf8"));
const withOrg = (cookies, id) => [...cookies.filter((x) => x.name !== "suite-organization"), ...(id ? [{ name: "suite-organization", value: id, domain: ".dgdh-os.com", path: "/", secure: true, sameSite: "Lax", httpOnly: true }] : [])];
const header = (cookies) => cookies.map((c) => `${c.name}=${c.value}`).join("; ");
const res = [];
const check = (n, ok, d = "") => { res.push(ok); console.log(`${ok ? "PASS" : "FAIL"} ${n}${d ? ` | ${d}` : ""}`); };
const call = (cookies, path, init = {}) => fetch(BASE + path, { redirect: "manual", ...init, headers: { cookie: header(cookies), ...(init.headers || {}) } });
const BANNER = `Je bekijkt ${orgName} als DGDH (alleen lezen)`;
const PNAME = "E2E klantproject " + randomUUID().slice(0, 6);
const KNAME = "e2e-sleutel-" + randomUUID().slice(0, 6);

// 0. seed als klant K zelf (gewone sessie, lid)
const kC = withOrg(ck(kF), orgId);
{
  const id = randomUUID();
  const body = { schema: "dgdh-cut-agent-project/v1", project: { metadata: { id, name: PNAME, duration: 12, createdAt: new Date().toISOString() }, scenes: [{ id: "s" }] }, media: [] };
  const r = await call(kC, "/api/agent/projects", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
  check("seed: klant K maakt project (eigen sessie)", r.status === 200, String(r.status));
  const k = await call(kC, "/api/v1/keys", { method: "POST", body: JSON.stringify({ name: KNAME }), headers: { "content-type": "application/json" } });
  check("seed: klant K maakt sleutel", k.status === 201, String(k.status));
}
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
async function page(cookies, vp = { width: 1280, height: 900 }) {
  const c = await browser.newContext({ viewport: vp });
  await c.addCookies(cookies);
  return { c, p: await c.newPage() };
}
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

// 1. staff in view-as: pagina + serverdata + banner
const sV = withOrg(ck(staffF), orgId);
{
  const { c, p } = await page(sV);
  await p.goto(`${BASE}/projects`, { waitUntil: "networkidle" });
  const txt = await p.innerText("body");
  check("staff /projects: banner", txt.includes(BANNER));
  check("staff ziet klantproject", txt.includes(PNAME));
  check("staff ziet klantsleutel (alleen naam/prefix)", txt.includes(KNAME));
  check("staff: geen wisselaar", (await p.locator('[data-testid="bedrijf-balk"] select, [data-testid="bedrijf-balk"] button[type=submit]').count()) === 0);
  check("staff: geen schrijfknoppen (Nieuw project/Verwijderen)", !/Nieuw project|Verwijder/i.test(txt));
  await p.screenshot({ path: `${out}/staff-viewas-projects-desktop.png`, fullPage: true });
  await p.goto(`${BASE}/editor/${randomUUID()}`, { waitUntil: "networkidle" });
  check("staff /editor -> terug naar /projects", p.url().includes("/projects"), p.url());
  await p.goto(`${BASE}/agent`, { waitUntil: "networkidle" });
  check("staff /agent -> terug naar /projects", p.url().includes("/projects"), p.url());
  await c.close();
}
// 2. schrijven geweigerd (server-side)
{
  const j = { "content-type": "application/json" };
  let r = await call(sV, "/api/v1/keys", { method: "POST", body: JSON.stringify({ name: "gehackt" }), headers: j });
  check("staff POST /api/v1/keys -> 403", r.status === 403, String(r.status));
  r = await call(sV, "/api/v1/keys?id=x", { method: "DELETE" });
  check("staff DELETE /api/v1/keys -> 403", r.status === 403, String(r.status));
  const id = randomUUID();
  r = await call(sV, "/api/agent/projects", { method: "POST", body: JSON.stringify({ schema: "dgdh-cut-agent-project/v1", project: { metadata: { id, name: "GEHACKT", duration: 1, createdAt: new Date().toISOString() }, scenes: [{ id: "s" }] }, media: [] }), headers: j });
  check("staff POST /api/agent/projects -> 403", r.status === 403, String(r.status));
  r = await call(sV, "/api/export", { method: "POST", body: "x" });
  check("staff POST /api/export (render) -> 403", r.status === 403, String(r.status));
  r = await call(sV, "/api/engine/media-upload", { method: "POST", body: "x" });
  check("staff POST /api/engine (upload) -> 403", r.status === 403, String(r.status));
  r = await call(sV, "/api/engine/media/x.mp4");
  check("staff GET /api/engine (media) -> 403", r.status === 403, String(r.status));
  r = await call(sV, "/api/feedback", { method: "POST", body: "{}", headers: j });
  check("staff POST /api/feedback -> 403", r.status === 403, String(r.status));
  // lezen via API mag, en toont alleen K
  r = await call(sV, "/api/agent/projects");
  const list = r.status === 200 ? (await r.json()).items ?? [] : [];
  check("staff GET /api/agent/projects: eigen K-project, geen legacy", r.status === 200 && list.some((x) => x.name === PNAME) && !list.some((x) => x.name === "GEHACKT"), `${r.status} n=${list.length}`);
  // het gehackte project bestaat niet voor K
  const kl = await (await call(kC, "/api/agent/projects")).json();
  check("klant K: geen GEHACKT project", !(kl.items ?? []).some((x) => x.name === "GEHACKT"));
  const kk = await (await call(kC, "/api/v1/keys")).json();
  check("klant K: geen sleutel 'gehackt'", !(kk.keys ?? []).some((x) => x.name === "gehackt"));
}
// 3. klant X met K in cookie: niets van K
{
  const xC = withOrg(ck(xF), orgId);
  let r = await call(xC, "/api/agent/projects");
  const items = r.status === 200 ? (await r.json()).items ?? [] : [];
  check("klant X + K-cookie: geen K-projecten", !items.some((x) => x.name === PNAME), String(r.status));
  r = await call(xC, "/api/v1/keys");
  const keys = r.status === 200 ? (await r.json()).keys ?? [] : [];
  check("klant X + K-cookie: geen K-sleutels", !keys.some((x) => x.name === KNAME), String(r.status));
  const { c, p } = await page(xC, { width: 390, height: 844 });
  await p.goto(`${BASE}/projects`, { waitUntil: "networkidle" });
  const txt = await p.innerText("body");
  check("klant X: geen banner, geen K-data", !txt.includes("alleen lezen") && !txt.includes(PNAME) && !txt.includes(KNAME));
  await p.screenshot({ path: `${out}/klantX-foreign-cookie-390.png`, fullPage: true });
  await c.close();
}
// 4. klant K zelf: geen banner
{
  const { c, p } = await page(kC);
  await p.goto(`${BASE}/projects`, { waitUntil: "networkidle" });
  const txt = await p.innerText("body");
  check("klant K zelf: geen banner", !txt.includes("alleen lezen") && !(await p.locator('[data-testid="view-as-banner"]').count()));
  await p.screenshot({ path: `${out}/klantK-eigen-desktop.png`, fullPage: true });
  await c.close();
}
// 5. staff eigen org (cookie = eigen dgdh-org): ongewijzigd, geen banner, geen K-data
{
  const { c, p } = await page(ck(staffF)); // geen org-cookie: eerste eigen org
  await p.goto(`${BASE}/projects`, { waitUntil: "networkidle" });
  const txt = await p.innerText("body");
  check("staff eigen org: geen banner, geen K-data", !txt.includes("alleen lezen") && !txt.includes(PNAME), p.url());
  check("staff eigen org: gewone projectenpagina (Bedrijf-balk)", (await p.locator('[data-testid="bedrijf-balk"]').count()) > 0);
  await p.screenshot({ path: `${out}/staff-eigen-org-desktop.png`, fullPage: true });
  await c.close();
}
// 6. mobiel 390
{
  const { c, p } = await page(sV, { width: 390, height: 844 });
  await p.goto(`${BASE}/projects`, { waitUntil: "networkidle" });
  check("mobiel: banner", (await p.innerText("body")).includes(BANNER));
  check("mobiel: geen horizontale scroll", await noOverflow(p));
  await p.screenshot({ path: `${out}/staff-viewas-projects-390.png`, fullPage: true });
  await c.close();
}
await browser.close();
console.log(`RESULT ${res.filter(Boolean).length}/${res.length}`);
process.exit(res.every(Boolean) ? 0 : 1);
