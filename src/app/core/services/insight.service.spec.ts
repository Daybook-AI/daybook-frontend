import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { InsightService } from './insight.service';
import { AppConstants } from '../constants/app.constants';

describe('InsightService', () => {
  let service: InsightService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(InsightService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('fetches active insights with pagination and category filters', () => {
    service.findActive({
      page: 2,
      limit: 10,
      category: 'sleep',
    }).subscribe();

    const request = httpTesting.expectOne(
      (item) =>
        item.url === `${AppConstants.domain}/insights` &&
        item.params.get('page') === '2' &&
        item.params.get('limit') === '10' &&
        item.params.get('category') === 'sleep',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ data: [], meta: {
      page: 2,
      limit: 10,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: true,
    } });
  });

  it('fetches insight evidence for the detail view', () => {
    service.findEvidence(30, { page: 1, limit: 10 }).subscribe();

    const request = httpTesting.expectOne(
      `${AppConstants.domain}/insights/30/evidence?page=1&limit=10`,
    );
    expect(request.request.method).toBe('GET');
    request.flush({ data: [], meta: {
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    } });
  });

  it('fetches resolved insight history', () => {
    service.findHistory({
      page: 1,
      limit: 20,
      status: 'RESOLVED',
    }).subscribe();

    const request = httpTesting.expectOne(
      (item) =>
        item.url === `${AppConstants.domain}/insights/history` &&
        item.params.get('status') === 'RESOLVED',
    );
    expect(request.request.method).toBe('GET');
    request.flush({ data: [], meta: {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    } });
  });
});
