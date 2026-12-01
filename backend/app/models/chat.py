"""Internal domain representation of chat sessions and messages."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


ChatRole = Literal["user", "assistant", "system"]


class ChatMessage(BaseModel):
    """A single message in a chat conversation."""

    id: str
    session_id: str
    role: ChatRole
    content: str
    timestamp: datetime
    tokens: int = 0
    metadata: dict | None = None


class ChatSession(BaseModel):
    """A chat session tied to a specific document."""

    id: str
    document_id: str
    owner_id: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0
    last_message_at: datetime | None = None
