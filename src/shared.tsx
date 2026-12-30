import React, { createContext, useContext, useEffect, useRef } from "react";
import { X, Check, ChevronDown } from "lucide-react";
import { list, type State, type Entry, type Fields, type Item } from "./model";
import type { Result } from "./logic";
import type { index } from "./nlp";
import type { labels } from "./labels";
export type Context = ReturnType<typeof labels> & {
  s: State;
  patch: (next: Partial<State>) => void;
  go: (view: string) => void;
  notify: (msg: string) => void;
  rows: Entry[];
  ir: ReturnType<typeof index>;
  results: Result[];
  open: (id: string) => void;
  save: (id: string, next?: Partial<Item>) => void;
  compare: string[];
  toggle: (id: string) => void;
  reverse: boolean;
};
export const AppContext = createContext<Context>(null!);
export const useApp = () => useContext(AppContext);
export function Modal({
  children,
  close,
  title,
}: {
  children: React.ReactNode;
  close: () => void;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <article>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </article>
    </dialog>
  );
}
export function Select({
  value,
  options,
  on,
  label,
  empty = true,
}: {
  value?: string;
  options: readonly string[] | string[][];
  on: (v: string) => void;
  label: string;
  empty?: boolean;
}) {
  const { l } = useApp();
  return (
    <span className="select">
      <select
        aria-label={label}
        value={value || ""}
        onChange={(e) => on(e.target.value)}
      >
        {empty && <option value="">{label}</option>}
        {options.map((x) => {
          const [k, v] = typeof x === "string" ? [x, l(x)] : x;
          return (
            <option key={k} value={k}>
              {v}
            </option>
          );
        })}
      </select>
      <ChevronDown size={15} />
    </span>
  );
}
export function Multi({
  value,
  options,
  on,
}: {
  value?: string;
  options: readonly string[];
  on: (v: string) => void;
}) {
  const { l } = useApp(),
    v = list(value);
  return (
    <div className="chips">
      {options.map((k) => (
        <button
          key={k}
          aria-pressed={v.includes(k)}
          onClick={() => on(flip(value, k))}
        >
          {v.includes(k) && <Check size={13} />}
          {l(k)}
        </button>
      ))}
    </div>
  );
}
export function flip(s = "", k: string) {
  const v = list(s);
  return (v.includes(k) ? v.filter((x) => x !== k) : [...v, k]).join(",");
}
export function Link({
  href,
  children,
}: {
  href?: string;
  children: React.ReactNode;
}) {
  return href ? (
    <a target="_blank" rel="noopener noreferrer" href={href}>
      {children} ↗
    </a>
  ) : null;
}
export function download(data: unknown, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [typeof data === "string" ? data : JSON.stringify(data, null, 2)],
      { type: "application/octet-stream" },
    ),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export async function json(file: File) {
  if (file.size > 15 * 1024 * 1024) throw Error("limit");
  return JSON.parse(await file.text());
}
export function Upload({
  children,
  on,
  accept = ".json",
  multi = false,
}: {
  children: React.ReactNode;
  on: (files: File[]) => Promise<void>;
  accept?: string;
  multi?: boolean;
}) {
  const { l, notify } = useApp();
  return (
    <label className="button">
      {children}
      <input
        type="file"
        multiple={multi}
        accept={accept}
        onChange={async (e) => {
          const input = e.currentTarget,
            files = Array.from(input.files || []);
          input.value = "";
          if (!files.length) return;
          try {
            await on(files);
          } catch (err) {
            const msg = (err as Error).message;
            notify(
              l(
                [
                  "fetchError",
                  "limit",
                  "malformed",
                  "unsupportedFile",
                ].includes(msg)
                  ? msg
                  : "malformed",
              ),
            );
          }
        }}
      />
    </label>
  );
}
export const text = (a: Fields, key: string) => a[key] || "";
export function Heading({
  title,
  desc,
  children,
}: {
  title: string;
  desc: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="heading">
      <div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      <div className="row">{children}</div>
    </div>
  );
}
