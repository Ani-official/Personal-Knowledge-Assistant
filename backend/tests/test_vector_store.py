"""
Vector storage against a real Postgres with pgvector.

Skipped unless TEST_PGVECTOR_URL is set, for example
postgresql+asyncpg://postgres@localhost/test. Everything happens in a temporary
schema that is dropped afterwards; the vector extension is left installed.
"""
import os
import uuid

import pytest
from sqlalchemy import delete, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.models.document import Document
from app.models.document_chunk import DocumentChunk
from app.models.document_page import DocumentPage
from app.models.user import User
from app.services import rag
from app.services.vector_store import add_chunks, check_vector_store, search_chunks
from app.utils.compression import compress_text

URL = os.environ.get("TEST_PGVECTOR_URL")
pytestmark = pytest.mark.skipif(not URL, reason="TEST_PGVECTOR_URL is not set")


def vec(similarity: float) -> list[float]:
    """A unit vector with the given cosine similarity to QUERY."""
    return [similarity, (1 - similarity**2) ** 0.5] + [0.0] * (settings.VECTOR_SIZE - 2)


QUERY = vec(1.0)


@pytest.fixture
async def maker():
    schema = f"test_{uuid.uuid4().hex}"
    admin = create_async_engine(URL)
    async with admin.begin() as conn:
        await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
        await conn.execute(text(f"CREATE SCHEMA {schema}"))
    engine = create_async_engine(
        URL, connect_args={"server_settings": {"search_path": f"{schema},public"}}
    )
    try:
        async with engine.begin() as conn:
            for model in (User, Document, DocumentPage, DocumentChunk):
                await conn.run_sync(model.__table__.create)
        yield sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    finally:
        await engine.dispose()
        async with admin.begin() as conn:
            await conn.execute(text(f"DROP SCHEMA {schema} CASCADE"))
        await admin.dispose()


@pytest.fixture
async def db(maker):
    async with maker() as session:
        session.add(User(email="a@example.com"))
        await session.flush()
        yield session


async def add_doc(db, doc_id: str, similarities: list[float]):
    db.add(Document(doc_id=doc_id, filename=f"{doc_id}.pdf", user_email="a@example.com"))
    await db.flush()
    chunks = [{"text": f"{doc_id}-{i}", "page": i + 1} for i in range(len(similarities))]
    await add_chunks(db, doc_id, chunks, [vec(s) for s in similarities])


async def test_returns_closest_chunks_of_the_document_only(db):
    await add_doc(db, "a", [0.2, 0.9, 0.5])
    await add_doc(db, "b", [0.99])
    hits = await search_chunks(db, ["a"], QUERY, 2)
    assert [h["text"] for h in hits] == ["a-1", "a-2"]
    assert hits[0]["score"] == pytest.approx(0.9, abs=0.001)
    assert (hits[0]["doc_id"], hits[0]["chunk"], hits[0]["page"]) == ("a", 1, 2)


async def test_large_document_does_not_crowd_out_a_small_one(db):
    await add_doc(db, "big", [0.9 - i / 1000 for i in range(150)])
    await add_doc(db, "small", [0.5, 0.4])
    hits = await search_chunks(db, ["big", "small"], QUERY, 8)
    assert len(hits) == 8
    assert [h["text"] for h in hits] == [f"big-{i}" for i in range(7)] + ["small-0"]


async def test_deleting_a_document_deletes_its_chunks(db):
    await add_doc(db, "a", [0.5])
    await add_doc(db, "b", [0.5])
    await db.execute(delete(Document).where(Document.doc_id == "a"))
    assert (await db.scalars(select(DocumentChunk.doc_id))).all() == ["b"]


async def test_check_reports_wrong_size_and_missing_table(db, monkeypatch):
    await check_vector_store(db)
    monkeypatch.setattr(settings, "VECTOR_SIZE", 7)
    with pytest.raises(RuntimeError, match="VECTOR_SIZE is 7"):
        await check_vector_store(db)
    await db.execute(text("DROP TABLE document_chunks"))
    with pytest.raises(RuntimeError, match="missing"):
        await check_vector_store(db)


async def test_upload_then_workspace_search(db, maker, monkeypatch):
    async def fake_embed(texts):
        return [vec(0.9) if "apple" in t else vec(0.1) for t in texts]

    monkeypatch.setattr(rag, "embed_texts", fake_embed)
    monkeypatch.setattr(rag, "AsyncSessionLocal", maker)
    monkeypatch.setattr(settings, "RERANKING_ENABLED", False)
    for doc_id in ("a", "b"):
        db.add(Document(doc_id=doc_id, filename=doc_id, user_email="a@example.com"))
    await db.commit()

    await rag.embed_and_store([compress_text("pears"), compress_text("apple pie")], "a")
    await rag.embed_and_store([compress_text("apple juice")], "b")

    statuses = await db.scalars(select(Document.status))
    assert statuses.all() == ["done", "done"]
    hits = await rag.get_workspace_context_chunks(db, ["a", "b"], "apple")
    assert {(h["doc_id"], h["text"], h["page"]) for h in hits[:2]} == {
        ("a", "apple pie", 2),
        ("b", "apple juice", 1),
    }
    assert [h["text"] for h in await rag.get_context_chunks(db, "b", "apple")] == ["apple juice"]


async def test_failed_store_leaves_no_partial_chunks(db, maker, monkeypatch):
    async def short_embed(texts):
        return [QUERY] * (len(texts) - 1)

    monkeypatch.setattr(rag, "embed_texts", short_embed)
    monkeypatch.setattr(rag, "AsyncSessionLocal", maker)
    db.add(Document(doc_id="a", filename="a", user_email="a@example.com"))
    await db.commit()
    await rag.embed_and_store([compress_text("one"), compress_text("two")], "a")
    assert await db.scalar(select(Document.status)) == "failed"
    assert await db.scalar(select(func.count()).select_from(DocumentPage)) == 0
    assert await db.scalar(select(func.count()).select_from(DocumentChunk)) == 0
