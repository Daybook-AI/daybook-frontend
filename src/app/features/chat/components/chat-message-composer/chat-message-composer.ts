import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-chat-message-composer',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './chat-message-composer.html',
  styleUrl: './chat-message-composer.scss',
})
export class ChatMessageComposerComponent {
  @Input() isGenerating = false;

  @Output() sendMessage = new EventEmitter<string>();
  @Output() stopGeneration = new EventEmitter<void>();

  @ViewChild('messageInput')
  private messageInput?: ElementRef<HTMLTextAreaElement>;

  draft = '';

  get canSend(): boolean {
    return this.draft.trim().length > 0 && !this.isGenerating;
  }

  onInput(): void {
    const textarea = this.messageInput?.nativeElement;

    if (!textarea) {
      return;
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
    const content = this.draft.trim();

    if (!content || this.isGenerating) {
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