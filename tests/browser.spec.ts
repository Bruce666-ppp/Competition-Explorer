import { test, expect, type Page } from "@playwright/test";
import { zipSync, strToU8 } from "fflate";
import { readFileSync } from "node:fs";
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).first().click();
const nav = (p: Page, n: number) =>
  p.locator("aside nav button").nth(n).click();
const files = (p: Page) => p.locator("input[type=file][multiple]");
const fixture = (name: string, body: string | Buffer) => ({
  name,
  mimeType: "application/octet-stream",
  buffer: Buffer.from(body),
});
const card = (p: Page, title: string) =>
  p.locator(".card").filter({ hasText: title }).first();
const shot = async (p: Page, key: string) => {
  if (process.env.CAPTURE) {
    await p.waitForTimeout(260);
    await p.screenshot({ path: "docs/" + key + ".png" });
  }
};
test.beforeEach(async ({ page: p }) => {
  p.on("pageerror", (e) => {
    throw Error(e.message);
  });
  await p.clock.setFixedTime(new Date("2027-01-01T14:45:00Z"));
  await p.goto("/Competition-Explorer/");
  await expect(p.locator(".card").first()).toBeVisible();
});
test("desktop, mobile and language controls", async ({ page: p }) => {
  await shot(p, "discover");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot(p, "mobile");
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await p.getByLabel("Language").selectOption("tw");
  await expect(p.locator(".hero")).toContainText("機會");
  await p.getByLabel("Language").selectOption("en");
  await expect(p.locator(".hero")).toContainText("Find your next opportunity");
});
test("A profile → multi-select → eligible → official evidence → save", async ({
  page: p,
}) => {
  await click(p, "为我匹配机会");
  await click(p, "新建档案");
  await p.getByLabel("名称").fill("Fictional profile");
  await click(p, "开源");
  await click(p, "普通参与者");
  await click(p, "探索适合我的机会");
  await click(p, "筛选");
  for (const k of ["普通参与者", "演讲者", "欧洲", "全球", "符合"])
    await p
      .getByRole("dialog")
      .getByRole("button", { name: k, exact: true })
      .click();
  await p.getByRole("button", { name: /查看结果/ }).click();
  await expect(p.locator(".card")).toHaveCount(1);
  await card(p, "Visitors").locator(".title").click();
  const a = p.getByRole("link", { name: /规则原文/ });
  await expect(a).toHaveAttribute("href", "https://fosdem.org/2027/practical/");
  await p
    .context()
    .route("https://fosdem.org/**", (route) =>
      route.fulfill({ body: "Navigation test only" }),
    );
  const popup = p.waitForEvent("popup");
  await a.click();
  const tab = await popup;
  await tab.waitForURL("https://fosdem.org/2027/practical/");
  await tab.close();
  await p.locator('dialog [title="收藏"]').click();
  await p.keyboard.press("Escape");
  await p.reload();
  await nav(p, 4);
  await expect(p.locator(".panel")).toContainText("Visitors");
  await p.getByLabel("申请状态").selectOption("preparing");
  await p.reload();
  await nav(p, 4);
  await expect(p.getByLabel("申请状态")).toHaveValue("preparing");
});
test("B new project → PDF → review terms → reverse match → gaps → tracker", async ({
  page: p,
}) => {
  await click(p, "为项目匹配机会");
  await click(p, "新建项目");
  await click(p, "新建项目");
  await p.getByLabel("名称").fill("Fictional wearable");
  await files(p).setInputFiles(
    fixture(
      "Research.pdf",
      pdf("HCI wearable prototype and human computer interaction"),
    ),
  );
  await expect(p.locator("#f-keywords")).toHaveValue(/wearable/);
  await expect(p.locator("#f-domains")).toHaveValue(/hci/);
  await click(p, "查看反向匹配");
  await expect(p.locator(".card").first()).toContainText("CHI");
  await shot(p, "reverse");
  await card(p, "Interactive Demos").locator(".title").click();
  await expect(p.locator("dialog")).toContainText("演示视频");
  await p.locator("dialog summary").last().click();
  await expect(p.locator("dialog")).toContainText("BM25");
  await p.getByRole("button", { name: "添加准备任务" }).first().click();
  await p.keyboard.press("Escape");
  await nav(p, 4);
  await expect(p.locator(".task")).toContainText("论文");
  await p.locator(".task input[type=checkbox]").check();
  await p.reload();
  await nav(p, 4);
  await expect(p.locator(".task input[type=checkbox]")).toBeChecked();
});
test("C independent event roles, deadlines, comparison and role bookmark", async ({
  page: p,
}) => {
  await card(p, "Visitors").locator(".title").click();
  const rows = p.locator("dialog tbody tr");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(2)).toContainText("2026-11-16");
  await expect(rows.nth(3)).toContainText("2026-10-31");
  await expect(rows.nth(1)).toContainText("开放中");
  await shot(p, "roles");
  await rows.nth(1).getByRole("button").click();
  await p.locator('dialog [title="收藏"]').click();
  await p.keyboard.press("Escape");
  await nav(p, 4);
  await expect(p.locator(".panel")).toHaveCount(1);
  await expect(p.locator(".panel")).toContainText("志愿者");
});
test("multiple profiles and projects, delete, export, clear, restore", async ({
  page: p,
}) => {
  p.on("dialog", (d) => d.accept());
  await nav(p, 3);
  await click(p, "新建档案");
  await click(p, "复制");
  await click(p, "删除");
  await expect(p.locator(".tabs button")).toHaveCount(2);
  await nav(p, 2);
  await click(p, "新建项目");
  await click(p, "复制");
  await nav(p, 5);
  const download = p.waitForEvent("download");
  await click(p, "导出全部");
  const bytes = readFileSync(await (await download).path());
  await click(p, "清空个人数据");
  await nav(p, 2);
  await expect(p.locator(".tabs button")).toHaveCount(1);
  await nav(p, 5);
  await p
    .locator("input[type=file]")
    .first()
    .setInputFiles(fixture("backup.json", bytes));
  await nav(p, 2);
  await expect(p.locator(".tabs button")).toHaveCount(3);
  await nav(p, 3);
  await expect(p.locator(".tabs button")).toHaveCount(2);
});
function pdf(text: string) {
  const stream = text ? "BT /F1 12 Tf 20 200 Td (" + text + ") Tj ET" : "";
  let buf = "%PDF-1.4\n",
    table = "xref\n0 6\n0000000000 65535 f \n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 400] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  objects.forEach((o, i) => {
    table += String(buf.length).padStart(10, "0") + " 00000 n \n";
    buf += i + 1 + " 0 obj\n" + o + "\nendobj\n";
  });
  return (
    buf +
    table +
    "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
    buf.length +
    "\n%%EOF"
  );
}
test("Office XML, notes, plain text, Markdown, HTML, JSON, blank PDF, malformed and unsupported", async ({
  page: p,
}) => {
  await nav(p, 2);
  await click(p, "新建项目");
  const xml = (text: string) =>
    strToU8('<a xmlns:x="urn:fixture"><x:p><x:t>' + text + "</x:t></x:p></a>");
  const office = (v: Record<string, Uint8Array>) => Buffer.from(zipSync(v));
  await files(p).setInputFiles([
    fixture(
      "slides.pptx",
      office({
        "ppt/slides/slide1.xml": xml("robotics"),
        "ppt/notesSlides/notesSlide1.xml": xml("wearable"),
      }),
    ),
    fixture("sample.docx", office({ "word/document.xml": xml("healthcare") })),
    fixture("readme.md", "HCI"),
    fixture("brief.txt", "UAV"),
    fixture("demo.json", '{"text":"machine learning"}'),
    fixture("page.html", "<h1>embedded</h1><script>throw Error()</script>"),
    fixture("blank.pdf", pdf("")),
  ]);
  for (const k of [
    "robotics",
    "wearable",
    "health",
    "hci",
    "uav",
    "ml",
    "embedded",
  ])
    await expect(p.locator("#f-domains")).toHaveValue(new RegExp(k));
  await expect(p.locator("summary").filter({ hasText: "扫描" })).toBeVisible();
  for (const [name, v] of [
    ["bad.pdf", "损坏"],
    ["bad.bin", "不支持"],
    ["bad.docx", "损坏"],
  ]) {
    await files(p).setInputFiles(fixture(name, "bad"));
    await expect(p.locator(".toast")).toContainText(v);
  }
});
test("GitHub import, missing README, CORS failure and local fallback", async ({
  page: p,
}) => {
  await nav(p, 2);
  await click(p, "新建项目");
  let mode = 0;
  await p.route("https://api.github.com/**", async (route) => {
    if (mode === 2) return route.abort();
    if (route.request().url().endsWith("/readme"))
      return route.fulfill({
        status: mode === 1 ? 404 : 200,
        body: "robotics open source",
      });
    return route.fulfill({
      json: { full_name: "fixture/test", language: "Python" },
    });
  });
  await p.getByLabel("GitHub").fill("https://github.com/fixture/test");
  await click(p, "读取公开仓库");
  await expect(p.locator("#f-domains")).toHaveValue(/robotics/);
  mode = 1;
  await click(p, "读取公开仓库");
  await expect(p.locator(".toast")).toContainText("README");
  mode = 2;
  await click(p, "读取公开仓库");
  await expect(p.locator(".toast")).toContainText("CORS");
  await p.getByLabel("GitHub").fill("http://localhost/");
  await click(p, "读取公开仓库");
  await expect(p.locator(".toast")).toContainText("本地采集");
});

test("V1.1 mobile timeline, quick filters, custom work and persistence", async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on("console", (msg) => {
    if (msg.type() === "error" && !msg.text().includes("favicon"))
      errors.push(msg.text());
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await click(p, "即将截止");
  await expect(p.locator(".card")).toHaveCount(1);
  await expect(p.locator(".card")).toContainText("OpenSearchCon");
  await click(p, "近期发现");
  await card(p, "Pulsant").locator(".title").click();
  const panel = p.locator(".planning");
  await expect(panel).toContainText("2027-03-29");
  await panel.locator("summary").click();
  await panel.getByLabel(/音乐作品/).fill("150");
  await expect(panel.locator(".late").first()).toBeVisible();
  expect(
    await p
      .locator("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBeTruthy();
  await p.reload();
  await click(p, "时间不足");
  await card(p, "Pulsant").locator(".title").click();
  await expect(panel.getByLabel(/音乐作品/)).toHaveValue("150");
  await p.keyboard.press("Escape");
  await click(p, "准备充足");
  await expect(card(p, "AgileAus27")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Confirmed project assets shorten only the personal estimate", async ({
  page: p,
}) => {
  await nav(p, 2);
  await click(p, "新建项目");
  await p.locator("#f-assets").fill("music,forms");
  await nav(p, 0);
  await card(p, "Pulsant").locator(".title").click();
  const estimates = p.locator(".planning .metrics>div");
  await expect(estimates.first()).toContainText("待核实");
  await expect(estimates.last()).toContainText("1 h");
  await expect(p.locator("dialog .task").first()).toContainText("已有");
});
