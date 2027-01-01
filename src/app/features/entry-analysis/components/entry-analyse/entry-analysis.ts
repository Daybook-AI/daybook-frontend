import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  Input,
  signal,
} from '@angular/core';
import {
  LucideCircleAlert,
  LucideCircleCheck,
  LucideLoaderCircle,
  LucideSparkles,
  LucideX,
} from '@lucide/angular';
import { IEntryAnalysis } from '../../interfaces/entry-analysis';
import { EntryAnalyseService } from '../../../../core/services/entry-analyse.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-entry-analysis',
  standalone: true,
  imports: [
    DatePipe,
    LucideCircleAlert,
    LucideCircleCheck,
    LucideLoaderCircle,
    LucideSparkles,
    LucideX,
  ],
  templateUrl: './entry-analysis.html',
  styleUrl: './entry-analysis.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EntryAnalysisComponent {
  private readonly _entryAnalysisService = inject(EntryAnalyseService);
  private readonly _destroyRef = inject(DestroyRef);

  @Input({ required: true }) journalId!: number;

  readonly analysis = signal<IEntryAnalysis | null>(null);
  readonly isAnalyzing = signal(false);
  readonly error = signal('');
  readonly canRetry = signal(false);

  openAnalysis(dialog: HTMLDialogElement): void {
    if (!this.journalId || dialog.open) return;
    dialog.showModal();
    if (!this.analysis() && !this.error()) this.requestAnalysis();
  }

  requestAnalysis(): void {
    if (!this.journalId || this.isAnalyzing()) return;
    this.isAnalyzing.set(true);
    this.error.set('');
    this.canRetry.set(false);

    this._entryAnalysisService
      .generateAnalysis(this.journalId)
      .pipe(
        takeUntilDestroyed(this._destroyRef),
        finalize(() => this.isAnalyzing.set(false)),
      )
      .subscribe({
        next: ({ data }) => {
          this.analysis.set(data ?? null);
          if (!data) this.error.set('Write something in your entry before analysing it.');
        },
        error: () => {
          this.error.set('Failed to analyse your entry. Please try again.');
          this.canRetry.set(true);
        },
      });
  }
}
