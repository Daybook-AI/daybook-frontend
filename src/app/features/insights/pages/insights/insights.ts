import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { catchError, EMPTY, exhaustMap, finalize, timer } from 'rxjs';

import { InsightService } from '../../../../core/services/insight.service';
import { InsightCardComponent } from '../../components/insight-card/insight-card';
import {
  IInsightCategoryOption,
  IInsightGenerationState,
  IInsightListItem,
  IInsightPaginationMeta,
  InsightCategory,
} from '../../interfaces/insight.interface';

@Component({
  selector: 'app-insights-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    InsightCardComponent,
  ],
  templateUrl: './insights.html',
  styleUrl: './insights.scss',
})
export class InsightsPageComponent implements OnInit {
  private readonly insightService = inject(InsightService);
  private readonly destroyRef = inject(DestroyRef);

  insights: IInsightListItem[] = [];
  meta: IInsightPaginationMeta | null = null;
  categoryOptions: IInsightCategoryOption[] = [{ value: 'All', label: 'All categories' }];
  selectedCategory: InsightCategory | 'All' = 'All';
  currentPage = 1;
  readonly pageSize = 20;
  isLoading = true;
  errorMessage = '';
  generationState: IInsightGenerationState | null = null;
  private generationStateLoaded = false;

  ngOnInit(): void {
    this.loadInsights();
    timer(0, 10_000).pipe(
      exhaustMap(() => this.insightService.generationState().pipe(catchError(() => EMPTY))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(state => {
      const previous = this.generationState;
      this.generationState = state;
      if (this.generationStateLoaded && state?.status === 'COMPLETED' && (previous?.id !== state.id || previous.status !== 'COMPLETED')) {
        this.loadInsights();
      }
      this.generationStateLoaded = true;
    });
  }

  loadInsights(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.insightService
      .findActive({
        page: this.currentPage,
        limit: this.pageSize,
        category:
          this.selectedCategory === 'All'
            ? undefined
            : this.selectedCategory,
      })
      .pipe(
        finalize(() => {
          this.isLoading = false;
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (response) => {
          this.insights = response.data;
          this.meta = response.meta;
          this.updateCategoryOptions(response.data);
        },
        error: (error: unknown) => {
          this.errorMessage = this.resolveError(error);
        },
      });
  }

  changeCategory(category: InsightCategory | 'All'): void {
    this.selectedCategory = category;
    this.currentPage = 1;
    this.loadInsights();
  }

  changePage(page: number): void {
    if (page < 1 || (this.meta && page > this.meta.totalPages)) {
      return;
    }
    this.currentPage = page;
    this.loadInsights();
  }

  retry(): void {
    this.loadInsights();
  }

  formatCategory(category: InsightCategory): string {
    return category.replaceAll('_', ' ');
  }

  private updateCategoryOptions(insights: IInsightListItem[]): void {
    const categories = [...new Set(insights.map((insight) => insight.category))];
    this.categoryOptions = [
      { value: 'All', label: 'All categories' },
      ...categories.map((category) => ({
        value: category,
        label: this.formatCategory(category),
      })),
    ];
  }

  private resolveError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401) {
        return 'Your session has expired. Please sign in again.';
      }
      if (error.status === 403) {
        return 'You do not have permission to view insights.';
      }
    }
    return 'Insights could not be loaded right now. Please try again.';
  }
}
