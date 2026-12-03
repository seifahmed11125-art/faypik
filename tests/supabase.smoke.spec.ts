import { expect, test, type Page } from "@playwright/test";
import type { WorkspaceSummary } from "../lib/generation";

const run = process.env.FAYPIK_TEST_SUPABASE === "true";
const appOrigin = process.env.FAYPIK_TEST_URL ?? "";
const mailbox = process.env.FAYPIK_TEST_MAIL_ORIGIN ?? "";

function loopback(value: string) {
  const url = new URL(value);
  return url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
}

test("confirmed accounts can complete sandbox jobs and only see their own private media", async ({ page, browser, request }) => {
  test.skip(!run, "Requires an opt-in local Supabase sandbox and Mailpit");
  test.setTimeout(65_000);
  expect(loopback(appOrigin) && loopback(mailbox)).toBe(true);

  const password = crypto.randomUUID();
  async function createAccount(screen: Page) {
    const email = `smoke-${crypto.randomUUID()}@example.test`;
    await screen.goto("/en/generate");
    await expect(screen.getByRole("heading", { name: "Sign in to your workspace" })).toBeVisible();
    await screen.getByLabel("Email", { exact: true }).fill(email);
    await screen.getByLabel("Password", { exact: true }).fill(password);
    await screen.getByRole("button", { name: "Create account" }).click();
    await expect(screen.getByText("Check your inbox for the confirmation link.")).toBeVisible();

    const before = await screen.request.post("/api/account", { data: { action: "login", email, password } });
    expect(before.status()).toBe(401);
    let messageId: string | undefined;
    await expect.poll(async () => {
      const inbox = await request.get(mailbox + "/api/v1/messages");
      expect(inbox.ok()).toBeTruthy();
      const { messages } = await inbox.json() as { messages: { ID: string; To: { Address: string }[] }[] };
      messageId = messages.find(({ To }) => To.some(({ Address }) => Address === email))?.ID;
      return Boolean(messageId);
    }).toBe(true);

    const message = await request.get(`${mailbox}/api/v1/message/${messageId}`);
    expect(message.ok()).toBeTruthy();
    const { HTML } = await message.json() as { HTML: string };
    const link = HTML.match(/href="([^"]+\/auth\/confirm\?token_hash=[^"]+)"/)?.[1];
    expect(Boolean(link)).toBe(true);
    const confirmation = new URL(link!);
    expect(confirmation.origin).toBe(new URL(appOrigin).origin);
    await screen.goto(confirmation.toString());
    await expect(screen).toHaveURL(/\/en\/generate\?confirmation=ok$/);
    await expect(screen.getByText("Sandbox. Jobs return test samples and use test credits.")).toBeVisible();
    await screen.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(screen.getByRole("heading", { name: "Sign in to your workspace" })).toBeVisible();
    await screen.getByLabel("Email", { exact: true }).fill(email);
    await screen.getByLabel("Password", { exact: true }).fill(password);
    await screen.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(screen.getByRole("button", { name: "Create cloud project" })).toBeVisible();
  }

  await createAccount(page);
  await page.getByLabel("Cloud project name").fill("Supabase smoke");
  await page.getByRole("button", { name: "Create cloud project" }).click();
  const prompt = page.getByRole("textbox", { name: "Prompt" });
  await prompt.fill("A violet glass sculpture");
  await page.getByRole("button", { name: "Review quote" }).click();
  await page.getByRole("button", { name: "Confirm and queue" }).click();
  await expect(page.getByText("Request queued.")).toBeVisible();
  const model = page.getByRole("combobox", { name: "Model", exact: true });
  await model.selectOption("wan-22");
  await prompt.fill("Slow camera motion across the sculpture");
  await page.getByRole("button", { name: "Review quote" }).click();
  await page.getByRole("button", { name: "Confirm and queue" }).click();
  await expect(page.getByRole("link", { name: "Open test sample" })).toHaveCount(2, { timeout: 20_000 });

  await page.goto("/en/files");
  await page.locator('input[type="file"]').setInputFiles("public/art/concept-4.webp");
  await page.getByRole("button", { name: "Upload image", exact: true }).click();
  const fileLink = page.getByRole("link", { name: "Download", exact: true });
  await expect(fileLink).toBeVisible();
  const filePath = await fileLink.getAttribute("href");
  expect(filePath).toMatch(/^\/api\/files\/[a-f0-9-]+$/);
  const result = await page.request.get(filePath!);
  expect(result.ok()).toBeTruthy();
  expect(result.headers()["content-type"]).toContain("image/webp");
  const svg = await page.request.post("/api/files?name=bad.webp", {
    headers: { "Content-Type": "image/webp" }, data: Buffer.from("<svg>bad file</svg>"),
  });
  expect(svg.status()).toBe(415);

  await page.goto("/en/account");
  await page.getByLabel("Display name").fill("Smoke tester");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect.poll(async () => (await (await page.request.get("/api/account")).json()).name).toBe("Smoke tester");
  expect((await page.request.get("/api/admin")).status()).toBe(404);

  const summary = await (await page.request.get("/api/generation")).json() as WorkspaceSummary;
  expect(summary.mode).toBe("sandbox");
  expect(summary.credits).toEqual({ available: 76, reserved: 0 });
  expect(summary.jobs.map(({ state }) => state)).toEqual(["succeeded", "succeeded"]);

  for (const job of summary.jobs) {
    const output = await page.request.get(`/api/generation/output/${job.id}`, { maxRedirects: 0 });
    expect(output.status()).toBe(302);
    const signed = new URL(output.headers().location, appOrigin);
    expect(loopback(signed.toString())).toBe(true);
    const media = await request.get(signed.toString());
    expect(media.ok()).toBeTruthy();
    expect(media.headers()["content-type"]).toContain(job.modelId === "wan-22" ? "video/mp4" : "image/webp");
    expect((await media.body()).length).toBeGreaterThan(1_000);
    const unsigned = signed.toString().replace("/object/sign/", "/object/public/").split("?")[0];
    expect((await request.get(unsigned)).ok()).toBe(false);
  }

  const other = await browser.newContext({ baseURL: appOrigin });
  try {
    const user = await other.newPage();
    await createAccount(user);
    const isolated = await (await user.request.get(appOrigin + "/api/generation")).json() as WorkspaceSummary;
    expect(isolated.projects).toEqual([]);
    expect(isolated.jobs).toEqual([]);
    const denied = await user.request.get(`${appOrigin}/api/generation/output/${summary.jobs[0].id}`, { maxRedirects: 0 });
    expect(denied.status()).toBe(404);
    expect((await user.request.get(appOrigin + filePath)).status()).toBe(404);
    const invalidOrigin = await user.request.post(appOrigin + "/api/account", {
      headers: { Origin: "https://foreign.example.test" }, data: { action: "logout" },
    });
    expect(invalidOrigin.status()).toBe(403);
  } finally {
    await other.close();
  }
});
