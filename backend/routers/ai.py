import os
import uuid
from fastapi import APIRouter, UploadFile, File, HTTPException
from pydantic import BaseModel
from services.ai_service import extract_text_from_image, parse_job_details
from supabase import create_client, Client
from config import settings

router = APIRouter(prefix="/api/ai", tags=["ai"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

_supabase: Client | None = None


def _get_supabase() -> Client:
    global _supabase
    if _supabase is None:
        if not settings.supabase_url or not settings.supabase_key:
            raise HTTPException(
                status_code=500,
                detail="Supabase 未配置：请设置 SUPABASE_URL 和 SUPABASE_KEY 环境变量",
            )
        _supabase = create_client(settings.supabase_url, settings.supabase_key)
    return _supabase


class UploadResult(BaseModel):
    ocr_text: str
    company_name: str
    job_title: str
    location: str
    screenshot_path: str


@router.post("/upload", response_model=UploadResult)
async def ai_upload(file: UploadFile = File(...)):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="仅支持图片文件")

    image_bytes = await file.read()

    if len(image_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail=f"文件大小不能超过 {MAX_UPLOAD_BYTES // (1024 * 1024)} MB")

    # Upload to Supabase Storage
    ext = os.path.splitext(file.filename or "screenshot.png")[1] or ".png"
    filename = f"{uuid.uuid4().hex}{ext}"

    supabase = _get_supabase()
    try:
        supabase.storage.from_(settings.supabase_bucket).upload(
            path=filename,
            file=image_bytes,
            file_options={"content-type": file.content_type or "image/png"},
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"图片上传到 Supabase 失败: {e}") from e

    public_url = supabase.storage.from_(settings.supabase_bucket).get_public_url(filename)

    # Step 1: OCR
    try:
        ocr_text = extract_text_from_image(image_bytes)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"OCR 识别失败: {e}") from e

    if not ocr_text.strip():
        return UploadResult(
            ocr_text="",
            company_name="",
            job_title="",
            location="",
            screenshot_path=public_url,
        )

    # Step 2: LLM extraction
    try:
        parsed = parse_job_details(ocr_text)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"大模型解析失败: {e}") from e

    return UploadResult(
        ocr_text=ocr_text,
        company_name=parsed.get("company_name", ""),
        job_title=parsed.get("job_title", ""),
        location=parsed.get("location", ""),
        screenshot_path=public_url,
    )
