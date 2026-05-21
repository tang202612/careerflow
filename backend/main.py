from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from routers.jobs import router as jobs_router
from routers.ai import router as ai_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        Base.metadata.create_all(bind=engine)
    except Exception:
        print("WARNING: Could not connect to database. Tables will be created when DB is available.")
    yield


app = FastAPI(
    title="Insur-JobTracker API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(jobs_router)
app.include_router(ai_router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "Insur-JobTracker"}
