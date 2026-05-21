"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { JobApplication } from "@/lib/types";
import { STATUSES } from "@/lib/types";
import { fetchJobs } from "@/services/api";
import AddJobModal from "@/components/AddJobModal";

const statusBadge: Record<string, string> = {
  已投递: "bg-blue-50/80 text-blue-500",
  待笔试: "bg-purple-50/80 text-purple-400",
  面试中: "bg-orange-50/80 text-orange-400",
  Offer: "bg-emerald-50/80 text-emerald-500",
  已终止: "bg-gray-100/70 text-gray-400",
};

const statusDot: Record<string, string> = {
  已投递: "bg-blue-400",
  待笔试: "bg-purple-400",
  面试中: "bg-orange-400",
  Offer: "bg-emerald-400",
  已终止: "bg-gray-300",
};

export default function Home() {
  const router = useRouter();
  const [jobs, setJobs] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchJobs({
        q: search || undefined,
        status: statusFilter || undefined,
        page_size: 200,
      });
      setJobs(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  return (
    <div className="flex-1 flex flex-col bg-[#fafafa]">
      {/* Top bar */}
      <div className="flex-shrink-0 sticky top-[72px] z-30 bg-[#fafafa]/80 backdrop-blur-xl">
        <div className="max-w-[1280px] mx-auto px-8 py-5 flex items-center gap-3">
          <div className="flex items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-sm">
              <svg
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#bbb] pointer-events-none"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z" />
              </svg>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索公司名或岗位..."
                className="w-full text-sm bg-black/[0.04] border-0 rounded-xl pl-10 pr-4 py-2.5 focus:outline-none focus:bg-black/[0.06] placeholder:text-[#bbb] transition-colors"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-sm bg-black/[0.04] border-0 rounded-xl px-3.5 py-2.5 text-[#888] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="">全部状态</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="text-sm px-4 py-2.5 bg-[#111] text-white rounded-xl hover:bg-black/85 transition-colors font-medium flex-shrink-0"
          >
            新建投递
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        <div className="max-w-[1280px] mx-auto px-8 pb-10">
          {error && (
            <div className="mb-4 p-3.5 bg-red-50 rounded-xl text-sm text-red-500">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center h-64 text-sm text-[#999]">
              加载中...
            </div>
          ) : jobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 gap-2">
              <p className="text-sm text-[#999]">暂无投递记录</p>
              <button
                onClick={() => setShowAddModal(true)}
                className="text-sm text-[#666] hover:text-[#111] transition-colors"
              >
                点击"新建投递"开始
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {jobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  onClick={() => router.push(`/job/${job.id}`)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <AddJobModal
          onClose={() => setShowAddModal(false)}
          onCreated={loadJobs}
        />
      )}
    </div>
  );
}

function JobCard({
  job,
  onClick,
}: {
  job: JobApplication;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="bg-white rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,.04)] hover:shadow-[0_4px_16px_rgba(0,0,0,.08)] hover:-translate-y-[1px] transition-all duration-200 cursor-pointer"
    >
      <div className="flex items-center gap-6 px-6 py-5">
        {/* Left: Info */}
        <div className="flex-1 min-w-0 flex items-center gap-5">
          {/* Company + Job title */}
          <div className="min-w-0 flex-shrink-0 w-52">
            <h3 className="text-[15px] font-semibold text-[#111] truncate">
              {job.company_name}
            </h3>
            <p className="text-[13px] text-[#666] truncate mt-0.5">
              {job.job_title}
            </p>
          </div>

          {/* Meta */}
          <div className="flex items-center gap-4 text-[13px] text-[#999] flex-1 min-w-0">
            {job.location && (
              <span className="truncate flex items-center gap-1">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="flex-shrink-0 text-[#ccc]">
                  <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                  <circle cx="12" cy="9" r="2.5" />
                </svg>
                {job.location}
              </span>
            )}
            {job.source_platform && (
              <span className="truncate hidden sm:inline">{job.source_platform}</span>
            )}
            <span className="truncate hidden sm:inline">{job.apply_date}</span>
          </div>
        </div>

        {/* Status badge */}
        <span
          className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium flex-shrink-0 ${
            statusBadge[job.status] || "bg-gray-100/80 text-gray-500"
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full inline-block ${
              statusDot[job.status] || "bg-gray-400"
            }`}
          />
          {job.status}
        </span>
      </div>
    </div>
  );
}
