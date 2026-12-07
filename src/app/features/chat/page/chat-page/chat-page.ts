import {
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { toast } from 'ngx-sonner';

import { ChatService } from '../../../../core/services/chat.service';
import { ChatWorkspaceComponent } from '../../components/chat-workspace/chat-workspace';
import {
  IChatConversation,
  IChatMessage,
  IChatThreadResponse,
} from '../../interfaces/chat-message.interface';

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [ChatWorkspaceComponent],
  templateUrl: './chat-page.html',
  styleUrl: './chat-page.scss',
})
export class ChatPageComponent implements OnInit {
  private readonly _chatService = inject(ChatService);
  private readonly _destroyRef = inject(DestroyRef);
  private readonly _route = inject(ActivatedRoute);
  private readonly _router = inject(Router);

  readonly conversations = signal<IChatConversation[]>([]);
  readonly activeConversationId = signal<number | null>(null);
  readonly conversationTitle = signal('New Chat');
  readonly messages = signal<IChatMessage[]>([]);
  readonly isGenerating = signal(false);
  readonly isLoadingConversation = signal(false);
  readonly isLoadingConversations = signal(false);

  readonly isEmpty = computed(() => this.messages().length === 0);

  private _viewVersion = 0;
  private _sendRequestId = 0;
  private _optimisticMessageId = -1;

  ngOnInit(): void {
    this.loadConversations();

    this._route.queryParamMap
      .pipe(takeUntilDestroyed(this._destroyRef))
      .subscribe((params) => {
        const rawId = params.get('conversationId');

        if (rawId === null) {
          if (this.activeConversationId() !== null) {
            this.resetConversation();
          }
          return;
        }

        const conversationId = Number(rawId);
        if (!Number.isInteger(conversationId) || conversationId <= 0) {
          toast.error('The conversation URL is invalid.');
          this.resetConversation();
          this.updateConversationUrl(null, true);
          return;
        }

        if (conversationId !== this.activeConversationId()) {
          this.loadConversation(conversationId);
        }
      });
  }

  onSendMessage(content: string): void {
    const text = content.trim();
    if (!text || this.isGenerating()) {
      return;
    }

    const conversationId = this.activeConversationId();
    const viewVersion = this._viewVersion;
    const requestId = ++this._sendRequestId;
    const optimisticId = this._optimisticMessageId--;
    const optimisticMessage: IChatMessage = {
      id: optimisticId,
      role: 'USER',
      content: text,
      createdAt: new Date(),
      status: 'sending',
    };

    this.messages.update((items) => [...items, optimisticMessage]);
    this.isGenerating.set(true);

    this._chatService.sendMessage(text, conversationId)
      .pipe(
        takeUntilDestroyed(this._destroyRef),
        finalize(() => {
          if (requestId === this._sendRequestId) {
            this.isGenerating.set(false);
          }
        }),
      )
      .subscribe({
        next: (response) => {
          if (response.status !== 'success') {
            this.markMessageFailed(optimisticId, viewVersion);
            toast.error(response.message || 'Unable to send your message.');
            return;
          }

          const thread = this.normalizeThread(response.data);
          this.upsertConversation(thread.conversation);

          if (viewVersion !== this._viewVersion || requestId !== this._sendRequestId) {
            return;
          }

          this.applySendResponse(thread, optimisticId);
          this.updateConversationUrl(thread.conversation.id);
        },
        error: () => {
          this.markMessageFailed(optimisticId, viewVersion);
          toast.error('Unable to send your message. Please try again.');
        },
      });
  }

  onSuggestedPrompt(prompt: string): void {
    this.onSendMessage(prompt);
  }

  onStopGeneration(): void {
    this._sendRequestId++;
    this.messages.update((items) =>
      items.map((item) =>
        item.status === 'sending' ? { ...item, status: 'stopped' } : item,
      ),
    );
    this.isGenerating.set(false);
  }

  onNewConversation(): void {
    this.resetConversation();
    this.updateConversationUrl(null);
  }

  onSelectConversation(conversation: IChatConversation): void {
    if (conversation.id === this.activeConversationId()) {
      return;
    }

    this.updateConversationUrl(conversation.id);
  }

  onRenameConversation(event: { id: number; title: string }): void {
    const title = event.title.trim();
    if (!title) {
      return;
    }

    this._chatService.renameConversation(event.id, title)
      .pipe(takeUntilDestroyed(this._destroyRef))
      .subscribe({
        next: (response) => {
          if (response.status !== 'success') {
            toast.error(response.message || 'Unable to rename this conversation.');
            return;
          }

          const conversation = {
            ...response.data,
            updatedAt: new Date(response.data.updatedAt),
          };

          this.conversations.update((items) =>
            items.map((item) =>
              item.id === conversation.id
                ? { ...item, ...conversation }
                : item,
            ),
          );

          if (this.activeConversationId() === event.id) {
            this.conversationTitle.set(conversation.title);
          }
        },
        error: () => toast.error('Unable to rename this conversation.'),
      });
  }

  onDeleteConversation(id: number): void {
    this._chatService.deleteConversation(id)
      .pipe(takeUntilDestroyed(this._destroyRef))
      .subscribe({
        next: (response) => {
          if (response.status !== 'success') {
            toast.error(response.message || 'Unable to delete this conversation.');
            return;
          }

          this.conversations.update((items) => items.filter((item) => item.id !== id));
          if (this.activeConversationId() === id) {
            this.onNewConversation();
          }
        },
        error: () => toast.error('Unable to delete this conversation.'),
      });
  }

  onSidebarOpened(): void {
    this.loadConversations();
  }

  private loadConversations(): void {
    this.isLoadingConversations.set(true);

    this._chatService.getConversations()
      .pipe(takeUntilDestroyed(this._destroyRef))
      .subscribe({
        next: (response) => {
          if (response.status !== 'success') {
            this.isLoadingConversations.set(false);
            toast.error(response.message || 'Unable to load your conversations.');
            return;
          }

          const conversations = response.data.map((conversation) => ({
            ...conversation,
            updatedAt: new Date(conversation.updatedAt),
          }));

          const currentById = new Map(
            this.conversations().map((conversation) => [conversation.id, conversation]),
          );
          this.conversations.set(
            conversations
              .map((conversation) => ({
                ...conversation,
                ...currentById.get(conversation.id),
              }))
              .sort(
                (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
              ),
          );
          this.isLoadingConversations.set(false);
        },
        error: () => {
          this.isLoadingConversations.set(false);
          toast.error('Unable to load your conversations.');
        },
      });
  }

  private loadConversation(conversationId: number): void {
    const viewVersion = ++this._viewVersion;
    this._sendRequestId++;
    this.activeConversationId.set(conversationId);
    this.conversationTitle.set(
      this.conversations().find((item) => item.id === conversationId)?.title ?? 'New Chat',
    );
    this.messages.set([]);
    this.isGenerating.set(false);
    this.isLoadingConversation.set(true);

    this._chatService.getConversation(conversationId)
      .pipe(
        takeUntilDestroyed(this._destroyRef),
        finalize(() => {
          if (viewVersion === this._viewVersion) {
            this.isLoadingConversation.set(false);
          }
        }),
      )
      .subscribe({
        next: (response) => {
          if (viewVersion !== this._viewVersion) {
            return;
          }
          if (response.status !== 'success') {
            toast.error(response.message || 'Unable to load this conversation.');
            this.resetConversation();
            this.updateConversationUrl(null, true);
            return;
          }
          this.applyThreadResponse(this.normalizeThread(response.data));
        },
        error: () => {
          if (viewVersion === this._viewVersion) {
            toast.error('Unable to load this conversation.');
            this.resetConversation();
            this.updateConversationUrl(null, true);
          }
        },
      });
  }

  private resetConversation(): void {
    this._viewVersion++;
    this._sendRequestId++;
    this.activeConversationId.set(null);
    this.messages.set([]);
    this.conversationTitle.set('New Chat');
    this.isGenerating.set(false);
    this.isLoadingConversation.set(false);
  }

  private normalizeThread(response: IChatThreadResponse): IChatThreadResponse {
    return {
      conversation: {
        ...response.conversation,
        updatedAt: new Date(response.conversation.updatedAt),
      },
      messages: response.messages.map((message) => ({
        ...message,
        createdAt: new Date(message.createdAt),
        status: 'sent',
      })),
    };
  }

  private applyThreadResponse(response: IChatThreadResponse): void {
    this.activeConversationId.set(response.conversation.id);
    this.conversationTitle.set(response.conversation.title || 'New Chat');
    this.messages.set(response.messages);
    this.upsertConversation(response.conversation);
  }

  private applySendResponse(
    response: IChatThreadResponse,
    optimisticMessageId: number,
  ): void {
    this.activeConversationId.set(response.conversation.id);
    this.conversationTitle.set(response.conversation.title || 'New Chat');
    this.messages.update((items) => [
      ...items.filter((item) => item.id !== optimisticMessageId),
      ...response.messages,
    ]);
    this.upsertConversation(response.conversation);
  }

  private upsertConversation(conversation: IChatConversation): void {
    this.conversations.update((items) => {
      const index = items.findIndex((item) => item.id === conversation.id);
      const next = [...items];
      if (index >= 0) {
        next[index] = { ...next[index], ...conversation };
      } else {
        next.unshift(conversation);
      }

      return next.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
    });
  }

  private markMessageFailed(messageId: number, viewVersion: number): void {
    if (viewVersion === this._viewVersion) {
      this.messages.update((items) =>
        items.map((item) =>
          item.id === messageId ? { ...item, status: 'error' } : item,
        ),
      );
    }
  }

  private updateConversationUrl(conversationId: number | null, replaceUrl = false): void {
    void this._router.navigate([], {
      relativeTo: this._route,
      queryParams: { conversationId },
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }
}
