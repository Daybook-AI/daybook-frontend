
import {
  Component,
  computed,
  signal,
} from '@angular/core';

import { IChatMessage } from '../../interfaces/chat-message.interface';
import { ChatWorkspaceComponent } from '../../components/chat-workspace/chat-workspace';

interface IChatConversation {
  id: string;
  title: string;
  updatedAt: Date;
  messages: IChatMessage[];
}

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [ChatWorkspaceComponent],
  templateUrl: './chat-page.html',
  styleUrl: './chat-page.scss',
})
export class ChatPageComponent {
  readonly conversations = signal<IChatConversation[]>([]);
  readonly activeConversationId = signal<string | null>(null);

  readonly conversationTitle = signal('New Chat');
  readonly messages = signal<IChatMessage[]>([]);
  readonly isGenerating = signal(false);

  readonly isEmpty = computed(() => this.messages().length === 0);

  private responseTimer?: ReturnType<typeof setTimeout>;

  /**
   * Sends a user message and creates a conversation if necessary.
   */
  onSendMessage(content: string): void {
    const message = content.trim();

    if (!message || this.isGenerating()) {
      return;
    }

    const now = new Date();
    let conversationId = this.activeConversationId();

    // Create a conversation when the first message is sent.
    if (!conversationId) {
      conversationId = crypto.randomUUID();

      const title = this.generateConversationTitle(message);

      const conversation: IChatConversation = {
        id: conversationId,
        title,
        updatedAt: now,
        messages: [],
      };

      this.conversations.update((items) => [
        conversation,
        ...items,
      ]);

      this.activeConversationId.set(conversationId);
      this.conversationTitle.set(title);
    }

    const userMessage: IChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: message,
      createdAt: now,
      status: 'sent',
    };

    this.messages.update((items) => [
      ...items,
      userMessage,
    ]);

    this.syncActiveConversation();

    // UI-only placeholder until the NestJS API is connected.
    this.isGenerating.set(true);

    this.responseTimer = setTimeout(() => {
      // Ignore a response if the user has switched conversations.
      if (this.activeConversationId() !== conversationId) {
        this.responseTimer = undefined;
        this.isGenerating.set(false);
        return;
      }

      const assistantMessage: IChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content:
          'Thanks for sharing that. Let’s take it one step at a time. ' +
          'What feels like the most important part to explore first?',
        createdAt: new Date(),
        status: 'sent',
      };

      this.messages.update((items) => [
        ...items,
        assistantMessage,
      ]);

      this.syncActiveConversation();

      this.isGenerating.set(false);
      this.responseTimer = undefined;
    }, 900);
  }

  /**
   * Sends a prompt selected from the empty state.
   */
  onSuggestedPrompt(prompt: string): void {
    this.onSendMessage(prompt);
  }

  /**
   * Cancels the simulated response.
   */
  onStopGeneration(): void {
    this.clearResponseTimer();
    this.isGenerating.set(false);
  }

  /**
   * Starts a new, empty conversation.
   */
  onNewConversation(): void {
    this.clearResponseTimer();

    this.activeConversationId.set(null);
    this.messages.set([]);
    this.conversationTitle.set('New Chat');
    this.isGenerating.set(false);
  }

  /**
   * Loads a conversation selected in the sidebar.
   */
  onSelectConversation(conversation: IChatConversation): void {
    if (conversation.id === this.activeConversationId()) {
      return;
    }

    this.clearResponseTimer();
    this.isGenerating.set(false);

    this.activeConversationId.set(conversation.id);
    this.conversationTitle.set(conversation.title);
    this.messages.set([...conversation.messages]);
  }

  /**
   * Updates the conversation title.
   */
  onRenameConversation(event: {
    id: string;
    title: string;
  }): void {
    const title = event.title.trim();

    if (!title) {
      return;
    }

    this.conversations.update((items) =>
      items.map((conversation) =>
        conversation.id === event.id
          ? {
            ...conversation,
            title,
            updatedAt: new Date(),
          }
          : conversation,
      ),
    );

    if (this.activeConversationId() === event.id) {
      this.conversationTitle.set(title);
    }
  }

  /**
   * Deletes a conversation.
   */
  onDeleteConversation(id: string): void {
    this.conversations.update((items) =>
      items.filter((conversation) => conversation.id !== id),
    );

    if (this.activeConversationId() === id) {
      this.onNewConversation();
    }
  }

  /**
   * Creates a readable title from the first message.
   */
  private generateConversationTitle(message: string): string {
    const normalized = message.replace(/\s+/g, ' ').trim();

    return normalized.length > 28
      ? `${normalized.slice(0, 28).trim()}…`
      : normalized;
  }

  /**
   * Synchronizes the active messages with the sidebar conversation.
   */
  private syncActiveConversation(): void {
    const id = this.activeConversationId();

    if (!id) {
      return;
    }

    const currentMessages = [...this.messages()];
    const updatedAt = new Date();

    this.conversations.update((items) =>
      items.map((conversation) =>
        conversation.id === id
          ? {
            ...conversation,
            messages: currentMessages,
            updatedAt,
          }
          : conversation,
      ),
    );
  }

  /**
   * Clears any pending mock AI response.
   */
  private clearResponseTimer(): void {
    if (this.responseTimer !== undefined) {
      clearTimeout(this.responseTimer);
      this.responseTimer = undefined;
    }
  }
}
