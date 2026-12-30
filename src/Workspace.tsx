import { useState, useMemo } from "react";
import {
  Plus,
  Copy,
  Trash2,
  UploadCloud,
  FileText,
  ArrowRight,
} from "lucide-react";
import {
  useApp,
  Select,
  Multi,
  Heading,
  Upload,
  download,
  json,
} from "./shared";
import {
  account,
  project,
  roles,
  uid,
  list,
  type Fields,
  type Material,
  type Project,
  type Account,
} from "./model";
import { groups, projectGroups, checks } from "./labels";
import { domainKeys, extract } from "./nlp";

export function Workspace({ projects = false }: { projects?: boolean }) {
  const { t, l, s, patch, go, rows, ir, notify } = useApp();
  const items = projects ? s.projects.map((x) => x.fields) : s.profiles;
  const current = projects ? s.jid : s.pid;
  const active = items.find((x) => x.id === current);
  const pr = s.projects.find((x) => x.fields.id === s.jid);
  const [url, setUrl] = useState(""),
    [busy, setBusy] = useState(false);
  const fallback = t("未命名", "Untitled");
  const attrs = useMemo(
    () =>
      extract(
        [
          ...(pr?.docs || []),
          {
            label: t("手动填写", "Manual"),
            text: [pr?.fields.description, pr?.fields.summary].join("\n"),
          },
        ],
        ir.idf,
      ),
    [pr, ir],
  );
  function create(f: Fields = {}, p?: Project) {
    const id = uid(),
      fields = {
        ...f,
        id,
        name:
          f.name?.slice(0, 120) ||
          t(
            projects ? "新项目" : "新档案",
            projects ? "New project" : "New profile",
          ) +
            " " +
            (items.length + 1),
      };
    if (projects)
      patch({
        jid: id,
        projects: [...s.projects, { docs: [], confirmed: {}, ...p, fields }],
      });
    else patch({ pid: id, profiles: [...s.profiles, fields] });
  }
  function edit(f: Fields, change: Partial<Project> = {}) {
    if (!active) return;
    const fields = { ...active, ...f };
    if (projects)
      patch({
        projects: s.projects.map((x) =>
          x === pr ? { ...x, ...change, fields } : x,
        ),
      });
    else
      patch({ profiles: s.profiles.map((x) => (x === active ? fields : x)) });
  }
  function remove() {
    if (
      !confirm(
        t(
          "确认从本机删除此记录和关联材料？追踪笔记将保留。",
          "Delete this local record and its materials? Tracker notes remain.",
        ),
      )
    )
      return;
    if (projects)
      patch({ jid: "", projects: s.projects.filter((x) => x !== pr) });
    else patch({ pid: "", profiles: s.profiles.filter((x) => x !== active) });
  }
  async function ingest(fn: () => Promise<Material[]>) {
    setBusy(true);
    try {
      const docs = [...pr!.docs, ...(await fn())];
      if (
        docs.length > 80 ||
        docs.reduce((n, d) => n + d.text.length, 0) > 400000
      )
        throw Error("limit");
      const x = extract(docs, ir.idf);
      const merge = (v: string, k: string[]) =>
        [...new Set([...list(v), ...k])].join(",");
      edit(
        {
          keywords: merge(active!.keywords, x.keywords),
          domains: merge(active!.domains, x.domains),
        },
        { docs },
      );
      notify(
        docs.some((d) => !d.text)
          ? t(
              "部分页面无文本，可能为扫描件。未执行 OCR。",
              "No text on some pages. Possible scans. No OCR.",
            )
          : t(
              "已提取候选词，请检查后匹配。",
              "Review the extracted terms before matching.",
            ),
      );
    } catch (err) {
      const k = (err as Error).message;
      notify(
        l(
          [
            "localURL",
            "limit",
            "cors",
            "missingReadme",
            "fetchError",
            "unsupportedFile",
          ].includes(k)
            ? k
            : "malformed",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  function field(a: Account, k: string) {
    const value = a[k] || "",
      on = (v: string) => edit({ [k]: v });
    const options: Record<string, readonly string[]> = {
      roles,
      domains: domainKeys,
      assets: [...new Set(rows.flatMap((r) => r.materials || []))],
      regions: ["global", "hk", "sz", "gba", "cn", "apac", "eu", "na"],
      formats: ["online", "offline", "hybrid"],
    };
    const pick: Record<string, string[]> = {
      maturity: ["idea", "prototype", "tested", "deployed"],
      level: ["undergraduate", "postgraduate"],
      currency: ["HKD", "CNY", "USD", "EUR", "GBP"],
    };
    const type = ["graduation", "from", "to"].includes(k)
      ? "date"
      : ["age", "hours", "budget", "maxFee", "team"].includes(k)
        ? "number"
        : "text";
    return (
      <div
        key={k}
        className={options[k] || k === "description" ? "wide field" : "field"}
      >
        <label htmlFor={"f-" + k}>
          {k === "regions" ? t("允许出行地区", "Permitted regions") : l(k)}
        </label>
        {options[k] ? (
          <>
            <Multi value={value} options={options[k]} on={on} />
            {["assets", "domains"].includes(k) && (
              <input
                id={"f-" + k}
                value={value}
                placeholder={t(
                  "可添加自定义词，用逗号分隔",
                  "Add custom terms, comma separated",
                )}
                onChange={(e) => on(e.target.value)}
              />
            )}
          </>
        ) : checks.includes(k) || pick[k] ? (
          <Select
            label={l(k)}
            options={[
              ["", l("unknown")],
              ...(
                pick[k] ||
                ([
                  "mac",
                  "ipad",
                  "iphone",
                  "windows",
                  "linux",
                  "xcode",
                  "playground",
                  "lab",
                  "onsite",
                  "travel",
                  "supervisor",
                ].includes(k)
                  ? ["yes", "no", "borrow"]
                  : ["yes", "no"])
              ).map((v) => [v, l(v)]),
            ]}
            empty={false}
            value={value}
            on={on}
          />
        ) : k === "description" ? (
          <textarea
            id={"f-" + k}
            rows={5}
            maxLength={40000}
            value={value}
            onChange={(e) => on(e.target.value)}
          />
        ) : (
          <input
            id={"f-" + k}
            type={type}
            min={0}
            maxLength={2000}
            value={value}
            onChange={(e) => on(e.target.value)}
          />
        )}
      </div>
    );
  }
  return (
    <fieldset disabled={busy}>
      <Heading
        title={l(projects ? "projects" : "profile")}
        desc={t(
          "仅保存在当前浏览器，所有字段均可编辑。",
          "Stored in this browser. All fields are editable.",
        )}
      >
        <Upload
          on={async (files) => {
            const data = await json(files[0]);
            if (projects) {
              const p = project.parse(data);
              create(p.fields, p);
            } else create(account.parse(data));
          }}
        >
          {t("导入", "Import")}
        </Upload>
        {!projects && (
          <button
            onClick={() =>
              create({
                name: t("香港 · 设计背景", "Hong Kong · Design"),
                institution: "HKU",
                level: "postgraduate",
                discipline: "Industrial design",
                location: "Hong Kong",
                os: "Windows",
                windows: "yes",
                phone: "Android",
                interests: "AI products, HCI, healthcare, robotics",
                domains: "ai,hci,hardware,health,robotics,product",
                skills: "Product design, prototyping, collaboration",
                roles: roles.join(","),
              })
            }
          >
            {t("使用起始模板", "Starter template")}
          </button>
        )}
        <button
          className="primary"
          onClick={() => create(projects ? { existing: "yes" } : {})}
        >
          <Plus />
          {projects
            ? t("新建项目", "New project")
            : t("新建档案", "New profile")}
        </button>
      </Heading>
      <div className="row tabs">
        <button
          aria-pressed={!active}
          onClick={() => patch(projects ? { jid: "" } : { pid: "" })}
        >
          {projects ? t("未选择", "None") : l("guest")}
        </button>
        {items.map((a) => (
          <button
            key={a.id}
            aria-pressed={current === a.id}
            onClick={() => patch(projects ? { jid: a.id } : { pid: a.id })}
          >
            {a.name}
          </button>
        ))}
      </div>
      {!active ? (
        <div className="empty panel">
          <FileText />
          <h2>
            {projects
              ? t("从一个想法或文档开始", "Start with an idea or document")
              : t("访客模式", "Guest mode")}
          </h2>
          <p>
            {projects
              ? t(
                  "新建项目后可导入 PDF、演示文稿、文本或 GitHub 仓库。",
                  "Create a project to import PDFs, slides, text or a GitHub repository.",
                )
              : t(
                  "添加兴趣和参与条件，查看机会与你的匹配情况。",
                  "Add interests and constraints for personalized results.",
                )}
          </p>
        </div>
      ) : (
        <>
          <div className="panel row">
            <label>
              {t("名称", "Name")}{" "}
              <input
                aria-label={t("名称", "Name")}
                value={active.name}
                maxLength={120}
                onChange={(e) => edit({ name: e.target.value || fallback })}
                onFocus={(e) => e.target.select()}
              />
            </label>
            <button
              onClick={() =>
                create(
                  { ...active, name: active.name.slice(0, 115) + " (2)" },
                  projects ? pr : undefined,
                )
              }
            >
              <Copy />
              {t("复制", "Duplicate")}
            </button>
            <button
              onClick={() =>
                download(
                  projects ? pr : active,
                  projects ? "project.json" : "profile.json",
                )
              }
            >
              {t("导出", "Export")}
            </button>
            <button onClick={remove}>
              <Trash2 />
              {t("删除", "Delete")}
            </button>
            <button
              className="primary push"
              onClick={() => {
                patch({ filters: {} });
                go(projects ? "reverse" : "discover");
              }}
            >
              {projects
                ? t("查看反向匹配", "Find project matches")
                : t("探索适合我的机会", "Find my opportunities")}
              <ArrowRight />
            </button>
          </div>
          {projects && pr && (
            <div className="panel">
              <h2>{t("项目材料", "Project materials")}</h2>
              <p>
                {t(
                  "每个文件 ≤12 MB，最多 80 个页面或片段，总计 40 万字符。只解析文字。",
                  "12 MB per file, 80 sections and 400k characters per project. Text only.",
                )}
              </p>
              <div className="row">
                <Upload
                  multi
                  accept=".txt,.md,.markdown,.pdf,.pptx,.docx,.json,.html,.htm"
                  on={async (files) =>
                    ingest(async () => {
                      const out: Material[] = [];
                      for (const f of files) {
                        out.push(
                          ...(await (await import("./documents")).readFile(f)),
                        );
                        if (
                          out.length > 80 ||
                          out.reduce((s, d) => s + d.text.length, 0) > 400000
                        )
                          throw Error("limit");
                      }
                      return out;
                    })
                  }
                >
                  <UploadCloud />
                  {busy
                    ? t("解析中…", "Reading…")
                    : t("上传本地材料", "Add files")}
                </Upload>
                <input
                  className="grow"
                  placeholder="https://github.com/owner/repo"
                  aria-label="GitHub"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
                <button
                  onClick={() =>
                    ingest(async () =>
                      (await import("./documents")).github(url),
                    )
                  }
                >
                  {t("读取公开仓库", "Read public repo")}
                </button>
                <button
                  onClick={() =>
                    edit({
                      keywords: attrs.keywords.join(","),
                      domains: attrs.domains.join(","),
                    })
                  }
                >
                  {t("重新提取", "Extract again")}
                </button>
              </div>
              <p>
                {t(
                  "普通网页可粘贴到项目说明，或用本地工具导出 JSON 后上传。",
                  "Paste webpage text into Description or upload JSON from the local utility.",
                )}
              </p>
              {pr.docs.map((d, i) => (
                <details key={i}>
                  <summary>
                    {d.label} ·{" "}
                    {d.text.length || t("扫描或空白页", "Scan or blank")}
                  </summary>
                  <pre>{d.text.slice(0, 5000)}</pre>
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          t(
                            "删除片段并清空已确认候选？",
                            "Remove section and clear reviewed claims?",
                          ),
                        )
                      ) {
                        const docs = pr.docs.filter((x) => x !== d),
                          a = extract(docs, ir.idf);
                        edit(
                          {
                            domains: a.domains.join(","),
                            keywords: a.keywords.join(","),
                          },
                          { docs, confirmed: {} },
                        );
                      }
                    }}
                  >
                    {t("删除片段", "Remove section")}
                  </button>
                </details>
              ))}
              {!!attrs.candidates.length && (
                <details open>
                  <summary>
                    {t(
                      "候选属性 · 关键词匹配，尚未独立验证",
                      "Candidates · phrase matches, not independently verified",
                    )}
                  </summary>
                  {attrs.candidates.map((c) => (
                    <div key={c.key} className="evidence">
                      <b>
                        {l(c.key)} · {l(c.kind)}
                      </b>{" "}
                      <small>{c.label}</small>
                      <p>{c.text}</p>
                      <label>
                        <input
                          type="checkbox"
                          checked={pr.confirmed[c.key] === c.text}
                          onChange={(e) =>
                            edit(
                              {},
                              {
                                confirmed: {
                                  ...pr.confirmed,
                                  [c.key]: e.target.checked ? c.text : "",
                                },
                              },
                            )
                          }
                        />
                        {t("确认这段描述", "Confirm statement")}
                      </label>
                    </div>
                  ))}
                </details>
              )}
            </div>
          )}
          {(projects ? projectGroups : groups).map(([key, fields], i) => (
            <details className="panel" key={key} open={i < 2}>
              <summary>{l(key)}</summary>
              <div className="form">
                {fields.split(" ").map((k) => field(active, k))}
              </div>
            </details>
          ))}
        </>
      )}
    </fieldset>
  );
}
