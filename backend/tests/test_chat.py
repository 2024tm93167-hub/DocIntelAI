"""Tests for chat sessions and message management."""
from datetime import datetime
from unittest.mock import MagicMock, patch

import pytest
from firebase_admin import firestore

from app.models.chat import ChatMessage, ChatSession
from app.services.chat_service import ChatService
from app.utils.exceptions import ValidationFailedError


@pytest.fixture
def mock_db():
    db = MagicMock(spec=firestore.Client)
    return db


@pytest.fixture
def chat_service(mock_db):
    return ChatService(mock_db)


def test_estimate_tokens_approximates_correctly(chat_service):
    # 4000 chars ~ 1000 tokens
    assert chat_service._estimate_tokens("A" * 4000) == 1000
    assert chat_service._estimate_tokens("") == 0


def test_truncate_for_context_drops_oldest_pairs(chat_service):
    # Create messages directly without Firestore
    messages = [
        ChatMessage(id="1", session_id="s1", role="user", content="A" * 8000, timestamp=datetime.now(), tokens=2000),
        ChatMessage(id="2", session_id="s1", role="assistant", content="B" * 8000, timestamp=datetime.now(), tokens=2000),
        ChatMessage(id="3", session_id="s1", role="user", content="C" * 8000, timestamp=datetime.now(), tokens=2000),
        ChatMessage(id="4", session_id="s1", role="assistant", content="D" * 8000, timestamp=datetime.now(), tokens=2000),
    ]

    # Mock get_messages to return our test messages
    with patch.object(chat_service, 'get_messages', return_value=messages):
        result = chat_service.truncate_for_context("session-1", "user-1", max_tokens=4000)

    # Should return only the newest pair
    assert len(result) == 2
    assert result[0]["role"] == "user"
    assert result[0]["content"] == "C" * 8000
    assert result[1]["role"] == "assistant"
    assert result[1]["content"] == "D" * 8000


def test_truncate_keeps_messages_within_budget(chat_service):
    # Create small messages that fit within budget
    messages = [
        ChatMessage(id="1", session_id="s1", role="user", content="Hi", timestamp=datetime.now(), tokens=1),
        ChatMessage(id="2", session_id="s1", role="assistant", content="Hello", timestamp=datetime.now(), tokens=1),
    ]

    with patch.object(chat_service, 'get_messages', return_value=messages):
        result = chat_service.truncate_for_context("session-1", "user-1", max_tokens=100)

    assert len(result) == 2
    assert result[0]["role"] == "user"
    assert result[0]["content"] == "Hi"
    assert result[1]["role"] == "assistant"
    assert result[1]["content"] == "Hello"


def test_create_session_validates_document_id(chat_service):
    with pytest.raises(ValidationFailedError, match="Document ID is required"):
        chat_service.create_session("", "user-1")
