"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import type { JobApplication, InterviewNote, InterviewStage } from "@/lib/types";
import {
  fetchJob,
  updateJob,
  deleteJob,
  addNote,
  updateNote,
  deleteNote,
  addStage,
  updateStage,
  deleteStage,
} from "@/services/api";
import { IMAGE_BASE } from "@/services/api";

/* ────────────────────────────────────────────────────────────────
   System status timeline
   ──────────────────────────────────────────────────────────────── */

const SYSTEM_STATUSES = ["已投递", "待笔试", "面试中", "Offer", "已终止"] as const;

const STATUS_COLORS: Record<string, string> = {
  已投递: "#60a5fa",
  待笔试: "#a78bfa",
  面试中: "#fb923c",
  Offer: "#34d399",
  已终止: "#d4d4d4",
};

function getStatusIndex(status: string): number {
  return SYSTEM_STATUSES.indexOf(status as (typeof SYSTEM_STATUSES)[number]);
}

/* ────────────────────────────────────────────────────────────────
   Page
   ──────────────────────────────────────────────────────────────── */

export default function JobDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);

  const [job, setJob] = useState<JobApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [noteText, setNoteText] = useState("");
  const [addingNote, setAddingNote] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [interviewExpanded, setInterviewExpanded] = useState(true);

  useEffect(() => {
    fetchJob(id)
      .then(setJob)
      .catch((e) => setError(e instanceof Error ? e.message : "加载失败"))
      .finally(() => setLoading(false));
  }, [id]);

  const refresh = useCallback(async () => {
    try {
      const updated = await fetchJob(id);
      setJob(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "刷新失败");
    }
  }, [id]);

  async function handleUpdate(fields: Record<string, unknown>) {
    if (!job) return;
    setSaving(true);
    try {
      const updated = await updateJob(job.id, fields);
      setJob(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddNote() {
    if (!noteText.trim() || !job) return;
    setAddingNote(true);
    try {
      await addNote(job.id, noteText.trim());
      setNoteText("");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "添加失败");
    } finally {
      setAddingNote(false);
    }
  }

  async function handleUpdateNote(noteId: number, content: string) {
    if (!job) return;
    await updateNote(job.id, noteId, content);
    await refresh();
  }

  async function handleDeleteNote(noteId: number) {
    if (!job) return;
    await deleteNote(job.id, noteId);
    await refresh();
  }

  async function handleDelete() {
    if (!job || !confirm("确认删除该投递记录？此操作不可撤销。")) return;
    try {
      await deleteJob(job.id);
      router.push("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "删除失败");
    }
  }

  async function handleAddInterviewNode() {
    if (!job) return;
    try {
      const count = job.stages?.length || 0;
      await addStage(job.id, {
        stage_name: `待${count + 1}面`,
        stage_datetime: null,
        sort_order: count,
      });
      setInterviewExpanded(true);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "添加面试节点失败");
    }
  }

  async function handleStatusAdvance(newStatus: string) {
    setStatusMenuOpen(false);
    if (!job || newStatus === job.status) return;
    if (newStatus === "Offer" || newStatus === "已终止") {
      setInterviewExpanded(false);
    }
    await handleUpdate({ status: newStatus });
  }

  async function handleStageNameChange(stage: InterviewStage, name: string) {
    try {
      await updateStage(job!.id, stage.id, {
        stage_name: name,
        stage_datetime: stage.stage_datetime,
        sort_order: stage.sort_order,
      });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "更新阶段名称失败");
    }
  }

  async function handleStageDtChange(stage: InterviewStage, dt: string) {
    try {
      await updateStage(job!.id, stage.id, {
        stage_name: stage.stage_name,
        stage_datetime: dt ? dt + ":00" : null,
        sort_order: stage.sort_order,
      });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "更新时间失败");
    }
  }

  async function handleDeleteStage(stageId: number) {
    if (!job) return;
    try {
      await deleteStage(job.id, stageId);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "删除面试节点失败");
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-[#999]">
        加载中...
      </div>
    );
  }

  if (error && !job) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4">
        <p className="text-sm text-red-500">{error}</p>
        <button
          onClick={() => router.push("/")}
          className="text-sm text-[#666] hover:text-[#111] transition-colors"
        >
          ← 返回列表
        </button>
      </div>
    );
  }

  if (!job) return null;

  const currentIdx = getStatusIndex(job.status);
  const isInterviewActive = job.status === "面试中";
  const hasInterviewNodes = job.stages && job.stages.length > 0;

  return (
    <div className="flex-1 overflow-y-auto bg-[#fafafa]">
      <div className="max-w-2xl mx-auto px-6 py-10 space-y-10">
        {/* Back */}
        <button
          onClick={() => router.push("/")}
          className="text-sm text-[#bbb] hover:text-[#555] transition-colors"
        >
          ← 返回投递列表
        </button>

        {error && (
          <div className="p-3.5 bg-red-50 rounded-xl text-sm text-red-500">
            {error}
          </div>
        )}

        {/* ── Info Card ───────────────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,.04)] p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="flex-1 min-w-0">
              <EditableField
                value={job.company_name}
                onSave={(v) => handleUpdate({ company_name: v })}
                className="text-xl font-bold text-[#111]"
                placeholder="公司名"
              />
              <div className="mt-1">
                <EditableField
                  value={job.job_title}
                  onSave={(v) => handleUpdate({ job_title: v })}
                  className="text-[15px] text-[#555]"
                  placeholder="岗位名"
                />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4 text-[13px] text-[#999]">
            <EditableField
              value={job.location}
              onSave={(v) => handleUpdate({ location: v })}
              className="text-[13px] text-[#999]"
              placeholder="地点"
            />
            <span className="text-[#ddd]">·</span>
            <EditableField
              value={job.source_platform}
              onSave={(v) => handleUpdate({ source_platform: v })}
              className="text-[13px] text-[#999]"
              placeholder="来源"
            />
            <span className="text-[#ddd]">·</span>
            <InlineDateEdit
              value={job.apply_date}
              onSave={(v) => handleUpdate({ apply_date: v })}
            />
          </div>
        </div>

        {/* ── System Status Timeline ──────────────────────────── */}
        <div>
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-semibold text-[#111]">流程时间轴</h3>
            <StatusSelector
              currentStatus={job.status}
              open={statusMenuOpen}
              onToggle={() => setStatusMenuOpen(!statusMenuOpen)}
              onSelect={handleStatusAdvance}
              saving={saving}
            />
          </div>

          <div className="bg-white rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,.04)] p-6">
            <div className="relative">
              {SYSTEM_STATUSES.map((status, i) => {
                const achieved = i <= currentIdx;
                const isCurrent = i === currentIdx;
                const hidden =
                  (status === "已终止" && job.status !== "已终止") ||
                  (status === "Offer" && job.status === "已终止");
                // last visible: all subsequent statuses are hidden
                const isLast =
                  SYSTEM_STATUSES.slice(i + 1).every(
                    (s) =>
                      (s === "已终止" && job.status !== "已终止") ||
                      (s === "Offer" && job.status === "已终止")
                  );

                if (hidden) return null;

                return (
                  <SystemStatusDot
                    key={status}
                    status={status}
                    achieved={achieved}
                    isCurrent={isCurrent}
                    isLast={isLast}
                    dateStr={
                      status === "已投递" ? job.apply_date :
                      status === "待笔试" && achieved ? (job.exam_datetime?.slice(0, 10) || undefined) :
                      undefined
                    }
                    examDatetime={status === "待笔试" ? job.exam_datetime : null}
                    onExamDtChange={(v) => handleUpdate({ exam_datetime: v ? v + ":00" : null })}
                  />
                );
              })}
            </div>

            {currentIdx === 0 && (
              <p className="text-xs text-[#ccc] mt-5 ml-[19px] pl-8">
                点击上方按钮推进流程状态
              </p>
            )}
          </div>
        </div>

        {/* ── Interview Sub-Panel ──────────────────────────────── */}
        {isInterviewActive && (
          <InterviewSubPanel
            stages={job.stages || []}
            expanded={interviewExpanded}
            onToggle={() => setInterviewExpanded(!interviewExpanded)}
            onAddNode={handleAddInterviewNode}
            onStageNameChange={handleStageNameChange}
            onStageDtChange={handleStageDtChange}
            onDeleteStage={handleDeleteStage}
            active
          />
        )}

        {(job.status === "Offer" || job.status === "已终止") && hasInterviewNodes && (
          <InterviewSubPanel
            stages={job.stages || []}
            expanded={interviewExpanded}
            onToggle={() => setInterviewExpanded(!interviewExpanded)}
            onStageNameChange={handleStageNameChange}
            onStageDtChange={handleStageDtChange}
            onDeleteStage={handleDeleteStage}
            active={false}
          />
        )}

        {/* ── Notes / Comments ────────────────────────────────── */}
        <div>
          <h3 className="text-sm font-semibold text-[#111] mb-5">
            备注与复盘
            {job.notes && job.notes.length > 0 && (
              <span className="text-[#bbb] font-normal ml-1.5">
                {job.notes.length}
              </span>
            )}
          </h3>

          {/* Add note input */}
          <div className="flex gap-3 mb-6">
            <div className="flex flex-col items-center flex-shrink-0">
              <div className="w-2.5 h-2.5 rounded-full bg-[#d4d4d4] mt-2 flex-shrink-0" />
            </div>
            <div className="flex-1 flex gap-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="添加备注或面试复盘..."
                className="flex-1 text-sm bg-white border border-[#ececec] rounded-xl px-4 py-2.5 focus:outline-none focus:border-[#ccc] focus:ring-2 focus:ring-black/5 placeholder:text-[#bbb] transition-all"
                onKeyDown={(e) => e.key === "Enter" && handleAddNote()}
              />
              <button
                onClick={handleAddNote}
                disabled={addingNote || !noteText.trim()}
                className="text-sm px-4 py-2.5 bg-[#111] text-white rounded-xl hover:bg-black/85 disabled:opacity-30 transition-all font-medium flex-shrink-0"
              >
                {addingNote ? "..." : "发送"}
              </button>
            </div>
          </div>

          {/* Comment stream */}
          {job.notes && job.notes.length > 0 && (
            <div className="relative">
              {job.notes.map((note: InterviewNote, i: number) => (
                <CommentItem
                  key={note.id}
                  note={note}
                  isLast={i === job.notes!.length - 1}
                  onSave={(v) => handleUpdateNote(note.id, v)}
                  onDelete={() => handleDeleteNote(note.id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* ── Screenshot ──────────────────────────────────────── */}
        <div>
          <h3 className="text-sm font-semibold text-[#111] mb-4">原始截图</h3>
          {job.screenshot_path ? (
            <div
              onClick={() => setLightboxOpen(true)}
              className="bg-white rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,.04)] overflow-hidden cursor-pointer hover:shadow-[0_4px_16px_rgba(0,0,0,.08)] transition-all duration-200"
            >
              <img
                src={`${IMAGE_BASE}/${job.screenshot_path}`}
                alt="原始截图"
                className="w-full max-h-48 object-cover"
              />
              <p className="text-xs text-[#bbb] px-5 py-3">点击查看原图</p>
            </div>
          ) : (
            <p className="text-sm text-[#ccc]">暂无截图</p>
          )}
        </div>

        {/* ── Delete ──────────────────────────────────────────── */}
        <div className="flex justify-end pt-2">
          <button
            onClick={handleDelete}
            className="text-sm text-[#ccc] hover:text-red-400 transition-colors"
          >
            删除记录
          </button>
        </div>
      </div>

      {/* Image Lightbox */}
      {lightboxOpen && job.screenshot_path && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-8 cursor-pointer"
          onClick={() => setLightboxOpen(false)}
        >
          <img
            src={`${IMAGE_BASE}/${job.screenshot_path}`}
            alt="原始截图（原始大小）"
            className="max-w-full max-h-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <button
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 text-white text-2xl hover:text-gray-300 transition-colors"
          >
            &times;
          </button>
        </div>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   Status Selector
   ──────────────────────────────────────────────────────────────── */

function StatusSelector({
  currentStatus,
  open,
  onToggle,
  onSelect,
  saving,
}: {
  currentStatus: string;
  open: boolean;
  onToggle: () => void;
  onSelect: (s: string) => void;
  saving: boolean;
}) {
  return (
    <div className="relative">
      <button
        onClick={onToggle}
        disabled={saving}
        className="text-xs px-3 py-1.5 bg-[#111] text-white rounded-lg hover:bg-black/85 transition-colors font-medium flex items-center gap-1.5"
      >
        推进状态
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}>
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={onToggle} />
          <div className="absolute right-0 top-full mt-1.5 w-36 bg-white rounded-xl shadow-[0_8px_30px_rgba(0,0,0,.12)] border border-[#ececec] py-1.5 z-50 animate-[fadeIn_150ms_ease-out]">
            <p className="px-3 py-1 text-[11px] text-[#aaa] font-medium">切换状态</p>
            {SYSTEM_STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => onSelect(s)}
                disabled={s === currentStatus}
                className={`w-full text-left px-3 py-1.5 text-[13px] transition-colors hover:bg-[#f5f5f5] ${
                  s === currentStatus
                    ? "text-[#bbb] cursor-default"
                    : "text-[#666]"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: STATUS_COLORS[s] }}
                  />
                  {s}
                  {s === currentStatus && (
                    <span className="text-[10px] text-[#ccc] ml-auto">当前</span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   System Status Dot
   ──────────────────────────────────────────────────────────────── */

function SystemStatusDot({
  status,
  achieved,
  isCurrent,
  isLast,
  dateStr,
  examDatetime,
  onExamDtChange,
}: {
  status: string;
  achieved: boolean;
  isCurrent: boolean;
  isLast: boolean;
  dateStr?: string;
  examDatetime: string | null;
  onExamDtChange: (v: string) => void;
}) {
  const color = STATUS_COLORS[status] || "#e5e5e5";
  const dotColor = achieved ? color : "#e5e5e5";

  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center flex-shrink-0">
        <div
          className={`w-3 h-3 rounded-full flex-shrink-0 z-10 transition-all duration-500 ${
            isCurrent ? "ring-2 ring-offset-2 ring-black/10" : ""
          }`}
          style={{ backgroundColor: dotColor }}
        />
        {!isLast && (
          <div
            className="w-px flex-1 mt-1 transition-colors duration-500"
            style={{ backgroundColor: achieved ? color : "#e8e8e8" }}
          />
        )}
      </div>

      <div className={`flex-1 min-w-0 ${isLast ? "pb-0" : "pb-8"}`}>
        <div className="flex items-center gap-3">
          <span
            className={`text-sm font-medium transition-colors duration-300 ${
              achieved ? "text-[#111]" : "text-[#ccc]"
            }`}
          >
            {status}
          </span>
          {isCurrent && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/5 text-[#888] font-medium animate-[fadeIn_300ms_ease-out]">
              当前
            </span>
          )}
        </div>

        {status === "已投递" && dateStr && (
          <p className="text-xs text-[#bbb] mt-1">{dateStr}</p>
        )}

        {status === "待笔试" && achieved && (
          <div className="mt-1.5 max-w-xs">
            <DateTimeInput
              value={examDatetime ? examDatetime.slice(0, 16) : ""}
              onChange={onExamDtChange}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   Interview Sub-Panel
   ──────────────────────────────────────────────────────────────── */

function InterviewSubPanel({
  stages,
  expanded,
  onToggle,
  onAddNode,
  onStageNameChange,
  onStageDtChange,
  onDeleteStage,
  active,
}: {
  stages: InterviewStage[];
  expanded: boolean;
  onToggle: () => void;
  onAddNode?: () => void;
  onStageNameChange: (s: InterviewStage, v: string) => void;
  onStageDtChange: (s: InterviewStage, v: string) => void;
  onDeleteStage: (id: number) => void;
  active: boolean;
}) {
  return (
    <div className="bg-white rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,.04)] overflow-hidden transition-all duration-300">
      {/* Header */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-6 py-4 hover:bg-[#fafafa] transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: active ? STATUS_COLORS["面试中"] : "#d4d4d4" }}
          />
          <h3 className="text-sm font-semibold text-[#111]">
            {active ? "面试中 · 子流程" : "历史面试流程"}
          </h3>
          <span className="text-xs text-[#bbb]">{stages.length} 轮</span>
        </div>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className={`text-[#bbb] transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {/* Content */}
      <div
        className={`overflow-hidden transition-all duration-300 ${
          expanded ? "max-h-[2000px] opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <div className="px-6 pb-5">
          <div className="w-full h-px bg-[#f0f0f0] mb-4" />

          {stages.length === 0 ? (
            <p className="text-xs text-[#ccc] py-4 text-center">
              暂无面试节点，点击下方按钮添加
            </p>
          ) : (
            <div className="relative">
              {stages.map((stage, i) => (
                <InterviewNode
                  key={stage.id}
                  stage={stage}
                  isLast={i === stages.length - 1}
                  active={active}
                  onStageNameChange={onStageNameChange}
                  onStageDtChange={onStageDtChange}
                  onDeleteStage={onDeleteStage}
                />
              ))}
            </div>
          )}

          {active && onAddNode && (
            <button
              onClick={onAddNode}
              className="mt-3 ml-[19px] pl-8 text-xs text-[#999] hover:text-[#111] transition-colors flex items-center gap-1.5 group"
            >
              <span className="w-4 h-4 rounded-full border border-dashed border-[#d4d4d4] group-hover:border-[#999] flex items-center justify-center transition-colors">
                <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </span>
              新增面试环节
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   Interview Node (single round)
   ──────────────────────────────────────────────────────────────── */

function InterviewNode({
  stage,
  isLast,
  active,
  onStageNameChange,
  onStageDtChange,
  onDeleteStage,
}: {
  stage: InterviewStage;
  isLast: boolean;
  active: boolean;
  onStageNameChange: (s: InterviewStage, v: string) => void;
  onStageDtChange: (s: InterviewStage, v: string) => void;
  onDeleteStage: (id: number) => void;
}) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");

  const color = active ? STATUS_COLORS["面试中"] : "#d4d4d4";

  return (
    <div className="flex gap-4 group/node">
      <div className="flex flex-col items-center flex-shrink-0">
        <div
          className="w-2 h-2 rounded-full flex-shrink-0 z-10"
          style={{ backgroundColor: color }}
        />
        {!isLast && <div className="w-px flex-1 bg-[#e8e8e8] mt-1" />}
      </div>

      <div className={`flex-1 min-w-0 ${isLast ? "pb-0" : "pb-5"}`}>
        <div className="flex items-center gap-2">
          {active ? (
            editingName ? (
              <input
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={() => {
                  setEditingName(false);
                  if (draftName.trim() && draftName !== stage.stage_name) {
                    onStageNameChange(stage, draftName.trim());
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setEditingName(false);
                    if (draftName.trim() && draftName !== stage.stage_name) {
                      onStageNameChange(stage, draftName.trim());
                    }
                  }
                }}
                autoFocus
                className="text-sm font-medium text-[#111] bg-[#f5f5f5] border-0 rounded-lg px-2 py-0.5 w-32 focus:outline-none"
              />
            ) : (
              <button
                onClick={() => {
                  setDraftName(stage.stage_name);
                  setEditingName(true);
                }}
                className="text-sm font-medium text-[#111] hover:bg-[#f5f5f5] rounded-lg px-2 py-0.5 -mx-2 transition-colors cursor-text"
              >
                {stage.stage_name}
              </button>
            )
          ) : (
            <span className="text-sm font-medium text-[#999]">{stage.stage_name}</span>
          )}

          {active && (
            <button
              onClick={() => onDeleteStage(stage.id)}
              className="text-[11px] text-[#ccc] hover:text-red-400 transition-colors opacity-0 group-hover/node:opacity-100"
            >
              删除
            </button>
          )}
        </div>

        <div className="mt-1 max-w-xs">
          <DateTimeInput
            value={stage.stage_datetime ? stage.stage_datetime.slice(0, 16) : ""}
            onChange={(v) => onStageDtChange(stage, v)}
          />
        </div>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   Comment Item
   ──────────────────────────────────────────────────────────────── */

function CommentItem({
  note,
  isLast,
  onSave,
  onDelete,
}: {
  note: InterviewNote;
  isLast: boolean;
  onSave: (v: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.content);
  const [deleting, setDeleting] = useState(false);

  function handleSave() {
    setEditing(false);
    if (draft.trim() && draft !== note.content) {
      onSave(draft.trim());
    }
  }

  function handleDelete() {
    setDeleting(true);
    setTimeout(() => onDelete(), 200);
  }

  return (
    <div
      className={`flex gap-3 transition-all duration-200 ${
        deleting ? "opacity-0 -translate-x-2 scale-95" : ""
      }`}
    >
      {/* Left rail: dot + connector line */}
      <div className="flex flex-col items-center flex-shrink-0">
        <div className="w-2 h-2 rounded-full bg-[#d4d4d4] mt-2 flex-shrink-0" />
        {!isLast && <div className="w-px flex-1 bg-[#e8e8e8] mt-2" />}
      </div>

      {/* Content */}
      <div className={`flex-1 min-w-0 ${isLast ? "pb-0" : "pb-5"}`}>
        {editing ? (
          <div className="space-y-2.5">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              autoFocus
              rows={3}
              className="text-sm bg-[#f5f5f5] border-0 rounded-xl px-4 py-3 w-full focus:outline-none focus:bg-[#eee] resize-none transition-colors"
            />
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                className="text-xs px-3 py-1.5 bg-[#111] text-white rounded-lg hover:bg-black/85 transition-colors font-medium"
              >
                保存
              </button>
              <button
                onClick={() => {
                  setEditing(false);
                  setDraft(note.content);
                }}
                className="text-xs px-3 py-1.5 bg-[#f0f0f0] text-[#666] rounded-lg hover:bg-[#e5e5e5] transition-colors"
              >
                取消
              </button>
            </div>
          </div>
        ) : (
          <div
            onClick={() => {
              setDraft(note.content);
              setEditing(true);
            }}
            className="group/card relative bg-white rounded-xl border border-[#ececec] px-4 py-3 cursor-pointer hover:border-[#d4d4d4] hover:shadow-[0_2px_8px_rgba(0,0,0,.04)] transition-all duration-200"
          >
            <p className="text-sm text-[#333] whitespace-pre-wrap leading-relaxed pr-8">
              {note.content}
            </p>
            <div className="flex items-center justify-between mt-2.5">
              <p className="text-[11px] text-[#bbb]">
                {new Date(note.created_at).toLocaleString("zh-CN", {
                  month: "2-digit",
                  day: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>

            {/* Delete button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                handleDelete();
              }}
              className="absolute top-2.5 right-2.5 w-7 h-7 flex items-center justify-center rounded-lg opacity-0 group-hover/card:opacity-100 hover:bg-red-50 transition-all duration-150 text-[#bbb] hover:text-red-400"
              title="删除备注"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────
   Shared input primitives
   ──────────────────────────────────────────────────────────────── */

function DateTimeInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  function openPicker() {
    const input = inputRef.current;
    if (!input) return;
    if (typeof input.showPicker === "function") {
      input.showPicker();
    } else {
      input.focus();
      input.click();
    }
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.value) {
      onChange(e.target.value);
      e.target.blur();
    }
  }

  const display = value
    ? new Date(value + ":00").toLocaleString("zh-CN", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "设置时间";

  const hasValue = !!value;

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events
    <div
      onClick={openPicker}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") openPicker();
      }}
      className={`inline-flex items-center gap-1.5 h-8 rounded-lg transition-colors cursor-pointer px-2.5 -ml-2.5 ${
        hasValue
          ? "text-[#555] hover:bg-[#f5f5f5]"
          : "text-[#bbb] hover:bg-[#f5f5f5]"
      }`}
    >
      {hasValue && (
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="flex-shrink-0 text-[#bbb]"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      )}
      <span className="text-xs">{display}</span>
      <input
        ref={inputRef}
        type="datetime-local"
        defaultValue={value}
        onChange={handleInputChange}
        className="sr-only"
      />
    </div>
  );
}

function EditableField({
  value,
  onSave,
  className,
  placeholder,
}: {
  value: string;
  onSave: (v: string) => void;
  className?: string;
  placeholder?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  function handleBlur() {
    setEditing(false);
    if (draft !== value && draft.trim()) {
      onSave(draft.trim());
    }
  }

  return editing ? (
    <input
      type="text"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={handleBlur}
      onKeyDown={(e) => e.key === "Enter" && handleBlur()}
      autoFocus
      className={`bg-[#f5f5f5] border-0 rounded-lg px-2 py-1 focus:outline-none ${className}`}
    />
  ) : (
    <span
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      className={`cursor-pointer hover:bg-[#f5f5f5] rounded-lg px-2 py-0.5 -mx-2 transition-colors inline-block ${
        !value ? "text-[#bbb] italic" : ""
      } ${className || ""}`}
      title="点击编辑"
    >
      {value || placeholder || "—"}
    </span>
  );
}

function InlineDateEdit({
  value,
  onSave,
}: {
  value: string;
  onSave: (v: string) => void;
}) {
  return (
    <span className="inline-flex items-center">
      <input
        type="date"
        defaultValue={value}
        onBlur={(e) => {
          if (e.target.value !== value) onSave(e.target.value);
        }}
        className="text-[13px] text-[#999] bg-transparent border-0 p-0 focus:outline-none cursor-pointer hover:text-[#555] transition-colors"
      />
    </span>
  );
}
