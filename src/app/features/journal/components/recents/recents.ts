import { Component, DestroyRef, ElementRef, EventEmitter, inject, OnInit, Output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IJournalEntry } from '../../interfaces/journal.interface';
import { JournalService } from '../../../../core/services/journal.service';
import { finalize, map, Subscription } from 'rxjs';
import { extractJournalText } from '../../../../core/services/journal-draft.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-recent-journals',
  imports: [],
  templateUrl: './recents.html',
  styleUrl: './recents.scss',
})
export class RecentsJournalComponent implements OnInit {
  private readonly _router = inject(Router);
  private readonly _journalService = inject(JournalService);
  private readonly _elementRef = inject(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  isLoading = true;
  loadError = false;
  @Output() openEditorEvent = new EventEmitter();

  entries: IJournalEntry[] = [];

  ngOnInit(): void {
    this.loadEntries();
  }

  get hostElement(): HTMLElement {
    return this._elementRef.nativeElement;
  }

  openEditor() {
    this.openEditorEvent.emit();
  }

  openEntry(id: string | number): void {
    this._router.navigate(['/journal', id]);
  }

  viewAllEntries(): void {
    this._router.navigate(['/journal']);
  }

  loadEntries(): void {
    this.request?.unsubscribe();
    this.isLoading = true;
    this.loadError = false;

    this.request = this._journalService.findAll({ pagination: { limit: 5, page: 1 } })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isLoading = false;
        }),
        map((res) => res.data)
      )
      .subscribe({
        next: (journals) => {
          this.entries = journals.map((journal) => ({
            id: journal.id,
            content: extractJournalText(journal.content),
            category: journal.tags?.[0] ?? 'Personal',
            dateLabel: this.formatDate(journal.createdAt),
            aiTag: null,
          }));
        },
        error: () => {
          this.loadError = true;
        },
      });
  }

  private formatDate(value: string): string {
    return new Date(value).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

}
