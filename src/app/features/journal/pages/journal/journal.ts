
import {
  Component,
  inject,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideArrowRight, LucideCalendarDays, LucideChevronRight, LucideSparkles, LucideMaximize2, LucidePenLine } from '@lucide/angular';
import { Subject, finalize, takeUntil, tap } from 'rxjs';

import {
  JournalDraftService,
  countJournalCharacters,
  createJournalDocumentFromText,
  extractJournalText,
} from '../../../../core/services/journal-draft.service';
import { IJournalDocument } from '../../../../core/shared/interfaces/journal-document.interface';
import { JournalService } from '../../../../core/services/journal.service';
import { RecentsJournalComponent } from '../../components/recents/recents';
import { InsightService } from '../../../../core/services/insight.service';
import { IInsightListItem } from '../../../insights/interfaces/insight.interface';
import { DashboardComponent } from '../../components/dashboard/dashboard';

@Component({
  selector: 'app-journal',
  imports: [
    CommonModule, FormsModule, RouterLink, RecentsJournalComponent, DashboardComponent,
    LucideArrowRight, LucideCalendarDays, LucideChevronRight, LucideSparkles, LucideMaximize2, LucidePenLine,
  ],
  templateUrl: './journal.html',
  styleUrl: './journal.scss',
})
export class JournalComponenet implements OnInit, OnDestroy {
  private readonly _router = inject(Router);
  private readonly _journalService = inject(JournalService);
  private readonly _draftService = inject(JournalDraftService);
  private readonly _destroy$ = new Subject<void>();

  private readonly insightService = inject(InsightService);
  insights: IInsightListItem[] = [];
  insightsLoading = true;
  insightsError = false;

  @ViewChild(DashboardComponent) dashboard?: DashboardComponent;

  @ViewChild(RecentsJournalComponent)
  readonly recentComponent!: RecentsJournalComponent;

  journalTitle = '';
  journalContent: IJournalDocument = {
    type: 'doc',
    content: [{ type: 'paragraph' }],
  };
  quickComposerText = '';

  isSaving = false;
  isDirty = false;

  saveError = '';

  readonly todayLabel = new Date().toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  ngOnInit(): void {
    this.loadInsights();
    const draft = this._draftService.snapshot;
    this.journalTitle = draft.title;
    this.journalContent = draft.content;
    this.quickComposerText = extractJournalText(draft.content);

    this._draftService.draft$
      .pipe(takeUntil(this._destroy$))
      .subscribe((draftState) => {
        this.journalTitle = draftState.title;
        this.journalContent = draftState.content;
        this.quickComposerText = extractJournalText(draftState.content);
      });
  }

  loadInsights(): void {
    this.insightsLoading = true;
    this.insightsError = false;
    this.insightService
      .findActive({ page: 1, limit: 3 })
      .pipe(takeUntil(this._destroy$))
      .subscribe({
        next: (response) => {
          this.insights = response.data;
          this.insightsLoading = false;
        },
        error: () => {
          this.insightsError = true;
          this.insightsLoading = false;
        },
      });
  }

  get hasDraftContent(): boolean {
    return extractJournalText(this.journalContent).length > 0;
  }

  get draftPreview(): string {
    return extractJournalText(this.journalContent);
  }

  get totalCharacters(): number {
    return countJournalCharacters(this.journalContent);
  }

  openEditor(): void {
    this.persistDraft();
    this.saveError = '';
    this._router.navigate(['/journal/write']);
  }

  onTitleChange(): void {
    this.isDirty = true;
    this.persistDraft();
  }

  onQuickComposerInput(event: Event): void {
    const nextValue = (event.target as HTMLTextAreaElement).value;
    this.quickComposerText = nextValue;
    this.journalContent = createJournalDocumentFromText(nextValue);
    this.isDirty = true;
    this.persistDraft();
  }

  saveEntry(): void {
    const title = this.journalTitle.trim();
    const content = this.journalContent;

    if (this.isSaving || !title) {
      return;
    }

    this.isSaving = true;
    this.saveError = '';

    this._journalService.create({ title, content })
      .pipe(
        takeUntil(this._destroy$),
        finalize(() => {
          this.isSaving = false;
        }),
      )
      .subscribe({
        next: () => {
          this.resetDraft();
          this.recentComponent.loadEntries();
          this.dashboard?.reload();
          this.scrollToRecentJournals();
        },
        error: () => {
          this.saveError = 'Unable to save your journal. Please try again.';
        },
      });
  }

  scrollToRecentJournals(): void {
    this.recentComponent.hostElement.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }

  // -----------------------------
  // Journal API
  // -----------------------------



  private resetDraft(): void {
    this.journalTitle = '';
    this.quickComposerText = '';
    this.journalContent = {
      type: 'doc',
      content: [{ type: 'paragraph' }],
    };
    this.isDirty = false;
    this._draftService.clear();
  }

  private persistDraft(): void {
    this._draftService.update(this.journalTitle, this.journalContent);
  }

  // -----------------------------
  // Dashboard actions
  // -----------------------------

  // -----------------------------
  // Helpers
  // -----------------------------



  ngOnDestroy(): void {
    this._destroy$.next();
    this._destroy$.complete();
  }
}
