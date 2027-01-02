import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.middleware.sessions import SessionMiddleware
from dotenv import load_dotenv


from app.api import upload, chat, status, auth, documents, user_api_key, feedback, conversations
from app.core.config import settings
from app.core.errors import install_error_handling
from app.core.rate_limit import limiter
from app.db.session import AsyncSessionLocal, get_db
from app.services.vector_store import check_vector_store

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format='{"time": "%(asctime)s", "level": "%(levelname)s", "logger": "%(name)s", "message": "%(message)s"}',
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Refuse to start against an unmigrated database, so a deploy made before
    # the migration fails visibly instead of serving broken search.
    async with AsyncSessionLocal() as session:
        await check_vector_store(session)

    yield


app = FastAPI(lifespan=lifespan)
app.state.limiter = limiter
install_error_handling(app)

app.add_middleware(
    SessionMiddleware,
    secret_key=settings.SECRET_KEY,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "X-Conversation-Id", "X-Fallback-Key", "Retry-After"],
)

app.include_router(auth.router, prefix="/auth", tags=["Auth"])
app.include_router(upload.router, prefix="/upload")
app.include_router(user_api_key.router, prefix="/api-key", tags=["User API Key"])
app.include_router(status.router, prefix="/status", tags=["Status"])
app.include_router(documents.router, prefix="/documents", tags=["Documents"])
app.include_router(conversations.router, prefix="/conversations", tags=["Conversations"])
app.include_router(chat.router, prefix="/chat")
app.include_router(feedback.router, prefix="/feedback", tags=["Feedback"])


@app.get("/")
def root():
    return {"message": "Personal Knowledge Assistant API"}


@app.get("/health", tags=["Health"])
async def health(db: AsyncSession = Depends(get_db)):
    try:
        await db.execute(text("SELECT 1"))
        return {"status": "ok", "db": "connected"}
    except Exception:
        raise HTTPException(status_code=503, detail="Database unavailable")
