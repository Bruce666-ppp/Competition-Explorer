import { useState } from "react";
import { Modal, useApp, Link, Select, download } from "./shared";
import { Actions, Range } from "./Discover";
import { scores } from "./labels";
import { eventState, stale, usesProject, type Result } from "./logic";
import { type Fields, type Predicate, axes } from "./model";

export function Matrix({ rows }: { rows: Result[] }) {
  const { t, l, open } = useApp();
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {[
              l("role"),
              l("status"),
              l("deadline"),
              l("formal"),
              l("practical"),
              l("project"),
            ].map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ r, app, formal, practical, compatibility }) => (
            <tr key={r.id}>
              <td>
                <button className="link" onClick={() => open(r.id)}>
                  {l(r.role)} · {r.track}
                </button>
              </td>
              <td>{l(app)}</td>
              <td>
                {r.deadline ||
                  (r.walkin ? t("无需报名", "Walk-in") : l("unknown"))}
              </td>
              <td>{l(formal)}</td>
              <td>{l(practical)}</td>
              <td>{usesProject(r) ? l(compatibility) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Detail({ x, close }: { x: Result; close: () => void }) {
  const { s, l, t, go, results, save, notify, patch, reverse } = useApp(),
    { r, app } = x,
    e = r.parent;
  const related = results.filter((y) => y.r.event === r.event),
    [task, setTask] = useState("");
  const add = (key: string) => {
    const tasks = s.tracker[r.id]?.tasks || [];
    if (key.trim() && !tasks.some((z) => z.key === key)) {
      save(r.id, { tasks: [...tasks, { key, done: false, hours: 1 }] });
      notify(t("已加入追踪任务", "Added to tracker"));
      setTask("");
    }
  };
  const dash = t("不适用", "N/A"),
    unknown = l("unknown");
  function requirement(p: Predicate, a: Fields): string {
    if (p.not) return t("非 ", "NOT ") + requirement(p.not, a);
    if (p.any || p.all)
      return (
        "(" +
        (p.any || p.all)!
          .map((q) => requirement(q, a))
          .join(p.any ? t(" 或 ", " OR ") : t(" 且 ", " AND ")) +
        ")"
      );
    const op = { eq: "=", gte: "≥", lte: "≤", in: "∈", between: "↔" }[
      p.op || "eq"
    ];
    return p.key === "public"
      ? l("public")
      : l(p.key!) +
          " " +
          op +
          " " +
          l(String(p.value)) +
          " · " +
          t("当前 ", "Current ") +
          l(a[p.key!] || "unknown");
  }
  const facts: Record<string, string> = {
    status: e.state === "cancelled" ? l("cancelled") : l(app),
    mode: l(r.mode!),
    deadline: r.walkin ? t("无需报名", "Walk-in") : r.deadline || unknown,
    fee:
      r.fee === 0
        ? l("free")
        : r.fee != null
          ? r.fee + " " + r.currency
          : unknown,
    regions: e.venue || l(e.region),
    dates: [r.start, r.end].filter(Boolean).join(" – ") || unknown,
    reuse: usesProject(r) ? l(r.reuse || "unknown") : dash,
    aiAllowed: usesProject(r) ? l(r.ai || "unknown") : dash,
  };
  return (
    <Modal title={e.title} close={close}>
      <div className="row">
        <b>
          {l(r.role)} · {r.track}
        </b>
        <div className="push">
          <Actions x={x} />
        </div>
      </div>
      <p>
        {e.organizer} · {l(eventState(r))} · {l(e.zone)}
        {r.opens ? " · " + t("开始申请 ", "Opens ") + r.opens : ""}
      </p>
      <div className="metrics">
        {Object.entries(facts).map(([k, v]) => (
          <div key={k}>
            <small>
              {k === "dates"
                ? t("活动日期", "Event dates")
                : k === "aiAllowed"
                  ? t("AI 辅助政策", "AI policy")
                  : l(k)}
            </small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <div className="row">
        <Link href={e.url}>{t("活动官网", "Official site")}</Link>
        <Link href={r.url}>{t("规则原文", "Official rules")}</Link>
        <Link href={r.apply}>
          {t("申请入口与说明", "Application & instructions")}
        </Link>
      </div>
      <h3>{t("我能参加吗？", "Can I participate?")}</h3>
      {x.unrelated && (
        <p className="warn">
          {t(
            "未找到对应的项目主题或领域。",
            "No project topic or domain matched.",
          )}
        </p>
      )}
      {x.blocked && (
        <p className="warn">
          {t(
            "已排除，请核对角色状态与下方限制。",
            "Excluded. Check the role status and constraints below.",
          )}
        </p>
      )}
      <div className="row">
        {axes.map((k) => (
          <span
            key={k}
            className={"pill " + (k === "project" ? x.compatibility : x[k])}
          >
            {l(k)} ·{" "}
            {k === "project"
              ? usesProject(r) && reverse
                ? l(x.compatibility)
                : dash
              : l(x[k])}
          </span>
        ))}
      </div>
      {r.reuse === "yes" && (
        <p className="warn">
          {t(
            "已有项目可有条件复用，请核实新颖性与发表记录。",
            "Reuse is conditional. Check novelty and publication history.",
          )}
        </p>
      )}
      <p>
        {t(
          "待核实表示规则或个人信息不足。借用设备、补齐材料等条件满足后需重新判断。",
          "Unknown means evidence or attributes are missing. Recheck conditional requirements after arranging access or materials.",
        )}
      </p>
      {r.review && (
        <p className="warn">
          {t(
            "规则复杂或页面状态待复核，请以官方系统为准。",
            "Complex rules or uncertain status. Confirm with the organizer.",
          )}
        </p>
      )}
      {x.trace.map(({ p, result, a }, i) => (
        <div className="evidence" key={i}>
          <b>
            {l(p.axis)} · {l(result)} {p.stage && " · " + l(p.stage)}
          </b>
          <p>{requirement(p, a)}</p>
          {result !== "eligible" && (
            <small>
              {result === "conditional"
                ? t(
                    "准备缺项后更新记录",
                    "Arrange missing items and update your record",
                  )
                : result === "unknown"
                  ? t(
                      "查阅原文并补充资料",
                      "Review source and fill missing fields",
                    )
                  : t(
                      "当前条件不满足，请核对限制",
                      "Requirement unmet. Check the restriction.",
                    )}
            </small>
          )}
          <blockquote>
            {p.quote || (p.key === "assetsReady" ? r.note : null) || r.quote}
          </blockquote>
          <Link href={p.url || r.url}>{t("证据", "Evidence")}</Link> ·{" "}
          {r.verified}
        </div>
      ))}
      <div className="row">
        <button onClick={() => go("profile")}>{l("profile")}</button>
        {reverse ? (
          <Select
            label={l("projects")}
            value={s.jid}
            options={s.projects.map((y) => [y.fields.id, y.fields.name])}
            on={(jid) => patch({ jid })}
          />
        ) : (
          <button onClick={() => go("reverse")}>{l("reverse")}</button>
        )}
      </div>
      {related.length > 1 && (
        <>
          <h3>{t("同一活动的参与角色", "Roles at this event")}</h3>
          <Matrix rows={related} />
        </>
      )}
      <h3>{t("准备清单", "Preparation gaps")}</h3>
      {!r.materials?.length ? (
        <p>
          {t(
            "暂无已核验的材料清单，请查看原文。",
            "No verified checklist. Check the official source.",
          )}
        </p>
      ) : (
        r.materials.map((k) => (
          <div className="row task" key={k}>
            <div className="grow">
              {l(k)}
              {x.gaps.includes(k) && (
                <p>
                  {(
                    {
                      abstract: t(
                        "概括问题、方法和听众收获，核对字数。",
                        "Describe the problem, method and takeaways. Check length.",
                      ),
                      video: t(
                        "录制核心交互，核对时长及字幕。",
                        "Record the interaction and check duration and captions.",
                      ),
                      paper: t(
                        "整理方法、结果与引用，核对模板。",
                        "Check methods, results and citations against the template.",
                      ),
                      floor: t(
                        "列明空间、电源、网络及演示设备。",
                        "List space, power, network and device needs.",
                      ),
                      enrollment: t(
                        "从学校取得有效证明，核对日期。",
                        "Obtain a current school document and check its dates.",
                      ),
                      images: t(
                        "按主办方要求准备横版与竖版作品图。",
                        "Prepare landscape and portrait images to specification.",
                      ),
                    } as Record<string, string>
                  )[k] ||
                    t(
                      "核对原文的格式和提交要求。",
                      "Check format and submission requirements.",
                    )}
                </p>
              )}
            </div>
            <span className="push">
              {x.gaps.includes(k)
                ? t("未记录", "Missing")
                : t("已有", "Available")}
            </span>
            {x.gaps.includes(k) && (
              <button
                disabled={s.tracker[r.id]?.tasks.some((y) => y.key === k)}
                onClick={() => add(k)}
              >
                {t("添加准备任务", "Add preparation task")}
              </button>
            )}
          </div>
        ))
      )}
      <div className="row">
        <input
          placeholder={t("自定义任务", "Custom task")}
          value={task}
          maxLength={240}
          onChange={(e) => setTask(e.target.value)}
        />
        <button onClick={() => add(task)}>＋ {t("添加", "Add")}</button>
      </div>
      <h3>{t("来源与证据", "Sources and evidence")}</h3>
      {r.method === "feed" && (
        <p>
          <Link href={r.source.url}>{r.source.name}</Link>
          {" · "}
          {t(
            "未列明的费用、资格或设备限制请向主办方确认。",
            "Check unspecified fees, eligibility and equipment restrictions with the organizer.",
          )}
        </p>
      )}
      {r.target && (
        <p>
          {t("面向人群", "Audience")} · {r.target}
        </p>
      )}
      {r.requirements && <p>{r.requirements}</p>}
      {app === "unknown" && (
        <p className="warn">
          {stale(r)
            ? t(
                "超过 30 天未成功复核，保留上次信息。",
                "Last verified over 30 days ago. Showing cached information.",
              )
            : r.source.status === "failed"
              ? t(
                  "来源暂时无法访问，未能确认本期报名情况。",
                  "Source unavailable. Current registration could not be verified.",
                )
              : r.deadline?.length === 10 || r.opens?.length === 10
                ? t(
                    "仅有日期，未确认具体开放或截止时刻。",
                    "Only a calendar date is available. The exact cutoff is unverified.",
                  )
                : t(
                    "当前证据未明确本角色的报名窗口或剩余名额。",
                    "The listing does not confirm this role’s registration window or availability.",
                  )}
        </p>
      )}
      <blockquote>{r.quote}</blockquote>
      {r.note && <blockquote>{r.note}</blockquote>}
      <Link href={r.ref || r.url}>{t("支持原文", "Source passage")}</Link>
      <p>
        {r.manual ? t("本地导入", "Local import") : l(r.method || "manual")} ·{" "}
        {r.verified} {stale(r) && t("缓存已过期", "Stale")}
      </p>
      <div className="row">
        <b>
          {l("relevance")} <Range x={x.relevance} />
        </b>
        <b>
          {l("value")} <Range x={x.value} />
        </b>
      </div>
      <details>
        <summary>{t("算法与分数明细", "Algorithm & score details")}</summary>
        <p>
          {t(
            "分数是启发式区间，不是录取概率。缺失项按 0 至满分显示上下界，不适用项不计权重。覆盖率为有值的权重占比。",
            "Heuristic ranges, not acceptance odds. Unknowns span zero to full credit. N/A weights are removed. Coverage is the share of known weights.",
          )}
        </p>
        <p>
          BM25 {x.bm.toFixed(3)} · TF-IDF {x.cos.toFixed(3)} · {l("domains")}{" "}
          {x.tax?.toFixed(2) ?? unknown} · {l("role")} {x.fit ?? unknown}
        </p>
        {x.models.map((m, i) => (
          <div className="evidence" key={i}>
            <b>
              {l(["discover", "reverse", "value"][i])} <Range x={m} /> ·{" "}
              {t("覆盖率", "Coverage")} {m.coverage}%
            </b>
            <p>
              {m.parts
                .map(
                  (v, j) =>
                    l(scores[i][j]) +
                    " × " +
                    s.weights[i][j] +
                    " → " +
                    (v === null
                      ? unknown
                      : v === "na"
                        ? dash
                        : Math.round(v * 100)),
                )
                .join(" / ")}
            </p>
          </div>
        ))}
        <button onClick={() => go("sources")}>
          {t("调整权重", "Adjust weights")}
        </button>
      </details>
      <div className="row">
        <button
          onClick={() => {
            save(r.id, {
              notes:
                (s.tracker[r.id]?.notes || "") +
                "\n" +
                t("信息有误，待复核 ", "Review incorrect information ") +
                r.url,
            });
            notify(t("已在本地标记，未发送", "Flagged locally. Nothing sent."));
          }}
        >
          {t("标记信息错误", "Flag an issue")}
        </button>
        <button
          onClick={() =>
            download(
              [
                e.title,
                r.track,
                ...Object.entries(facts).map(([k, v]) => l(k) + " " + v),
                ...x.trace.map(
                  (a) => requirement(a.p, a.a) + " " + l(a.result),
                ),
                ...x.gaps.map(l),
                r.url,
                r.quote,
                r.verified,
              ].join("\n"),
              "review.txt",
            )
          }
        >
          {t("导出评估", "Export review")}
        </button>
      </div>
    </Modal>
  );
}
