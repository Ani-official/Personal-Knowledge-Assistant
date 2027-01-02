# EvidentiaAI

Ask questions about your own documents and get answers that link to the page they came from. Built with FastAPI (Python) on the backend and Next.js (React) on the frontend.

Live site: https://evidentiaai.vercel.app

---

## Features
- **User Authentication**: Email/password & Google OAuth login
- **File Upload**: Upload PDF, text, Markdown and HTML files, up to 10 MB each. Scanned PDFs without text are not supported
- **Document Parsing & Embedding**: Text is extracted page by page, split into chunks, embedded with Jina AI (or any OpenAI-compatible provider) and stored in PostgreSQL with pgvector
- **Chat with Your Notes**: RAG-powered chat over one document or all of them, with answers streamed from OpenRouter
- **Cited Evidence**: Each answer comes with the passages used; open one to read its page
- **Says When It Doesn't Know**: If no passage is relevant enough, the app says so instead of guessing
- **Re-ranking**: When searching across all documents, results are re-ranked before they reach the model
- **API Key Encryption**: Securely store and use your own LLM API keys
- **Subscription Plans**: Free users have upload limits; 'pro' tier allows more
- **Status Tracking**: Check document processing status

---

## Tech Stack
- **Backend**: FastAPI, SQLAlchemy, Alembic, httpx
- **Search**: pgvector (vectors), Jina AI (embeddings and re-ranking)
- **Database**: PostgreSQL (via asyncpg)
- **Frontend**: Next.js (App Router), React, TypeScript, TailwindCSS, Radix UI
- **Other**: Google OAuth, JWT, python-dotenv, encryption (cryptography/fernet)

---

## Directory Structure
```
backend/     # FastAPI app & services
frontend/    # Next.js frontend app
```

---

## Getting Started

### Prerequisites
- Python 3.12+
- Node.js (v18+ recommended)
- PostgreSQL with the [pgvector](https://github.com/pgvector/pgvector) extension, 0.7 or newer (Neon includes it)
- API keys for Jina AI (embeddings) and OpenRouter (language models)

### Backend Setup
1. Install dependencies:
   ```bash
   cd backend
   pip install -r requirements.txt
   ```
2. Configure `.env` (see below)
3. Run database migrations:
   ```bash
   alembic upgrade head
   ```
4. Start the server:
   ```bash
   uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```

### Frontend Setup
1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Start the dev server:
   ```bash
   npm run dev
   ```
3. Visit http://localhost:3000

---

## Environment Variables (Backend)
Create a `.env` file in `backend/` root:
```
SECRET_KEY=your_secret_key
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_secret
OPENROUTER_API_KEY=your_openrouter_key
FERNET_SECRET=your_fernet_secret_for_encryption
DATABASE_URL=postgresql+asyncpg://user:password@localhost/dbname
FRONTEND_URL=http://localhost:3000
FRONTEND_DASHBOARD_URL=http://localhost:3000/dashboard
EMBEDDING_API_KEY=your_jina_key
```
Optional settings and their defaults are in `backend/.env.example` and `backend/app/core/config.py`. The frontend reads the API address from `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`).

---

## API Overview

### Auth
- `POST /auth/signup`: Email/password registration; returns a session like login (201)
- `POST /auth/login`: Login with password
- `POST /auth/refresh`: Exchange a valid token for a fresh one (sliding session)
- `GET /auth/login/google`: Google OAuth login
- `GET /auth/google/callback`: Google OAuth callback; redirects to the frontend with `#token=…` or `#error=<CODE>`
- `GET /auth/me`: Get current user info
- `POST /auth/logout`: Log out on every device (revokes all of the account's tokens server-side)

**Sessions.** A token is valid for 7 days (`ACCESS_TOKEN_EXPIRE_MINUTES`). While the app is open, it refreshes the token at most hourly, so an active user stays signed in. A user who doesn't open the app for 7 days must sign in again. Every session also ends 30 days after the original sign-in (`SESSION_MAX_AGE_DAYS`), however active the user is. When a session ends, the user sees `/auth/session-expired`, which then sends them to `/login`.

**Errors.** Every error response has the same shape, with a stable machine-readable code:
```json
{ "error": { "code": "AUTH_TOKEN_EXPIRED", "message": "…", "status": 401, "request_id": "…" }, "detail": "…" }
```
Auth codes include `AUTH_TOKEN_MISSING`, `AUTH_TOKEN_INVALID`, `AUTH_TOKEN_EXPIRED`, `AUTH_USER_NOT_FOUND`, `AUTH_SESSION_REVOKED`, `AUTH_INVALID_CREDENTIALS`, `AUTH_USE_GOOGLE_SIGNIN`, `AUTH_EMAIL_TAKEN`, `AUTH_EMAIL_INVALID`, `AUTH_PASSWORD_TOO_SHORT`, `AUTH_PASSWORD_TOO_LONG` and `AUTH_OAUTH_*`. General codes include `VALIDATION_FAILED`, `RATE_LIMITED`, `NOT_FOUND` and `INTERNAL_ERROR`. The full list is in `backend/app/core/errors.py`. Every response also carries an `X-Request-ID` header.

### Documents
- `POST /upload`: Upload a PDF, text, Markdown or HTML document
- `GET /documents`: List user’s documents
- `DELETE /documents/{doc_id}`: Delete a document
- `GET /documents/{doc_id}/pages/{page_number}`: Text of one page, for the reader
- `GET /status/{doc_id}`: Status of document processing

### API Keys
- `POST /api-key`: Set user's LLM API key (encrypted)
- `GET /api-key`: Retrieve user's API key (decrypted)
- `GET /api-key/status`: Whether a key is saved, without returning it

### Chat
- `POST /chat`: Ask a question. Body: `question`, `scope` (`document` or `workspace`), `doc_id` (document scope only), and optional `conversation_id`, `model` and `api_key`. Streams the answer, then its sources, as server-sent events.

### Conversations
- `GET /conversations`: List saved conversations
- `POST /conversations`: Start a conversation
- `GET /conversations/{conversation_id}`: Read one with its messages
- `PATCH /conversations/{conversation_id}`: Rename
- `DELETE /conversations/{conversation_id}`: Delete

---

## Running Tests
```bash
# Backend (uses in-memory SQLite; never touches the real database)
cd backend
pip install -r requirements-dev.txt
pytest

# Also run the vector search tests, against a Postgres with pgvector
TEST_PGVECTOR_URL=postgresql+asyncpg://user:password@localhost/testdb pytest

# Frontend
cd frontend
npm test
```

---

## How it Works
1. An uploaded file is read page by page (or in sections, for files without pages) and split into overlapping chunks. Each chunk keeps its page number.
2. The chunks are embedded in the background and stored in PostgreSQL along with the page text. The original file is not kept.
3. A question is embedded and the closest chunks are fetched with pgvector. When searching all documents, each document's best chunk is always a candidate (up to 80 documents), and the candidates are re-ranked and every relevant document gets a place.
4. If the best match scores too low, the app says it couldn't find the answer and does not call the model.
5. Otherwise the chunks are sent to the model, and the answer streams back with its sources.

Users can save their own OpenRouter key, which is stored encrypted. Without one, the app uses the server's key.

---

## Contribution
Pull requests are welcome. For major changes, please open an issue first to discuss your ideas/review design.

---

## License
MIT
