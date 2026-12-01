/** Page number formatting settings for the document. */
export interface PageNumbering {
  enabled: boolean;
  position: 'header' | 'footer';
  alignment: 'left' | 'center' | 'right';
  format: 'numeric' | 'roman' | 'dashed' | 'prefixed';
  different_first_page: boolean;
  /** First physical page that receives a number (1-based). Pages before it are unnumbered. */
  start_page: number;
}

/** A user's document. Matches the backend DocumentOut schema. */
export interface Document {
  id: string;
  owner_id: string;
  title: string;
  content: Record<string, unknown>;
  word_count: number;
  revision: number;
  updated_by: string | null;
  created_at: string | null;
  updated_at: string | null;
  page_numbering: PageNumbering;
}

export interface DocumentDraft {
  title?: string;
  content?: Record<string, unknown>;
  word_count?: number;
  page_numbering?: PageNumbering;
}

export interface DocumentUpdate extends DocumentDraft {
  base_revision: number;
}

/** Lightweight representation for the dashboard list. */
export interface DocumentSummary {
  id: string;
  title: string;
  word_count: number;
  revision: number;
  owner_id: string;
  updated_by: string | null;
  created_at: string | null;
  updated_at: string | null;
}
