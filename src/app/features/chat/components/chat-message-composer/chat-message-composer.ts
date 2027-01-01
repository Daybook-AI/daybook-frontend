import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

const MAX_MESSAGE_LENGTH = 10_000;

@Component({
  selector: 'app-chat-message-composer',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './chat-message-composer.html',
  styleUrl: './chat-message-composer.scss',
})
export class ChatMessageComposerComponent implements OnChanges {
  @Input() isGenerating = false;
  @Input() retrySeconds = 0;
  @Input() restoredDraft: { content: string } | null = null;
  readonly maxMessageLength = MAX_MESSAGE_LENGTH;

  @Output() sendMessage = new EventEmitter<string>();
  @Output() stopGeneration = new EventEmitter<void>();

  @ViewChild('messageInput')
  private messageInput?: ElementRef<HTMLTextAreaElement>;

  draft = '';

  get canSend(): boolean {
    return this.draft.trim().length > 0 && !this.isGenerating && this.retrySeconds === 0;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['restoredDraft'] && this.restoredDraft) {
      const previous = this.draft.trim();
      this.draft = previous ? this.restoredDraft.content + '\n' + previous : this.restoredDraft.content;
    }
  }

  onInput(): void {
    const textarea = this.messageInput?.nativeElement;

    if (!textarea) {
      return;
    }

    if (this.draft.length > MAX_MESSAGE_LENGTH) {
      this.draft = this.draft.slice(0, MAX_MESSAGE_LENGTH);
    }

    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      this.submitMessage();
    }
  }

  submitMessage(): void {
    const content = this.draft.slice(0, MAX_MESSAGE_LENGTH).trim();

    if (!content || this.isGenerating || this.retrySeconds > 0) {
      return;
    }

    this.sendMessage.emit(content);
    this.draft = '';

    const textarea = this.messageInput?.nativeElement;

    if (textarea) {
      textarea.style.height = 'auto';
    }
  }

  onStop(): void {
    this.stopGeneration.emit();
  }

  focusInput(): void {
    this.messageInput?.nativeElement.focus();
  }
}
