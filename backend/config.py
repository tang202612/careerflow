from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://insur_user:insur_pass@localhost:5432/insur_jobtracker"
    llm_api_key: str = ""
    llm_api_base: str = "https://api.openai.com/v1"
    llm_model: str = "gpt-4o"
    baidu_ocr_api_key: str = ""
    baidu_ocr_secret_key: str = ""
    supabase_url: str = ""
    supabase_key: str = ""
    supabase_bucket: str = "screenshots"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()

if not settings.llm_api_key:
    print("WARNING: LLM_API_KEY is empty — AI screenshot parsing will not work.")
    print("  Set it in backend/.env or as environment variable.")

if not settings.baidu_ocr_api_key or not settings.baidu_ocr_secret_key:
    print("WARNING: BAIDU_OCR_API_KEY / BAIDU_OCR_SECRET_KEY is empty.")
    print("  Screenshot OCR will not work. Set them in backend/.env.")
