import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AppConstants } from '../constants/app.constants';
import {
  IInsightDetail,
  IInsightGenerationState,
  IInsightEvidence,
  IInsightListItem,
  IInsightPaginatedResponse,
  InsightCategory,
  InsightStatus,
} from '../../features/insights/interfaces/insight.interface';

export interface IInsightQuery {
  page: number;
  limit: number;
  category?: InsightCategory;
  status?: InsightStatus;
}

@Injectable({ providedIn: 'root' })
export class InsightService {
  private readonly http = inject(HttpClient);
  private readonly api = `${AppConstants.domain}/insights`;

  generationState(): Observable<IInsightGenerationState | null> {
    return this.http.get<IInsightGenerationState | null>(`${this.api}/generation-status`);
  }

  findActive(query: IInsightQuery): Observable<IInsightPaginatedResponse<IInsightListItem>> {
    return this.http.get<IInsightPaginatedResponse<IInsightListItem>>(this.api, {
      params: this.createParams(query),
    });
  }

  findDetail(insightId: number): Observable<IInsightDetail> {
    return this.http.get<IInsightDetail>(`${this.api}/${insightId}`);
  }

  findEvidence(
    insightId: number,
    query: Pick<IInsightQuery, 'page' | 'limit'>,
  ): Observable<IInsightPaginatedResponse<IInsightEvidence>> {
    return this.http.get<IInsightPaginatedResponse<IInsightEvidence>>(
      `${this.api}/${insightId}/evidence`,
      { params: this.createParams(query) },
    );
  }

  findHistory(query: IInsightQuery): Observable<IInsightPaginatedResponse<IInsightListItem>> {
    return this.http.get<IInsightPaginatedResponse<IInsightListItem>>(
      `${this.api}/history`,
      { params: this.createParams(query) },
    );
  }

  private createParams(query: Partial<IInsightQuery>): HttpParams {
    let params = new HttpParams();

    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }
    if (query.limit !== undefined) {
      params = params.set('limit', String(query.limit));
    }
    if (query.category !== undefined) {
      params = params.set('category', query.category);
    }
    if (query.status !== undefined) {
      params = params.set('status', query.status);
    }

    return params;
  }
}
