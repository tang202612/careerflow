"use client";

import { useState, useRef } from "react";
import { aiUpload, createJob } from "@/services/api";
import type { AiUploadResponse } from "@/lib/types";
import { STATUSES } from "@/lib/types";

interface Props {
  onClose: () => void;
  onCreated: () => void;
}

type Tab = "ai" | "manual";

const emptyForm = {
  company_name: "",
  job_title: "",
  location: "",
  source_platform: "",
  apply_date: new Date().toISOString().slice(0, 10),
  status: "已投递",
  screenshot_path: "",
};

export default function AddJobModal({ onClose, onCreated }: Props) {
  const [tab, setTab] = useState<Tab>("ai");

  return (
    <div
      className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        {/* Header with tabs */}
        <div className="flex border-b">
          <TabButton active={tab === "ai"} onClick={() => setTab("ai")}>
            AI 截图录入
          </TabButton>
          <TabButton active={tab === "manual"} onClick={() => setTab("manual")}>
            手动录入
          </TabButton>
          <button
            onClick={onClose}
            className="ml-auto px-4 text-gray-400 hover:text-gray-600 text-xl"
          >
            &times;
          </button>
        </div>

        {tab === "ai" ? (
          <AiTab onClose={onClose} onCreated={onCreated} />
        ) : (
          <ManualTab onClose={onClose} onCreated={onCreated} />
        )}
      </div>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-5 py-3 text-sm font-medium transition-colors ${
        active
          ? "text-gray-900 border-b-2 border-gray-900"
          : "text-gray-400 hover:text-gray-600"
      }`}
    >
      {children}
    </button>
  );
}

// ── AI Tab ─────────────────────────────────────────────────────

function AiTab({ onClose, onCreated }: Props) {
  const [uploading, setUploading] = useState(false);
  const [ocrText, setOcrText] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [filled, setFilled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setError("");
    setUploading(true);
    try {
      const result: AiUploadResponse = await aiUpload(file);
      setOcrText(result.ocr_text);
      setForm({
        company_name: result.company_name || "",
        job_title: result.job_title || "",
        location: result.location || "",
        source_platform: "",
        apply_date: new Date().toISOString().slice(0, 10),
        status: "已投递",
        screenshot_path: result.screenshot_path || "",
      });
      setFilled(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "上传失败");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      await createJob(form);
      onCreated();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 space-y-4">
      {error && (
        <div className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</div>
      )}

      {/* Upload area */}
      {!filled && (
        <div
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) handleFile(f);
          }}
          className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
            uploading
              ? "border-gray-200 bg-gray-50"
              : "border-gray-300 hover:border-gray-400 hover:bg-gray-50"
          }`}
        >
          {uploading ? (
            <div className="space-y-2">
              <div className="animate-spin w-6 h-6 border-2 border-gray-300 border-t-gray-900 rounded-full mx-auto" />
              <p className="text-sm text-gray-500">OCR 识别中...</p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-sm text-gray-600">拖拽截图到此处，或点击上传</p>
              <p className="text-xs text-gray-400">支持 PNG / JPG</p>
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
        </div>
      )}

      {/* OCR raw text */}
      {ocrText && (
        <div>
          <div className="text-xs text-gray-400 mb-1">OCR 识别原文</div>
          <div className="text-xs text-gray-500 bg-gray-50 rounded-lg p-2 max-h-20 overflow-y-auto leading-relaxed">
            {ocrText}
          </div>
        </div>
      )}

      {/* Editable form */}
      {filled && (
        <div className="space-y-3">
          <FormFields form={form} onChange={(f) => setForm({ ...form, ...f })} />
          <div className="flex gap-2 pt-2">
            <button
              onClick={() => { setFilled(false); setOcrText(""); setForm(emptyForm); }}
              className="flex-1 text-sm py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              重新上传
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 text-sm py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-40"
            >
              {saving ? "保存中..." : "确认保存"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Manual Tab ─────────────────────────────────────────────────

function ManualTab({ onClose, onCreated }: Props) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSave() {
    if (!form.company_name.trim() || !form.job_title.trim()) {
      setError("公司名和岗位名为必填项");
      return;
    }
    setSaving(true);
    try {
      await createJob(form);
      onCreated();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6 space-y-4">
      {error && (
        <div className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</div>
      )}
      <FormFields form={form} onChange={(f) => setForm({ ...form, ...f })} />
      <div className="flex gap-2 pt-2">
        <button
          onClick={onClose}
          className="flex-1 text-sm py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
        >
          取消
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex-1 text-sm py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-40"
        >
          {saving ? "保存中..." : "确认保存"}
        </button>
      </div>
    </div>
  );
}

// ── Shared Form Fields ─────────────────────────────────────────

function FormFields({
  form,
  onChange,
}: {
  form: typeof emptyForm;
  onChange: (f: Partial<typeof emptyForm>) => void;
}) {
  return (
    <>
      <Input
        label="公司名 *"
        value={form.company_name}
        onChange={(v) => onChange({ company_name: v })}
        placeholder="例如：字节跳动"
      />
      <Input
        label="岗位名 *"
        value={form.job_title}
        onChange={(v) => onChange({ job_title: v })}
        placeholder="例如：后端开发工程师"
      />
      <Input
        label="工作地点"
        value={form.location}
        onChange={(v) => onChange({ location: v })}
        placeholder="例如：北京"
      />
      <Input
        label="来源平台"
        value={form.source_platform}
        onChange={(v) => onChange({ source_platform: v })}
        placeholder="例如：BOSS直聘"
      />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-gray-400 block mb-0.5">投递日期</label>
          <input
            type="date"
            value={form.apply_date}
            onChange={(e) => onChange({ apply_date: e.target.value })}
            className="w-full text-sm border rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-gray-300"
          />
        </div>
        <div>
          <label className="text-xs text-gray-400 block mb-0.5">状态</label>
          <select
            value={form.status}
            onChange={(e) => onChange({ status: e.target.value })}
            className="w-full text-sm border rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-gray-300"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>
    </>
  );
}

function Input({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="text-xs text-gray-400 block mb-0.5">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full text-sm border rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-gray-300"
      />
    </div>
  );
}
