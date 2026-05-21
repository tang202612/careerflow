import base64
import io
import json
import re
import time
import requests
from config import settings

# ── LLM call constants ────────────────────────────────────────────

LLM_TEMPERATURE = 0.1      # Low temperature for deterministic extraction
LLM_MAX_TOKENS = 300       # Max tokens for JSON response (short format)
LLM_REQUEST_TIMEOUT = 30   # Seconds before HTTP timeout to LLM API

# ── Baidu OCR constants ───────────────────────────────────────────

BAIDU_TOKEN_URL = "https://aip.baidubce.com/oauth/2.0/token"
BAIDU_OCR_URL = "https://aip.baidubce.com/rest/2.0/ocr/v1/accurate_basic"
BAIDU_OCR_TIMEOUT = 15     # Seconds before HTTP timeout to Baidu OCR
BAIDU_TOKEN_TTL = 29 * 24 * 3600  # Baidu tokens live 30 days; refresh at 29

# ── OCR ────────────────────────────────────────────────────────

_baidu_token: str | None = None
_baidu_token_expiry: float = 0


def _get_baidu_access_token() -> str:
    """Fetch or reuse cached Baidu OAuth access token."""
    global _baidu_token, _baidu_token_expiry

    now = time.time()
    if _baidu_token and now < _baidu_token_expiry:
        return _baidu_token

    if not settings.baidu_ocr_api_key or not settings.baidu_ocr_secret_key:
        raise RuntimeError(
            "百度 OCR 未配置：请在 backend/.env 中设置 "
            "BAIDU_OCR_API_KEY 和 BAIDU_OCR_SECRET_KEY"
        )

    params = {
        "grant_type": "client_credentials",
        "client_id": settings.baidu_ocr_api_key,
        "client_secret": settings.baidu_ocr_secret_key,
    }
    try:
        resp = requests.get(BAIDU_TOKEN_URL, params=params, timeout=BAIDU_OCR_TIMEOUT)
        resp.raise_for_status()
        data = resp.json()
    except requests.RequestException as e:
        raise RuntimeError(f"百度 OCR Token 请求失败: {e}") from e

    if "access_token" not in data:
        raise RuntimeError(
            f"百度 OCR Token 响应异常: {data.get('error_description', data)}"
        )

    _baidu_token = data["access_token"]
    _baidu_token_expiry = now + BAIDU_TOKEN_TTL
    return _baidu_token


def _preprocess_for_ocr(image_bytes: bytes) -> bytes:
    """Resize oversized images and crop to top ~37.5% before OCR.

    Falls back to original bytes on any error so the pipeline isn't blocked.
    """
    try:
        from PIL import Image
    except ImportError:
        return image_bytes

    try:
        img = Image.open(io.BytesIO(image_bytes))
    except Exception:
        return image_bytes

    try:
        # Resize if width > 1280
        if img.width > 1280:
            ratio = 1280 / img.width
            new_h = int(img.height * ratio)
            img = img.resize((1280, new_h), Image.LANCZOS)

        # Crop top 37.5%
        crop_h = int(img.height * 0.375)
        img = img.crop((0, 0, img.width, crop_h))

        # Ensure compatible mode for JPEG output
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")

        out = io.BytesIO()
        img.save(out, format="JPEG", quality=85)
        return out.getvalue()
    except Exception:
        return image_bytes


def extract_text_from_image(image_bytes: bytes) -> str:
    """使用百度 AI 通用文字识别（高精度版）从图片提取文字。

    签名与返回类型保持不变，调用方无需修改。
    """
    if not image_bytes:
        return ""

    processed = _preprocess_for_ocr(image_bytes)
    token = _get_baidu_access_token()
    encoded = base64.b64encode(processed).decode("ascii")

    url = f"{BAIDU_OCR_URL}?access_token={token}"
    payload = {
        "image": encoded,
        "language_type": "CHN_ENG",
        "detect_direction": "false",
        "paragraph": "false",
    }

    try:
        resp = requests.post(
            url,
            data=payload,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
            timeout=BAIDU_OCR_TIMEOUT,
        )
        resp.raise_for_status()
        data = resp.json()
    except requests.RequestException as e:
        raise RuntimeError(f"百度 OCR 识别请求失败: {e}") from e

    # Token expired mid-flight — clear cache so next call refreshes
    if "error_code" in data and data["error_code"] in (110, 111):
        global _baidu_token, _baidu_token_expiry
        _baidu_token = None
        _baidu_token_expiry = 0
        raise RuntimeError(
            f"百度 OCR Token 已失效: {data.get('error_msg', data)}"
        )

    if "error_code" in data:
        raise RuntimeError(
            f"百度 OCR 返回错误 (code={data['error_code']}): "
            f"{data.get('error_msg', 'unknown')}"
        )

    words = data.get("words_result") or []
    return "\n".join(
        item["words"] for item in words if isinstance(item, dict) and "words" in item
    )


# ── LLM Parsing ─────────────────────────────────────────────────

SYSTEM_PROMPT = """你是一个精准的数据提取专家。从以下招聘信息文本中提取关键字段。

规则：
1. 只提取 company_name（公司名）、job_title（岗位名）、location（工作地点）三个字段。
2. 如果某个字段无法从文本中找到，将其值设为空字符串 ""。
3. 严格只返回一个 JSON 对象，不要包含任何 Markdown、代码块标记或额外解释。
4. JSON 键名必须使用英文：company_name, job_title, location。

示例输出：
{"company_name": "字节跳动", "job_title": "后端开发工程师", "location": "北京"}"""


def parse_job_details(ocr_text: str) -> dict[str, str]:
    if not ocr_text.strip():
        return {"company_name": "", "job_title": "", "location": ""}

    url = f"{settings.llm_api_base.rstrip('/')}/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.llm_api_key}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": settings.llm_model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": f"招聘信息文本：\n{ocr_text}"},
        ],
        "temperature": LLM_TEMPERATURE,
        "max_tokens": LLM_MAX_TOKENS,
        "response_format": {"type": "json_object"},
    }

    try:
        resp = requests.post(url, headers=headers, json=payload, timeout=LLM_REQUEST_TIMEOUT)
        resp.raise_for_status()
        data = resp.json()
        raw = data["choices"][0]["message"]["content"].strip()
    except (requests.RequestException, KeyError, IndexError) as e:
        raise RuntimeError(f"大模型请求失败: {e}") from e

    return _parse_json_response(raw)


def _parse_json_response(raw: str) -> dict[str, str]:
    # Attempt 1: direct parse
    try:
        result = json.loads(raw)
        return _clean_result(result)
    except json.JSONDecodeError:
        pass

    # Attempt 2: strip markdown code fences
    cleaned = re.sub(r"^```(?:json)?\s*", "", raw.strip())
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        result = json.loads(cleaned)
        return _clean_result(result)
    except json.JSONDecodeError:
        pass

    # Attempt 3: find first { ... } block
    match = re.search(r"\{[^{}]*\}", raw)
    if match:
        try:
            result = json.loads(match.group())
            return _clean_result(result)
        except json.JSONDecodeError:
            pass

    # Fallback: return empty values rather than crash
    return {"company_name": "", "job_title": "", "location": ""}


def _clean_result(result: dict) -> dict[str, str]:
    return {
        "company_name": str(result.get("company_name", "")).strip(),
        "job_title": str(result.get("job_title", "")).strip(),
        "location": str(result.get("location", "")).strip(),
    }
