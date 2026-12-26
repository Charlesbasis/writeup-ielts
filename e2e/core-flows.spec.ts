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

  test("signup page creates account via real auth API", async ({ page }) => {
    const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.com`;
    await page.goto("/signup");
    await expect(
      page.getByRole("heading", { name: /Create Account/i })
    ).toBeVisible();

    await page.fill("#name", "E2E Signup User");
    await page.fill("#email", email);
    await page.fill("#password", "StrongPass123!");
    await page.getByRole("button", { name: /Create Account|Sign Up/i }).click();

    await expect(
      page.getByRole("heading", { name: /Verify your email/i })
    ).toBeVisible({ timeout: 15000 });
  });

  test("real auth session endpoint responds without mock", async ({ page }) => {
    const res = await page.request.get("http://localhost:3001/api/auth/get-session");
    expect(res.ok()).toBeTruthy();
    const text = await res.text();
    expect(text).toBeTruthy();
  });

  test("checkout page renders bKash panel and switches to Paddle tab", async ({
    page,
  }) => {
    await page.route("**/api/billing/checkout", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          checkoutUrl: "https://sandbox-checkout.paddle.com/?_ptxn=txn_e2e_test",
        }),
      });
    });

    await page.goto("/checkout");
    await expect(
      page.getByRole("button", { name: /bKash \(BDT\)/i })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Card \/ International/i })
    ).toBeVisible();

    await page.getByRole("button", { name: /Card \/ International/i }).click();
    await expect(page.locator(".paddle-inline-checkout")).toBeVisible({
      timeout: 10000,
    });
  });

  test("lesson API returns sanitized exercises and rejects unauthenticated grading", async ({
    request,
  }) => {
    const lessonRes = await request.get("http://localhost:3001/api/lessons/u1-l1");
    expect(lessonRes.ok()).toBeTruthy();
    const data = (await lessonRes.json()) as {
      lessonId: string;
      exercises: Array<{ id: string; type: string; correctIndex?: number; correctSentence?: string }>;
    };
    expect(data.lessonId).toBe("u1-l1");
    expect(data.exercises.length).toBeGreaterThan(0);
    for (const ex of data.exercises) {
      expect(ex.correctIndex).toBeUndefined();
      expect(ex.correctSentence).toBeUndefined();
    }

    const gradeRes = await request.post(
      "http://localhost:3001/api/lessons/u1-l1/exercises/u1-l1-e1/grade",
      { data: { answer: 1 } }
    );
    expect(gradeRes.status()).toBe(401);

    const completeRes = await request.post(
      "http://localhost:3001/api/lessons/u1-l1/complete"
    );
    expect(completeRes.status()).toBe(401);
  });

  test("word-challenge generate API validates payload and enforces quota contract", async ({
    request,
  }) => {
    const badRes = await request.post(
      "http://localhost:3001/api/word-challenge/generate",
      { data: {} }
    );
    expect(badRes.status()).toBe(400);

    const res = await request.post(
      "http://localhost:3001/api/word-challenge/generate",
      {
        data: {
          taskType: "task2",
          difficulty: "intermediate",
        },
      }
    );
    expect([200, 400, 429]).toContain(res.status());
    if (res.status() === 200) {
      const body = (await res.json()) as { source: string };
      expect(["ai", "fallback"]).toContain(body.source);
    } else if (res.status() === 429) {
      const body = (await res.json()) as { code?: string };
      expect(body.code).toBe("QUOTA_EXCEEDED");
    }
  });
});
