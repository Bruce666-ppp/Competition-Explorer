import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { get, set } from "idb-keyval";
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
  stateSchema,
  initial,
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
const key = "oe-v1";
function App({ data, stored }: { data: Dataset; stored: State }) {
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
    set(key, s).catch(() =>
      notify(
        t("本机保存失败，请导出备份", "Local save failed. Export a backup."),
      ),
    );
  }, [s]);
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
  const refresh = data.roles
    .map((r) => r.verified)
    .sort()
    .at(-1)!;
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
            {t("数据保存在本机", "Local storage")}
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
            {t("数据集更新", "Dataset updated")} {refresh.slice(0, 10)}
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
  const [data, local] = await Promise.all([
    fetch("./data.json")
      .then((r) => r.json())
      .then((d) => dedupe(dataset.parse(d))),
    get(key),
  ]);
  root.render(
    <App data={data} stored={local ? stateSchema.parse(local) : initial} />,
  );
}
boot().catch((e) => {
  console.error(e);
  root.render(
    <p>
      无法打开数据集或本地存储。请通过本地服务器访问并允许 IndexedDB。
      <br />
      Check the dataset and IndexedDB. Use an HTTP server.
    </p>,
  );
});
