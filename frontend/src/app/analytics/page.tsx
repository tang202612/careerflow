"use client";

import { useState, useEffect, useMemo } from "react";
import type { JobApplication } from "@/lib/types";
import { fetchJobs } from "@/services/api";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

/* ────────────────────────────────────────────────────────────────
   Date / calendar helpers
   ──────────────────────────────────────────────────────────────── */

function toDateKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function mondayOf(d: Date) {
  const out = new Date(d);
  out.setDate(out.getDate() - out.getDay() + 1);
  return out;
}

function addDays(d: Date, n: number) {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
}

const EVENT_COLORS: Record<string, string> = {
  exam: "#a78bfa",
  interview: "#fb923c",
  offer: "#34d399",
};

const DAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"];
const DAY_NAMES = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/* ────────────────────────────────────────────────────────────────
   Calendar / event types
   ──────────────────────────────────────────────────────────────── */

interface CalendarEvent {
  time: string;
  type: "exam" | "interview" | "offer";
  label: string;
  company: string;
  jobTitle: string;
  hasConflict: boolean;
}

interface CalendarDay {
  dateStr: string;
  day: number;
  isCurrentMonth: boolean;
  events: CalendarEvent[];
  hasConflict: boolean;
}

/* ────────────────────────────────────────────────────────────────
   Page
   ──────────────────────────────────────────────────────────────── */

export default function AnalyticsPage() {
  const [jobs, setJobs] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [tooltipDay, setTooltipDay] = useState<{
    dateStr: string;
    events: CalendarEvent[];
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    fetchJobs({ page_size: 200 })
      .then((data) => setJobs(data.items))
      .catch((e) => setError(e instanceof Error ? e.message : "加载失败"))
      .finally(() => setLoading(false));
  }, []);

  /* ── KPIs ─────────────────────────────────────────────────── */

  const kpis = useMemo(() => {
    const total = jobs.length;
    const inPipeline = jobs.filter((j) =>
      ["待笔试", "面试中", "Offer"].includes(j.status)
    ).length;
    const enteredInterview = jobs.filter((j) =>
      ["面试中", "Offer"].includes(j.status)
    ).length;
    const offers = jobs.filter((j) => j.status === "Offer").length;
    return {
      total,
      pipelineRate: total > 0 ? ((inPipeline / total) * 100).toFixed(1) : "0",
      interviewRate:
        enteredInterview > 0
          ? ((offers / enteredInterview) * 100).toFixed(1)
          : "0",
      offers,
      inPipeline,
      enteredInterview,
    };
  }, [jobs]);

  /* ── Funnel ──────────────────────────────────────────────── */

  const funnelStages = useMemo(() => {
    const applied = jobs.length;
    const writtenTest = jobs.filter((j) =>
      ["待笔试", "面试中", "Offer"].includes(j.status)
    ).length;
    const interview = jobs.filter((j) =>
      ["面试中", "Offer"].includes(j.status)
    ).length;
    const offers = jobs.filter((j) => j.status === "Offer").length;
    return [
      { label: "已投递", value: applied, color: "#94a3b8" },
      { label: "待笔试", value: writtenTest, color: "#a78bfa" },
      { label: "面试中", value: interview, color: "#f59e0b" },
      { label: "Offer", value: offers, color: "#34d399" },
    ];
  }, [jobs]);

  /* ── Weekly trend ────────────────────────────────────────── */

  const weeklyData = useMemo(() => {
    const now = new Date();
    const weeks: { week: string; count: number }[] = [];
    for (let i = 19; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i * 7);
      const mon = mondayOf(d);
      weeks.push({ week: `${mon.getMonth() + 1}/${mon.getDate()}`, count: 0 });
    }
    jobs.forEach((j) => {
      const d = new Date(j.apply_date);
      const mon = mondayOf(d);
      const key = `${mon.getMonth() + 1}/${mon.getDate()}`;
      const entry = weeks.find((w) => w.week === key);
      if (entry) entry.count++;
    });
    return weeks;
  }, [jobs]);

  /* ── Events by day ───────────────────────────────────────── */

  const eventsByDay = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};

    jobs.forEach((j) => {
      const add = (dk: string, ev: CalendarEvent) => {
        if (!map[dk]) map[dk] = [];
        map[dk].push(ev);
      };

      if (j.exam_datetime) {
        add(j.exam_datetime.slice(0, 10), {
          time: j.exam_datetime.slice(11, 16),
          type: "exam",
          label: "笔试",
          company: j.company_name,
          jobTitle: j.job_title,
          hasConflict: false,
        });
      }
      j.stages?.forEach((s) => {
        if (s.stage_datetime) {
          add(s.stage_datetime.slice(0, 10), {
            time: s.stage_datetime.slice(11, 16),
            type: "interview",
            label: s.stage_name,
            company: j.company_name,
            jobTitle: j.job_title,
            hasConflict: false,
          });
        }
      });
      if (j.status === "Offer" && j.updated_at) {
        add(j.updated_at.slice(0, 10), {
          time: j.updated_at.slice(11, 16),
          type: "offer",
          label: "Offer",
          company: j.company_name,
          jobTitle: j.job_title,
          hasConflict: false,
        });
      }
    });

    // Sort + detect conflicts per day
    Object.values(map).forEach((events) => {
      events.sort((a, b) => a.time.localeCompare(b.time));
      for (let i = 0; i < events.length; i++) {
        for (let j = i + 1; j < events.length; j++) {
          const [ah, am] = events[i].time.split(":").map(Number);
          const [bh, bm] = events[j].time.split(":").map(Number);
          const diff = bh * 60 + bm - (ah * 60 + am);
          if (diff >= 0 && diff <= 60) {
            events[i].hasConflict = true;
            events[j].hasConflict = true;
          }
        }
      }
    });

    return map;
  }, [jobs]);

  /* ── Calendar data ───────────────────────────────────────── */

  const calendar = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDay = mondayOf(firstDay);
    const endDay = addDays(mondayOf(lastDay), 6);

    const weeks: { days: CalendarDay[] }[] = [];
    let cursor = new Date(startDay);

    while (cursor <= endDay) {
      const week: CalendarDay[] = [];
      for (let d = 0; d < 7; d++) {
        const dateStr = toDateKey(cursor);
        const events = eventsByDay[dateStr] || [];
        week.push({
          dateStr,
          day: cursor.getDate(),
          isCurrentMonth: cursor.getMonth() === month,
          events,
          hasConflict: events.some((e) => e.hasConflict),
        });
        cursor = addDays(cursor, 1);
      }
      weeks.push({ days: week });
    }

    return { weeks, month, year };
  }, [eventsByDay, calendarMonth]);

  /* ── Monthly stats ───────────────────────────────────────── */

  const monthlyStats = useMemo(() => {
    const now = new Date();
    const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    let applications = 0;
    let exams = 0;
    let interviews = 0;
    let offers = 0;

    jobs.forEach((j) => {
      if (j.apply_date?.startsWith(thisMonth)) applications++;
      if (j.exam_datetime?.startsWith(thisMonth)) exams++;
      j.stages?.forEach((s) => {
        if (s.stage_datetime?.startsWith(thisMonth)) interviews++;
      });
      if (j.status === "Offer" && j.updated_at?.startsWith(thisMonth)) offers++;
    });

    return { applications, exams, interviews, offers };
  }, [jobs]);

  /* ── Selected date events ────────────────────────────────── */

  const dayEvents = useMemo(() => {
    const target = selectedDate || toDateKey(new Date());
    return eventsByDay[target] || [];
  }, [eventsByDay, selectedDate]);

  const selectedDateObj = selectedDate ? new Date(selectedDate + "T00:00:00") : new Date();
  const selectedDisplay = selectedDate
    ? `${selectedDateObj.getMonth() + 1}月${selectedDateObj.getDate()}日 ${DAY_NAMES[selectedDateObj.getDay()]}`
    : `${new Date().getMonth() + 1}月${new Date().getDate()}日 ${DAY_NAMES[new Date().getDay()]}`;

  const hasConflict = dayEvents.some((e) => e.hasConflict);

  /* ── Render ──────────────────────────────────────────────── */

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-[#999]">
        加载中...
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[#fafafa]">
      <div className="max-w-[1280px] mx-auto p-8 space-y-8">
        <h1 className="text-lg font-semibold text-[#111]">数据看板</h1>

        {error && (
          <div className="p-3.5 bg-red-50 rounded-xl text-sm text-red-500">
            {error}
          </div>
        )}

        {/* ── KPI Cards ──────────────────────────────────────── */}
        <div className="grid grid-cols-4 gap-4">
          <KpiCard label="总投递数" value={kpis.total} subtitle={`${kpis.inPipeline} 流程中`} />
          <KpiCard label="流程转化率" value={`${kpis.pipelineRate}%`} subtitle={`${kpis.inPipeline} / ${kpis.total}`} accent="blue" />
          <KpiCard label="面试转化率" value={`${kpis.interviewRate}%`} subtitle={`${kpis.offers} Offer / ${kpis.enteredInterview} 面试`} accent="orange" />
          <KpiCard label="Offer" value={kpis.offers} subtitle="已获 Offer 数量" accent="green" />
        </div>

        {/* ── Charts row ─────────────────────────────────────── */}
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-2 bg-white rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,.04)] p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-[#111]">投递趋势</h3>
              <span className="text-xs text-[#aaa]">近 20 周 · 按周统计</span>
            </div>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={weeklyData} margin={{ top: 4, right: 0, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#111" stopOpacity={0.12} />
                    <stop offset="100%" stopColor="#111" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f5f5f5" />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: "#bbb" }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#bbb" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, borderRadius: 12, border: "1px solid #ececec", boxShadow: "0 4px 16px rgba(0,0,0,.08)", padding: "8px 12px" }}
                  labelStyle={{ color: "#999", marginBottom: 2 }}
                />
                <Area type="monotone" dataKey="count" stroke="#111" strokeWidth={2} fill="url(#areaGrad)" activeDot={{ r: 4, fill: "#111", stroke: "#fff", strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Funnel */}
          <div className="flex flex-col">
            <h3 className="text-sm font-semibold text-[#111] mb-5 px-1">转化漏斗</h3>
            <div className="flex-1 flex flex-col items-center justify-center gap-0">
              {funnelStages.map((stage, i) => {
                const prev = i > 0 ? funnelStages[i - 1].value : stage.value;
                const rate = prev > 0 ? ((stage.value / prev) * 100).toFixed(0) : "100";
                return (
                  <div key={stage.label} className="w-full flex flex-col items-center">
                    <div className="w-full bg-white rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,.04)] hover:shadow-[0_6px_24px_rgba(0,0,0,.09)] hover:-translate-y-[2px] transition-all duration-200 p-5 flex items-center gap-4 cursor-default">
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: stage.color }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-medium text-[#111]">{stage.label}</p>
                        <p className="text-[11px] text-[#bbb] mt-0.5">转化率 {rate}%</p>
                      </div>
                      <p className="text-[32px] font-bold text-[#111] tracking-tight flex-shrink-0 leading-none">{stage.value}</p>
                    </div>
                    {i < funnelStages.length - 1 && (
                      <div className="h-9 flex items-center justify-center relative">
                        <div className="w-px h-full bg-[#e8e8e8]" />
                        <svg width="8" height="6" viewBox="0 0 8 6" fill="none" className="absolute bottom-0 text-[#ddd]">
                          <path d="M0 0l4 6 4-6z" fill="currentColor" />
                        </svg>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Activity Heatmap + Detail Panel ─────────────────── */}
        <div className="bg-white rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,.04)] p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-semibold text-[#111]">活动日历</h3>
            {/* Monthly quick stats */}
            <div className="flex items-center gap-5 text-xs text-[#bbb]">
              <span>{new Date().getMonth() + 1}月投递 <b className="text-[#888]">{monthlyStats.applications}</b></span>
              <span>笔试 <b className="text-[#888]">{monthlyStats.exams}</b></span>
              <span>面试 <b className="text-[#888]">{monthlyStats.interviews}</b></span>
              <span>Offer <b className="text-[#888]">{monthlyStats.offers}</b></span>
            </div>
          </div>

          <div className="flex gap-6">
            {/* ── Left: Mini Calendar ──────────────────────────── */}
            <div
              className="flex-shrink-0 select-none"
              style={{ width: "44%" }}
              onMouseLeave={() => setTooltipDay(null)}
            >
              {/* Month navigation */}
              <div className="flex items-center justify-between mb-3 px-1">
                <button
                  onClick={() =>
                    setCalendarMonth((p) =>
                      p.month === 0
                        ? { year: p.year - 1, month: 11 }
                        : { year: p.year, month: p.month - 1 }
                    )
                  }
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-black/[0.04] text-[#999] hover:text-[#333] transition-colors"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M15 18l-6-6 6-6" />
                  </svg>
                </button>
                <span className="text-[13px] font-semibold text-[#111]">
                  {calendarMonth.year}年{calendarMonth.month + 1}月
                </span>
                <button
                  onClick={() =>
                    setCalendarMonth((p) =>
                      p.month === 11
                        ? { year: p.year + 1, month: 0 }
                        : { year: p.year, month: p.month + 1 }
                    )
                  }
                  className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-black/[0.04] text-[#999] hover:text-[#333] transition-colors"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </button>
              </div>

              {/* Day-of-week headers */}
              <div className="grid grid-cols-7 mb-1.5">
                {DAY_LABELS.map((l, i) => (
                  <div
                    key={i}
                    className="text-center text-[10px] text-[#bbb] py-1"
                  >
                    {l}
                  </div>
                ))}
              </div>

              {/* Day grid */}
              <div className="grid grid-cols-7 gap-y-1">
                {calendar.weeks.map((week, wi) =>
                  week.days.map((day, di) => {
                    const isSelected = selectedDate === day.dateStr;
                    const today = toDateKey(new Date());
                    const isToday = day.dateStr === today;
                    const eventCount = day.events.length;
                    const visibleEvents = day.events.slice(0, 3);
                    const overflow = Math.max(0, eventCount - 3);

                    return (
                      <div
                        key={`${wi}-${di}`}
                        onClick={() =>
                          setSelectedDate(
                            selectedDate === day.dateStr ? null : day.dateStr
                          )
                        }
                        onMouseEnter={(e) => {
                          if (eventCount > 0) {
                            setTooltipDay({
                              dateStr: day.dateStr,
                              events: day.events,
                              x: (e.target as HTMLElement).getBoundingClientRect().left,
                              y: (e.target as HTMLElement).getBoundingClientRect().top,
                            });
                          }
                        }}
                        onMouseLeave={() => setTooltipDay(null)}
                        className={`
                          relative flex flex-col items-center py-1 rounded-lg cursor-pointer
                          transition-colors duration-150
                          ${!day.isCurrentMonth ? "opacity-25 pointer-events-none" : ""}
                          ${isSelected ? "bg-[#111] text-white" : "hover:bg-black/[0.03]"}
                        `}
                      >
                        {/* Date number */}
                        <span
                          className={`
                            text-[12px] leading-none mt-0.5
                            ${isSelected ? "text-white font-semibold" : day.isCurrentMonth ? "text-[#333]" : "text-[#ccc]"}
                            ${isToday && !isSelected ? "w-6 h-6 flex items-center justify-center rounded-full bg-[#111] text-white font-semibold" : ""}
                          `}
                        >
                          {day.day}
                        </span>

                        {/* Event dots */}
                        {eventCount > 0 && (
                          <div className="flex items-center gap-0.5 mt-1">
                            {visibleEvents.map((ev, ei) => (
                              <span
                                key={ei}
                                className={`inline-block w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                                  ev.hasConflict ? "ring-1 ring-red-300" : ""
                                }`}
                                style={{
                                  backgroundColor:
                                    ev.type === "exam"
                                      ? EVENT_COLORS.exam
                                      : ev.type === "interview"
                                      ? EVENT_COLORS.interview
                                      : EVENT_COLORS.offer,
                                }}
                              />
                            ))}
                            {overflow > 0 && (
                              <span
                                className={`text-[8px] leading-none ml-0.5 ${isSelected ? "text-white/60" : "text-[#999]"}`}
                              >
                                +{overflow}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Conflict indicator */}
                        {day.hasConflict && (
                          <span
                            className={`absolute top-0.5 right-0.5 w-1 h-1 rounded-full ${isSelected ? "bg-red-300" : "bg-red-400"}`}
                          />
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Legend */}
              <div className="flex items-center gap-3 mt-3 px-1 text-[10px] text-[#bbb]">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: EVENT_COLORS.exam }} />
                  笔试
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: EVENT_COLORS.interview }} />
                  面试
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: EVENT_COLORS.offer }} />
                  Offer
                </span>
                <span className="flex items-center gap-1 ml-auto">
                  <span className="w-1 h-1 rounded-full bg-red-400" />
                  时间冲突
                </span>
              </div>

              {/* Tooltip */}
              {tooltipDay && (
                <div
                  className="fixed z-50 pointer-events-none bg-[#111] text-white text-xs rounded-lg px-3 py-2.5 shadow-lg min-w-[160px]"
                  style={{ left: tooltipDay.x - 20, top: tooltipDay.y - 80 }}
                >
                  <p className="font-medium mb-1.5">{tooltipDay.dateStr}</p>
                  <div className="space-y-1 text-white/70">
                    {tooltipDay.events.length > 0 ? (
                      tooltipDay.events.map((ev, i) => (
                        <div key={i} className="flex items-center gap-1.5">
                          <span
                            className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                            style={{
                              backgroundColor:
                                ev.type === "exam"
                                  ? EVENT_COLORS.exam
                                  : ev.type === "interview"
                                  ? EVENT_COLORS.interview
                                  : EVENT_COLORS.offer,
                            }}
                          />
                          <span className="tabular-nums">{ev.time}</span>
                          <span>{ev.label}</span>
                          {ev.hasConflict && (
                            <span className="text-red-400 text-[10px]">冲突</span>
                          )}
                        </div>
                      ))
                    ) : (
                      <p>无安排</p>
                    )}
                  </div>
                  <p className="text-white/40 text-[10px] mt-1.5">点击查看详情</p>
                </div>
              )}
            </div>

            {/* ── Right: Daily Schedule Timeline ───────────────── */}
            <div className="flex-1 min-w-0 bg-[#fafafa] rounded-xl p-5">
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="text-sm font-semibold text-[#111]">{selectedDisplay}</h4>
                  <p className="text-xs text-[#bbb] mt-0.5">
                    {dayEvents.length > 0
                      ? `${dayEvents.length} 项安排`
                      : "暂无安排"}
                  </p>
                </div>
                {hasConflict && (
                  <span className="inline-flex items-center gap-1 text-xs text-red-500 bg-red-50 px-2.5 py-1 rounded-full font-medium">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 9v4M12 17h.01" />
                      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                    </svg>
                    存在时间冲突
                  </span>
                )}
              </div>

              {/* Timeline */}
              {dayEvents.length > 0 ? (
                <div className="relative">
                  {dayEvents.map((ev, i) => {
                    const typeColor =
                      ev.type === "exam"
                        ? EVENT_COLORS.exam
                        : ev.type === "interview"
                        ? EVENT_COLORS.interview
                        : EVENT_COLORS.offer;
                    const typeBg =
                      ev.type === "exam"
                        ? "bg-purple-50 text-purple-500"
                        : ev.type === "interview"
                        ? "bg-orange-50 text-orange-500"
                        : "bg-emerald-50 text-emerald-500";

                    return (
                      <div key={i} className="flex gap-3">
                        {/* Left rail */}
                        <div className="flex flex-col items-center flex-shrink-0">
                          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: typeColor }} />
                          {i < dayEvents.length - 1 && (
                            <div className="w-px flex-1 bg-[#e5e5e5] mt-1" />
                          )}
                        </div>
                        {/* Content */}
                        <div className={`flex-1 min-w-0 ${i < dayEvents.length - 1 ? "pb-5" : ""}`}>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-[13px] font-medium text-[#111] tabular-nums">
                              {ev.time}
                            </span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${typeBg}`}>
                              {ev.label}
                            </span>
                            {ev.hasConflict && (
                              <span className="text-[10px] text-red-500 bg-red-50 px-1.5 py-0.5 rounded-full font-medium">
                                冲突
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#888]">
                            {ev.company} — {ev.jobTitle}
                          </p>
                          {ev.hasConflict && (
                            <p className="text-[10px] text-red-400 mt-0.5">
                              与前/后安排间隔不足 60 分钟
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ddd" strokeWidth="1.5" className="mb-3">
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                  <p className="text-xs text-[#ccc]">
                    {selectedDate ? "该日暂无安排" : "今日暂无安排"}
                  </p>
                  <p className="text-[10px] text-[#ddd] mt-1">
                    {selectedDate ? "选择其他日期查看详情" : "点击日历中高亮日期查看"}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   KPI Card
   ──────────────────────────────────────────────────────────────── */

function KpiCard({
  label,
  value,
  subtitle,
  accent,
}: {
  label: string;
  value: string | number;
  subtitle?: string;
  accent?: "blue" | "orange" | "green";
}) {
  const accentColor =
    accent === "blue"
      ? "text-blue-500"
      : accent === "orange"
      ? "text-orange-500"
      : accent === "green"
      ? "text-emerald-500"
      : "text-[#111]";
  return (
    <div className="bg-white rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,.04)] p-6">
      <p className="text-xs text-[#999] mb-2">{label}</p>
      <p className={`text-[32px] font-bold tracking-tight leading-none ${accentColor}`}>{value}</p>
      {subtitle && <p className="text-xs text-[#bbb] mt-2">{subtitle}</p>}
    </div>
  );
}
