import { useState } from "react";
import {
  useApp,
  Heading,
  Select,
  download,
  Upload,
  json,
  Link,
} from "./shared";
import { dataset, defaults, initial, stateSchema, stages } from "./model";
import { dedupe } from "./dedup";
import { scores } from "./labels";
import { cutoff, stale } from "./logic";
export function Tracker() {
  const { s, l, t, results, save, open, patch } = useApp();
  const [mode, setMode] = useState("deadline"),
    [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const items = results
    .filter((x) => s.tracker[x.r.id])
    .sort((a, b) =>
      mode === "timeline"
        ? s.tracker[b.r.id].added.localeCompare(s.tracker[a.r.id].added)
        : cutoff(a.r.deadline) - cutoff(b.r.deadline),
    );
  const start = new Date(month + "-01T12:00:00");
  return (
    <>
      <Heading
        title={l("tracker")}
        desc={t(
          "仅在本地记录进度，状态由你确认。",
          "Local progress. Only you update application status.",
        )}
      >
        <Select
          value={mode}
          label={l("tracker")}
          empty={false}
          options={["deadline", "timeline", "calendar", "tasks"].map((k) => [
            k,
            k === "calendar"
              ? t("日历", "Calendar")
              : k === "tasks"
                ? t("任务", "Tasks")
                : l(k),
          ])}
          on={setMode}
        />
        <button onClick={() => download(s.tracker, "tracker.json")}>
          {t("导出", "Export")}
        </button>
        <Upload
          on={async (files) => {
            const tracker = stateSchema.shape.tracker.parse(
              await json(files[0]),
            );
            if (
              confirm(
                t(
                  "导入并更新同名追踪项？",
                  "Import and update matching items?",
                ),
              )
            )
              patch({ tracker: { ...s.tracker, ...tracker } });
          }}
        >
          {t("导入", "Import")}
        </Upload>
      </Heading>
      {mode === "calendar" && (
        <div className="panel">
          <input
            aria-label="Month"
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
          />
          <div className="calendar">
            {Array.from(
              {
                length: new Date(
                  start.getFullYear(),
                  start.getMonth() + 1,
                  0,
                ).getDate(),
              },
              (_, i) => (
                <div
                  key={i}
                  style={i === 0 ? { gridColumnStart: start.getDay() + 1 } : {}}
                >
                  <b>{i + 1}</b>{" "}
                  {new Intl.DateTimeFormat(s.language === "en" ? "en" : "zh", {
                    weekday: "short",
                  }).format(new Date(start.getTime() + 86400000 * i))}
                  {items.map(({ r }) =>
                    [r.deadline, r.start].map(
                      (d, k) =>
                        d?.slice(0, 10) ===
                          month + "-" + String(i + 1).padStart(2, "0") && (
                          <button
                            className="link"
                            key={r.id + k}
                            onClick={() => open(r.id)}
                          >
                            {k ? t("开始", "Start") : l("deadline")} ·{" "}
                            {r.parent.title}
                          </button>
                        ),
                    ),
                  )}
                </div>
              ),
            )}
          </div>
        </div>
      )}
      {!items.length && (
        <div className="panel empty">
          {t(
            "在探索页点击书签，按角色保存机会。",
            "Bookmark a role in Discover to start tracking it.",
          )}
        </div>
      )}
      {items.map(({ r }) => {
        const it = s.tracker[r.id],
          update = (i: number, f: Partial<(typeof it.tasks)[number]>) =>
            save(r.id, {
              tasks: it.tasks.map((v, n) => (n === i ? { ...v, ...f } : v)),
            });
        if (mode === "tasks" && !it.tasks.length) return null;
        return (
          <div className="panel" key={r.id}>
            <div className="row">
              <button className="link" onClick={() => open(r.id)}>
                {r.parent.title} · {r.track}
              </button>
              <b>{l(r.role)}</b>
              <span className="push" />
              <Select
                label={l("status")}
                value={it.stage}
                empty={false}
                options={stages}
                on={(stage) => save(r.id, { stage })}
              />
            </div>
            <p>
              {l("deadline")} {r.deadline || "—"} · {t("活动", "Event")}{" "}
              {r.start || "—"} · {l("saved")} {it.added.slice(0, 10)} ·{" "}
              <Link href={r.url}>{t("证据", "Evidence")}</Link>
            </p>
            <div className="row">
              <Select
                label={l("projects")}
                value={it.project}
                options={s.projects.map((p) => [p.fields.id, p.fields.name])}
                on={(project) => save(r.id, { project })}
              />
              {(["notes", "outcome"] as const).map((k) => (
                <input
                  className="grow"
                  key={k}
                  aria-label={k}
                  placeholder={
                    k === "notes" ? t("笔记", "Notes") : t("结果", "Outcome")
                  }
                  value={it[k]}
                  onChange={(e) => save(r.id, { [k]: e.target.value })}
                />
              ))}
            </div>
            {it.tasks.map((v, i) => (
              <div key={i} className="row task">
                <label>
                  <input
                    type="checkbox"
                    checked={v.done}
                    onChange={(e) => update(i, { done: e.target.checked })}
                  />
                  {t("准备", "Prepare")} {l(v.key)}
                </label>
                <label className="push">
                  {t("预估小时（启发式）", "Estimated hours (heuristic)")}{" "}
                  <input
                    type="number"
                    min="0"
                    value={v.hours}
                    onChange={(e) =>
                      update(i, { hours: Math.max(0, +e.target.value) })
                    }
                  />
                </label>
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
}
export function Settings({ data }: { data: ReturnType<typeof dataset.parse> }) {
  const { s, t, l, patch, rows, ir, notify } = useApp();
  return (
    <>
      <Heading
        title={l("sources")}
        desc={t(
          "检索静态数据集，不进行实时网页搜索。",
          "Search uses a static snapshot, not the live web.",
        )}
      />
      <div className="panel">
        <h2>{t("本机数据", "Local data")}</h2>
        <p>
          {t(
            "备份包含档案、材料文字、项目与追踪记录，请妥善保存。仅导入可信 JSON。",
            "Backups include profiles, extracted text, projects and tracker. Import trusted JSON only.",
          )}
        </p>
        <div className="row">
          <button onClick={() => download(s, "opportunity-backup.json")}>
            {t("导出全部", "Export all")}
          </button>
          <Upload
            on={async (files) => {
              const v = stateSchema.parse(await json(files[0]));
              if (
                confirm(
                  t(
                    "用备份替换本机记录？",
                    "Replace local records with this backup?",
                  ),
                )
              )
                patch(v.imported ? v : { ...v, imported: undefined });
            }}
          >
            {t("恢复备份", "Restore backup")}
          </Upload>
          <Upload
            on={async (files) => {
              const v = dedupe(dataset.parse(await json(files[0])));
              if (
                v.roles.some((r) => data.roles.some((x) => r.id === x.id)) ||
                v.events.some((r) => data.events.some((x) => r.id === x.id))
              )
                throw Error();
              if (
                !s.imported ||
                confirm(
                  t(
                    "替换本机导入的机会库？",
                    "Replace local opportunity imports?",
                  ),
                )
              ) {
                patch({ imported: v });
                notify(t("已导入，状态待核实", "Imported for review"));
              }
            }}
          >
            {t("导入机会库", "Import opportunities")}
          </Upload>
          <button onClick={() => download(data, "data.json")}>
            {t("下载当前数据集", "Download dataset")}
          </button>
          <button
            onClick={() => {
              if (
                confirm(
                  t(
                    "清空本浏览器内所有档案、项目、材料、追踪与设置？",
                    "Clear all local profiles, projects, materials, tracking and settings?",
                  ),
                )
              )
                patch({ ...initial, imported: undefined });
            }}
          >
            {t("清空个人数据", "Clear personal data")}
          </button>
        </div>
      </div>
      <div className="panel">
        <h2>{t("数据源健康度", "Source health")}</h2>
        <p>
          {data.events.length} {t("个活动", "events")} · {data.roles.length}{" "}
          {t("个官方角色记录", "official tracks")} ·{" "}
          {rows.filter((r) => stale(r)).length}{" "}
          {t("条超过 30 天", "older than 30 days")} · {t("索引耗时", "Index")}{" "}
          {ir.ms.toFixed(1)} ms
        </p>
        <p>
          {t(
            "自动复核只检查已记录的证据片段。未接入的来源仅提供链接。",
            "Automatic checks verify saved passages only. Unsupported sources are links only.",
          )}
        </p>
        {[...data.sources, ...(s.imported?.sources || [])].map((v, i) => {
          const manual = i >= data.sources.length,
            r = rows.filter((x) => x.manual === manual && x.source.id === v.id);
          return (
            <details key={i}>
              <summary>
                {v.name} ·{" "}
                {manual ? t("本地导入", "Local import") : l(v.status)} ·{" "}
                {r.length}
              </summary>
              <p>
                <Link href={v.url}>{v.url}</Link>
              </p>
              <p>
                {t("最近尝试", "Attempt")} {v.attempt || "—"} ·{" "}
                {t("最近成功", "Success")}{" "}
                {[v.success, v.verified, ...r.map((row) => row.seen)]
                  .filter(Boolean)
                  .sort()
                  .at(-1) || "—"}
              </p>
              <p>
                {manual
                  ? t("用户导入", "User input")
                  : v.status === "unsupported"
                    ? t("仅链接 · 未接入", "Directory only")
                    : t(
                        "官方页面 · 人工核对",
                        "Official page · manual review",
                      )}{" "}
                ·{" "}
                {v.attempt
                  ? t("自动复核适配器", "Refresh adapter")
                  : t("无持续自动复核", "No ongoing refresh")}{" "}
                ·{" "}
                {t(
                  "仅公开信息，受站点访问限制",
                  "Public access subject to site restrictions",
                )}
              </p>
              <p>
                {t("证据可靠性", "Evidence quality")} ·{" "}
                {manual || !r.length
                  ? l("unknown")
                  : r.some((row) => row.checkError)
                    ? t("缓存，需复核", "Cached, review needed")
                    : t(
                        "有官方原文，日期需单独确认",
                        "Official passage, verify dates separately",
                      )}
              </p>
              <p>{v.errors?.join(", ")}</p>
              {r.map((x) => (
                <div key={x.id}>
                  {x.parent.title} · {l(x.role)} · {l(x.method || "manual")} ·{" "}
                  {x.verified} · {x.checkError || x.seen || l("unknown")}
                </div>
              ))}
            </details>
          );
        })}
      </div>
      <div className="panel">
        <h2>{t("评分权重", "Scoring weights")}</h2>
        <p>
          {t(
            "权重按适用项归一化。修改即时重算，无法覆盖硬性限制。",
            "Weights normalize across applicable components. Changes rerank immediately and cannot override hard constraints.",
          )}
        </p>
        {scores.map((model, i) => (
          <div key={i}>
            <h3>{l(["discover", "reverse", "value"][i])}</h3>
            <div className="form">
              {model.map((k, j) => (
                <label key={k}>
                  {l(k)}
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={s.weights[i][j]}
                    onChange={(e) => {
                      const weights = structuredClone(s.weights);
                      weights[i][j] = Math.max(
                        0,
                        Math.min(100, +e.target.value),
                      );
                      patch({ weights });
                    }}
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
        <button onClick={() => patch({ weights: defaults })}>
          {t("恢复默认", "Restore defaults")}
        </button>
      </div>
    </>
  );
}
