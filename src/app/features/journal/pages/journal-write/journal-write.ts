import { toast } from 'ngx-sonner';
import { ConfirmBoxComponent } from '../../../../core/shared/components/confirm-box/confirm-box';
import {
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  EMPTY,
  Subject,
  catchError,
  concatMap,
  distinctUntilChanged,
  finalize,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';

import { PendingChangesComponent } from '../../../../core/guards/pending-changes.guard';
import { JournalService } from '../../../../core/services/journal.service';
import {
  JournalDraftService,
  EMPTY_JOURNAL_DOCUMENT,
  countJournalCharacters,
  extractJournalText,
} from '../../../../core/services/journal-draft.service';
import {
  JournalEditorComponent,
} from '../../components/journal-editor/journal-editor';
import { IJournalDocument } from '../../../../core/shared/interfaces/journal-document.interface';
import { UnsavedChangesModalComponent } from '../../../../core/shared/components/unsaved-changes-modal/unsaved-changes-modal.component';
import { GoBackComponent } from '../../../../core/shared/components/go-back/go-back';
import { Location } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EntryAnalysisComponent } from '../../../entry-analysis/components/entry-analyse/entry-analysis';
import { DebounceService } from '../../../../core/services/debounce.service';
import { IJournalPayload } from '../../interfaces/journal.interface';
type JournalMode = 'create' | 'edit';

interface AutosaveSnapshot {
  title: string;
  content: IJournalDocument;
  revision: number;
}

@Component({
  selector: 'app-journal-write-page',
  standalone: true,
  imports: [JournalEditorComponent, UnsavedChangesModalComponent, GoBackComponent, EntryAnalysisComponent, ConfirmBoxComponent],
  templateUrl: './journal-write.html',
  styleUrl: './journal-write.scss',
})
export class JournalWritePageComponent implements OnInit, PendingChangesComponent {
  private readonly _router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly _journalService = inject(JournalService);
  private readonly _draftService = inject(JournalDraftService);
  private readonly _destroyRef = inject(DestroyRef);
  private readonly _location = inject(Location);
  private readonly _debounceService = inject(DebounceService);
  private readonly _autosaveSubject = new Subject<AutosaveSnapshot>();
  private _revision = 0;

  @ViewChild(JournalEditorComponent)
  editorComponent?: JournalEditorComponent;

  journalTitle = '';
  journalId: number | null = null;
  journalMood: string | undefined;
  journalTags: string[] | undefined;
  journalContent: IJournalDocument | null = EMPTY_JOURNAL_DOCUMENT;
  saveError = '';
  isSaving = false;
  isLoadingEntry = false;
  loadError = '';
  menuOpen = false;
  showDeleteConfirmation = false;
  isDeleting = false;
  isDirty = false;
  showUnsavedChangesModal = false;
  pendingNavigationUrl: string | null = null;
  allowDeactivate = false;

  journalMode: JournalMode = 'create';

  ngOnInit(): void {
    this._debounceService
      .debounce(this._autosaveSubject.asObservable(), 800)
      .pipe(
        concatMap((snapshot) => {
          if (this.isDeleting || snapshot.revision !== this._revision || !snapshot.title.trim()) {
            return EMPTY;
          }

          const payload: IJournalPayload = {
            title: snapshot.title,
            content: snapshot.content,
            mood: this.journalMood,
            tags: this.journalTags,
          };
          const journalId = this.journalId;
          const save$ = journalId === null
            ? this._journalService.create(payload)
            : this._journalService.update(journalId, payload);

          this.isSaving = true;
          this.saveError = '';

          return save$.pipe(
            tap(({ data: journal }) => {
              if (journalId === null) {
                this.journalId = journal.id;
                this.journalMode = 'edit';
                this._draftService.clear();
              }

              if (snapshot.revision === this._revision) {
                this.isDirty = false;
                this.showUnsavedChangesModal = false;
              }
            }),
            catchError(() => {
              this.saveError = 'Unable to save your journal. Please try again.';
              return EMPTY;
            }),
            finalize(() => {
              this.isSaving = false;
            }),
          );
        }),
        takeUntilDestroyed(this._destroyRef),
      )
      .subscribe();

    this._draftService.draft$
      .pipe(takeUntilDestroyed(this._destroyRef))
      .subscribe((draftState) => {
        if (this.journalMode === 'create') {
          this.journalTitle = draftState.title ?? '';
          this.journalContent = draftState.content;
        }
      });

    this.route.paramMap
      .pipe(
        map((params) => params.get('id')),
        distinctUntilChanged(),
        switchMap((routeId) => {
          this.saveError = '';
          this.loadError = '';
          this.isDirty = false;
          this.menuOpen = false;
          this.showDeleteConfirmation = false;

          if (routeId === null) {
            return of({ kind: 'create' as const });
          }

          this.journalId = null;
          this.journalMode = 'edit';
          this.journalTitle = '';
          this.journalContent = null;
          this.journalMood = undefined;
          this.journalTags = undefined;

          const parsedId = Number(routeId);
          if (!Number.isInteger(parsedId) || parsedId <= 0) {
            return of({ kind: 'invalid' as const });
          }

          this.journalId = parsedId;
          this.isLoadingEntry = true;

          return this._journalService.findOne(parsedId).pipe(
            map(({ data: journal }) => ({
              kind: 'loaded' as const,
              id: parsedId,
              journal,
            })),
            catchError(() => of({ kind: 'error' as const, id: parsedId })),
          );
        }),
        takeUntilDestroyed(this._destroyRef),
      )
      .subscribe((result) => {
        this.isLoadingEntry = false;

        if (result.kind === 'create') {
          this.journalId = null;
          this.journalMode = 'create';
          const draft = this._draftService.snapshot;
          this.journalTitle = draft.title ?? '';
          this.journalContent = draft.content;
          this.journalMood = undefined;
          this.journalTags = undefined;
          return;
        }

        if (result.kind === 'invalid') {
          this.journalId = null;
          this.journalMode = 'edit';
          this.journalContent = null;
          this.loadError = 'This journal entry could not be found.';
          return;
        }

        if (result.kind === 'error') {
          this.journalId = result.id;
          this.journalMode = 'edit';
          this.journalContent = null;
          this.loadError = 'Unable to load this journal entry. Please try again.';
          return;
        }

        this.journalId = result.id;
        this.journalMode = 'edit';
        this.journalTitle = result.journal.title ?? '';
        this.journalContent = result.journal.content;
        this.journalMood = result.journal.mood ?? undefined;
        this.journalTags = result.journal.tags;
      });
  }

  get characterCount(): number {
    return countJournalCharacters(this.journalContent);
  }

  get analysisJournalId(): number | null {
    if (!this.journalId || this.isLoadingEntry || this.isDirty || this.isSaving || this.saveError) {
      return null;
    }
    return extractJournalText(this.journalContent).trim() ? this.journalId : null;
  }

  get editorContent(): IJournalDocument {
    return this.journalContent ?? EMPTY_JOURNAL_DOCUMENT;
  }

  get isJournalReady(): boolean {
    return this.journalContent !== null;
  }

  get canSaveEntry(): boolean {
    return !this.isSaving
      && typeof this.journalTitle === 'string'
      && this.journalTitle.trim().length > 0
      && this.isJournalReady;
  }

  hasContentChanged(text: string): boolean {
    return text !== extractJournalText(this.journalContent);
  }

  canDeactivate(): boolean {
    if (this.isSaving || this.isDeleting) {
      return false;
    }

    if (!this.isDirty) {
      return true;
    }

    this.pendingNavigationUrl = 'back';
    this.showUnsavedChangesModal = true;

    return false;
  }

  @HostListener('window:beforeunload', ['$event'])
  protectAgainstPageUnload(event: BeforeUnloadEvent): void {
    if (this.isDirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  onTitleChange(): void {
    this.isDirty = true;
    this.persistDraft();
    this.scheduleAutosave();
  }

  onTitleKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    this.editorComponent?.focusStart();
  }

  onTitleInput(event: Event): void {
    const input = event.target;
    if (input instanceof HTMLTextAreaElement) {
      this.journalTitle = input.value;
      this.onTitleChange();
    }
  }

  onJournalContentChange(content: IJournalDocument | null): void {
    if (content === null || JSON.stringify(content) === JSON.stringify(this.journalContent)) {
      return;
    }

    const previousText = extractJournalText(this.journalContent).trim();
    const currentText = extractJournalText(content).trim();
    this.journalContent = content;
    this.persistDraft();

    if (currentText === previousText) {
      return;
    }

    this.isDirty = true;
    this.pendingNavigationUrl = null;
    this.scheduleAutosave();
  }

  openDeleteConfirmation(): void {
    this.menuOpen = false;
    if (this.journalId && !this.isDeleting) {
      this.showDeleteConfirmation = true;
    }
  }

  confirmDelete(): void {
    if (!this.showDeleteConfirmation || !this.journalId || this.isSaving || this.isDeleting) return;

    this.isDeleting = true;
    // Invalidate any pending autosave before it can write to the deleted entry.
    this._revision += 1;
    this._journalService.remove(this.journalId)
      .pipe(takeUntilDestroyed(this._destroyRef))
      .subscribe({
        next: () => {
          this.isDeleting = false;
          this.showDeleteConfirmation = false;
          this.isDirty = false;
          toast.success('Journal entry deleted.');
          this._router.navigateByUrl('/journal', { replaceUrl: true });
        },
        error: () => {
          this.isDeleting = false;
          this.showDeleteConfirmation = false;
          if (this.isDirty) this.scheduleAutosave();
          toast.error('Unable to delete this entry. Please try again.');
        },
      });
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  saveDraft(): void {
    if (this.journalMode !== 'create') {
      return;
    }
    this.persistDraft();
    this.menuOpen = false;
  }

  clearFormatting(): void {
    this.editorComponent?.clearFormatting();
    this.menuOpen = false;
    this.isDirty = true;
    this.persistDraft();
  }

  keepWriting(): void {
    this.showUnsavedChangesModal = false;
    this.pendingNavigationUrl = null;
    this.allowDeactivate = false;
  }

  discardChanges(): void {
    this.showUnsavedChangesModal = false;
    this.allowDeactivate = true;
    this._revision += 1;

    if (this.journalId === null) {
      this._draftService.clear();
    }

    this.menuOpen = false;
    this.isDirty = false;

    const targetUrl = this.pendingNavigationUrl;
    this.pendingNavigationUrl = null;

    if (targetUrl === 'back') {
      this.navigateBack();
      return;
    }

    this._router.navigateByUrl(targetUrl ?? '/home');
  }

  discardDraft(): void {
    this.pendingNavigationUrl = '/home';

    if (this.isDirty) {
      this.showUnsavedChangesModal = true;
      return;
    }

    if (this.journalId === null) {
      this._draftService.clear();
    }
    this.menuOpen = false;
    this.isDirty = false;
    this._router.navigate(['/home']);
  }

  backToJournal(): void {
    if (this.isDirty) {
      this.pendingNavigationUrl = 'back';
      this.showUnsavedChangesModal = true;
      return;
    }

    this.navigateBack();
  }

  private navigateBack(): void {
    if (window.history.length > 1) {
      this._location.back();
    } else {
      this._router.navigate(['/home']);
    }
  }

  private persistDraft(): void {
    if (this.journalId === null && this.journalContent !== null) {
      this._draftService.update(this.journalTitle, this.journalContent);
    }
  }

  retryAutosave(): void {
    this.scheduleAutosave();
  }

  private scheduleAutosave(): void {
    if (this.journalContent === null) {
      return;
    }

    this._revision += 1;
    this._autosaveSubject.next({
      title: (this.journalTitle ?? '').trim(),
      content: this.journalContent,
      revision: this._revision,
    });
  }
}
