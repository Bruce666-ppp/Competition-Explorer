import { Unzip, UnzipInflate, strFromU8 } from "fflate";
import { parse } from "parse5";
import type { Material } from "./model";
const limit = 12 * 1024 * 1024;
function requireOK(ok: unknown, key = "limit"): asserts ok {
  if (!ok) throw Error(key);
}
function office(bytes: Uint8Array, slides: boolean): Material[] {
  const docs: Material[] = [];
  let n = 0,
    read = 0;
  const zip = new Unzip((file) => {
    requireOK(++n < 4000);
    if (
      !(
        slides
          ? /^ppt\/(slides\/slide|notesSlides\/notesSlide)\d+\.xml$/
          : /^word\/document.xml$/
      ).test(file.name)
    )
      return;
    const parts: string[] = [];
    const decoder = new TextDecoder();
    file.ondata = (err, bytes, last) => {
      requireOK(!err, "malformed");
      read += bytes.byteLength;
      requireOK(read <= limit);
      parts.push(decoder.decode(bytes, { stream: !last }));
      if (!last) return;
      const xml = parts.join("");
      requireOK(!/<!DOCTYPE|<!ENTITY/i.test(xml), "malformed");
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      requireOK(!doc.querySelector("parsererror"), "malformed");
      const text = Array.from(doc.getElementsByTagNameNS("*", "p"), (p) =>
        Array.from(
          p.getElementsByTagNameNS("*", "t"),
          (t) => t.textContent,
        ).join(""),
      ).join("\n");
      docs.push({
        label: file.name.split("/").pop()!.replace(".xml", ""),
        text,
      });
    };
    file.start();
  });
  zip.register(UnzipInflate);
  for (let i = 0; i < bytes.length; i += 8192)
    zip.push(bytes.subarray(i, i + 8192), i + 8192 >= bytes.length);
  requireOK(
    docs.some((x) => x.text.trim()),
    "malformed",
  );
  return docs.sort((a, b) =>
    a.label.localeCompare(b.label, "en", { numeric: true }),
  );
}
export async function readFile(file: File) {
  requireOK(file.size <= limit);
  const ext = file.name.toLowerCase().split(".").pop();
  const bytes = new Uint8Array(await file.arrayBuffer());
  let pages: Material[] = [];
  if (ext === "pdf") {
    const pdf = await import("pdfjs-dist"),
      worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdf.GlobalWorkerOptions.workerSrc = worker.default;
    const job = pdf.getDocument({
      data: bytes,
      disableFontFace: true,
      useSystemFonts: true,
      stopAtErrors: true,
      maxImageSize: 4000000,
    });
    const timeout = setTimeout(() => void job.destroy(), 30000);
    try {
      const doc = await job.promise;
      requireOK(doc.numPages <= 80);
      let size = 0;
      for (let i = 1; i <= doc.numPages; i++) {
        const p = await doc.getPage(i);
        const text = (await p.getTextContent()).items
          .map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : ""))
          .join("")
          .trim();
        size += text.length;
        requireOK(size <= 400000);
        pages.push({ label: "p." + i, text });
        p.cleanup();
      }
    } finally {
      clearTimeout(timeout);
      await job.destroy();
    }
  } else if (ext === "pptx" || ext === "docx")
    pages = office(bytes, ext === "pptx");
  else if (
    ["txt", "md", "markdown", "json", "html", "htm"].includes(ext || "")
  ) {
    requireOK(bytes.length <= 1500000);
    let raw = strFromU8(bytes);
    requireOK(!raw.includes("\0"), "malformed");
    if (ext === "json") {
      const v = JSON.parse(raw);
      raw = typeof v?.text === "string" ? v.text : JSON.stringify(v, null, 2);
    }
    if (ext?.startsWith("htm")) {
      const parts: string[] = [];
      function visit(n: any, depth = 0) {
        requireOK(depth < 100);
        if (
          ["script", "style", "iframe", "svg", "template", "noscript"].includes(
            n.nodeName,
          )
        )
          return;
        if (n.nodeName === "#text") parts.push(n.value);
        if (
          n.nodeName === "meta" &&
          n.attrs.some((a: any) => a.value === "description")
        )
          parts.push(
            n.attrs.find((a: any) => a.name === "content")?.value || "",
          );
        n.childNodes?.forEach((x: any) => visit(x, depth + 1));
      }
      visit(parse(raw));
      raw = parts.join("\n");
    }
    requireOK(raw.trim(), "malformed");
    pages = [{ text: raw, label: "" }];
  } else throw Error("unsupportedFile");
  requireOK(pages.reduce((n, x) => n + x.text.length, 0) <= 400000);
  return pages.map((p) => ({
    ...p,
    label: (file.name + " " + p.label).trim().slice(0, 450),
  }));
}
async function response(url: string, readme = false) {
  let res: Response;
  try {
    res = await fetch(url, {
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(10000),
      headers: readme ? { Accept: "application/vnd.github.raw+json" } : {},
    });
  } catch {
    throw Error("cors");
  }
  if (!res.ok)
    throw Error(readme && res.status === 404 ? "missingReadme" : "fetchError");
  const reader = res.body!.getReader(),
    decoder = new TextDecoder();
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      requireOK(text.length < 350000);
    }
  } finally {
    await reader.cancel();
  }
  return text + decoder.decode();
}
export async function github(url: string): Promise<Material[]> {
  const parts = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/?$/i.exec(
    url.trim(),
  );
  requireOK(
    parts && !parts.slice(1).some((p) => p === "." || p === ".."),
    "localURL",
  );
  const root =
    "https://api.github.com/repos/" +
    parts[1] +
    "/" +
    parts[2].replace(/\.git$/, "");
  const meta = JSON.parse(await response(root));
  const readme = await response(root + "/readme", true);
  return [
    {
      label: url.slice(0, 400),
      text: [
        meta.full_name,
        meta.description,
        meta.language,
        meta.homepage,
        ...(meta.topics || []),
      ].join("\n"),
    },
    { label: "README · " + parts[2], text: readme },
  ];
}
