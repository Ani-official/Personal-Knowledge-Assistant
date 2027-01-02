"""add document_chunks, moving vector search from Qdrant to pgvector

Only adds a table, so it is safe to apply while the previous version is still
running. Vectors already in Qdrant are not copied: documents indexed before
this must be uploaded again to be searchable.

Revision ID: f2a3b4c5d6e7
Revises: e1f2a3b4c5d6
Create Date: 2027-01-02 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from pgvector.sqlalchemy import HALFVEC

from app.core.config import settings


revision: str = "f2a3b4c5d6e7"
down_revision: Union[str, Sequence[str], None] = "e1f2a3b4c5d6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.create_table(
        "document_chunks",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("doc_id", sa.String(), nullable=False),
        sa.Column("chunk_index", sa.Integer(), nullable=False),
        sa.Column("page_number", sa.Integer(), nullable=True),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("embedding", HALFVEC(settings.VECTOR_SIZE), nullable=False),
        sa.ForeignKeyConstraint(["doc_id"], ["documents.doc_id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("doc_id", "chunk_index", name="uq_document_chunks_doc_chunk"),
    )
    # Keep rows in the main table where they fit: searches read every embedding
    # of a document, and fetching each one from TOAST storage is slower.
    op.execute("ALTER TABLE document_chunks ALTER COLUMN embedding SET STORAGE MAIN")
    op.execute("ALTER TABLE document_chunks ALTER COLUMN text SET STORAGE MAIN")


def downgrade() -> None:
    # The extension is left in place; something else may be using it.
    op.drop_table("document_chunks")
