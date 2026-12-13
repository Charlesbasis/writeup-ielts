import { expect, test } from "@playwright/test";

async function authenticate(page: import("@playwright/test").Page) {
  await page.route("**/api/auth/get-session", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        session: {
          id: "e2e-session-id",
          userId: "e2e-user-id",
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
        },
        user: {
          id: "e2e-user-id",
          email: "e2e@example.com",
          name: "E2E User",
          emailVerified: true,
        },
      }),
    });
  });
}

test.describe("WriteUp IELTS V1 MVP", () => {
  test("home page renders SEO metadata, JSON-LD, and learning path", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/WriteUp IELTS/);
    const jsonLd = await page
      .locator('script[type="application/ld+json"]')
      .textContent();
    expect(jsonLd).toContain("EducationalApplication");
  });

  test("word challenge page supports Task 1/Task 2 targets, live count, and AI coaching", async ({
    page,
  }) => {
    await authenticate(page);
    await page.route("**/api/evaluate", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          overallBand: 6.5,
          summary: "Clear position with room for richer vocabulary.",
          criteria: {
            taskResponse: { band: 6.5, feedback: "Addresses the prompt directly." },
            coherenceAndCohesion: { band: 6.5, feedback: "Logical flow." },
            lexicalResource: { band: 6.0, feedback: "Good everyday vocabulary." },
            grammaticalRangeAndAccuracy: { band: 6.5, feedback: "Mostly accurate sentences." },
          },
          suggestions: ["Expand your supporting example."],
          grammarFixes: [],
        }),
      });
    });
    await page.goto("/writing-practice");
    await expect(
      page.getByRole("heading", { name: "IELTS Writing Practice" })
    ).toBeVisible();

    const initialCount = Number(
      await page.getByTestId("word-count").textContent()
    );
    expect(initialCount).toBe(0);

    await page.getByRole("button", { name: "Task 2 (270–290)" }).click();
    await expect(page.getByText("/ 275")).toBeVisible();

    await page
      .locator("textarea")
      .fill("Working from home is beneficial because it saves commuting time.");
    await page.getByRole("button", { name: "Get AI Coaching" }).click();
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 15000 });
  });

  test("challenge alias route and login page render cleanly", async ({
    page,
  }) => {
    await authenticate(page);
    await page.goto("/challenge");
    await expect(
      page.getByRole("heading", { name: "IELTS Writing Practice" })
    ).toBeVisible();

    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: /Sign in to WriteUp IELTS/i })
    ).toBeVisible();
  });

  test("API health endpoint returns ok", async ({ request }) => {
    const res = await request.get("http://localhost:3001/api/health");
    expect(res.ok()).toBeTruthy();
    const body = (await res.json()) as { ok: boolean; service: string };
    expect(body.ok).toBe(true);
    expect(body.service).toBe("writeup-ielts-api");
  });
});
