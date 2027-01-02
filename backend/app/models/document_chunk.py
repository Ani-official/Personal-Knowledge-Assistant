# app/models/document_chunk.py
from pgvector.sqlalchemy import HALFVEC
from sqlalchemy import Column, ForeignKey, Integer, String, Text, UniqueConstraint

from app.core.config import settings
from app.db.base import Base


class DocumentChunk(Base):
    """
    One searchable passage of a document, with its embedding.

    There is deliberately no vector index: every search is limited to a user's
    own documents, so Postgres narrows by doc_id and compares exactly.
    """

    __tablename__ = "document_chunks"

    id = Column(Integer, primary_key=True)
    doc_id = Column(
        String,
        ForeignKey("documents.doc_id", ondelete="CASCADE"),
        nullable=False,
    )
    chunk_index = Column(Integer, nullable=False)
    # NULL for passages indexed before page numbers were recorded.
    page_number = Column(Integer, nullable=True)
    text = Column(Text, nullable=False)
    # Half precision: 2 bytes per dimension instead of 4.
    embedding = Column(HALFVEC(settings.VECTOR_SIZE), nullable=False)

    __table_args__ = (
        # Also serves as the index for filtering by doc_id.
        UniqueConstraint("doc_id", "chunk_index", name="uq_document_chunks_doc_chunk"),
    )
