
import {
  Component,
  EventEmitter,
  HostListener,
  Input,
  Output,
  computed,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { IChatConversation } from '../../interfaces/chat-message.interface';
import { ConfirmBoxComponent } from '../../../../core/shared/components/confirm-box/confirm-box';

type ConversationGroupKey =
  | 'Today'
  | 'Yesterday'
  | 'Previous 7 Days'
  | 'Older';

interface ConversationGroup {
  title: ConversationGroupKey;
  conversations: IChatConversation[];
}

@Component({
  selector: 'app-chat-sidebar',
  standalone: true,
  imports: [FormsModule, ConfirmBoxComponent, RouterLink],
  templateUrl: './chat-sidebar.html',
  styleUrl: './chat-sidebar.scss',
})
export class ChatSidebarComponent {
  @Input() isOpen = false;
  @Input() isLoading = false;
  @Input() activeConversationId: number | null = null;

  private readonly _conversations = signal<IChatConversation[]>([]);

  @Input()
  set conversations(value: IChatConversation[]) {
    this._conversations.set(value ?? []);
  }

  get conversations(): IChatConversation[] {
    return this._conversations();
  }

  @Output() closeSidebar = new EventEmitter<void>();
  @Output() toggleSidebar = new EventEmitter<void>();
  @Output() createConversation = new EventEmitter<void>();
  @Output() selectConversation =
    new EventEmitter<IChatConversation>();
  @Output() renameConversation = new EventEmitter<{
    id: number;
    title: string;
  }>();
  @Output() deleteConversation = new EventEmitter<number>();
  @Output() navigate = new EventEmitter<'journal' | 'chat' | 'insights'>();

  readonly searchQuery = signal('');
  readonly openMenuId = signal<number | null>(null);
  readonly editingConversationId = signal<number | null>(null);
  readonly editingTitle = signal('');
  readonly conversationPendingDeletion = signal<IChatConversation | null>(null);

  readonly filteredConversations = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();

    return [...this._conversations()]
      .filter((conversation) =>
        conversation.title.toLowerCase().includes(query),
      )
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() -
          new Date(a.updatedAt).getTime(),
      );
  });

  readonly conversationGroups = computed<ConversationGroup[]>(() => {
    const groups: Record<ConversationGroupKey, IChatConversation[]> = {
      Today: [],
      Yesterday: [],
      'Previous 7 Days': [],
      Older: [],
    };

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    for (const conversation of this.filteredConversations()) {
      const date = new Date(conversation.updatedAt);

      if (Number.isNaN(date.getTime())) {
        groups.Older.push(conversation);
        continue;
      }

      const conversationDate = new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
      );

      if (conversationDate.getTime() === today.getTime()) {
        groups.Today.push(conversation);
      } else if (conversationDate.getTime() === yesterday.getTime()) {
        groups.Yesterday.push(conversation);
      } else if (conversationDate >= sevenDaysAgo) {
        groups['Previous 7 Days'].push(conversation);
      } else {
        groups.Older.push(conversation);
      }
    }

    return (
      Object.entries(groups) as [
        ConversationGroupKey,
        IChatConversation[],
      ][]
    )
      .filter(([, conversations]) => conversations.length > 0)
      .map(([title, conversations]) => ({ title, conversations }));
  });

  onSearchChange(value: string): void {
    this.searchQuery.set(value);
    this.openMenuId.set(null);
  }

  onCreateConversation(): void {
    this.openMenuId.set(null);
    this.cancelRename();
    this.createConversation.emit();
    this.closeSidebar.emit();
  }

  onSelectConversation(conversation: IChatConversation): void {
    if (this.editingConversationId() === conversation.id) {
      return;
    }

    this.openMenuId.set(null);
    this.selectConversation.emit(conversation);
    this.closeSidebar.emit();
  }

  toggleMenu(id: number, event: MouseEvent): void {
    event.stopPropagation();

    this.openMenuId.update((current) => current === id ? null : id);
  }

  startRename(conversation: IChatConversation): void {
    this.openMenuId.set(null);
    this.editingConversationId.set(conversation.id);
    this.editingTitle.set(conversation.title);
  }

  saveRename(): void {
    const id = this.editingConversationId();
    const title = this.editingTitle().trim();

    if (id === null) {
      return;
    }

    if (title) {
      this.renameConversation.emit({ id, title });
    }

    this.cancelRename();
  }

  cancelRename(): void {
    this.editingConversationId.set(null);
    this.editingTitle.set('');
  }

  onRenameKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.saveRename();
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      this.cancelRename();
    }
  }

  onDeleteConversation(id: number): void {
    this.openMenuId.set(null);
    this.cancelRename();
    this.conversationPendingDeletion.set(
      this._conversations().find((conversation) => conversation.id === id) ?? null,
    );
  }

  confirmDeleteConversation(): void {
    const conversation = this.conversationPendingDeletion();
    if (!conversation) {
      return;
    }

    this.conversationPendingDeletion.set(null);
    this.deleteConversation.emit(conversation.id);
  }

  cancelDeleteConversation(): void {
    this.conversationPendingDeletion.set(null);
  }

  trackByConversationId(
    _: number,
    conversation: IChatConversation,
  ): number {
    return conversation.id;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isOpen) {
      this.closeSidebar.emit();
    }
  }
}
