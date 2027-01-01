import { test, expect } from "@playwright/test";
const path = "/Competition-Explorer/";
test.beforeEach(({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});
test("HTTP, JSON and schema failures are distinct", async ({ page }) => {
  for (const [status, body, reason] of [
    [404, "", "HTTP 404"],
    [200, "{", "Invalid dataset JSON"],
    [200, "{}", "Dataset validation failed"],
  ] as const) {
    await page.route("**/data.json", (r) => r.fulfill({ status, body }), {
      times: 1,
    });
    await page.goto(path);
    await expect(page.getByRole("alert")).toContainText(reason);
  }
});
test("denied IndexedDB keeps browsing in memory", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new DOMException("Denied", "SecurityError");
      },
    }),
  );
  await page.goto(path);
  await expect(page.locator(".card").first()).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("无法读取");
  await page.getByLabel("Language").selectOption("en");
  await expect(page.getByRole("alert")).toContainText("Temporary changes");
  await page.reload();
  await expect(page.getByLabel("Language")).toHaveValue("zh");
});
test("do not overwrite an incompatible record", async ({ page }) => {
  await page.goto(path);
  await expect(page.locator(".card").first()).toBeVisible();
  const record = { version: 2, profiles: [{ name: "Keep" }] };
  const access = (write: boolean) =>
    page.evaluate(
      ({ write, record }) =>
        new Promise((resolve) => {
          const req = indexedDB.open("keyval-store");
          req.onsuccess = () => {
            const tx = req.result.transaction("keyval", "readwrite");
            const table = tx.objectStore("keyval");
            if (write) table.put(record, "oe-v1");
            const result = table.get("oe-v1");
            tx.oncomplete = () => {
              req.result.close();
              resolve(result.result);
            };
          };
        }),
      { write, record },
    );
  await access(true);
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("不兼容");
  await page.getByLabel("Language").selectOption("en");
  await expect(page.getByRole("alert")).toContainText("Incompatible");
  expect(await access(false)).toEqual(record);
});
test("add missing store without deleting old data and persist project fields", async ({
  page,
}) => {
  await page.goto(path + "data.json");
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const req = indexedDB.open("keyval-store", 3);
        req.onupgradeneeded = () =>
          req.result.createObjectStore("legacy").put("keep", 1);
        req.onsuccess = () => {
          req.result.close();
          resolve();
        };
      }),
  );
  await page.goto(path);
  const projects = page.locator("aside nav button").nth(2);
  await projects.click();
  await page
    .getByRole("button", { name: "新建项目", exact: true })
    .first()
    .click();
  const field = page.getByLabel("原型", { exact: true }).first();
  await field.selectOption("yes");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const req = indexedDB.open("keyval-store");
            req.onsuccess = () => {
              const tx = req.result.transaction(["legacy", "keyval"]);
              const old = tx.objectStore("legacy").get(1),
                current = tx.objectStore("keyval").get("oe-v1");
              tx.oncomplete = () => {
                req.result.close();
                resolve([
                  old.result,
                  current.result?.projects[0]?.fields.prototype,
                ]);
              };
            };
          }),
      ),
    )
    .toEqual(["keep", "yes"]);
  await page.reload();
  await projects.click();
  await expect(field).toHaveValue("yes");
});
test("failed save warns without breaking browsing", async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await page.goto(path);
  await page.getByLabel("Language").selectOption("en");
  await expect(page.getByRole("alert")).toContainText("save failed");
  await expect(page.locator(".card").first()).toBeVisible();
});
