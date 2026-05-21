export const STATUSES = [
  "已投递",
  "待笔试",
  "面试中",
  "Offer",
  "已终止",
] as const;

export type ApplicationStatus = (typeof STATUSES)[number];

export interface InterviewNote {
  id: number;
  application_id: number;
  content: string;
  created_at: string;
}

export interface InterviewStage {
  id: number;
  application_id: number;
  stage_name: string;
  stage_datetime: string | null;
  sort_order: number;
}

export interface JobApplication {
  id: number;
  company_name: string;
  job_title: string;
  location: string;
  source_platform: string;
  apply_date: string;
  status: string;
  exam_datetime: string | null;
  screenshot_path: string;
  is_manual_entry: boolean;
  created_at: string;
  updated_at: string;
  notes: InterviewNote[];
  stages: InterviewStage[];
}

export interface JobListResponse {
  items: JobApplication[];
  total: number;
}

export interface AiUploadResponse {
  ocr_text: string;
  company_name: string;
  job_title: string;
  location: string;
  screenshot_path: string;
}
