import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { InsightService } from '../../../../core/services/insight.service';
import {
  IInsightCategoryOption,
  IInsightListItem,
  IInsightPaginationMeta,
  InsightCategory,
  InsightStatus,
} from '../../interfaces/insight.interface';
import { InsightCardComponent } from '../../components/insight-card/insight-card';
import { BottomNavigationComponent } from '../../../../core/shared/components/bottom-navigation/bottom-navigation';
import { DaybookHeaderComponent } from '../../../../core/shared/components/daybook-header/daybook-header';

@Component({
  selector: 'app-insight-history',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    InsightCardComponent,
    BottomNavigationComponent,
    DaybookHeaderComponent,
  ],
  templateUrl: './insight-history.html',
  styleUrl: './insight-history.scss',
})
export class InsightHistoryComponent implements OnInit {
  private readonly insightService = inject(InsightService);
  private readonly destroyRef = inject(DestroyRef);

  insights: IInsightListItem[] = [];
  meta: IInsightPaginationMeta | null = null;
  categoryOptions: IInsightCategoryOption[] = [{ value: 'All', label: 'All categories' }];
  selectedCategory: InsightCategory | 'All' = 'All';
  selectedStatus: InsightStatus = 'RESOLVED';
  currentPage = 1;
  readonly pageSize = 20;
  isLoading = true;
  errorMessage = '';

  ngOnInit(): void {
    this.loadHistory();
  }

  loadHistory(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.insightService
      .findHistory({
        page: this.currentPage,
        limit: this.pageSize,
        category:
          this.selectedCategory === 'All'
            ? undefined
            : this.selectedCategory,
        status: this.selectedStatus,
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
    this.loadHistory();
  }

  changeStatus(status: InsightStatus): void {
    this.selectedStatus = status;
    this.currentPage = 1;
    this.loadHistory();
  }

  changePage(page: number): void {
    if (page < 1 || (this.meta && page > this.meta.totalPages)) {
      return;
    }
    this.currentPage = page;
    this.loadHistory();
  }

  retry(): void {
    this.loadHistory();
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
        return 'You do not have permission to view insight history.';
      }
    }
    return 'Insight history could not be loaded right now. Please try again.';
  }
}
