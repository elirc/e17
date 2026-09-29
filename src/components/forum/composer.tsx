"use client";

import { useEffect, useState } from "react";

import { Markdown } from "@/lib/markdown";
import { cn } from "@/lib/utils";

export function Composer({
  name = "content",
  defaultValue = "",
  storageKey,
  placeholder,
  minRows = 8,
}: {
  name?: string;
  defaultValue?: string;
  storageKey?: string;
  placeholder?: string;
  minRows?: number;
}) {
  const [value, setValue] = useState(() => {
    if (typeof window === "undefined" || !storageKey || defaultValue) {
      return defaultValue;
    }

    return window.localStorage.getItem(storageKey) || defaultValue;
  });
  const [tab, setTab] = useState<"write" | "preview">("write");

  useEffect(() => {
    if (!storageKey) {
      return;
    }

    const id = window.setTimeout(() => {
      window.localStorage.setItem(storageKey, value);
    }, 200);

    return () => window.clearTimeout(id);
  }, [storageKey, value]);

  return (
    <div className="rounded-[2rem] border border-black/10 bg-white/90 p-4 shadow-sm shadow-emerald-950/5">
      <div className="mb-3 flex gap-2 text-sm font-semibold">
        <button
          type="button"
          onClick={() => setTab("write")}
          className={cn(
            "rounded-full px-3 py-1 transition",
            tab === "write" ? "bg-emerald-900 text-white" : "bg-slate-100 text-slate-700",
          )}
        >
          Write
        </button>
        <button
          type="button"
          onClick={() => setTab("preview")}
          className={cn(
            "rounded-full px-3 py-1 transition",
            tab === "preview" ? "bg-emerald-900 text-white" : "bg-slate-100 text-slate-700",
          )}
        >
          Preview
        </button>
      </div>
      <textarea
        name={name}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        rows={minRows}
        className={cn(
          "w-full rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition",
          tab === "preview" && "hidden",
        )}
      />
      <div
        className={cn(
          "min-h-48 rounded-[1.5rem] border border-black/10 bg-slate-50 px-4 py-3",
          tab === "write" && "hidden",
        )}
      >
        <Markdown
          content={value || "_Nothing to preview yet._"}
          className="min-h-40"
        />
      </div>
    </div>
  );
}
