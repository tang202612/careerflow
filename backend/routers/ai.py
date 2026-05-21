import os
import uuid
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from services.ai_service import extract_text_from_image, parse_job_details

router = APIRouter(prefix="/api/ai", tags=["ai"])

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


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

    # Save image to disk
    ext = os.path.splitext(file.filename or "screenshot.png")[1] or ".png"
    filename = f"{uuid.uuid4().hex}{ext}"
    filepath = UPLOAD_DIR / filename
    try:
        with open(filepath, "wb") as f:
            f.write(image_bytes)
    except OSError as e:
        raise HTTPException(status_code=500, detail=f"文件保存失败: {e}") from e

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
            screenshot_path=filename,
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
        screenshot_path=filename,
    )


@router.get("/images/{filename}")
async def get_image(filename: str):
    filepath = UPLOAD_DIR / filename
    if not filepath.exists():
        raise HTTPException(status_code=404, detail="图片不存在")
    return FileResponse(str(filepath))
