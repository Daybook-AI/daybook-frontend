import { Component, EventEmitter, Output } from '@angular/core';

@Component({
  selector: 'app-chat-empty-state',
  standalone: true,
  templateUrl: './chat-empty-state.html',
  styleUrl: './chat-empty-state.scss',
})
export class ChatEmptyStateComponent {
  @Output() promptSelected = new EventEmitter<string>();

  readonly prompts = [
    'Help me think through a problem',
    'I need help making a decision',
    'Help me organize my thoughts',
  ];

  selectPrompt(prompt: string): void {
    this.promptSelected.emit(prompt);
  }
}