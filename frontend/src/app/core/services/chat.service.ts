import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { ChatMessage, ChatSession } from '../models/chat.model';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  getOrCreateSession(documentId: string): Observable<ChatSession> {
    return this.http.post<ChatSession>(`${this.baseUrl}/documents/${documentId}/chat`, {});
  }

  getSession(documentId: string, sessionId: string): Observable<ChatSession> {
    return this.http.get<ChatSession>(`${this.baseUrl}/documents/${documentId}/chat/${sessionId}`);
  }

  getMessages(documentId: string, sessionId: string, limit = 50, before?: Date): Observable<ChatMessage[]> {
    const params: { limit: number; before?: string } = { limit };
    if (before) params.before = before.toISOString();
    return this.http.get<ChatMessage[]>(
      `${this.baseUrl}/documents/${documentId}/chat/${sessionId}/messages`,
      { params },
    );
  }

  sendMessage(
    documentId: string,
    sessionId: string,
    content: string,
    metadata?: object,
  ): Observable<ChatMessage> {
    return this.http.post<ChatMessage>(
      `${this.baseUrl}/documents/${documentId}/chat/${sessionId}/messages`,
      { role: 'user', content, metadata },
    );
  }

  sendAssistantMessage(
    documentId: string,
    sessionId: string,
    content: string,
    metadata?: object,
  ): Observable<ChatMessage> {
    return this.http.post<ChatMessage>(
      `${this.baseUrl}/documents/${documentId}/chat/${sessionId}/messages`,
      { role: 'assistant', content, metadata },
    );
  }

  deleteSession(documentId: string, sessionId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/documents/${documentId}/chat/${sessionId}`);
  }
}
