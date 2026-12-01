"""Chat session and message management service."""
from datetime import datetime
from typing import Any

from app.models.chat import ChatMessage, ChatRole, ChatSession
from app.utils.exceptions import ValidationFailedError
from firebase_admin import firestore


class ChatService:
    """Manages chat sessions and message history with token-aware truncation."""

    def __init__(self, db: firestore.Client):
        self.db = db

    def create_session(self, document_id: str, owner_id: str) -> ChatSession:
        """Create a new chat session for a document."""
        if not document_id:
            raise ValidationFailedError("Document ID is required")
        doc_ref = self.db.collection("chatSessions").document()
        now = datetime.utcnow()
        session = ChatSession(
            id=doc_ref.id,
            document_id=document_id,
            owner_id=owner_id,
            created_at=now,
            updated_at=now,
            message_count=0,
        )
        doc_ref.set(session.model_dump(exclude_none=True))
        return session

    def get_session(self, session_id: str, owner_id: str) -> ChatSession | None:
        """Retrieve a chat session by ID, ensuring the user owns it."""
        doc = self.db.collection("chatSessions").document(session_id).get()
        if not doc.exists:
            return None
        data = doc.to_dict()
        if data.get("owner_id") != owner_id:
            return None
        data.pop("id", None)
        return ChatSession(id=doc.id, **data)

    def get_session_by_document(self, document_id: str, owner_id: str) -> ChatSession | None:
        """Find the chat session for a document (returns the most recent if multiple)."""
        docs = (
            self.db.collection("chatSessions")
            .where("document_id", "==", document_id)
            .where("owner_id", "==", owner_id)
            .order_by("created_at", direction="DESCENDING")
            .limit(1)
            .stream()
        )
        for doc in docs:
            data = doc.to_dict()
            data.pop("id", None)
            return ChatSession(id=doc.id, **data)
        return None

    def add_message(
        self,
        session_id: str,
        role: ChatRole,
        content: str,
        owner_id: str,
        metadata: dict | None = None,
    ) -> ChatMessage:
        """Add a message to a session and update session metadata."""
        session = self.get_session(session_id, owner_id)
        if not session:
            raise ValidationFailedError("Chat session not found")

        now = datetime.utcnow()
        tokens = self._estimate_tokens(content)
        msg_ref = self.db.collection("chatSessions").document(session_id).collection("messages").document()
        message = ChatMessage(
            id=msg_ref.id,
            session_id=session_id,
            role=role,
            content=content,
            timestamp=now,
            tokens=tokens,
            metadata=metadata,
        )
        msg_ref.set(message.model_dump(exclude_none=True))

        # Update session
        self.db.collection("chatSessions").document(session_id).update(
            {
                "updated_at": now,
                "message_count": firestore.Increment(1),
                "last_message_at": now,
            }
        )
        return message

    def get_messages(
        self,
        session_id: str,
        owner_id: str,
        limit: int = 50,
        before: datetime | None = None,
    ) -> list[ChatMessage]:
        """Retrieve messages from a session, paginated by timestamp."""
        session = self.get_session(session_id, owner_id)
        if not session:
            raise ValidationFailedError("Chat session not found")

        query = (
            self.db.collection("chatSessions")
            .document(session_id)
            .collection("messages")
            .order_by("timestamp", direction="DESCENDING")
            .limit(limit)
        )
        if before:
            query = query.where("timestamp", "<", before)

        docs = query.stream()
        messages = []
        for doc in docs:
            data = doc.to_dict()
            data.pop("id", None)
            messages.append(ChatMessage(id=doc.id, **data))
        # Return in chronological order (oldest first)
        return list(reversed(messages))

    def delete_session(self, session_id: str, owner_id: str) -> None:
        """Delete a chat session and all its messages."""
        session = self.get_session(session_id, owner_id)
        if not session:
            raise ValidationFailedError("Chat session not found")

        # Delete all messages in the subcollection
        messages = (
            self.db.collection("chatSessions")
            .document(session_id)
            .collection("messages")
            .list_documents()
        )
        for msg_doc in messages:
            msg_doc.delete()

        # Delete the session document
        self.db.collection("chatSessions").document(session_id).delete()

    def truncate_for_context(
        self,
        session_id: str,
        owner_id: str,
        max_tokens: int = 6000,
    ) -> list[dict[str, Any]]:
        """Return message history within token budget, formatted for the AI provider."""
        messages = self.get_messages(session_id, owner_id, limit=1000)
        total_tokens = sum(m.tokens for m in messages)

        while total_tokens > max_tokens and len(messages) > 1:
            # Drop oldest user+assistant pair together to keep context coherent
            # Find the first user message and drop it along with the next assistant message
            dropped = 0
            new_messages = []
            i = 0
            while i < len(messages):
                if messages[i].role == "user" and dropped == 0:
                    # Skip this user message and the next assistant message
                    i += 2
                    dropped = 1
                else:
                    new_messages.append(messages[i])
                    i += 1
            messages = new_messages
            total_tokens = sum(m.tokens for m in messages)

        # Format for provider: {role, content}
        return [{"role": m.role, "content": m.content} for m in messages]

    def _estimate_tokens(self, text: str) -> int:
        """Rough token estimation: ~4 characters per token for English."""
        return len(text) // 4
