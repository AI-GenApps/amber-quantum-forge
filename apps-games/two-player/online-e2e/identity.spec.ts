import { expect, type Page, test } from "@playwright/test";

const origin = "http://localhost:8793";
const settings = origin + "/settings/profile";
async function phone(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  return { cdp, authenticatorId };
}
async function name(page: Page, value: string) {
  const editor = page.locator(".player-account .phone-profile");
  await editor.locator("summary").click();
  await editor.getByLabel("Player name").fill(value);
  await editor.getByText("Save profile").click();
}
const button = (page: Page, title: string) =>
  page.getByRole("button", { name: title, exact: true });

test("a passkey restores the same player on another device and keeps guests separate", async ({
  page,
  browser,
}) => {
  page.setDefaultTimeout(9000);
  const first = await phone(page);
  await page.goto(settings);
  await name(page, "River");
  await button(page, "Create passkey").click();
  await expect(page.getByText("Signed in as River")).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate(() => document.cookie)).not.toContain("duo-session");
  const { credentials } = await first.cdp.send("WebAuthn.getCredentials", {
    authenticatorId: first.authenticatorId,
  });
  const credential = credentials[0];
  if (!credential) throw Error("Missing test passkey");
  const second = await browser.newPage();
  second.setDefaultTimeout(9000);
  const next = await phone(second);
  await next.cdp.send("WebAuthn.addCredential", {
    authenticatorId: next.authenticatorId,
    credential,
  });
  await second.goto(settings);
  await name(second, "Forest");
  await button(second, "Sign in with passkey").click();
  await expect(second.getByText("Signed in as River")).toBeVisible({ timeout: 15000 });
  await name(second, "Moon");
  await expect(second.getByText("Signed in as Moon")).toBeVisible();
  const stale = await page.evaluate(async () => {
    const call = (action: string, data: unknown) =>
      fetch("/api/duo/account/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
    const view = await (await call("me", {})).json();
    const res = await call("change", {
      id: view.id,
      change: { type: "profile", profile: { ...view.profile, name: "Overwritten" }, revision: 0 },
    });
    return res.status;
  });
  expect(stale).toBe(409);
  await second.goto(origin + "/games/chess");
  await button(second, "Favourite Chess").click();
  await expect(button(second, "Favourite Chess")).toHaveAttribute("aria-pressed", "true");
  await second.goto(origin + "/games/chess/play/local");
  await expect(second.getByTestId("match")).toBeVisible();
  await button(page, "Refresh").click();
  await expect(page.getByText("Signed in as Moon")).toBeVisible();
  await page.getByText("Recently played").click();
  await button(page, "Chess").click();
  await expect(button(page, "Favourite Chess")).toHaveAttribute("aria-pressed", "true");
  await second.goto(settings);
  await button(second, "Sign out").click();
  await expect(second.getByText(/Forest/)).toBeVisible();
  await expect(second.getByText("Create passkey")).toBeVisible();
  await second.goto(origin + "/games/chess");
  await expect(button(second, "Favourite Chess")).toHaveAttribute("aria-pressed", "false");
  await second.goto(settings);
  await button(second, "Sign in with passkey").click();
  await expect(second.getByText("Signed in as Moon")).toBeVisible();
  await button(second, "Delete account").click();
  await button(second, "Verify and delete").click();
  await expect(button(second, "Create passkey")).toBeVisible();
  await page.goto(settings);
  await expect(button(page, "Create passkey")).toBeVisible();
  await second.close();
});
test("account routes require same origin, session and a one-time ceremony", async ({ request }) => {
  const url = origin + "/api/duo/account/";
  const send = (action: string, data: unknown = {}, from = origin) =>
    request.post(url + action, { data, headers: { Origin: from } });
  expect((await send("begin", { kind: "signin" }, "https://other.invalid")).status()).toBe(403);
  expect((await send("me")).status()).toBe(401);
  expect((await send("begin", { kind: "delete" })).status()).toBe(401);
  expect((await send("begin", { kind: "signin" })).status()).toBe(200);
  expect((await send("finish", { kind: "register" })).status()).toBe(403);
  expect((await send("finish", { kind: "signin" })).status()).toBe(403);
});

test("cancelled passkeys leave guest play intact", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.credentials, "create", {
      value: () => Promise.reject(new DOMException("Cancelled", "NotAllowedError")),
    });
  });
  await page.goto(settings);
  await name(page, "Aurora");
  await button(page, "Create passkey").click();
  await expect(page.getByRole("alert")).toContainText("Cancelled");
  await page.reload();
  await expect(page.getByText(/Aurora/)).toBeVisible();
  await expect(button(page, "Sign in with passkey")).toBeEnabled();
  await page.goto(origin + "/games/chess/play/local");
  await expect(page.getByTestId("match")).toBeVisible();
});
