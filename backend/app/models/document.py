"""Internal domain representation of a Firestore documents/{documentId} document."""
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

EMPTY_DOCUMENT_CONTENT: dict[str, Any] = {"type": "doc", "content": [{"type": "paragraph"}]}


class PageNumbering(BaseModel):
    """Page number formatting settings for the document."""

    enabled: bool = False
    position: str = "header"  # 'header' or 'footer'
    alignment: str = "center"  # 'left', 'center', 'right'
    format: str = "numeric"  # 'numeric', 'roman', 'dashed', 'prefixed'
    different_first_page: bool = False
    start_page: int = 1  # first physical page that receives a number (1-based)


class DocumentModel(BaseModel):
    id: str
    owner_id: str
    title: str
    content: dict[str, Any] = Field(default_factory=lambda: dict(EMPTY_DOCUMENT_CONTENT))
    word_count: int = 0
    revision: int = 0
    updated_by: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
    last_checkpoint_at: datetime | None = None
    page_numbering: PageNumbering = Field(default_factory=PageNumbering)
