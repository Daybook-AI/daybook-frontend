import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { AppConstants } from '../../../../core/constants/app.constants';
import { IApiResponse } from '../../../auth/interfaces/auth.interface';

export interface PatternFrequency {
  name: string;
  count: number;
  frequency: number;
}

export interface DashboardAnalytics {
  start: string;
  end: string;
  previousAnalyzedEntries: number;
  statistics: {
    totalEntries: number;
    analyzedEntries: number;
    activeDays: number;
    currentStreak: number;
    longestStreak: number;
  };
  dailyActivity: { date: string; entries: number; words: number }[];
  themes: PatternFrequency[];
  emotions: PatternFrequency[];
  weekly: {
    date: string;
    entries: number;
    words: number;
    analyzedEntries: number;
    emotions: PatternFrequency[];
  }[];
  themeTrends: { name: string; current: number; previous: number }[];
  relationships: { theme: string; emotion: string; count: number }[];
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  getAnalytics(days: number) {
    const params = new HttpParams()
      .set('days', days)
      .set('timezone', Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    return this.http.get<IApiResponse<DashboardAnalytics>>(`${AppConstants.domain}/journal/analytics`, {
      params,
    });
  }
}
