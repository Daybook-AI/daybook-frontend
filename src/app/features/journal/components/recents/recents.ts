import { Component, DestroyRef, ElementRef, EventEmitter, inject, OnInit, Output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IJournalEntry } from '../../interfaces/journal.interface';
import { JournalService } from '../../../../core/services/journal.service';
import { finalize, map, Subscription } from 'rxjs';
import { extractJournalText } from '../../../../core/services/journal-draft.service';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { LucideArrowRight, LucideChevronRight, LucideHistory } from '@lucide/angular';

@Component({
  selector: 'app-recent-journals',
  imports: [DatePipe, LucideArrowRight, LucideChevronRight, LucideHistory],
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
            title: journal.title?.trim() || 'Untitled entry',
            content: extractJournalText(journal.content),
            createdAt: journal.createdAt,
          }));
        },
        error: () => {
          this.loadError = true;
        },
      });
  }
}
