import { Component, Input } from '@angular/core';
import { marked } from 'marked';
import { IChatMessage } from '../../interfaces/chat-message.interface';

@Component({
  selector: 'app-chat-message',
  standalone: true,
  templateUrl: './chat-message.html',
  styleUrl: './chat-message.scss',
})
export class ChatMessageComponent {
  @Input({ required: true }) message!: IChatMessage;

  copied = false;

  get isAssistant(): boolean {
    return this.message.role === 'ASSISTANT';
  }

  get formattedTime(): string {
    return new Intl.DateTimeFormat('en', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(this.message.createdAt));
  }

  get renderedContent(): string {
    return marked.parse(this.message.content, {
      async: false,
      breaks: true,
      gfm: true,
    });
  }

  async copyMessage(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.message.content);
      this.copied = true;

      setTimeout(() => {
        this.copied = false;
      }, 1500);
    } catch {
      this.copied = false;
    }
  }

  rethinkMessage(): void {
    // UI placeholder. Connect this to response regeneration later.
  }
}