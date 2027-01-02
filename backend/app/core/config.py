# app/core/config.py
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Secrets
    SECRET_KEY: str
    GOOGLE_CLIENT_ID: str
    GOOGLE_CLIENT_SECRET: str
    OPENROUTER_API_KEY: str
    FERNET_SECRET: str

    # DB
    DATABASE_URL: str

    # Frontend
    FRONTEND_URL: str
    FRONTEND_DASHBOARD_URL: str

    # Embedding provider — works with any OpenAI-compatible API
    # Defaults: Jina AI (free 1M tokens/month, no credit card — jina.ai)
    # For OpenAI: set EMBEDDING_BASE_URL=https://api.openai.com/v1, EMBEDDING_MODEL=text-embedding-3-small, VECTOR_SIZE=1536
    EMBEDDING_API_KEY: str
    EMBEDDING_BASE_URL: str = "https://api.jina.ai/v1"
    EMBEDDING_MODEL: str = "jina-embeddings-v3"
    VECTOR_SIZE: int = 1024  # jina-embeddings-v3 default; use 1536 for OpenAI text-embedding-3-small.
    # The database column is created at this size, so set it before migrating.

    # Reranker — reuses EMBEDDING_API_KEY and EMBEDDING_BASE_URL (Jina provides both)
    # Set RERANKING_ENABLED=false to disable if using a non-Jina embedding provider
    RERANKING_ENABLED: bool = True
    RERANKER_MODEL: str = "jina-reranker-v2-base-multilingual"
    RERANKER_MIN_SCORE: float = 0.1  # cross-encoder scores differ from cosine; 0.1 filters truly irrelevant

    # Cookie settings (use secure=True + samesite=None in production)
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "Lax"

    # Sessions (sliding window). A token is valid for ACCESS_TOKEN_EXPIRE_MINUTES
    # after it was issued; every POST /auth/refresh issues a fresh one, so an
    # active user stays signed in while an idle one is signed out after this
    # window. SESSION_MAX_AGE_DAYS caps the whole session from the original
    # sign-in, after which the user must sign in again however active they are.
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days of inactivity
    SESSION_MAX_AGE_DAYS: int = 30

    class Config:
        env_file = ".env"
        # Ignore leftover variables, such as QDRANT_* from older setups.
        extra = "ignore"


settings = Settings()
