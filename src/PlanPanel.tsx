import { useApp } from "./shared";
import { plan } from "./preparation";
import type { Result } from "./logic";
import { list } from "./model";
import { classify } from "./nlp";
export function Preparation({ x }: { x: Result }) {
  const { s, l, t, patch, go } = useApp();
  const { r } = x;
  const user = s.profiles.find((v) => v.id === s.pid) || {};
  const project = s.projects.find((p) => p.fields.id === s.jid)?.fields;
  const settings = s.estimates || {};
  const a = plan(r, user, project, Date.now(), settings[r.id]);

  const fmt = (v?: string | null) => v || l("unknown");
  const overlap = r.tags?.filter((tag) =>
    [...classify(a.skill), ...list(project?.domains)].includes(tag),
  );
  const uncovered = r.tags?.filter((tag) => !overlap?.includes(tag)) || [];
  return (
    <section className="planning">
      <h3>
        {r.manual
          ? t("导入时间线", "Imported dates")
          : t("官方时间线", "Official timeline")}
      </h3>
      <div className="milestones">
        {[
          ["opensAt", r.opens],
          ["deadline", r.deadline],
          ...(!r.milestones?.some((m) => m.kind === "submission")
            ? [["submission", undefined]]
            : []),
          ...(!r.milestones?.some((m) => m.kind === "resultsDate")
            ? [["resultsDate", undefined]]
            : []),
          ...(r.milestones || []).map((m) => [
            m.kind,
            [m.date, m.end].filter(Boolean).join(" – "),
          ]),
          ["eventStart", r.start],
          ["eventEnd", r.end],
        ].map(([k, v], i) => (
          <div key={i}>
            <span>{l(k!)}</span> <b>{fmt(v)}</b>
          </div>
        ))}
      </div>
      <p>
        {t("最近见于来源", "Last seen")} {r.seen || r.verified} ·{" "}
        {t("公告日期", "Published")} {fmt(r.published)}
      </p>
      {r.dateChecks && Object.values(r.dateChecks).includes("review") && (
        <small>
          {t(
            "部分日期未在页面逐字匹配，请核对原文",
            "Some dates need manual verification.",
          )}
        </small>
      )}
      {r.checkError && (
        <p className="warn">
          {t(
            "自动核验失败，保留上次记录",
            "Verification failed. Cached evidence retained",
          )}{" "}
          · {r.checkError}
        </p>
      )}
      <h3>{t("准备时间够吗？", "Time to prepare")}</h3>
      <p>
        {t(
          "系统估算，仅看当前申请阶段。每周可用时间",
          "Estimate for this application stage only. Weekly hours",
        )}{" "}
        {a.weekly} h{" "}
        {s.profiles.find((v) => v.id === s.pid)?.hours
          ? t("（个人输入）", "(profile)")
          : t("（默认）", "(default)")}{" "}
        ·{" "}
        {t(
          "预留 1 小时核对提交，按整天向上取整，另加约 20% 缓冲。日期无时刻时按当天开始保守估算。",
          "Includes one hour for final checks. Round up to days, plus about 20% buffer. Date-only cutoffs use the start of that day UTC.",
        )}
      </p>
      {Number.isFinite(a.left) && (
        <p>
          {t("剩余整天", "Full days remaining")} ·{" "}
          {Math.max(0, Math.floor(a.left))}
        </p>
      )}
      <div className="metrics">
        {[a.zero, a.personal].map((v) => (
          <div key={String(v.personal)}>
            <small>
              {v.personal
                ? t("使用已确认材料", "Confirmed materials") +
                  " · " +
                  (project?.name || l("guest"))
                : t("从零开始", "From scratch")}
            </small>
            <b className={v.verdict}>
              {l(v.verdict === "upcoming" ? "soon" : v.verdict)}
            </b>
            <p>
              {v.days != null
                ? v.total +
                  " h · " +
                  v.days +
                  t(" 天 + 缓冲 ", " days + buffer ") +
                  v.buffer +
                  t(" 天", " days")
                : l("unknown")}
              <br />
              {t("建议最迟开始", "Start by")} {fmt(v.latest)}
            </p>
            {t("待准备", "To prepare")} ·{" "}
            {v.items.map(l).join(" / ") ||
              (a.tasks.length
                ? t("核对并提交", "Review and submit")
                : l("unknown"))}
          </div>
        ))}
      </div>
      {a.tasks.length > 0 && (
        <details>
          <summary>
            {t(
              "任务工时 · 可按实际能力调整",
              "Task hours · adjust for your skills",
            )}
          </summary>
          <div className="form">
            {a.tasks.map((k) => (
              <label key={k}>
                {l(k)} · h{" "}
                {settings[r.id]?.[k]?.trim()
                  ? t("（个人输入）", "(custom)")
                  : t("（估算）", "(estimate)")}
                <input
                  min="0"
                  max="10000"
                  type="number"
                  placeholder={String(a.hours(k) ?? l("unknown"))}
                  value={settings[r.id]?.[k] ?? ""}
                  onChange={(e) =>
                    patch({
                      estimates: {
                        ...settings,
                        [r.id]: { ...settings[r.id], [k]: e.target.value },
                      },
                    })
                  }
                />
              </label>
            ))}
          </div>
        </details>
      )}
      <p>
        {t("技能或项目领域交集", "Skill or project overlap")} ·{" "}
        {overlap?.map(l).join(" / ") || l("unknown")}
        <br />
        {t(
          "请在项目中只勾选已核实、可用于本次申请的材料。复用仍须满足官方规则。",
          "Confirm usable assets in Projects. Check reuse terms separately.",
        )}
      </p>
      <p>
        {t(
          "建议自查的能力方向（未在资料中匹配，不代表缺乏）",
          "Skills to review (unmatched, not necessarily missing)",
        )}{" "}
        · {uncovered.map(l).join(" / ") || "—"}
      </p>
      <button onClick={() => go("projects")}>
        {t("核对项目材料", "Review assets")}
      </button>
    </section>
  );
}
