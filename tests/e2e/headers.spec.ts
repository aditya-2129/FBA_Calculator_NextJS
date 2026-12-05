import { expect, test } from "@playwright/test";

test("serves security headers and immutable hashed Next assets", async ({ request }) => {
  const page = await request.get("/");
  expect(page.ok()).toBeTruthy();
  expect(page.headers()["content-security-policy"]).toContain("default-src 'self'");
  expect(page.headers()["x-content-type-options"]).toBe("nosniff");
  expect(page.headers()["x-frame-options"]).toBe("DENY");
  expect(page.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(page.headers()["permissions-policy"]).toContain("camera=()");

  const html = await page.text();
  const assetPath = html.match(/src="([^\"]*\/_next\/static\/[^\"]+\.js)"/)?.[1];
  expect(assetPath, "prerendered page should reference a hashed Next.js JavaScript asset").toBeTruthy();
  const asset = await request.get(new URL(assetPath!, page.url()).toString());
  expect(asset.ok()).toBeTruthy();
  expect(asset.headers()["cache-control"]).toContain("public");
  expect(asset.headers()["cache-control"]).toContain("immutable");
});
