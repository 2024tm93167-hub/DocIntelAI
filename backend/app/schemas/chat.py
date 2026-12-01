"""API request/response contracts for chat sessions and messages."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class ChatMessageCreate(BaseModel):
    """Request to add a message to a chat session."""

    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=10000)
    metadata: dict | None = None


class ChatMessageOut(BaseModel):
    """Message representation for API responses."""

    id: str
    role: str
    content: str
    timestamp: datetime
    metadata: dict | None = None


class ChatSessionCreate(BaseModel):
    """Request to create a new chat session."""

    document_id: str = Field(min_length=1)


class ChatSessionOut(BaseModel):
    """Session representation for API responses."""

    id: str
    document_id: str
    message_count: int
    last_message_at: datetime | None
    last_message_preview: str
