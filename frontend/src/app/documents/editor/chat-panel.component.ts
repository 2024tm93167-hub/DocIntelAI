import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { ChatMessage, ChatSession } from '../../core/models/chat.model';

@Component({
  selector: 'app-chat-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="chat-panel">
      <div class="chat-header">
        <h4><mat-icon>chat</mat-icon> Chat with AI</h4>
        @if (session) {
          <button mat-button (click)="delete.emit()" class="delete-btn">
            <mat-icon>delete</mat-icon>Clear
          </button>
        }
      </div>

      <div class="chat-messages" #messageList>
        @if (loading) {
          <div class="chat-loading"><mat-spinner diameter="24" /><span>Loading…</span></div>
        }
        @if (!loading && messages.length === 0) {
          <p class="chat-empty">No messages yet. Start a conversation about your document.</p>
        }
        @for (msg of messages; track msg.id) {
          <div [class]="'chat-message ' + msg.role">
            <div class="message-content">{{ msg.content }}</div>
            <div class="message-time">{{ formatTime(msg.timestamp) }}</div>
          </div>
        }
        @if (hasOlder) {
          <button mat-button class="load-older" (click)="loadOlder.emit()">Load older</button>
        }
      </div>

      <div class="chat-composer" [class.disabled]="disabled">
        <textarea
          [(ngModel)]="composerText"
          placeholder="Ask something about your document…"
          rows="2"
          maxlength="10000"
          [disabled]="disabled"
          (keydown.enter)="!shiftKey && onSend(); $event.preventDefault()"
        ></textarea>
        <button mat-flat-button color="primary" (click)="onSend()" [disabled]="disabled || !composerText.trim()">
          <mat-icon>send</mat-icon>
        </button>
      </div>
    </div>
  `,
  styles: `
    .chat-panel { display: flex; flex-direction: column; height: 100%; }
    .chat-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
    .chat-header h4 { display: flex; align-items: center; gap: 6px; margin: 0; font-size: 0.9rem; }
    .delete-btn { font-size: 0.75rem; color: #ef5350; }
    .chat-messages { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 8px; padding: 4px 0; }
    .chat-loading { display: flex; align-items: center; gap: 8px; font-size: 0.75rem; color: #666; padding: 12px; }
    .chat-empty { font-size: 0.8rem; color: #888; text-align: center; padding: 20px; }
    .chat-message { max-width: 85%; padding: 8px 10px; border-radius: 8px; font-size: 0.85rem; line-height: 1.4; }
    .chat-message.user { align-self: flex-end; background: #e3f2fd; color: #1565c0; }
    .chat-message.assistant { align-self: flex-start; background: #f5f5f5; color: #333; }
    .chat-message.system { align-self: center; background: #fff3e0; color: #e65100; font-size: 0.75rem; text-align: center; }
    .message-content { white-space: pre-wrap; word-break: break-word; }
    .message-time { font-size: 0.65rem; color: #999; margin-top: 4px; }
    .load-older { align-self: center; font-size: 0.75rem; margin: 4px 0; }
    .chat-composer { display: flex; gap: 8px; margin-top: 8px; }
    .chat-composer textarea { flex: 1; resize: none; border: 1px solid #ddd; border-radius: 6px; padding: 8px; font-size: 0.85rem; }
    .chat-composer textarea:focus { outline: 2px solid #3457d5; border-color: #3457d5; }
    .chat-composer.disabled { opacity: 0.5; pointer-events: none; }
  `,
})
export class ChatPanelComponent {
  @Input() session: ChatSession | null = null;
  @Input() messages: ChatMessage[] = [];
  @Input() loading = false;
  @Input() disabled = false;
  @Input() hasOlder = false;
  @Input() composerText = '';
  @Output() send = new EventEmitter<string>();
  @Output() loadOlder = new EventEmitter<void>();
  @Output() delete = new EventEmitter<void>();

  shiftKey = false;

  onSend(): void {
    this.send.emit(this.composerText);
    this.composerText = '';
  }

  formatTime(date: Date): string {
    const d = new Date(date);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
}
