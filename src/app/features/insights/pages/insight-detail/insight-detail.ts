import { CommonModule, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';

import { InsightService } from '../../../../core/services/insight.service';
import {
  IInsightDetail,
  IInsightEvidence,
  IInsightPaginationMeta,
} from '../../interfaces/insight.interface';
import { BottomNavigationComponent } from '../../../../core/shared/components/bottom-navigation/bottom-navigation';
import { DaybookHeaderComponent } from '../../../../core/shared/components/daybook-header/daybook-header';

@Component({
  selector: 'app-insight-detail',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    RouterLink,
    BottomNavigationComponent,
    DaybookHeaderComponent,
  ],
  templateUrl: './insight-detail.html',
  styleUrl: './insight-detail.scss',
})
export class InsightDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly insightService = inject(InsightService);
  private readonly destroyRef = inject(DestroyRef);

  insight: IInsightDetail | null = null;
  evidence: IInsightEvidence[] = [];
  evidenceMeta: IInsightPaginationMeta | null = null;
  evidencePage = 1;
  readonly evidencePageSize = 10;
  isLoading = true;
  isEvidenceLoading = false;
  errorMessage = '';

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      this.isLoading = false;
      this.errorMessage = 'This insight link is invalid.';
      return;
    }

    this.loadDetail(id);
  }

  loadDetail(id: number): void {
    this.isLoading = true;
    this.errorMessage = '';

    forkJoin({
      insight: this.insightService.findDetail(id),
      evidence: this.insightService.findEvidence(id, {
        page: this.evidencePage,
        limit: this.evidencePageSize,
      }),
    })
      .pipe(
        finalize(() => {
          this.isLoading = false;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: ({ insight, evidence }) => {
          this.insight = insight;
          this.evidence = evidence.data;
          this.evidenceMeta = evidence.meta;
        },
        error: (error: unknown) => {
          this.errorMessage = this.resolveError(error);
        },
      });
  }

  loadEvidencePage(id: number, page: number): void {
    if (page < 1 || (this.evidenceMeta && page > this.evidenceMeta.totalPages)) {
      return;
    }

    this.evidencePage = page;
    this.isEvidenceLoading = true;
    this.insightService
      .findEvidence(id, {
        page,
        limit: this.evidencePageSize,
      })
      .pipe(
        finalize(() => {
          this.isEvidenceLoading = false;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => {
          this.evidence = response.data;
          this.evidenceMeta = response.meta;
        },
        error: (error: unknown) => {
          this.errorMessage = this.resolveError(error);
        },
      });
  }

  retry(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (Number.isInteger(id) && id > 0) {
      this.loadDetail(id);
    }
  }

  formatCategory(category: string): string {
    return category.replaceAll('_', ' ');
  }

  private resolveError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 404) {
        return 'This insight could not be found or is no longer available.';
      }
      if (error.status === 401) {
        return 'Your session has expired. Please sign in again.';
      }
      if (error.status === 403) {
        return 'You do not have permission to view this insight.';
      }
    }
    return 'This insight could not be loaded right now. Please try again.';
  }
}
