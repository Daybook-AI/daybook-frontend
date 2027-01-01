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
import { finalize, Subscription } from 'rxjs';
import { toast } from 'ngx-sonner';

import { ChatRateLimitError, ChatService } from '../../../../core/services/chat.service';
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
  readonly messages = signal<IChatMessage[]>([]);
  readonly isGenerating = signal(false);
  readonly retrySeconds = signal(0);
  readonly restoredDraft = signal<{ content: string } | null>(null);
  readonly isLoadingConversation = signal(false);
  readonly isLoadingConversations = signal(false);

  readonly isEmpty = computed(() => this.messages().length === 0);

  private _viewVersion = 0;
  private _sendRequestId = 0;
  private _optimisticMessageId = -1;
  private _activeStreamSub: Subscription | null = null;
  private _streamBuffer = '';
  private _streamRafId: number | null = null;
  private _activeAssistantPlaceholderId: number | null = null;
  private _retryTimer: ReturnType<typeof setInterval> | undefined;

  constructor() {
    this._destroyRef.onDestroy(() => clearInterval(this._retryTimer));
  }

  private startRetryCountdown(seconds: number): void {
    clearInterval(this._retryTimer);
    const deadline = Date.now() + seconds * 1000;
    this.retrySeconds.set(seconds);
    this._retryTimer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      this.retrySeconds.set(remaining);
      if (!remaining) clearInterval(this._retryTimer);
    }, 250);
  }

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
    if (!text || this.isGenerating() || this.retrySeconds() > 0) {
      return;
    }

    this.cancelStreamTimers();
    const conversationId = this.activeConversationId();
    const viewVersion = this._viewVersion;
    const requestId = ++this._sendRequestId;
    const optimisticUserId = this._optimisticMessageId--;
    const optimisticAssistantId = this._optimisticMessageId--;
    this._activeAssistantPlaceholderId = optimisticAssistantId;

    const optimisticUserMessage: IChatMessage = {
      id: optimisticUserId,
      role: 'USER',
      content: text,
      createdAt: new Date(),
      status: 'sending',
    };

    const optimisticAssistantMessage: IChatMessage = {
      id: optimisticAssistantId,
      role: 'ASSISTANT',
      content: '',
      createdAt: new Date(),
      status: 'streaming',
    };

    this.messages.update((items) => [
      ...items,
      optimisticUserMessage,
      optimisticAssistantMessage,
    ]);
    this.isGenerating.set(true);

    let currentUserMessageId = optimisticUserId;

    this._activeStreamSub = this._chatService
      .sendMessageStream(text, conversationId)
      .pipe(
        takeUntilDestroyed(this._destroyRef),
        finalize(() => {
          if (requestId === this._sendRequestId) {
            this.flushStreamBuffer(true);
            this.isGenerating.set(false);
            this._activeStreamSub = null;
            this._activeAssistantPlaceholderId = null;
          }
        }),
      )
      .subscribe({
        next: (event) => {
          if (event.event === 'title') {
            const incoming = event.data.conversation;
            const current = this.conversations().find(item => item.id === incoming.id);
            if (current?.title === 'New Chat') {
              this.upsertConversation({ ...incoming, updatedAt: new Date(incoming.updatedAt) });
            }
            return;
          }
          if (viewVersion !== this._viewVersion || requestId !== this._sendRequestId) {
            return;
          }

          if (event.event === 'meta') {
            const conv = {
              ...event.data.conversation,
              updatedAt: new Date(event.data.conversation.updatedAt),
            };
            const persistedUser: IChatMessage = {
              ...event.data.userMessage,
              createdAt: new Date(event.data.userMessage.createdAt),
              status: 'sent',
            };
            currentUserMessageId = persistedUser.id;
            this.activeConversationId.set(conv.id);
            this.upsertConversation(conv);
            this.messages.update((items) =>
              items.map((item) => (item.id === optimisticUserId ? persistedUser : item)),
            );
            this.updateConversationUrl(conv.id);
            return;
          }

          if (event.event === 'delta') {
            this._streamBuffer += event.data.text;
            this.scheduleStreamFlush(optimisticAssistantId, viewVersion, requestId);
            return;
          }

          if (event.event === 'done') {
            this.isGenerating.set(false);
            this.flushStreamBuffer(true);
            const conv = {
              ...event.data.conversation,
              updatedAt: new Date(event.data.conversation.updatedAt),
            };
            const persistedAssistant: IChatMessage = {
              ...event.data.assistantMessage,
              createdAt: new Date(event.data.assistantMessage.createdAt),
              status: 'sent',
            };
            this.upsertConversation(conv);
            this.messages.update((items) =>
              items.map((item) =>
                item.id === optimisticAssistantId ? persistedAssistant : item,
              ),
            );
            return;
          }

          if (event.event === 'error') {
            this.cancelStreamTimers();
            this.removeEmptyPlaceholder(optimisticAssistantId);
            this.markMessageFailed(currentUserMessageId, viewVersion);
            toast.error(event.data.message || 'Unable to send your message.');
          }
        },
        error: (err: unknown) => {
          if (viewVersion !== this._viewVersion || requestId !== this._sendRequestId) {
            return;
          }
          this.cancelStreamTimers();
          if (err instanceof ChatRateLimitError) {
            this.messages.update(items => items.filter(item =>
              item.id !== optimisticUserId && item.id !== optimisticAssistantId,
            ));
            this.restoredDraft.set({ content: text });
            this.startRetryCountdown(err.retryAfterSeconds);
            return;
          }
          this.removeEmptyPlaceholder(optimisticAssistantId);
          this.markMessageFailed(currentUserMessageId, viewVersion);
          const msg =
            err instanceof Error && err.message
              ? err.message
              : 'Unable to send your message. Please try again.';
          toast.error(msg);
        },
      });
  }

  onSuggestedPrompt(prompt: string): void {
    this.onSendMessage(prompt);
  }

  onStopGeneration(): void {
    this._sendRequestId++;
    this._activeStreamSub?.unsubscribe();
    this._activeStreamSub = null;
    this.flushStreamBuffer(true);

    this.messages.update((items) =>
      items
        .map((item) => {
          if (item.status === 'streaming') {
            return item.content.trim()
              ? { ...item, status: 'stopped' as const }
              : null;
          }
          if (item.status === 'sending') {
            return { ...item, status: 'stopped' as const };
          }
          return item;
        })
        .filter((item): item is IChatMessage => item !== null),
    );
    this._activeAssistantPlaceholderId = null;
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
    this._activeStreamSub?.unsubscribe();
    this._activeStreamSub = null;
    this.cancelStreamTimers();
    this._activeAssistantPlaceholderId = null;
    this.activeConversationId.set(null);
    this.messages.set([]);
    this.isGenerating.set(false);
    this.isLoadingConversation.set(false);
  }

  private scheduleStreamFlush(
    placeholderId: number,
    viewVersion: number,
    requestId: number,
  ): void {
    if (this._streamRafId !== null) {
      return;
    }

    this._streamRafId = requestAnimationFrame(() => {
      this._streamRafId = null;
      if (viewVersion !== this._viewVersion || requestId !== this._sendRequestId) {
        return;
      }
      this.flushStreamBuffer(false, placeholderId);
      if (this._streamBuffer.length > 0) {
        this.scheduleStreamFlush(placeholderId, viewVersion, requestId);
      }
    });
  }

  private flushStreamBuffer(flushAll: boolean, targetPlaceholderId?: number): void {
    const placeholderId = targetPlaceholderId ?? this._activeAssistantPlaceholderId;
    if (!this._streamBuffer || placeholderId === null) {
      return;
    }

    const sliceSize = flushAll
      ? this._streamBuffer.length
      : Math.max(4, Math.ceil(this._streamBuffer.length / 4));
    const chunk = this._streamBuffer.slice(0, sliceSize);
    this._streamBuffer = this._streamBuffer.slice(sliceSize);

    this.messages.update((items) =>
      items.map((item) =>
        item.id === placeholderId
          ? { ...item, content: item.content + chunk }
          : item,
      ),
    );
  }

  private cancelStreamTimers(): void {
    if (this._streamRafId !== null) {
      cancelAnimationFrame(this._streamRafId);
      this._streamRafId = null;
    }
    this._streamBuffer = '';
  }

  private removeEmptyPlaceholder(placeholderId: number): void {
    this.messages.update((items) =>
      items.filter((item) => !(item.id === placeholderId && !item.content.trim())),
    );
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
    this.messages.set(response.messages);
    this.upsertConversation(response.conversation);
  }

  private applySendResponse(
    response: IChatThreadResponse,
    optimisticMessageId: number,
  ): void {
    this.activeConversationId.set(response.conversation.id);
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
