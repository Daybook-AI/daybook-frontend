import {
  AfterViewChecked,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  Output,
  signal,
  SimpleChanges,
  ViewChild,
} from '@angular/core';

import { IChatConversation, IChatMessage } from '../../interfaces/chat-message.interface';
import { DaybookHeaderComponent } from '../../../../core/shared/components/daybook-header/daybook-header';
import { ChatEmptyStateComponent } from '../chat-empty-state/chat-empty-state';
import { ChatMessageComponent } from '../chat-message/chat-message';
import { ChatMessageComposerComponent } from '../chat-message-composer/chat-message-composer';
import { ChatSidebarComponent } from '../chat-sidebar/chat-sidebar';

@Component({
  selector: 'app-chat-workspace',
  standalone: true,
  imports: [
    DaybookHeaderComponent,
    ChatEmptyStateComponent,
    ChatMessageComponent,
    ChatMessageComposerComponent,
    ChatSidebarComponent,
  ],
  templateUrl: './chat-workspace.html',
  styleUrl: './chat-workspace.scss',
})
export class ChatWorkspaceComponent
  implements AfterViewChecked, OnChanges {
  @Input() messages: IChatMessage[] = [];
  @Input() isGenerating = false;
  @Input() retrySeconds = 0;
  @Input() restoredDraft: { content: string } | null = null;
  @Input() isLoadingConversation = false;
  @Input() isLoadingConversations = false;
  @Input() conversations: IChatConversation[] = [];
  @Input() activeConversationId: number | null = null;

  @Output() sendMessage = new EventEmitter<string>();
  @Output() suggestedPrompt = new EventEmitter<string>();
  @Output() stopGeneration = new EventEmitter<void>();
  @Output() newConversation = new EventEmitter<void>();
  @Output() selectConversation = new EventEmitter<IChatConversation>();
  @Output() deleteConversation = new EventEmitter<number>();
  @Output() navigate = new EventEmitter<'journal' | 'chat' | 'insights'>();
  @Output() renameConversation = new EventEmitter<{
    id: number;
    title: string;
  }>();
  @Output() sidebarOpened = new EventEmitter<void>();

  @ViewChild('messageContainer')
  private messageContainer?: ElementRef<HTMLElement>;

  private shouldScrollToBottom = true;
  private isNearBottom = true;
  private readonly desktopMediaQuery = window.matchMedia('(min-width: 768px)');

  readonly isDesktop = signal(this.desktopMediaQuery.matches);
  readonly isSidebarOpen = signal(false);

  constructor() {
    this.isSidebarOpen.set(this.isDesktop());
  }

  @HostListener('window:resize')
  onViewportResize(): void {
    const isDesktop = this.desktopMediaQuery.matches;

    if (isDesktop !== this.isDesktop()) {
      this.isDesktop.set(isDesktop);
      this.isSidebarOpen.set(isDesktop);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['activeConversationId']) {
      this.shouldScrollToBottom = true;
      this.isNearBottom = true;
      return;
    }

    if (changes['messages']) {
      const previousMessages = changes['messages'].previousValue as IChatMessage[] | undefined;
      const currentMessages = changes['messages'].currentValue as IChatMessage[];
      const lastMessage = currentMessages.at(-1);
      const userJustSentMessage =
        lastMessage?.role === 'USER' &&
        previousMessages?.at(-1)?.id !== lastMessage.id;

      this.shouldScrollToBottom = this.isNearBottom || userJustSentMessage;
    } else if (changes['isGenerating'] && this.isNearBottom) {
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
      this.isNearBottom = true;
    }
  }

  onMessageScroll(): void {
    const element = this.messageContainer?.nativeElement;

    if (!element) {
      return;
    }

    const distanceFromBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight;

    // Follow new messages only when the user is already near the bottom.
    this.isNearBottom = distanceFromBottom < 100;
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

  trackByMessageId(_: number, message: IChatMessage): number {
    return message.id;
  }

  toggleSidebar(): void {
    const shouldOpen = !this.isSidebarOpen();
    this.isSidebarOpen.set(shouldOpen);

    if (shouldOpen) {
      this.sidebarOpened.emit();
    }
  }

  closeSidebar(): void {
    if (!this.isDesktop()) {
      this.isSidebarOpen.set(false);
    }
  }
}
