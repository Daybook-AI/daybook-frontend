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

  get isStreaming(): boolean {
    return this.message.status === 'streaming';
  }

  get hasContent(): boolean {
    return this.message.content.trim().length > 0;
  }

  get formattedTime(): string {
    return new Intl.DateTimeFormat('en', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(this.message.createdAt));
  }

  get committedMarkdownHtml(): string {
    if (!this.isStreaming) {
      return this.renderMarkdown(this.message.content);
    }

    const splitIndex = this.message.content.lastIndexOf('\n\n');
    if (splitIndex <= 0) {
      return '';
    }

    return this.renderMarkdown(this.message.content.slice(0, splitIndex));
  }

  get activeTailHtml(): string {
    if (!this.isStreaming) {
      return '';
    }

    const splitIndex = this.message.content.lastIndexOf('\n\n');
    const tail =
      splitIndex <= 0
        ? this.message.content
        : this.message.content.slice(splitIndex + 2);

    return this.renderMarkdown(tail);
  }

  get renderedContent(): string {
    return this.renderMarkdown(this.message.content);
  }

  private renderMarkdown(markdown: string): string {
    return marked.parse(markdown, {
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
