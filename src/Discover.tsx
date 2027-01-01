import React, { useState } from "react";
import {
  Search,
  SlidersHorizontal,
  Bookmark,
  ArrowRight,
  MapPin,
  CalendarDays,
  UserRound,
  Layers,
  Check,
  GitCompareArrows,
  Globe2,
  Orbit,
  Presentation,
  CodeXml,
  GraduationCap,
  Apple,
  Boxes,
  Terminal,
  Mic,
  Rocket,
  Compass,
  ChevronRight,
} from "lucide-react";
import { useApp, Select, Multi, Heading, Modal, flip } from "./shared";
import {
  categories,
  roles,
  statuses,
  list,
  type Fields,
  type Entry,
} from "./model";
import { filter, cutoff, stale, type Result } from "./logic";
import { domainKeys } from "./nlp";
function Sky() {
  return (
    <svg className="sky" aria-hidden="true" viewBox="0 0 480 220" fill="none">
      <defs>
        <radialGradient id="orb" cx=".32" cy=".32" r=".7">
          <stop stopColor="#eefaff" />
          <stop offset=".6" stopColor="#9dc6ff" />
          <stop offset="1" stopColor="#5782ff" />
        </radialGradient>
        <linearGradient id="needle">
          <stop stopColor="#799fff" />
          <stop offset="1" stopColor="#214ee6" />
        </linearGradient>
      </defs>
      <g transform="translate(289 136) rotate(-21)">
        <circle r="126" fill="url(#orb)" opacity=".9" />
        <g stroke="white" strokeWidth=".95" opacity=".69">
          {[18, 38, 58, 77, 94, 109, 120].map((x) => (
            <ellipse key={x} rx={x} ry="126" />
          ))}
          {[-110, -91, -70, -47, -24, 0, 24, 47, 70, 91, 110].map((y) => (
            <ellipse
              key={y}
              cy={y}
              rx={Math.sqrt(126 ** 2 - y * y)}
              ry={16 * (1 - (y * y) / 15900)}
            />
          ))}
        </g>
        <ellipse
          rx="195"
          ry="48"
          stroke="#7299fa"
          strokeDasharray="4 5"
          transform="rotate(52)"
        />
        <ellipse rx="209" ry="49" stroke="#fff" strokeWidth="2.5" />
        <path
          d="M-208 5C-194 64 157 67 205 10"
          stroke="#497aff"
          strokeWidth="1.6"
        />
        {[
          [195, 18],
          [-160, 32],
          [86, -153],
          [-120, -85],
        ].map(([x, y]) => (
          <circle
            key={x}
            cx={x}
            cy={y}
            r="6"
            stroke="#fff"
            strokeWidth="3"
            fill="#386aff"
          />
        ))}
      </g>
      <g transform="translate(270 106) rotate(42)">
        <path
          d="M0 -76L-42 48L0 24L42 48Z"
          fill="white"
          stroke="white"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <path d="M0 -76L-42 48L0 24Z" fill="#82a6ff" />
        <path d="M0 -76L42 48L0 24Z" fill="url(#needle)" />
      </g>
      {[
        [133, 58],
        [389, 46],
        [89, 138],
        [430, 151],
      ].map(([x, y]) => (
        <path
          key={x}
          transform={"translate(" + x + " " + y + ")"}
          d="M-8 0Q0 0 0 -10Q0 0 8 0Q0 0 0 10Q0 0 -8 0"
          fill="#416efe"
        />
      ))}
    </svg>
  );
}
const icons: Record<string, typeof Orbit> = {
  fosdem: CodeXml,
  chi: GraduationCap,
  apple: Apple,
  sessionize: Mic,
  hkstp: Rocket,
  opensearch: Orbit,
  mlh: Terminal,
  cyber: Boxes,
};
export function Mark({ r }: { r: Entry }) {
  const Logo = icons[r.parent.source] || Presentation;
  return (
    <span className={"mark " + r.parent.source}>
      {r.parent.source === "if" ? "iF" : <Logo size={24} />}
    </span>
  );
}
export function Range({ x }: { x: Result["value"] }) {
  return (
    <strong title={x.coverage + "%"}>
      {x.coverage ? (x.low === x.high ? x.low : x.low + "–" + x.high) : "—"}
    </strong>
  );
}
export function Actions({ x }: { x: Result }) {
  const { s, t, save, compare, toggle, notify, patch } = useApp(),
    id = x.r.id;
  return (
    <div className="row">
      <button
        className="icon"
        title={t("对比", "Compare")}
        aria-pressed={compare.includes(id)}
        onClick={() => toggle(id)}
      >
        <GitCompareArrows />
      </button>
      <button
        className="icon"
        title={
          s.tracker[id]
            ? t("取消收藏", "Remove bookmark")
            : t("收藏", "Bookmark")
        }
        aria-pressed={!!s.tracker[id]}
        onClick={() => {
          if (!s.tracker[id]) {
            save(id);
            notify(t("已加入机会追踪", "Saved to tracker"));
          } else if (
            confirm(
              t(
                "从追踪中移除此角色及其任务和笔记？",
                "Remove this role, its tasks and notes from the tracker?",
              ),
            )
          ) {
            const tracker = { ...s.tracker };
            delete tracker[id];
            patch({ tracker });
          }
        }}
      >
        <Bookmark fill={s.tracker[id] ? "currentColor" : "none"} />
      </button>
    </div>
  );
}
function Card({ x, prep }: { x: Result; prep: string }) {
  const { t, l, open } = useApp(),
    { r } = x;
  return (
    <section className="card">
      <div className="row">
        <Mark r={r} />
        <div className="grow">
          <small>{r.parent.organizer}</small>
          <div className={"badge " + x.app}>{l(x.app)}</div>
        </div>
        <Actions x={x} />
      </div>
      <button className="title" onClick={() => open(r.id)}>
        <b>{r.parent.title}</b>
        <span>{r.track}</span>
      </button>
      <div className="tags">
        <em>{l(r.role)}</em>
        {r.tags?.slice(0, 2).map((tag) => (
          <span key={tag}>{l(tag)}</span>
        ))}
      </div>
      <div className="facts">
        {prep !== "unknown" && (
          <b className={prep}>
            {t("准备", "Prep")} · {l(prep === "upcoming" ? "soon" : prep)}
          </b>
        )}
        <span>
          {r.mode === "online" ? <Globe2 /> : <MapPin />}
          {r.parent.venue?.split(" · ").at(-1) || l(r.parent.region)} ·{" "}
          {l(r.mode!)}
          {r.fee === 0 ? " · " + l("free") : ""}
        </span>
        <span>
          <CalendarDays />
          {r.walkin
            ? t("无需报名", "Walk-in")
            : r.deadline
              ? l("deadline") + " " + r.deadline.slice(0, 10)
              : r.start
                ? t("活动日期 ", "Event ") + r.start
                : l("deadline") + " · " + l("unknown")}
        </span>
        <span>
          <UserRound />
          {l("formal")} · {l(x.formal)}
          {r.manual
            ? " · " + t("手动导入", "Imported")
            : stale(r)
              ? " · " + t("已过期缓存", "Stale")
              : ""}
        </span>
      </div>
      <footer>
        <span>
          {l("relevance")}{" "}
          {x.relevance.coverage ? (
            <Range x={x.relevance} />
          ) : (
            t("待评估", "Unrated")
          )}
        </span>
        <span>
          {l("value")} <Range x={x.value} />
        </span>
        <button
          className="icon push"
          aria-label={t("详情", "Details") + " " + r.track}
          onClick={() => open(r.id)}
        >
          <ChevronRight />
        </button>
      </footer>
    </section>
  );
}
function Filters({ close, count }: { close: () => void; count: number }) {
  const { s, t, l, rows, patch, results } = useApp(),
    f = s.filters;
  const set = (k: string, v: string) => patch({ filters: { ...f, [k]: v } });
  const options: Record<string, readonly string[]> = {
    categories,
    roles,
    regions: [
      ...new Set([
        ...rows.map((x) => x.parent.region),
        "sz",
        "gba",
        "cn",
        "apac",
      ]),
    ],
    domains: [
      ...new Set([...domainKeys, ...rows.flatMap((r) => r.tags || [])]),
    ],
    mode: ["online", "offline", "hybrid", "unknown"],
    status: statuses,
    formal: ["eligible", "conditional", "unknown", "ineligible"],
  };
  const profile = s.profiles.find((a) => a.id === s.pid);
  return (
    <Modal title={t("组合筛选", "Filters")} close={close}>
      <p>
        {t(
          "同组任选，跨组同时满足。金额按记录原币种筛选，缺少数值不匹配。",
          "OR within groups, AND across groups. Original currencies. Missing amounts fail limits.",
        )}
      </p>
      <div className="row">
        <button onClick={() => patch({ filters: {} })}>
          {t("清空筛选", "Reset")}
        </button>
        <button
          onClick={() =>
            patch({
              filters: {
                roles: profile?.roles || "",
                domains: profile?.domains || "",
                mode: profile?.formats || "",
              },
            })
          }
        >
          {t("使用档案偏好", "Use profile")}
        </button>
        <button
          onClick={() =>
            patch({
              presets: {
                ...s.presets,
                ["P" + (Object.keys(s.presets).length + 1)]: f,
              },
            })
          }
        >
          {t("保存预设", "Save preset")}
        </button>
        {Object.keys(s.presets).map((k) => (
          <button key={k} onClick={() => patch({ filters: s.presets[k] })}>
            {k}
          </button>
        ))}
      </div>
      {Object.entries(options).map(([k, v]) => (
        <div key={k}>
          <h3>{l(k)}</h3>
          <Multi options={v} value={f[k]} on={(v) => set(k, v)} />
        </div>
      ))}
      <div className="form">
        {Object.entries({
          days: ["7", "30", "90", "180", "365"],
          difficulty: ["beginner", "intermediate", "advanced"],
          reuse: ["yes", "no"],
          excluded: ["excluded", "only"],
        }).map(([k, v]) => (
          <label key={k}>
            {l(k)}
            <Select
              value={f[k]}
              options={v}
              label={l(k)}
              on={(v) => set(k, v)}
            />
          </label>
        ))}
        {["from", "to", "fee", "total", "hours", "career"].map((k) => (
          <label key={k}>
            {k === "career" ? t("最低匹配下限", "Min. relevance") : l(k)}
            <input
              type={["from", "to"].includes(k) ? "date" : "number"}
              min="0"
              value={f[k] || ""}
              onChange={(e) => set(k, e.target.value)}
            />
          </label>
        ))}
      </div>
      <div className="chips">
        {[
          "free",
          "public",
          "remote",
          "onsite",
          "individual",
          "team",
          "student",
          "hardware",
          "software",
          "compatible",
          "ai",
          "verified",
        ].map((k) => (
          <button
            key={k}
            aria-pressed={!!f[k]}
            onClick={() => set(k, f[k] ? "" : "1")}
          >
            {f[k] && <Check />}
            {l(
              k === "ai"
                ? "aiAllowed"
                : k === "public"
                  ? "open"
                  : k === "team"
                    ? "teamRequired"
                    : k === "student"
                      ? "studentRule"
                      : k === "hardware"
                        ? "hardwareFit"
                        : k === "software"
                          ? "softwareFit"
                          : k,
            )}
          </button>
        ))}
      </div>
      <footer className="sticky">
        <button className="primary" onClick={close}>
          {t("查看结果", "Show results")} ({count})
        </button>
      </footer>
    </Modal>
  );
}
import { plan, section } from "./preparation";
export function Discover() {
  const { s, t, l, go, patch, results, reverse } = useApp(),
    [show, setShow] = useState(false),
    f = s.filters;
  const p = s.projects.find((p) => p.fields.id === s.jid);
  const set = (k: string, v: string) => patch({ filters: { ...f, [k]: v } });
  const [focus, setFocus] = useState("");
  const profile = s.profiles.find((y) => y.id === s.pid) || {};
  const forecast = (x: Result) => {
    const a = plan(x.r, profile, p?.fields, Date.now(), s.estimates[x.r.id]);
    return (reverse ? a.personal : a.zero).verdict;
  };
  const visible = results.filter(
    (x) => filter(x, f) && section(x.r, x.app, focus, forecast(x), Date.now()),
  );
  visible.sort((a, b) =>
    f.sort === "deadline"
      ? cutoff(a.r.deadline) - cutoff(b.r.deadline)
      : f.sort === "value"
        ? b.value.low - a.value.low
        : b.match - a.match || b.rank - a.rank || b.bm - a.bm,
  );
  if (focus === "newest")
    visible.sort(
      (a, b) =>
        Date.parse(b.r.discovered || b.r.verified) -
        Date.parse(a.r.discovered || a.r.verified),
    );
  if (focus === "closing")
    visible.sort((a, b) => cutoff(a.r.deadline) - cutoff(b.r.deadline));
  if (!focus && !f.q && !f.sort && !s.pid && !reverse) {
    const seen = new Set<string>();
    const front = visible.filter((x) => {
      if (seen.has(x.r.event)) return false;
      seen.add(x.r.event);
      return true;
    });
    visible.splice(
      0,
      visible.length,
      ...front,
      ...visible.filter((x) => !front.includes(x)),
    );
  }
  const count = Object.entries(f).filter(
    ([k, v]) => v && !["sort", "q"].includes(k),
  ).length;
  return (
    <>
      {reverse ? (
        <>
          <Heading
            title={l("reverse")}
            desc={t(
              "用项目关键词、技术栈和参与角色检索，逐项核对提交条件。",
              "Match topics, technology and roles, then check submission rules.",
            )}
          >
            <button className="primary" onClick={() => go("projects")}>
              {p ? t("编辑项目", "Edit project") : t("新建项目", "New project")}
              <ArrowRight />
            </button>
          </Heading>
          <div className="panel">
            <Select
              label={t("选择项目", "Select project")}
              options={s.projects.map((x) => [x.fields.id, x.fields.name])}
              value={s.jid}
              on={(jid) => patch({ jid })}
            />
            {p ? (
              <>
                <p>
                  {[
                    p.fields.summary,
                    p.fields.keywords,
                    ...list(p.fields.domains).map(l),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <Multi
                  value={f.roles}
                  options={roles}
                  on={(v) => set("roles", v)}
                />
              </>
            ) : (
              <p>
                {t(
                  "请先选择项目或导入材料。",
                  "Select a project or import materials first.",
                )}
              </p>
            )}
          </div>
        </>
      ) : (
        <section className="hero">
          <Sky />
          <div>
            <small>
              <Compass /> DISCOVER · MATCH · PARTICIPATE · GROW
            </small>
            <h1>{t("发现你的下一次机会", "Find your next opportunity")}</h1>
            <p>
              {t(
                "从全球竞赛、学术会议到创业计划，找到适合你和项目的参与方式。",
                "Explore competitions, conferences and startup programs worldwide.",
              )}
            </p>
            <div className="row">
              <button
                className="primary"
                onClick={() => {
                  if (!s.pid) go("profile");
                  else {
                    setFocus("");
                    patch({ filters: {} });
                    document.getElementById("search")?.focus();
                  }
                }}
              >
                <UserRound />
                {t("为我匹配机会", "Find opportunities for me")}
              </button>
              <button onClick={() => go("reverse")}>
                <Layers />
                {t("为项目匹配机会", "Match my project")}
                <ArrowRight />
              </button>
            </div>
          </div>
        </section>
      )}
      {(!reverse || p) && (
        <>
          <div className="chips focusbar">
            {[
              "",
              "newest",
              "open",
              "closing",
              "comfortable",
              "tight",
              "late",
              "soon",
            ].map((k) => (
              <button
                key={k}
                aria-pressed={focus === k}
                onClick={() => setFocus(k)}
              >
                {l(k || "recommended")}
              </button>
            ))}
          </div>
          <small>
            {reverse
              ? t("按已确认材料估算", "With confirmed assets")
              : t("从零开始估算", "Starting from scratch")}{" "}
            ·{" "}
            {t(
              "近期 14 天内发现，临近截止为 7 天内。",
              "New within 14 days. Closing within 7 days.",
            )}
          </small>
          <div className="tools">
            <label className="search">
              <Search />
              <input
                id="search"
                placeholder={t(
                  "搜索机会、主办方、领域或关键词…",
                  "Search opportunities, organizers, domains…",
                )}
                aria-label={t("搜索", "Search")}
                value={f.q || ""}
                onChange={(e) => set("q", e.target.value)}
              />
            </label>
            <button onClick={() => setShow(true)}>
              <SlidersHorizontal />
              {t("筛选", "Filters")}
              {!!count && " · " + count}
            </button>
            <Select
              label={t("推荐排序", "Recommended")}
              value={f.sort}
              options={["deadline", "value"]}
              on={(v) => set("sort", v)}
            />
          </div>
          <nav className="tabs categories">
            {["all", ...categories].map((k) => (
              <button
                key={k}
                aria-pressed={
                  k === "all" ? !f.categories : list(f.categories).includes(k)
                }
                onClick={() =>
                  set("categories", k === "all" ? "" : flip(f.categories, k))
                }
              >
                {l(k)}
              </button>
            ))}
          </nav>
          <div className="row meta">
            <h2>
              {t("探索结果", "Opportunities")} <small>{visible.length}</small>
            </h2>
            <span>
              {new Set(visible.map((x) => x.r.event)).size}{" "}
              {t("个活动", "events")} · {t("按角色展示", "by role")}
            </span>
            {!!(count || f.q) && (
              <button
                className="link"
                onClick={() => {
                  setFocus("");
                  patch({ filters: {} });
                }}
              >
                {t("重置", "Reset")}
              </button>
            )}
            <label className="push">
              <input
                type="checkbox"
                checked={!!f.excluded}
                onChange={(e) =>
                  set("excluded", e.target.checked ? "excluded" : "")
                }
              />
              {l("excluded")}
            </label>
          </div>
          <div className="grid">
            {visible.map((x) => (
              <Card x={x} prep={forecast(x)} key={x.r.id} />
            ))}
          </div>
          {!visible.length && (
            <div className="empty panel">
              {t(
                "没有符合条件的记录，可放宽筛选或查看排除项。",
                "No results. Try broader filters or show excluded roles.",
              )}
            </div>
          )}
          {show && (
            <Filters count={visible.length} close={() => setShow(false)} />
          )}
        </>
      )}
    </>
  );
}
