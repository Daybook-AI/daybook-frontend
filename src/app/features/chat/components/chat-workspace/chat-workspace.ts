import {
  AfterViewChecked,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  signal,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { IChatConversation, IChatMessage } from '../../interfaces/chat-message.interface';
import { ChatEmptyStateComponent } from '../chat-empty-state/chat-empty-state';
import { ChatMessageComponent } from '../chat-message/chat-message';
import { ChatMessageComposerComponent } from '../chat-message-composer/chat-message-composer';
import { BottomNavigationComponent } from '../../../../core/shared/components/bottom-navigation/bottom-navigation';
import { ChatSidebarComponent } from '../chat-sidebar/chat-sidebar';


@Component({
  selector: 'app-chat-workspace',
  standalone: true,
  imports: [
    ChatEmptyStateComponent,
    ChatMessageComponent,
    ChatMessageComposerComponent,
    BottomNavigationComponent,
    ChatSidebarComponent
],
  templateUrl: './chat-workspace.html',
  styleUrl: './chat-workspace.scss',
})
export class ChatWorkspaceComponent
  implements AfterViewChecked, OnChanges {
  @Input() title = 'New Chat';
  @Input() messages: IChatMessage[] = [];
  @Input() isGenerating = false;
  @Input() conversations: IChatConversation[] = [];
  @Input() activeConversationId: string | null = null;

  @Output() sendMessage = new EventEmitter<string>();
  @Output() suggestedPrompt = new EventEmitter<string>();
  @Output() stopGeneration = new EventEmitter<void>();
  @Output() newConversation = new EventEmitter<void>();
  @Output() selectConversation = new EventEmitter<IChatConversation>();
  @Output() deleteConversation = new EventEmitter<string>();
  @Output() navigate = new EventEmitter<'journal' | 'chat' | 'insights'>();
  @Output() renameConversation = new EventEmitter<{
    id: string;
    title: string;
  }>();

  @ViewChild('messageContainer')
  private messageContainer?: ElementRef<HTMLElement>;

  private shouldScrollToBottom = true;
  private previousMessageCount = 0;

  readonly isSidebarOpen = signal(false);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['messages'] || changes['isGenerating']) {
      this.shouldScrollToBottom = true;
    }
  }

  ngAfterViewChecked(): void {
    if (!this.shouldScrollToBottom) {
      return;
    }

    const element = this.messageContainer?.nativeElement;

    if (element) {
      element.scrollTop = element.scrollHeight;
      this.shouldScrollToBottom = false;
    }

    this.previousMessageCount = this.messages.length;
  }

  onMessageScroll(): void {
    const element = this.messageContainer?.nativeElement;

    if (!element) {
      return;
    }

    const distanceFromBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight;

    // Follow new messages only when the user is already near the bottom.
    this.shouldScrollToBottom = distanceFromBottom < 100;
  }

  onSendMessage(content: string): void {
    this.sendMessage.emit(content);
  }

  onSuggestedPrompt(prompt: string): void {
    this.suggestedPrompt.emit(prompt);
  }

  onStopGeneration(): void {
    this.stopGeneration.emit();
  }

  onNewConversation(): void {
    this.newConversation.emit();
  }

  trackByMessageId(_: number, message: IChatMessage): string {
    return message.id;
  }

  toggleSidebar(): void {
    this.isSidebarOpen.update((open) => !open);
  }

  closeSidebar(): void {
    this.isSidebarOpen.set(false);
  }
}