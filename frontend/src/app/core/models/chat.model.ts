import { PageNumbering } from './document.model';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: {
    action?: string;
    page_numbering?: Partial<PageNumbering>;
  };
}

export interface ChatSession {
  id: string;
  documentId: string;
  messageCount: number;
  lastMessageAt: Date | null;
  lastMessagePreview: string;
}
