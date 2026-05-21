import type {
  JobApplication,
  JobListResponse,
  AiUploadResponse,
  InterviewNote,
  InterviewStage,
} from "@/lib/types";

const BASE = process.env.NEXT_PUBLIC_API_URL || "/_/backend/api";

/** @deprecated 图片已迁移至 Supabase Storage，screenshot_path 存储完整 URL */
export const IMAGE_BASE = `${BASE}/ai/images`;

/** 返回图片的完整 URL，兼容旧数据中仅保存文件名的情况 */
export function getImageUrl(screenshotPath: string): string {
  if (!screenshotPath) return "";
  if (screenshotPath.startsWith("http")) return screenshotPath;
  return `${IMAGE_BASE}/${screenshotPath}`;
}

async function request<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    let message = "Request failed";
    if (typeof body?.detail === "string") {
      message = body.detail;
    } else if (Array.isArray(body?.detail)) {
      message = body.detail.map((e: { msg?: string }) => e.msg || JSON.stringify(e)).join("; ");
    } else if (body?.detail) {
      message = JSON.stringify(body.detail);
    } else if (body) {
      message = JSON.stringify(body);
    }
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// ── Jobs ───────────────────────────────────────────────────────

export function fetchJobs(params?: {
  status?: string;
  q?: string;
  page?: number;
  page_size?: number;
}) {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.q) sp.set("q", params.q);
  if (params?.page) sp.set("page", String(params.page));
  if (params?.page_size) sp.set("page_size", String(params.page_size));
  const qs = sp.toString();
  return request<JobListResponse>(`/jobs${qs ? `?${qs}` : ""}`);
}

export function fetchJob(id: number) {
  return request<JobApplication>(`/jobs/${id}`);
}

export function createJob(data: Record<string, unknown>) {
  return request<JobApplication>("/jobs", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateJob(id: number, data: Record<string, unknown>) {
  return request<JobApplication>(`/jobs/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteJob(id: number) {
  return request<void>(`/jobs/${id}`, { method: "DELETE" });
}

export function addNote(jobId: number, content: string) {
  return request<InterviewNote>(`/jobs/${jobId}/notes`, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export function updateNote(
  jobId: number,
  noteId: number,
  content: string
) {
  return request<InterviewNote>(`/jobs/${jobId}/notes/${noteId}`, {
    method: "PUT",
    body: JSON.stringify({ content }),
  });
}

export function deleteNote(jobId: number, noteId: number) {
  return request<void>(`/jobs/${jobId}/notes/${noteId}`, { method: "DELETE" });
}

// ── Stages ───────────────────────────────────────────────────

export function addStage(
  jobId: number,
  data: { stage_name: string; stage_datetime: string | null; sort_order: number }
) {
  return request<InterviewStage>(`/jobs/${jobId}/stages`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateStage(
  jobId: number,
  stageId: number,
  data: { stage_name: string; stage_datetime: string | null; sort_order: number }
) {
  return request<InterviewStage>(`/jobs/${jobId}/stages/${stageId}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteStage(jobId: number, stageId: number) {
  return request<void>(`/jobs/${jobId}/stages/${stageId}`, { method: "DELETE" });
}

// ── AI ─────────────────────────────────────────────────────────

export function aiUpload(file: File) {
  const form = new FormData();
  form.append("file", file);
  return fetch(`${BASE}/ai/upload`, {
    method: "POST",
    body: form,
  }).then(async (res) => {
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Upload failed");
    }
    return res.json() as Promise<AiUploadResponse>;
  });
}
