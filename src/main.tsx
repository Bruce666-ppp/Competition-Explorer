import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { restore, persist, type Session } from "./storage";
import {
  Compass,
  ScanSearch,
  Layers,
  FolderOpen,
  UserRound,
  Bookmark,
  Settings2,
  Languages,
  Database,
  ArrowUpRight,
  ShieldCheck,
  X,
  Menu,
  GitCompareArrows,
} from "lucide-react";
import {
  dataset,
  entries,
  type Dataset,
  type State,
  type Fields,
} from "./model";
import { labels } from "./labels";
import { dedupe } from "./dedup";
import { index } from "./nlp";
import { rank } from "./logic";
import { AppContext, Select, Modal, type Context } from "./shared";
import { Discover } from "./Discover";
import { Detail, Matrix } from "./Details";
import { Workspace } from "./Workspace";
import { Settings, Tracker } from "./Manage";
import "./style.css";

const nav = {
  discover: ScanSearch,
  reverse: Layers,
  projects: FolderOpen,
  profile: UserRound,
  tracker: Bookmark,
  sources: Settings2,
};
function App({ data, stored, db, problem }: { data: Dataset } & Session) {
  const [issue, setIssue] = useState<Session["problem"] | "write">(problem);
  const [s, update] = useState(stored),
    [view, viewTo] = useState("discover"),
    [id, open] = useState(""),
    [compare, compareTo] = useState<string[]>([]),
    [show, showCompare] = useState(false),
    [menu, toggleMenu] = useState(false),
    [msg, notify] = useState(""),
    [now, setNow] = useState(Date.now);
  const { l, t } = labels(s.language),
    reverse = view === "reverse",
    user = s.profiles.find((x) => x.id === s.pid),
    project = s.projects.find((x) => x.fields.id === s.jid);
  const rows = useMemo(
    () => [...entries(data), ...(s.imported ? entries(s.imported, true) : [])],
    [data, s.imported],
  );
  const ir = useMemo(() => index(rows), [rows]);
  const results = useMemo(
    () =>
      rank(
        rows,
        ir,
        user || {},
        reverse && project ? project.fields : undefined,
        s.weights,
        s.filters.q,
        now,
      ),
    [rows, ir, user, project, reverse, s.weights, s.filters.q, now],
  );
  const item = results.find((x) => x.r.id === id);
  function patch(next: Partial<State>) {
    update((old) => ({ ...old, ...next }));
  }
  function go(v: string) {
    notify("");
    viewTo(v);
    open("");
    toggleMenu(false);
    showCompare(false);
    window.scrollTo(0, 0);
  }
  const save: Context["save"] = (id, next) =>
    patch({
      tracker: {
        ...s.tracker,
        [id]: {
          ...(s.tracker[id] || {
            added: new Date().toISOString(),
            stage: "saved",
            notes: "",
            outcome: "",
            tasks: [],
            project: reverse ? s.jid : "",
          }),
          ...next,
        },
      },
    });
  useEffect(() => {
    document.documentElement.lang =
      s.language === "tw" ? "zh-Hant" : s.language === "zh" ? "zh-Hans" : "en";
    if (db && !issue && s !== stored)
      persist(db, s).catch(() => setIssue("write"));
  }, [s, issue, db, stored]);
  useEffect(() => {
    const n = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(n);
  }, []);
  useEffect(() => {
    const n = setTimeout(() => notify(""), 5200);
    return () => clearTimeout(n);
  }, [msg]);
  const toggle = (id: string) =>
    compareTo(
      compare.includes(id) ? compare.filter((x) => x !== id) : [...compare, id],
    );
  const refresh = new Date(
    Math.max(...data.roles.map((r) => Date.parse(r.verified))),
  ).toISOString();
  return (
    <AppContext.Provider
      value={{
        s,
        l,
        t,
        go,
        open,
        patch,
        rows,
        ir,
        results,
        save,
        compare,
        toggle,
        notify,
        reverse,
      }}
    >
      <aside className={menu ? "shown" : ""}>
        <div className="brand">
          <span>
            <Compass size={29} />
          </span>
          Opportunity
          <br />
          Explorer
          <button className="mobile" onClick={() => toggleMenu(false)}>
            <X />
          </button>
        </div>
        <nav>
          {Object.entries(nav).map(([name, Icon]) => (
            <button
              key={name}
              onClick={() => go(name)}
              aria-current={view === name ? "page" : undefined}
            >
              <Icon />
              {l(name)}
              {name === "tracker" && (
                <small className="push">{Object.keys(s.tracker).length}</small>
              )}
            </button>
          ))}
        </nav>
        <div className="bottom">
          <div>
            <ShieldCheck />
            {issue
              ? t("临时模式", "Temporary mode")
              : t("数据保存在本机", "Local storage")}
          </div>
          <small>V1.0.0-alpha.1</small>
        </div>
      </aside>
      {menu && <div className="scrim" onClick={() => toggleMenu(false)} />}
      <main>
        <div className="top">
          <button
            aria-label="Menu"
            className="mobile"
            onClick={() => toggleMenu(true)}
          >
            <Menu />
          </button>
          <b>{l(view)}</b>
          <button
            className="fresh push"
            title={refresh}
            onClick={() => go("sources")}
          >
            <Database />
            {t("数据集更新", "Dataset updated")}{" "}
            {new Date(refresh).toLocaleString(
              s.language === "en"
                ? "en-GB"
                : s.language === "tw"
                  ? "zh-TW"
                  : "zh-CN",
              { dateStyle: "short", timeStyle: "short" },
            )}
          </button>
          <div className="language">
            <Languages />
            <Select
              label="Language"
              value={s.language}
              options={[
                ["zh", "简体中文"],
                ["tw", "繁體中文"],
                ["en", "English"],
              ]}
              empty={false}
              on={(language) =>
                patch({ language: language as State["language"] })
              }
            />
          </div>
          <button className="user" onClick={() => go("profile")}>
            <UserRound />
            {user?.name || l("guest")}
          </button>
        </div>
        <div className="content">
          {issue && (
            <p role="alert">
              {issue === "invalid"
                ? t(
                    "本地记录格式不兼容，原记录已保留。",
                    "Incompatible local records were left untouched.",
                  )
                : issue === "read"
                  ? t("无法读取 IndexedDB。", "Cannot read IndexedDB.")
                  : t("IndexedDB 保存失败。", "IndexedDB save failed.")}{" "}
              {t(
                "临时模式下的更改会在刷新后丢失，请先导出备份。",
                "Temporary changes will be lost on reload. Export a backup first.",
              )}
            </p>
          )}
          {view === "profile" || view === "projects" ? (
            <Workspace key={view} projects={view === "projects"} />
          ) : view === "tracker" ? (
            <Tracker />
          ) : view === "sources" ? (
            <Settings data={data} />
          ) : (
            <Discover key={view} />
          )}
        </div>
      </main>
      {!!compare.length && (
        <button className="primary floating" onClick={() => showCompare(true)}>
          <GitCompareArrows />
          {t("对比", "Compare")} ({compare.length})
        </button>
      )}
      {show && (
        <Modal
          title={t("机会对比", "Compare roles")}
          close={() => showCompare(false)}
        >
          <Matrix rows={results.filter((y) => compare.includes(y.r.id))} />
          <button
            onClick={() => {
              compareTo([]);
              showCompare(false);
            }}
          >
            {t("清空对比", "Reset comparison")}
          </button>
        </Modal>
      )}
      {item && <Detail key={id} x={item} close={() => open("")} />}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </AppContext.Provider>
  );
}
const root = createRoot(document.getElementById("root")!);
async function boot() {
  let reason = "数据集请求失败 / Dataset request failed";
  try {
    const response = await fetch("./data.json");
    if (!response.ok) throw Error("HTTP " + response.status);
    reason = "数据集 JSON 无法解析 / Invalid dataset JSON";
    const json = await response.json();
    reason = "数据集校验失败 / Dataset validation failed";
    const data = dedupe(dataset.parse(json));
    root.render(<App data={data} {...await restore()} />);
  } catch (error) {
    const status =
      error instanceof Error && /^HTTP \d+$/.test(error.message)
        ? error.message
        : "";
    root.render(
      <p role="alert">
        {reason} {status} (data.json)
      </p>,
    );
  }
}
void boot();
