"use client";
import { useEffect, useMemo, useState } from "react";
import "./branch-save-ui.css";
import { accountLockName, acquireWriterLease, type BranchEntry, type WriterLease } from "./branch-journal";

export function useAccountWriter(saveKey: string, accountId: string | null | undefined) {
  const [status, setStatus] = useState<{token: object; state: WriterLease["state"]} | null>(null);
  const [attempt, setAttempt] = useState(0);
  const token=useMemo(()=>({}),[saveKey,accountId,attempt]);
  useEffect(() => {
    if (!accountId) return;
    let active = true;
    let lease: WriterLease | null = null;
    void acquireWriterLease(accountLockName(saveKey, accountId),
      typeof navigator === "undefined" ? undefined : navigator.locks).then(result => {
      if (!active) { result.release(); return; }
      lease = result;
      setStatus({ token, state: result.state });
    });
    return () => { active = false; lease?.release(); };
  }, [saveKey, accountId, token]);
  return {
    state: !accountId || status?.token !== token ? "checking" as const : status.state,
    retry: () => { setStatus(null); setAttempt(n => n + 1); },
  };
}

export function downloadSnapshot(raw: string, filename: string) {
  const url = URL.createObjectURL(new Blob([raw], {type:"application/json"}));
  const link = document.createElement("a");
  link.href = url; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function BranchChoices<P extends {save: object; baseRevision: number; savedAt: number}>({
  entries, disabled, restore, filename,
}: {
  entries: readonly BranchEntry<P>[];
  disabled?: boolean;
  restore: (entry: BranchEntry<P>) => void;
  filename: string;
}) {
  if (!entries.length) return null;
  return <section aria-label="Локальные копии" className="branch-recovery-list">
    {entries.map((entry, i) => {
      const p=entry.pending, s=p?.save as Record<string,unknown> | undefined;
      const stats = s && [
        ["Кошелёк",s.walletCoins],["Сейф",s.vaultCoins],["Тапы",s.totalTaps],["Уровень",s.level],
        ["Сюжет",s.storyCompletedLevel],["Забеги",s.runnerRuns],["Рекорд (м)",s.runnerBest],["Задание",s.questIndex],
      ].flatMap(([label,value]) => typeof value==="number" ? [label + ": " + value.toLocaleString("ru-RU")] : []);
      return <article key={entry.key} className="branch-recovery-item">
        <strong>Локальная копия {entries.length>1 ? i+1 : ""}</strong>
        <small>{p ? "От облачной версии "+p.baseRevision+" · "+new Date(p.savedAt).toLocaleString("ru-RU") : "Неизвестный формат, сохранён без изменений"}</small>
        {!!stats?.length && <small>{stats.join(" · ")}</small>}
        <button type="button" disabled={disabled} onClick={() => downloadSnapshot(p ? JSON.stringify(p,null,2) : entry.raw, filename+"-"+(i+1)+".json")}>
          Скачать локальную копию{entries.length>1 ? " "+(i+1) : ""}
        </button>
        {!!p && <button type="button" disabled={disabled} onClick={() => restore(entry)}>Восстановить{entries.length>1 ? " локальную копию "+(i+1) : " локальную копию"} в Supabase</button>}
      </article>;
    })}
  </section>;
}
