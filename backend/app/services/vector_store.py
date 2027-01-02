"""Vector storage and search. The only module that knows vectors live in pgvector."""
from typing import Any, List, Sequence

from sqlalchemy import case, func, insert, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.document_chunk import DocumentChunk

INSERT_BATCH_SIZE = 100


async def check_vector_store(db: AsyncSession) -> None:
    """Raise if document_chunks is missing or was built for another embedding size."""
    column_type = await db.scalar(
        text(
            "SELECT format_type(atttypid, atttypmod) FROM pg_attribute "
            "WHERE attrelid = to_regclass('document_chunks') AND attname = 'embedding'"
        )
    )
    if column_type is None:
        raise RuntimeError("Table document_chunks is missing. Run: python -m alembic upgrade head")
    # The type is schema-qualified when the extension is outside the search path.
    if not column_type.endswith(f"halfvec({settings.VECTOR_SIZE})"):
        raise RuntimeError(
            f"document_chunks.embedding is {column_type}, but VECTOR_SIZE is {settings.VECTOR_SIZE}"
        )


async def add_chunks(
    db: AsyncSession,
    doc_id: str,
    chunks: Sequence[dict[str, Any]],
    embeddings: Sequence[Sequence[float]],
) -> None:
    """Insert a document's chunks ({"text", "page"}) in order. The caller commits."""
    if len(chunks) != len(embeddings):
        raise ValueError(f"Got {len(embeddings)} embeddings for {len(chunks)} chunks")

    for start in range(0, len(chunks), INSERT_BATCH_SIZE):
        await db.execute(
            insert(DocumentChunk),
            [
                {
                    "doc_id": doc_id,
                    "chunk_index": i,
                    "page_number": chunks[i]["page"],
                    "text": chunks[i]["text"],
                    "embedding": embeddings[i],
                }
                for i in range(start, min(start + INSERT_BATCH_SIZE, len(chunks)))
            ],
        )


async def search_chunks(
    db: AsyncSession, doc_ids: Sequence[str], query_vector: Sequence[float], limit: int
) -> List[dict[str, Any]]:
    """
    The chunks closest to query_vector within doc_ids, best first.

    Each document's best chunk is picked before the remaining places go to the
    closest chunks overall, so a large document can't crowd out a small one.
    """
    distance = DocumentChunk.embedding.cosine_distance(query_vector)
    # Rank on ids alone so the sort doesn't carry every chunk's text.
    ranked = (
        select(
            DocumentChunk.id,
            distance.label("distance"),
            func.row_number()
            .over(partition_by=DocumentChunk.doc_id, order_by=distance)
            .label("rank_in_doc"),
        )
        .where(DocumentChunk.doc_id.in_(doc_ids))
        .subquery()
    )
    picked = (
        select(ranked.c.id, ranked.c.distance)
        .order_by(case((ranked.c.rank_in_doc == 1, 0), else_=1), ranked.c.distance)
        .limit(limit)
        .subquery()
    )
    rows = await db.execute(
        select(
            DocumentChunk.doc_id,
            DocumentChunk.chunk_index,
            DocumentChunk.page_number,
            DocumentChunk.text,
            picked.c.distance,
        )
        .join(picked, picked.c.id == DocumentChunk.id)
        .order_by(picked.c.distance)
    )
    return [
        {
            "text": row.text,
            "score": 1 - row.distance,
            "doc_id": row.doc_id,
            "chunk": row.chunk_index,
            "page": row.page_number,
        }
        for row in rows
    ]
