import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
// Relative on purpose: `convex/tsconfig.json` has no `@/*` alias (Convex
// functions cannot import the frontend bundle), so the alias that vitest
// resolves would fail `bun run typecheck`.
import { ROUTES } from "../../../../frontend/shared/lib/routes";

/**
 * Regression for the retired `careerpack.id` domain in this template's
 * resource links. The domain is gone (NXDOMAIN at the `.id` TLD), so every
 * link to it is dead; the template is also the only place in the seed data
 * that ever used it.
 *
 * The risk this guards is not "someone typo'd a host" — it is that the old
 * domain served a *different* app generation, so its paths do not map onto
 * the current routes by name (`/dashboard/cv-generator` vs `/dashboard/cv`,
 * `/dashboard/contacts` vs `/dashboard/networking`). A link that merely
 * swaps the host would still 404, which is why every internal link is
 * checked against `ROUTES.dashboard` rather than just for the absent host.
 */

const TEMPLATE = JSON.parse(
  readFileSync(new URL("./ai-context-engineering.json", import.meta.url), "utf8")
) as {
  nodes?: Array<{ title?: string; resources?: Array<{ url?: string }> }>;
};

const SITE = "https://careerpack.org";
const RETIRED_HOST = "careerpack.id";

/**
 * Links that still name the retired domain because the current app has no
 * equivalent surface. Enumerated so the set can only shrink:
 *   - a new retired-domain link fails the test;
 *   - fixing one of these without deleting its entry here also fails, which
 *     stops the allowlist from silently outliving the debt.
 *
 * `docs/ai-agent` — the AI Agent is a portal mounted in `Providers.tsx`, not
 * a routed page (see `slices/ai-agent/manifest.ts`); no public URL exists.
 * `dashboard/career-dashboard` — the old "career dashboard" has no 1:1
 * successor: the home summary is `/dashboard`, while the `careerGoals`
 * entity lives in the `/dashboard/database` Goals tab.
 */
const KNOWN_UNMAPPED = [
  "https://careerpack.id/docs/ai-agent",
  "https://careerpack.id/dashboard/career-dashboard",
] as const;

function resourceUrls(): string[] {
  return (TEMPLATE.nodes ?? []).flatMap((node) =>
    (node.resources ?? [])
      .map((resource) => resource.url)
      .filter((url): url is string => typeof url === "string")
  );
}

const DASHBOARD_PATHS = new Set<string>(Object.values(ROUTES.dashboard));

describe("ai-context-engineering roadmap template links", () => {
  it("uses the retired careerpack.id domain only for the documented debt", () => {
    const retired = [...new Set(resourceUrls().filter((url) => url.includes(RETIRED_HOST)))].sort();
    expect(retired).toEqual([...KNOWN_UNMAPPED].sort());
  });

  it("points every internal link at a route the app actually declares", () => {
    const internal = resourceUrls().filter((url) => url.startsWith(`${SITE}/`) || url === SITE);
    expect(internal.length).toBeGreaterThan(0);

    for (const url of internal) {
      const path = url.slice(SITE.length) || ROUTES.marketing.landing;
      const known = path === ROUTES.marketing.landing || DASHBOARD_PATHS.has(path);
      expect(known, `${url} does not match any path in ROUTES`).toBe(true);
    }
  });

  it("maps the retired dashboard paths onto their current successors", () => {
    const urls = resourceUrls();
    // The old app's names still appear if a host-only swap regresses.
    for (const dead of [
      "cv-generator",
      "contacts",
      "ai-settings",
      "career-dashboard",
    ]) {
      expect(urls, `${dead} must not be linked under the new domain`).not.toContain(
        `${SITE}/dashboard/${dead}`
      );
    }

    expect(urls).toContain(`${SITE}/dashboard/cv`);
    expect(urls).toContain(`${SITE}/dashboard/networking`);
    expect(urls).toContain(`${SITE}/dashboard/settings`);
    expect(urls).toContain(`${SITE}/dashboard/applications`);
    expect(urls).toContain(`${SITE}/dashboard/portfolio`);
  });

  it("keeps the site's canonical origin, without www and over https", () => {
    for (const url of resourceUrls()) {
      if (url.includes(RETIRED_HOST)) continue;
      if (!url.includes("careerpack")) continue;
      expect(url.startsWith(`${SITE}/`)).toBe(true);
      expect(url.startsWith("http://")).toBe(false);
    }
  });
});
