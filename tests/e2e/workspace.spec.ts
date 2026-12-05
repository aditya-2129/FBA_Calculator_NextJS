import { expect, test, type Page } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

const screenshotDir = path.resolve("tests/e2e/artifacts");
const viewports = [
  { name: "desktop-1440x900", width: 1440, height: 900 },
  { name: "mobile-375x812", width: 375, height: 812 },
] as const;

async function observeCleanPage(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Amazon.in FBA & Easy Ship Profit Calculator" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.localStorage.getItem("amazon_in_fba_calc_state_v2"))).not.toBeNull();
  return errors;
}

async function assertNoOverflow(page: Page) {
  const sizes = await page.evaluate(() => ({
    width: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(sizes.scrollWidth, `document width ${sizes.scrollWidth}px exceeds viewport ${sizes.width}px`).toBeLessThanOrEqual(sizes.width);
}

async function capture(page: Page, viewportName: string, stateName: string) {
  await mkdir(screenshotDir, { recursive: true });
  await page.screenshot({ path: path.join(screenshotDir, `${viewportName}-${stateName}.png`) });
}

for (const viewport of viewports) {
  test.describe(`${viewport.name} parity states`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("Reset and Example 1 match legacy state behavior", async ({ page }) => {
      const errors = await observeCleanPage(page);
      await page.getByRole("button", { name: "Reset calculator to defaults" }).click();
      await expect(page.locator("[data-calculator-hydrated]")).toHaveAttribute("data-ui-storage-mode", "inventory");
      await expect(page.locator("[data-calculator-hydrated]")).toHaveAttribute("data-ui-active-preset", "none");
      const persisted = await page.evaluate(() => JSON.parse(window.localStorage.getItem("amazon_in_fba_calc_state_v2") ?? "{}"));
      expect(persisted.storageMode).toBe("inventory");
      expect(persisted.avgInventoryUnits).toBe(0);
      await capture(page, viewport.name, "reset-collapsed");
      await page.getByRole("button", { name: /Show Advanced Inputs/ }).click();
      await page.locator("#inboundShipmentCostExGst").fill("240");
      await page.locator("#avgInventoryUnits").fill("24");
      await expect(page.locator("#inboundUnitsFieldWrap")).toBeHidden();
      await expect(page.locator("#inboundResolvedNote")).toContainText("÷ 24 stored units");
      const inventoryState = await page.evaluate(() => JSON.parse(window.localStorage.getItem("amazon_in_fba_calc_state_v2") ?? "{}"));
      expect(inventoryState.storageMode).toBe("inventory");
      await page.getByRole("button", { name: /Hide Advanced Inputs/ }).click();
      await expect(page.locator("#advancedSection")).not.toHaveAttribute("open", "");
      await page.getByRole("button", { name: "Enter Selling Price" }).click();
      await expect(page.locator("#sellingPriceIncGst")).toBeFocused();
      await page.getByRole("button", { name: "Try Mini Sealer (₹249)" }).click();
      await expect(page.locator("[data-calculator-hydrated]")).toHaveAttribute("data-ui-active-preset", "miniSealingMachine");
      await expect(page.locator('input[name="fulfillmentChannel"][value="easy_ship"]')).toBeChecked();
      await page.getByRole("button", { name: "Reset calculator to defaults" }).click();
      await page.getByRole("button", { name: /Show Advanced Inputs/ }).click();
      await expect(page.locator("#advancedSection")).toHaveAttribute("open", "");
      await capture(page, viewport.name, "reset-expanded");
      await page.getByRole("button", { name: "Example 1", exact: true }).click();
      await expect(page.locator("#sellingPriceIncGst")).toHaveValue("1000");
      await expect(page.locator("#lblTaxablePrice")).toHaveText("₹847.46");
      await expect(page.locator("#statVolWeight")).toHaveText(/\d+ g/);
      await expect(page.locator("#stepBadge")).toHaveText("Standard STEP");
      await expect(page.locator("#anatomySubtitle")).toContainText("Share of");
      await expect(page.locator("#anatomyBar .anatomy-seg").first()).toBeVisible();
      await expect(page.locator("#anatomyLegend")).toContainText("COGS & Prep");
      await capture(page, viewport.name, "example-1");
      await assertNoOverflow(page);
      expect(errors).toEqual([]);
    });

    test("Example 2 promo target and all dashboard tabs", async ({ page }) => {
      const errors = await observeCleanPage(page);
      await page.getByRole("button", { name: "Example 2" }).click();
      await expect(page.locator("[data-calculator-hydrated]")).toHaveAttribute("data-ui-active-preset", "example2");
      await expect(page.locator("[data-calculator-hydrated]")).toHaveAttribute("data-ui-advanced-open", "true");
      await expect(page.locator("#advancedSection")).toHaveAttribute("open", "");
      await page.locator("#promotionValue").fill("50");
      await page.locator("#monthlyProfitTarget").fill("50000");
      await expect(page.locator("#activePromoChip")).toBeVisible();
      await expect(page.locator("#activePromoChip")).toContainText("After ₹50.00 promo");
      await page.locator("#activePromoChip").click();
      await expect(page.locator("#promotionValue")).toBeFocused();
      await expect(page.locator("#profitTargetCard")).toBeVisible();
      await expect(page.locator("#profitTargetBadge")).toHaveText("Target: ₹50,000/mo");
      await capture(page, viewport.name, "example-2-promo-target-header");

      const tabIds = [
        "tabBtnOverview",
        "tabBtnBreakdown",
        "tabBtnReturns",
        "tabBtnTax",
        "tabBtnCompare",
        "tabBtnBreakEven",
        "tabBtnReference",
      ];
      for (const tabId of tabIds) {
        const tab = page.locator(`#${tabId}`);
        await tab.click();
        await expect(tab).toHaveAttribute("aria-selected", "true");
        await expect(page.locator("[data-calculator-hydrated]")).toHaveAttribute("data-ui-active-tab", String(tabIds.indexOf(tabId)));
        if (tabId === "tabBtnReference") await expect(page.locator("#liveFormulasBox")).toContainText("Taxable Price =");
        if (tabId === "tabBtnBreakEven") {
          await expect(page.locator("#breakEvenNote")).not.toBeEmpty();
          await expect(page.locator("#sensitivityBody tr")).toHaveCount(5);
        }
        if (tabId === "tabBtnBreakdown") await expect(page.locator("#cashflowBridgeBody")).toContainText("Final Net Profit Kept in Pocket");
        if (tabId === "tabBtnReturns") {
          await expect(page.locator("#returnsOutcomeLegend")).toContainText("Kept");
          await expect(page.locator("#returnsOutcomeLegend .info-tip")).toHaveCount(2);
        }
        await page.locator(`#tabPanel${tabId.slice("tabBtn".length)}`).scrollIntoViewIfNeeded();
        await capture(page, viewport.name, `example-2-${tabId}`);
        await assertNoOverflow(page);
      }
      if (viewport.name === "desktop-1440x900") {
        const downloadPromise = page.waitForEvent("download");
        await page.getByRole("button", { name: "Export CSV" }).click();
        const download = await downloadPromise;
        const csvPath = path.join(screenshotDir, download.suggestedFilename());
        await download.saveAs(csvPath);
        const csv = await readFile(csvPath);
        expect(csv.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
        const csvText = csv.toString("utf8");
        for (const section of [
          "REPORT OVERVIEW",
          "1. EXECUTIVE SUMMARY (AT A GLANCE)",
          "2. UNIT ECONOMICS WATERFALL",
          "3. CASHFLOW BRIDGE",
          "4. RETURNS & RTO IMPACT",
          "5. INDIA GST, TCS & TDS SUMMARY",
          "6. FBA VS. EASY SHIP COMPARISON",
          "7. GOALS & MONTHLY PROJECTION",
        ]) {
          expect(csvText).toContain(section);
        }
      }
      await assertNoOverflow(page);
      expect(errors).toEqual([]);
    });

    test("Mini Sealer, GST warning, popover and keyboard tabs", async ({ page }) => {
      const errors = await observeCleanPage(page);
      await page.getByRole("button", { name: "Mini Sealer (₹249)", exact: true }).click();
      await expect(page.locator('input[name="fulfillmentChannel"][value="easy_ship"]')).toBeChecked();
      await capture(page, viewport.name, "mini-sealer-easy-ship");

      await page.getByRole("button", { name: "Reset calculator to defaults" }).click();
      await page.locator("#salesGstPct").fill("0");
      await page.getByRole("button", { name: /Show Advanced Inputs/ }).click();
      await page.locator("#gstRegistered").check();
      await expect(page.locator("#exemptGstItcWarning")).toBeVisible();
      await capture(page, viewport.name, "gst-warning");

      const tip = page.locator(".info-tip").first();
      await tip.hover();
      await expect(page.locator("#uiInfoPopover")).toBeVisible();
      await tip.click();
      await expect(tip).toHaveAttribute("aria-expanded", "true");
      await page.locator("#stepBadge").click();
      await expect(page.locator("#uiInfoPopover")).toBeHidden();
      await tip.focus();
      await expect(page.locator("#uiInfoPopover")).toBeVisible();
      await capture(page, viewport.name, "open-popover");

      await page.keyboard.press("Escape");
      await page.locator("#tabBtnOverview").focus();
      await page.keyboard.press("ArrowRight");
      await expect(page.locator("#tabBtnBreakdown")).toHaveAttribute("aria-selected", "true");
      await assertNoOverflow(page);
      expect(errors).toEqual([]);
    });
  });
}

