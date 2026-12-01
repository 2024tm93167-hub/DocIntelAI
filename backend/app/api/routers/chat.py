"""Endpoints for chat sessions and message history."""
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel

from app.api.deps import AuthenticatedUser, get_current_user
from app.models.chat import ChatRole
from app.schemas.chat import ChatMessageCreate, ChatMessageOut, ChatSessionCreate, ChatSessionOut
from app.services.chat_service import ChatService
from app.utils.exceptions import ValidationFailedError

router = APIRouter(prefix="/documents/{document_id}/chat", tags=["chat"])


@router.get("", response_model=list[ChatSessionOut])
def list_sessions(
    document_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[ChatSessionOut]:
    """List chat sessions for a document (usually at most one)."""
    from firebase_admin import firestore

    db = firestore.client()
    service = ChatService(db)
    docs = (
        db.collection("chatSessions")
        .where("document_id", "==", document_id)
        .where("owner_id", "==", current_user.uid)
        .order_by("created_at", direction="DESCENDING")
        .limit(10)
        .stream()
    )
    sessions = []
    for doc in docs:
        data = doc.to_dict()
        last_message_at = data.get("last_message_at")
        preview = ""
        if last_message_at:
            # Fetch the most recent message for preview
            last_msg = (
                db.collection("chatSessions")
                .document(doc.id)
                .collection("messages")
                .order_by("timestamp", direction="DESCENDING")
                .limit(1)
                .stream()
            )
            for msg in last_msg:
                preview = msg.to_dict().get("content", "")[:100]
        sessions.append(
            ChatSessionOut(
                id=doc.id,
                document_id=data["document_id"],
                message_count=data.get("message_count", 0),
                last_message_at=last_message_at,
                last_message_preview=preview,
            )
        )
    return sessions


@router.post("", response_model=ChatSessionOut)
def create_session(
    document_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ChatSessionOut:
    """Create a new chat session for a document."""
    from firebase_admin import firestore

    db = firestore.client()
    service = ChatService(db)
    session = service.create_session(document_id, current_user.uid)
    return ChatSessionOut(
        id=session.id,
        document_id=session.document_id,
        message_count=session.message_count,
        last_message_at=session.last_message_at,
        last_message_preview="",
    )


@router.get("/{session_id}", response_model=ChatSessionOut)
def get_session(
    document_id: str,
    session_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ChatSessionOut:
    """Get a specific chat session."""
    from firebase_admin import firestore

    db = firestore.client()
    service = ChatService(db)
    session = service.get_session(session_id, current_user.uid)
    if not session or session.document_id != document_id:
        raise ValidationFailedError("Chat session not found")

    # Fetch last message preview
    preview = ""
    if session.last_message_at:
        last_msg = (
            db.collection("chatSessions")
            .document(session_id)
            .collection("messages")
            .order_by("timestamp", direction="DESCENDING")
            .limit(1)
            .stream()
        )
        for msg in last_msg:
            preview = msg.to_dict().get("content", "")[:100]

    return ChatSessionOut(
        id=session.id,
        document_id=session.document_id,
        message_count=session.message_count,
        last_message_at=session.last_message_at,
        last_message_preview=preview,
    )


@router.post("/{session_id}/messages", response_model=ChatMessageOut)
def add_message(
    document_id: str,
    session_id: str,
    payload: ChatMessageCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ChatMessageOut:
    """Add a message to a chat session."""
    from firebase_admin import firestore

    db = firestore.client()
    service = ChatService(db)
    session = service.get_session(session_id, current_user.uid)
    if not session or session.document_id != document_id:
        raise ValidationFailedError("Chat session not found")

    message = service.add_message(
        session_id, payload.role, payload.content, current_user.uid, payload.metadata
    )
    return ChatMessageOut(
        id=message.id,
        role=message.role,
        content=message.content,
        timestamp=message.timestamp,
        metadata=message.metadata,
    )


@router.get("/{session_id}/messages", response_model=list[ChatMessageOut])
def get_messages(
    document_id: str,
    session_id: str,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    before: str | None = Query(None),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[ChatMessageOut]:
    """Get messages from a session, paginated by timestamp."""
    from datetime import datetime
    from firebase_admin import firestore

    db = firestore.client()
    service = ChatService(db)
    session = service.get_session(session_id, current_user.uid)
    if not session or session.document_id != document_id:
        raise ValidationFailedError("Chat session not found")

    before_dt = datetime.fromisoformat(before) if before else None
    messages = service.get_messages(session_id, current_user.uid, limit, before_dt)
    return [
        ChatMessageOut(
            id=m.id,
            role=m.role,
            content=m.content,
            timestamp=m.timestamp,
            metadata=m.metadata,
        )
        for m in messages
    ]


@router.delete("/{session_id}")
def delete_session(
    document_id: str,
    session_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> None:
    """Delete a chat session and all its messages."""
    from firebase_admin import firestore

    db = firestore.client()
    service = ChatService(db)
    session = service.get_session(session_id, current_user.uid)
    if not session or session.document_id != document_id:
        raise ValidationFailedError("Chat session not found")
    service.delete_session(session_id, current_user.uid)
