"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, X, Trash2, LogOut, KeyRound, Check, Copy, Pencil, EyeOff, Archive, Download } from "lucide-react";

const ADMIN_USER = "Phoebe";

function initials(name: string) {
  return name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}

const MONTH_NAMES = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
const NUM_MONTHS = 12;

// Working days per month (index 0 = January)
const WORKING_DAYS = [25, 20, 22, 22, 21, 22, 23, 21, 22, 22, 21, 23];

// Taiwan public holidays (YYYY-MM-DD) — fixed + major lunar holidays
const TAIWAN_HOLIDAYS = new Set([
  // 2025
  "2025-01-01",
  "2025-01-27", "2025-01-28", "2025-01-29", "2025-01-30", "2025-01-31",
  "2025-02-28", "2025-04-03", "2025-04-04", "2025-05-01", "2025-05-30",
  "2025-10-06", "2025-10-10",
  // 2026
  "2026-01-01",
  "2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19", "2026-02-20",
  "2026-02-27",
  "2026-04-03",
  "2026-05-01",
  "2026-06-19",
  "2026-09-25",
  "2026-10-09",
  // 2027
  "2027-01-01",
  "2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09",
  "2027-02-28",
  "2027-04-04",
  "2027-05-01",
  "2027-10-10",
]);

/**
 * For the first or last week of a month (if it crosses the month boundary),
 * returns how many working days from that week fall within the given month.
 * Returns "" if the week is entirely within the month (not partial).
 * Returns "放假/0" if all working days in this month from this week are holidays.
 */
function getPartialWeekLabel(weekStart: string, year: number, month: number): string {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0);

  const [wy, wm, wd] = weekStart.split("-").map(Number);
  const monday = new Date(wy, wm - 1, wd);
  const friday = new Date(wy, wm - 1, wd + 4);

  const isFirstPartial = monday.getTime() < monthStart.getTime();
  const isLastPartial = friday.getTime() > monthEnd.getTime();
  if (!isFirstPartial && !isLastPartial) return "";

  let count = 0;
  for (let i = 0; i < 5; i++) {
    const d = new Date(wy, wm - 1, wd + i);
    if (d >= monthStart && d <= monthEnd) {
      const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      if (!TAIWAN_HOLIDAYS.has(ds)) count++;
    }
  }
  return count === 0 ? "放假/0" : `${count}天`;
}

function monthWorkInfo(month: number) {
  const days = WORKING_DAYS[month - 1];
  const full = days * 8;
  const p75 = Math.ceil(full * 0.75);
  const p60 = Math.ceil(full * 0.60);
  return { days, full, p75, p60 };
}

// Months strictly before the current calendar month are considered "past"
// and rendered in a disabled, grayed-out style (read-only).
function isPastMonth(year: number, month: number): boolean {
  const now = new Date();
  const curYear = now.getFullYear();
  const curMonth = now.getMonth() + 1;
  return year < curYear || (year === curYear && month < curMonth);
}

interface MonthInfo {
  year: number;
  month: number;
  weeks: string[];
}

interface MonthData {
  allocatedHours: number;
  weeklyActual: Record<string, number>;
}

interface MultiMonthRow {
  projectId: number;
  projectCode: string;
  projectName: string;
  employeeId: number;
  employeeName: string;
  totalAllocated: number;
  totalActual: number;
  monthData: Record<string, MonthData>;
}

interface Employee {
  id: number;
  name: string;
}

interface MultiMonthData {
  months: MonthInfo[];
  rows: MultiMonthRow[];
  employees: Employee[];
}



function EditableCell({
  value,
  onSave,
  textColor = "text-[#8d8d8d]",
  className = "",
  colSpan,
  readOnly = false,
  footer,
}: {
  value: number;
  onSave: (v: number) => void;
  textColor?: string;
  className?: string;
  colSpan?: number;
  readOnly?: boolean;
  footer?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState(String(value));

  useEffect(() => {
    if (!editing) setInput(String(value));
  }, [value, editing]);

  const commit = () => {
    onSave(Math.max(0, parseInt(input) || 0));
    setEditing(false);
  };

  if (editing && !readOnly) {
    return (
      <td colSpan={colSpan} className={`px-1 py-0.5 ${className}`}>
        <input
          className="w-full min-w-[44px] text-center text-[15px] bg-[#edf5ff] border border-[#0f62fe] rounded outline-none text-[#161616] py-0.5"
          value={input}
          autoFocus
          onChange={(e) => setInput(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") { setInput(String(value)); setEditing(false); }
          }}
        />
      </td>
    );
  }

  return (
    <td
      colSpan={colSpan}
      onClick={() => { if (!readOnly) setEditing(true); }}
      className={`text-center text-[15px] px-1 py-1.5 transition-colors ${textColor} ${className} ${readOnly ? "cursor-default" : "cursor-pointer hover:bg-[#e8e8e8]"}`}
    >
      {value > 0 ? value : <span className="text-[#d0d0d0] text-[12px]">–</span>}
      {footer && <div className="text-[12px] mt-0.5">{footer}</div>}
    </td>
  );
}

function CopyableCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="flex items-center gap-1 shrink-0">
      <span className="font-mono text-[13px] font-bold text-[#0f62fe] bg-[#edf5ff] px-1.5 py-0.5 rounded">{code}</span>
      <button onClick={handleCopy} className="text-[#6f6f6f] hover:text-[#525252] transition-colors">
        {copied ? <Check size={13} className="text-[#24a148]" /> : <Copy size={13} />}
      </button>
    </div>
  );
}

// Inline-editable number for plan hours inside the month header
function EditableNumber({
  value,
  onSave,
  readOnly,
  muted = false,
}: {
  value: number;
  onSave: (v: number) => void;
  readOnly: boolean;
  muted?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState(String(value));

  useEffect(() => { if (!editing) setInput(String(value)); }, [value, editing]);

  const commit = () => { onSave(Math.max(0, parseInt(input) || 0)); setEditing(false); };

  if (editing) {
    return (
      <input
        className="w-14 text-center text-[14px] bg-[#edf5ff] border border-[#0f62fe] rounded outline-none text-[#161616] py-0.5"
        value={input}
        autoFocus
        onChange={(e) => setInput(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") { setInput(String(value)); setEditing(false); }
        }}
      />
    );
  }
  return (
    <span
      onClick={() => { if (!readOnly) setEditing(true); }}
      className={`${muted ? "text-[#c6c6c6]" : "text-[#0f62fe]"} font-semibold ${readOnly ? "" : "cursor-pointer hover:opacity-70"}`}
    >
      {value > 0 ? value : "—"}
    </span>
  );
}

function EmployeeSection({
  employee,
  rows,
  months,
  isAdmin,
  currentUser,
  onSaveAllocation,
  onSaveActual,
  onDelete,
  onEdit,
  onArchive,
}: {
  employee: Employee;
  rows: MultiMonthRow[];
  months: MonthInfo[];
  isAdmin: boolean;
  currentUser: string;
  onSaveAllocation: (projectId: number, employeeId: number, year: number, month: number, hours: number) => void;
  onSaveActual: (projectId: number, employeeId: number, weekStart: string, year: number, month: number, hours: number) => void;
  onDelete: (projectId: number, employeeId: number, name: string) => void;
  onEdit: (projectId: number, code: string, name: string) => void;
  onArchive: (projectId: number, projectName: string) => void;
}) {
  const emp_initials = employee.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Start with the current month at the left edge of the (fixed) frame.
  useEffect(() => {
    const box = scrollRef.current;
    const cur = box?.querySelector<HTMLElement>("[data-current-month]");
    if (box && cur) box.scrollLeft = cur.offsetLeft - box.offsetLeft;
  }, [rows.length, months]);

  return (
    <div id={`emp-${employee.id}`}>
      {/* Employee header */}
      <div className="flex items-center gap-2.5 mb-3 px-1">
        <div className="w-7 h-7 rounded-full bg-[#edf5ff] border border-[#0f62fe] flex items-center justify-center text-[13px] font-bold text-[#0f62fe] shrink-0">
          {emp_initials}
        </div>
        <span className="text-[16px] font-semibold text-[#161616]">{employee.name}</span>
      </div>

      {rows.length === 0 ? (
        <p className="text-[14px] text-[#6f6f6f] px-1">尚無分配專案</p>
      ) : (
        <div className="rounded-xl border border-[#e0e0e0] overflow-hidden">
          <div ref={scrollRef} className="overflow-x-auto overscroll-x-contain">
            <table className="w-full border-collapse text-[15px]">
              <thead>
                {/* Month row */}
                <tr className="bg-white border-b border-[#e0e0e0]">
                  {months.map((mi, mIdx) => {
                    const isLast = mIdx === months.length - 1;
                    const wi = monthWorkInfo(mi.month);
                    const past = isPastMonth(mi.year, mi.month);
                    return (
                      <th
                        key={`${mi.year}-${mi.month}`}
                        colSpan={mi.weeks.length}
                        data-current-month={mi.year === new Date().getFullYear() && mi.month === new Date().getMonth() + 1 ? "" : undefined}
                        className={`p-0 text-left text-[13px] font-medium ${past ? "bg-[#f4f4f4] text-[#c6c6c6]" : "text-[#8d8d8d]"} ${!isLast ? "border-r border-[#e0e0e0]" : ""}`}
                      >
                        <div className={`px-3 py-1.5 text-[12px] font-semibold ${
                          past
                            ? "bg-[#c6c6c6] text-white"
                            : mi.year === new Date().getFullYear() && mi.month === new Date().getMonth() + 1
                            ? "bg-[#0f62fe] text-white"
                            : "bg-[#e8e8e8] text-[#0043ce]"
                        }`}>
                          <div className="sticky left-3 mx-auto flex w-fit items-center gap-1.5 whitespace-nowrap">
                            <span>{mi.year !== months[0].year ? `${mi.year} ` : ""}{MONTH_NAMES[mi.month - 1]}</span>
                            {past && (
                              <span className="rounded-full bg-white/30 px-1.5 text-[11px] font-normal">已過</span>
                            )}
                          </div>
                        </div>
                        {isAdmin && (
                          <div className="sticky left-0 flex w-fit flex-col gap-px whitespace-nowrap px-3 py-1.5">
                            <span className={`text-[11px] font-normal ${past ? "text-[#c6c6c6]" : "text-[#a8a8a8]"}`}>{wi.days}天 · {wi.full}h</span>
                            <span className={`text-[11px] font-normal ${past ? "text-[#c6c6c6]" : "text-[#a8a8a8]"}`}>75%→{wi.p75} · 60%→{wi.p60}</span>
                          </div>
                        )}
                      </th>
                    );
                  })}
                </tr>
                {/* Partial-week indicator row */}
                <tr className="bg-[#d0e2ff] border-b border-[#b8cce8]">
                  {months.flatMap((mi, mIdx) => {
                    const isLastMonth = mIdx === months.length - 1;
                    const past = isPastMonth(mi.year, mi.month);
                    const now = new Date();
                    const future = !past && (mi.year > now.getFullYear() || (mi.year === now.getFullYear() && mi.month > now.getMonth() + 1));
                    return mi.weeks.map((week, wIdx) => {
                      const isLastWeek = wIdx === mi.weeks.length - 1;
                      const borderClass = isLastWeek && !isLastMonth
                        ? (past ? "border-r-2 border-[#dcdcdc]" : future ? "border-r-2 border-[#c6c6c6]" : "border-r-2 border-[#a8bcd8]")
                        : (past ? "border-r border-[#e8e8e8]" : future ? "border-r border-[#d0d0d0]" : "border-r border-[#b8cce8]");
                      const label = (wIdx === 0 || wIdx === mi.weeks.length - 1)
                        ? getPartialWeekLabel(week, mi.year, mi.month)
                        : "";
                      return (
                        <th
                          key={`pw-${mIdx}-${wIdx}`}
                          className={`min-w-[46px] py-0.5 text-center text-[12px] font-semibold ${past ? "bg-[#f4f4f4] text-[#c6c6c6]" : future ? "bg-[#e8e8e8] text-[#0043ce]" : "text-[#0043ce]"} ${borderClass}`}
                        >
                          {label}
                        </th>
                      );
                    });
                  })}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rowIdx) => {
                  const isLastRow = rowIdx === rows.length - 1;
                  return (
                    <React.Fragment key={`${row.projectId}-${row.employeeId}`}>
                      {/* Project name divider row */}
                      <tr className="bg-[#0f62fe]/10 border-t border-[#0f62fe]/20">
                        <td colSpan={months.reduce((s, mi) => s + mi.weeks.length, 0)} className="px-3 py-2">
                          <div className="sticky left-3 flex w-fit items-center gap-2">
                            <span className="text-[15px] font-medium text-[#000000]">{row.projectName}</span>
                            <CopyableCode code={row.projectCode} />
                            {isAdmin && (
                              <button
                                onClick={() => onEdit(row.projectId, row.projectCode, row.projectName)}
                                className="text-[#6f6f6f] hover:text-[#0f62fe] transition-colors shrink-0"
                              >
                                <Pencil size={13} />
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                onClick={() => onArchive(row.projectId, row.projectName)}
                                title="隱藏專案（保留資料）"
                                className="text-[#6f6f6f] hover:text-[#0f62fe] transition-colors shrink-0"
                              >
                                <EyeOff size={13} />
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                onClick={() => onDelete(row.projectId, row.employeeId, row.employeeName)}
                                className="text-[#6f6f6f] hover:text-[#da1e28] transition-colors shrink-0"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                            {isAdmin && (() => {
                              const totalAlloc = months.reduce((s, mi) => {
                                const md = row.monthData[`${mi.year}-${mi.month}`];
                                return s + (md?.allocatedHours ?? 0);
                              }, 0);
                              const totalActual = months.reduce((s, mi) => {
                                const md = row.monthData[`${mi.year}-${mi.month}`];
                                return s + Object.values(md?.weeklyActual ?? {}).reduce((a, v) => a + v, 0);
                              }, 0);
                              const totalRemain = totalAlloc - totalActual;
                              const remainColor = totalAlloc === 0
                                ? "text-[#6f6f6f]"
                                : totalRemain < 0 ? "text-[#da1e28]"
                                : totalRemain === 0 ? "text-[#24a148]"
                                : "text-[#161616]";
                              return (
                                <div className="ml-2 flex items-center gap-1.5 text-[13px] border-l border-[#0f62fe]/30 pl-2.5">
                                  <span className="text-[#6f6f6f]">計畫</span>
                                  <span className="font-medium text-[#161616]">{totalAlloc}h</span>
                                  <span className="text-[#c6c6c6]">·</span>
                                  <span className="text-[#6f6f6f]">剩餘</span>
                                  <span className={`font-medium ${remainColor}`}>{totalRemain}h</span>
                                </div>
                              );
                            })()}
                          </div>
                        </td>
                      </tr>
                      {/* Plan info row */}
                      <tr className="bg-[#fafafa]">
                        {months.map((mi, mIdx) => {
                          const monthKey = `${mi.year}-${mi.month}`;
                          const md = row.monthData[monthKey];
                          const mAlloc = md?.allocatedHours ?? 0;
                          const mActual = Object.values(md?.weeklyActual ?? {}).reduce((s, v) => s + v, 0);
                          const mRemaining = mAlloc - mActual;
                          const isLastMonth = mIdx === months.length - 1;
                          const past = isPastMonth(mi.year, mi.month);
                          const remainColor = past
                            ? "text-[#c6c6c6]"
                            : mAlloc === 0
                            ? "text-[#6f6f6f]"
                            : mRemaining < 0 ? "text-[#da1e28]"
                            : mRemaining === 0 ? "text-[#24a148]"
                            : "text-[#161616]";
                          return (
                            <td
                              key={monthKey}
                              colSpan={mi.weeks.length}
                              className={`px-3 py-1.5 ${past ? "bg-[#f4f4f4]" : ""} ${!isLastMonth ? "border-r border-[#e0e0e0]" : ""}`}
                            >
                              <div className="sticky left-3 flex w-fit items-center gap-1 text-[13px] whitespace-nowrap">
                                <span className={past ? "text-[#c6c6c6]" : "text-[#6f6f6f]"}>計畫</span>
                                <EditableNumber
                                  value={mAlloc}
                                  onSave={(h) => onSaveAllocation(row.projectId, row.employeeId, mi.year, mi.month, h)}
                                  readOnly={!isAdmin || past}
                                  muted={past}
                                />
                                <span className={past ? "text-[#dcdcdc] mx-0.5" : "text-[#8d8d8d] mx-0.5"}>|</span>
                                <span className={past ? "text-[#c6c6c6]" : "text-[#6f6f6f]"}>剩餘</span>
                                <span className={remainColor}>{mAlloc === 0 ? "—" : mRemaining}</span>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                      {/* Actual hours row */}
                      <tr className={`bg-white ${!isLastRow ? "border-b-2 border-[#e0e0e0]" : ""}`}>
                        {months.flatMap((mi, mIdx) => {
                          const monthKey = `${mi.year}-${mi.month}`;
                          const md = row.monthData[monthKey];
                          const isLastMonth = mIdx === months.length - 1;
                          const past = isPastMonth(mi.year, mi.month);
                          return mi.weeks.map((week, wIdx) => {
                            const isLastWeek = wIdx === mi.weeks.length - 1;
                            const borderClass = isLastWeek && !isLastMonth
                              ? "border-r border-[#e0e0e0]"
                              : "border-r border-[#e8e8e8]";
                            return (
                              <EditableCell
                                key={`${mi.year}-${mi.month}-${week}`}
                                value={md?.weeklyActual[week] ?? 0}
                                onSave={(h) => onSaveActual(row.projectId, row.employeeId, week, mi.year, mi.month, h)}
                                textColor={past ? "text-[#c6c6c6]" : "text-[#24a148]"}
                                className={`${borderClass} ${past ? "bg-[#fbfbfb]" : ""}`}
                                readOnly={currentUser !== employee.name || past}
                              />
                            );
                          });
                        })}
                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const [startYear, setStartYear] = useState(() => new Date().getFullYear());
  const [data, setData] = useState<MultiMonthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const isAdmin = currentUser === ADMIN_USER;

  // Fetch current user from JWT session
  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((session) => {
        if (!session) { router.replace("/login"); return; }
        setCurrentUser(session.name);
        setAuthReady(true);
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  };

  // Password management state (admin only)
  const [showPwModal, setShowPwModal] = useState(false);
  type PwState = { pw: string; loading: boolean; done: boolean; error: string };
  const [pwForms, setPwForms] = useState<Record<number, PwState>>({});
  const setPw = (id: number, patch: Partial<PwState>) =>
    setPwForms((prev) => {
      const base: PwState = prev[id] ?? { pw: "", loading: false, done: false, error: "" };
      return { ...prev, [id]: { ...base, ...patch } };
    });
  const savePassword = async (emp: Employee) => {
    const pw = pwForms[emp.id]?.pw ?? "";
    if (pw.length < 6) { setPw(emp.id, { error: "至少 6 個字元" }); return; }
    setPw(emp.id, { loading: true, error: "" });
    const res = await fetch("/api/auth/set-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeId: emp.id, newPassword: pw }),
    });
    const json = await res.json();
    if (!res.ok) { setPw(emp.id, { loading: false, error: json.error ?? "失敗" }); return; }
    setPw(emp.id, { loading: false, done: true, pw: "" });
    setTimeout(() => setPw(emp.id, { done: false }), 2000);
  };

  const [editProject, setEditProject] = useState<{ id: number; code: string; name: string } | null>(null);
  const [editError, setEditError] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  const saveEditProject = async () => {
    if (!editProject) return;
    if (!editProject.code.trim() || !editProject.name.trim()) { setEditError("代碼與名稱不能為空"); return; }
    setEditLoading(true);
    try {
      const res = await fetch("/api/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editProject.id, code: editProject.code.trim(), name: editProject.name.trim() }),
      });
      if (!res.ok) { setEditError((await res.json()).error ?? "更新失敗"); return; }
      setEditProject(null);
      await load();
    } finally {
      setEditLoading(false);
    }
  };

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ projectCode: "", projectName: "", employeeName: "", selectedProjectId: "" });
  const [formError, setFormError] = useState("");
  const [formLoading, setFormLoading] = useState(false);
  const [allProjects, setAllProjects] = useState<{ id: number; code: string; name: string }[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/timesheets?startYear=${startYear}&startMonth=1&numMonths=${NUM_MONTHS}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [startYear]);

  useEffect(() => { load(); }, [load]);

  // Fetch all existing projects when add modal opens
  useEffect(() => {
    if (showModal) {
      fetch("/api/projects")
        .then((r) => r.ok ? r.json() : [])
        .then(setAllProjects)
        .catch(() => {});
    }
  }, [showModal]);

  const prev = () => setStartYear((y) => y - 1);
  const next = () => setStartYear((y) => y + 1);

  const saveAllocation = async (
    projectId: number, employeeId: number, year: number, month: number, hours: number
  ) => {
    const monthKey = `${year}-${month}`;
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        rows: prev.rows.map((row) => {
          if (row.projectId !== projectId || row.employeeId !== employeeId) return row;
          const existing = row.monthData[monthKey] ?? { allocatedHours: 0, weeklyActual: {} };
          const newMonthData = { ...row.monthData, [monthKey]: { ...existing, allocatedHours: hours } };
          const totalAllocated = Object.values(newMonthData).reduce((s, m) => s + m.allocatedHours, 0);
          return { ...row, monthData: newMonthData, totalAllocated };
        }),
      };
    });
    await fetch("/api/timesheets/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "allocation", projectId, employeeId, year, month, hours }),
    });
  };

  const saveActual = async (
    projectId: number, employeeId: number,
    weekStart: string, year: number, month: number, hours: number
  ) => {
    const monthKey = `${year}-${month}`;
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        rows: prev.rows.map((row) => {
          if (row.projectId !== projectId || row.employeeId !== employeeId) return row;
          const monthD = row.monthData[monthKey] ?? { allocatedHours: 0, weeklyActual: {} };
          const newWeeklyActual = { ...monthD.weeklyActual, [weekStart]: hours };
          const newMonthData = { ...row.monthData, [monthKey]: { ...monthD, weeklyActual: newWeeklyActual } };
          const totalActual = Object.values(newMonthData).reduce(
            (s, m) => s + Object.values(m.weeklyActual).reduce((a, b) => a + b, 0), 0
          );
          return { ...row, monthData: newMonthData, totalActual };
        }),
      };
    });
    await fetch("/api/timesheets/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "actual", projectId, employeeId, weekStart, year, month, hours }),
    });
  };

  const addRow = async () => {
    setFormError("");
    if (!form.projectCode.trim() || !form.projectName.trim() || !form.employeeName.trim()) {
      setFormError("請填寫專案代號、專案名稱，並選擇人員");
      return;
    }
    setFormLoading(true);
    try {
      const res = await fetch("/api/timesheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectCode: form.projectCode.trim(),
          projectName: form.projectName.trim(),
          employeeName: form.employeeName.trim(),
          startYear, startMonth: 1, numMonths: NUM_MONTHS,
        }),
      });
      if (!res.ok) { setFormError((await res.json()).error ?? "新增失敗"); return; }
      setShowModal(false);
      setForm({ projectCode: "", projectName: "", employeeName: "", selectedProjectId: "" });
      await load();
    } finally {
      setFormLoading(false);
    }
  };

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportYear, setReportYear] = useState(startYear);
  const [reportHidden, setReportHidden] = useState(true);
  const [reportDeparted, setReportDeparted] = useState(true);
  const [reportSummary, setReportSummary] = useState<{
    rows: number; hiddenProjectRows: number; departedEmployeeRows: number;
    totalAllocated: number; totalActual: number;
  } | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  const reportQuery = `startYear=${reportYear}&startMonth=1&numMonths=12` +
    `&includeHiddenProjects=${reportHidden ? 1 : 0}` +
    `&includeDepartedEmployees=${reportDeparted ? 1 : 0}`;

  // Keep the year in sync with the table whenever the dialog is reopened.
  useEffect(() => { if (showReportModal) setReportYear(startYear); }, [showReportModal, startYear]);

  useEffect(() => {
    if (!showReportModal) return;
    let cancelled = false;
    setReportLoading(true);
    setReportSummary(null);
    fetch(`/api/reports?${reportQuery}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (!cancelled) setReportSummary(j?.summary ?? null); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setReportLoading(false); });
    return () => { cancelled = true; };
  }, [showReportModal, reportQuery]);

  const [showArchivedModal, setShowArchivedModal] = useState(false);
  const [archivedProjects, setArchivedProjects] = useState<{ id: number; code: string; name: string; archived: boolean }[]>([]);
  const [archivedLoading, setArchivedLoading] = useState(false);

  const loadArchived = useCallback(async () => {
    setArchivedLoading(true);
    try {
      const res = await fetch("/api/projects?includeArchived=1", { cache: "no-store" });
      if (!res.ok) return;
      const all = await res.json();
      setArchivedProjects(all.filter((p: { archived: boolean }) => p.archived));
    } finally {
      setArchivedLoading(false);
    }
  }, []);

  useEffect(() => { if (showArchivedModal) loadArchived(); }, [showArchivedModal, loadArchived]);

  const setProjectArchived = async (projectId: number, archived: boolean) => {
    await fetch("/api/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: projectId, archived }),
    });
    await load();
  };

  const archiveProject = async (projectId: number, projectName: string) => {
    if (!confirm(`確定隱藏專案「${projectName}」？\n\n所有人的工時紀錄都會保留在資料庫，只是不再顯示於前台。之後可從右上角的「已隱藏專案」取消隱藏。`)) return;
    await setProjectArchived(projectId, true);
  };

  const unarchiveProject = async (projectId: number) => {
    await setProjectArchived(projectId, false);
    await loadArchived();
  };

  const deleteRow = async (projectId: number, employeeId: number, name: string) => {
    if (!confirm(`確定刪除 ${name} 在此期間的工時分配？`)) return;
    const months = data?.months.map((m) => ({ year: m.year, month: m.month })) ?? [];
    await fetch("/api/timesheets/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, employeeId, months }),
    });
    await load();
  };

  const rangeLabel = data ? `${startYear}年` : "載入中...";

  if (!authReady || !currentUser) return (
    <div className="min-h-screen bg-[#f4f4f4] flex items-center justify-center text-[#6f6f6f] text-sm">
      載入中...
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f4f4]">
      {/* Header */}
      <header className="bg-white border-b border-[#e0e0e0] px-6 py-0 flex items-center gap-6 h-14">
        <h1 className="text-[18px] font-semibold text-[#161616] whitespace-nowrap">IBM Design Team 工時管理</h1>
        <div className="flex items-center gap-1 bg-[#f4f4f4] border border-[#e0e0e0] rounded-lg px-1 h-8">
          <button onClick={prev} className="p-1 rounded hover:bg-[#e0e0e0] text-[#8d8d8d] hover:text-[#0f62fe] transition-colors">
            <ChevronLeft size={17} />
          </button>
          <span className="text-[15px] text-[#161616] min-w-[200px] text-center">{rangeLabel}</span>
          <button onClick={next} className="p-1 rounded hover:bg-[#e0e0e0] text-[#8d8d8d] hover:text-[#0f62fe] transition-colors">
            <ChevronRight size={17} />
          </button>
        </div>
        <div className="flex-1" />
        {isAdmin && (
          <button
            onClick={() => setShowModal(true)}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 py-1.5 bg-[#0f62fe] hover:bg-[#0353e9] text-white text-[15px] rounded-lg transition-colors"
          >
            <Plus size={16} />新增分配
          </button>
        )}
        <div className="flex items-center gap-2 ml-2 pl-4 border-l border-[#e0e0e0]">
          {isAdmin && (
            <button
              onClick={() => setShowReportModal(true)}
              title="匯出報表"
              className="p-1.5 text-[#6f6f6f] hover:text-[#0f62fe] transition-colors rounded hover:bg-[#e8e8e8]"
            >
              <Download size={16} />
            </button>
          )}
          {isAdmin && (
            <button
              onClick={() => setShowArchivedModal(true)}
              title="已隱藏專案"
              className="p-1.5 text-[#6f6f6f] hover:text-[#0f62fe] transition-colors rounded hover:bg-[#e8e8e8]"
            >
              <Archive size={16} />
            </button>
          )}
          {isAdmin && (
            <button
              onClick={() => setShowPwModal(true)}
              title="管理密碼"
              className="p-1.5 text-[#6f6f6f] hover:text-[#0f62fe] transition-colors rounded hover:bg-[#e8e8e8]"
            >
              <KeyRound size={16} />
            </button>
          )}
          <div className="w-7 h-7 rounded-full bg-[#edf5ff] border border-[#0f62fe] flex items-center justify-center text-[13px] font-bold text-[#0f62fe]">
            {initials(currentUser)}
          </div>
          <span className="text-[15px] text-[#161616]">{currentUser}</span>
          {isAdmin && (
            <span className="shrink-0 whitespace-nowrap text-[13px] bg-[#edf5ff] text-[#0f62fe] rounded px-1.5 py-0.5 font-medium">管理員</span>
          )}
          <button
            onClick={handleLogout}
            title="登出"
            className="p-1.5 text-[#6f6f6f] hover:text-[#da1e28] transition-colors rounded hover:bg-[#fff1f1]"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Anchor nav */}
      {!loading && data && (
        <div className="sticky top-0 z-40 bg-white border-b border-[#e0e0e0] px-6 py-2 flex items-center gap-2">
          {(data.employees ?? []).map((emp) => (
            <a
              key={emp.id}
              href={`#emp-${emp.id}`}
              className="px-3 py-1 text-[15px] text-[#525252] rounded-full border border-[#e0e0e0] hover:border-[#0f62fe] hover:text-[#0f62fe] transition-colors whitespace-nowrap"
            >
              {emp.name}
            </a>
          ))}
        </div>
      )}

      <div className="px-6 py-5 max-w-[1800px] mx-auto">
        {/* Notice banner */}
        <div className="mb-5 flex items-center gap-2 bg-[#fff8e1] border border-[#f0d050] rounded-xl px-4 py-2.5 text-[15px] text-[#7a5a00]">
          <span>‼️</span>
          <span>若沒有請假，一週最少要 <span className="font-semibold">24 hr billable</span>（3 個工作天）</span>
        </div>
        {/* Employee sections */}
        {loading ? (
          <div className="flex justify-center py-20 text-[#6f6f6f] text-sm">載入中...</div>
        ) : !data ? null : (
          <div className="space-y-10">
            {(data.employees ?? []).map((emp) => (
              <EmployeeSection
                key={emp.id}
                employee={emp}
                rows={data.rows.filter((r) => r.employeeId === emp.id)}
                months={data.months}
                isAdmin={isAdmin}
                currentUser={currentUser}
                onSaveAllocation={saveAllocation}
                onSaveActual={saveActual}
                onDelete={deleteRow}
                onEdit={(id, code, name) => { setEditProject({ id, code, name }); setEditError(""); }}
                onArchive={archiveProject}
              />
            ))}
          </div>
        )}
      </div>

      {/* Export Report Modal */}
      {showReportModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center"
          onClick={(e) => { if (e.target === e.currentTarget) setShowReportModal(false); }}
        >
          <div className="bg-white border border-[#e0e0e0] rounded-2xl p-6 w-[440px] shadow-2xl">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-[17px] font-semibold text-[#161616]">匯出報表</h2>
              <button onClick={() => setShowReportModal(false)} className="text-[#6f6f6f] hover:text-[#161616] transition-colors">
                <X size={20} />
              </button>
            </div>
            <p className="text-[14px] text-[#8d8d8d] mb-4">下載整年度的計畫與實際工時，可包含已隱藏的專案與已離職人員。</p>

            <div className="space-y-3">
              <div>
                <label className="block text-[13px] text-[#8d8d8d] mb-1.5 uppercase tracking-wider">年份</label>
                <div className="flex items-center gap-1 bg-[#f4f4f4] border border-[#e0e0e0] rounded-lg px-1 h-9 w-fit">
                  <button
                    onClick={() => setReportYear((y) => y - 1)}
                    className="p-1 rounded hover:bg-[#e0e0e0] text-[#8d8d8d] hover:text-[#0f62fe] transition-colors"
                  >
                    <ChevronLeft size={17} />
                  </button>
                  <span className="text-[15px] text-[#161616] min-w-[70px] text-center">{reportYear}年</span>
                  <button
                    onClick={() => setReportYear((y) => y + 1)}
                    className="p-1 rounded hover:bg-[#e0e0e0] text-[#8d8d8d] hover:text-[#0f62fe] transition-colors"
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {[
                  { checked: reportHidden, set: setReportHidden, label: "包含已隱藏的專案" },
                  { checked: reportDeparted, set: setReportDeparted, label: "包含已離職的人員" },
                ].map(({ checked, set, label }) => (
                  <label key={label} className="flex items-center gap-2 text-[15px] text-[#161616] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => set(e.target.checked)}
                      className="w-4 h-4 accent-[#0f62fe] cursor-pointer"
                    />
                    {label}
                  </label>
                ))}
              </div>

              <div className="bg-[#f4f4f4] border border-[#e0e0e0] rounded-lg px-3 py-2.5 text-[14px]">
                {reportLoading ? (
                  <span className="text-[#6f6f6f]">計算中...</span>
                ) : !reportSummary ? (
                  <span className="text-[#6f6f6f]">無法取得摘要</span>
                ) : reportSummary.rows === 0 ? (
                  <span className="text-[#6f6f6f]">這個範圍沒有資料</span>
                ) : (
                  <div className="space-y-0.5 text-[#525252]">
                    <div>
                      共 <span className="font-semibold text-[#161616]">{reportSummary.rows}</span> 筆專案 × 人員
                      {reportSummary.hiddenProjectRows > 0 && `，其中 ${reportSummary.hiddenProjectRows} 筆屬於已隱藏專案`}
                      {reportSummary.departedEmployeeRows > 0 && `，${reportSummary.departedEmployeeRows} 筆屬於已離職人員`}
                    </div>
                    <div>
                      計畫 <span className="font-semibold text-[#161616]">{reportSummary.totalAllocated}</span> h
                      　實際 <span className="font-semibold text-[#161616]">{reportSummary.totalActual}</span> h
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-1">
                <button
                  onClick={() => setShowReportModal(false)}
                  className="px-4 py-2 text-[15px] text-[#a8a8a8] border border-[#e0e0e0] rounded-lg hover:bg-[#e8e8e8] transition-colors"
                >
                  取消
                </button>
                <a
                  href={`/api/reports?${reportQuery}&format=csv`}
                  onClick={() => setShowReportModal(false)}
                  className={`flex items-center gap-1.5 px-4 py-2 text-[15px] text-white rounded-lg transition-colors ${
                    reportSummary && reportSummary.rows > 0
                      ? "bg-[#0f62fe] hover:bg-[#0353e9]"
                      : "bg-[#c6c6c6] pointer-events-none"
                  }`}
                >
                  <Download size={16} />下載 CSV
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Archived Projects Modal */}
      {showArchivedModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center"
          onClick={(e) => { if (e.target === e.currentTarget) setShowArchivedModal(false); }}
        >
          <div className="bg-white border border-[#e0e0e0] rounded-2xl p-6 w-[460px] max-h-[80vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-[17px] font-semibold text-[#161616]">已隱藏專案</h2>
              <button onClick={() => setShowArchivedModal(false)} className="text-[#6f6f6f] hover:text-[#161616] transition-colors">
                <X size={20} />
              </button>
            </div>
            <p className="text-[14px] text-[#8d8d8d] mb-4">工時紀錄都保留在資料庫，取消隱藏後會重新顯示於前台。</p>

            {archivedLoading ? (
              <p className="text-[15px] text-[#6f6f6f] py-6 text-center">載入中...</p>
            ) : archivedProjects.length === 0 ? (
              <p className="text-[15px] text-[#6f6f6f] py-6 text-center">目前沒有隱藏的專案</p>
            ) : (
              <div className="space-y-2 overflow-y-auto">
                {archivedProjects.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 bg-[#f4f4f4] border border-[#e0e0e0] rounded-lg px-3 py-2">
                    <span className="font-mono text-[13px] font-bold text-[#0f62fe] bg-[#edf5ff] px-1.5 py-0.5 rounded shrink-0">{p.code}</span>
                    <span className="text-[15px] text-[#161616] flex-1 truncate">{p.name}</span>
                    <button
                      onClick={() => unarchiveProject(p.id)}
                      className="px-2.5 py-1 text-[14px] text-[#0f62fe] border border-[#0f62fe] rounded-lg hover:bg-[#edf5ff] transition-colors shrink-0"
                    >
                      取消隱藏
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Project Modal */}
      {editProject && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center"
          onClick={(e) => { if (e.target === e.currentTarget) setEditProject(null); }}
        >
          <div className="bg-white border border-[#e0e0e0] rounded-2xl p-6 w-[400px] shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-[17px] font-semibold text-[#161616]">編輯專案</h2>
              <button onClick={() => setEditProject(null)} className="text-[#6f6f6f] hover:text-[#161616] transition-colors">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3">
              {[
                { key: "code", label: "專案代碼 *" },
                { key: "name", label: "專案名稱 *" },
              ].map(({ key, label }) => (
                <div key={key}>
                  <label className="block text-[13px] text-[#8d8d8d] mb-1.5 uppercase tracking-wider">{label}</label>
                  <input
                    className="w-full bg-[#f4f4f4] border border-[#e0e0e0] rounded-lg px-3 py-2 text-[15px] text-[#161616] outline-none focus:border-[#0f62fe] transition-colors"
                    value={editProject[key as "code" | "name"]}
                    onChange={(e) => setEditProject((p) => p ? { ...p, [key]: e.target.value } : p)}
                    onKeyDown={(e) => { if (e.key === "Enter") saveEditProject(); }}
                    autoFocus={key === "code"}
                  />
                </div>
              ))}
              {editError && <p className="text-[#da1e28] text-[14px] bg-[#fff1f1] border border-[#ffd7d9] rounded-lg px-3 py-2">{editError}</p>}
              <div className="flex justify-end gap-3 pt-1">
                <button
                  onClick={() => setEditProject(null)}
                  className="px-4 py-2 text-[15px] text-[#a8a8a8] border border-[#e0e0e0] rounded-lg hover:bg-[#e8e8e8] transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={saveEditProject}
                  disabled={editLoading}
                  className="px-4 py-2 text-[15px] bg-[#0f62fe] hover:bg-[#0353e9] text-white rounded-lg transition-colors disabled:opacity-50"
                >
                  {editLoading ? "儲存中..." : "儲存"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {showModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center"
          onClick={(e) => { if (e.target === e.currentTarget) { setShowModal(false); setFormError(""); setForm({ projectCode: "", projectName: "", employeeName: "", selectedProjectId: "" }); } }}
        >
          <div className="bg-white border border-[#e0e0e0] rounded-2xl p-6 w-[460px] shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-[17px] font-semibold text-[#161616]">新增工時分配</h2>
                <p className="text-[14px] text-[#8d8d8d] mt-0.5">{rangeLabel}</p>
              </div>
              <button onClick={() => { setShowModal(false); setFormError(""); setForm({ projectCode: "", projectName: "", employeeName: "", selectedProjectId: "" }); }} className="text-[#6f6f6f] hover:text-[#161616] transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3">
              {/* Project selector */}
              <div>
                <label className="block text-[13px] text-[#8d8d8d] mb-1.5 uppercase tracking-wider">專案 *</label>
                <select
                  autoFocus
                  className="w-full bg-[#f4f4f4] border border-[#e0e0e0] rounded-lg px-3 py-2 text-[15px] text-[#161616] outline-none focus:border-[#0f62fe] transition-colors appearance-none cursor-pointer"
                  value={form.selectedProjectId}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === "__new__") {
                      setForm((f) => ({ ...f, selectedProjectId: "__new__", projectCode: "", projectName: "" }));
                    } else {
                      const proj = allProjects.find((p) => String(p.id) === val);
                      setForm((f) => ({ ...f, selectedProjectId: val, projectCode: proj?.code ?? "", projectName: proj?.name ?? "" }));
                    }
                  }}
                >
                  <option value="" disabled>選擇現有專案 / 新增</option>
                  {allProjects.map((p) => (
                    <option key={p.id} value={String(p.id)}>{p.code}　{p.name}</option>
                  ))}
                  <option value="__new__">＋ 輸入新專案</option>
                </select>
              </div>

              {/* Manual inputs — only when "新增" selected */}
              {form.selectedProjectId === "__new__" && (
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { key: "projectCode", label: "專案代號 *", placeholder: "例：TWCQ3UY" },
                    { key: "projectName", label: "專案名稱 *", placeholder: "例：HNCB CIB" },
                  ].map(({ key, label, placeholder }) => (
                    <div key={key}>
                      <label className="block text-[13px] text-[#8d8d8d] mb-1.5 uppercase tracking-wider">{label}</label>
                      <input
                        className="w-full bg-[#f4f4f4] border border-[#e0e0e0] rounded-lg px-3 py-2 text-[15px] text-[#161616] placeholder-[#6f6f6f] outline-none focus:border-[#0f62fe] transition-colors"
                        value={form[key as "projectCode" | "projectName"]}
                        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                        placeholder={placeholder}
                        autoComplete="off"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Preview selected project */}
              {form.selectedProjectId && form.selectedProjectId !== "__new__" && (
                <div className="flex gap-3 bg-[#f4f4f4] border border-[#e0e0e0] rounded-lg px-3 py-2">
                  <span className="text-[14px] font-mono text-[#0f62fe]">{form.projectCode}</span>
                  <span className="text-[14px] text-[#8d8d8d]">{form.projectName}</span>
                </div>
              )}
              <div>
                <label className="block text-[13px] text-[#8d8d8d] mb-1.5 uppercase tracking-wider">人員 *</label>
                <select
                  className="w-full bg-[#f4f4f4] border border-[#e0e0e0] rounded-lg px-3 py-2 text-[15px] text-[#161616] outline-none focus:border-[#0f62fe] transition-colors appearance-none cursor-pointer"
                  value={form.employeeName}
                  onChange={(e) => setForm((f) => ({ ...f, employeeName: e.target.value }))}
                >
                  <option value="" disabled className="text-[#6f6f6f]">選擇人員</option>
                  {(data?.employees ?? []).map((emp) => (
                    <option key={emp.id} value={emp.name}>{emp.name}</option>
                  ))}
                </select>
              </div>
              <p className="text-[13px] text-[#6f6f6f]">新增後可點擊計畫列格子設定各月分配工時。</p>

              {formError && (
                <p className="text-[#da1e28] text-[14px] bg-[#fff1f1] border border-[#ffd7d9] rounded-lg px-3 py-2">{formError}</p>
              )}

              <div className="flex justify-end gap-3 pt-1">
                <button
                  onClick={() => { setShowModal(false); setFormError(""); setForm({ projectCode: "", projectName: "", employeeName: "", selectedProjectId: "" }); }}
                  className="px-4 py-2 text-[15px] text-[#a8a8a8] border border-[#e0e0e0] rounded-lg hover:bg-[#e8e8e8] transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={addRow}
                  disabled={formLoading}
                  className="px-4 py-2 text-[15px] bg-[#0f62fe] hover:bg-[#0353e9] text-white rounded-lg transition-colors disabled:opacity-50"
                >
                  {formLoading ? "新增中..." : "新增"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Password Management Modal (admin only) */}
      {showPwModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center"
          onClick={(e) => { if (e.target === e.currentTarget) setShowPwModal(false); }}
        >
          <div className="bg-white border border-[#e0e0e0] rounded-2xl p-6 w-[420px] shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-[17px] font-semibold text-[#161616]">管理密碼</h2>
                <p className="text-[14px] text-[#8d8d8d] mt-0.5">為每位成員設定或重設登入密碼</p>
              </div>
              <button onClick={() => setShowPwModal(false)} className="text-[#6f6f6f] hover:text-[#161616] transition-colors">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-3">
              {(data?.employees ?? []).map((emp) => {
                const s = pwForms[emp.id] ?? { pw: "", loading: false, done: false, error: "" };
                return (
                  <div key={emp.id} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-[#edf5ff] border border-[#0f62fe] flex items-center justify-center text-[11px] font-bold text-[#0f62fe] shrink-0">
                        {initials(emp.name)}
                      </div>
                      <span className="text-[15px] text-[#161616] w-20 shrink-0">{emp.name}</span>
                      <input
                        type="password"
                        placeholder="新密碼（至少 6 字元）"
                        value={s.pw}
                        onChange={(e) => setPw(emp.id, { pw: e.target.value, error: "", done: false })}
                        onKeyDown={(e) => { if (e.key === "Enter") savePassword(emp); }}
                        className="flex-1 bg-[#f4f4f4] border border-[#e0e0e0] rounded-lg px-3 py-1.5 text-[14px] text-[#161616] placeholder-[#6f6f6f] outline-none focus:border-[#0f62fe] transition-colors"
                      />
                      <button
                        onClick={() => savePassword(emp)}
                        disabled={s.loading || !s.pw}
                        className="px-3 py-1.5 text-[14px] bg-[#0f62fe] hover:bg-[#0353e9] disabled:bg-[#e0e0e0] disabled:text-[#6f6f6f] text-white rounded-lg transition-colors shrink-0"
                      >
                        {s.done ? <Check size={15} /> : s.loading ? "..." : "設定"}
                      </button>
                    </div>
                    {s.error && <p className="text-[13px] text-[#da1e28] pl-8">{s.error}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
