import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { IApiResponse } from '../../features/auth/interfaces/auth.interface';
import { IEntryAnalysis } from '../../features/entry-analysis/interfaces/entry-analysis';
import { EntryAnalyseService } from './entry-analyse.service';

fdescribe('EntryAnalyseService', () => {
  let service: EntryAnalyseService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        EntryAnalyseService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(EntryAnalyseService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('POSTs the journal ID to /api/analyse and returns the analysis response', () => {
    const journalId = 42;
    const analysis: IEntryAnalysis = {
      id: 7,
      journalId,
      summary: 'A reflective day.',
      themes: ['reflection'],
      emotionalTone: ['calm'],
      reflection: 'You made time to reflect.',
      suggestedActions: ['Continue journaling.'],
      contentHash: 'test-hash',
      aiModel: 'test-model',
      createdAt: '2026-11-17T00:00:00.000Z',
    };
    const expectedResponse: IApiResponse<IEntryAnalysis> = {
      status: 'success',
      message: 'Analysis generated',
      data: analysis,
    };
    let response: IApiResponse<IEntryAnalysis> | undefined;

    service.generateAnalysis(journalId).subscribe((result) => {
      response = result;
    });

    const request = httpTesting.expectOne(
      'http://localhost:3000/api/analyse',
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ journalId });

    request.flush(expectedResponse);

    expect(response).toEqual(expectedResponse);
  });

  it('surfaces a failed /api/analyse response to the caller', () => {
    let errorStatus: number | undefined;

    service.generateAnalysis(42).subscribe({
      error: (error: { status: number }) => {
        errorStatus = error.status;
      },
    });

    const request = httpTesting.expectOne(
      'http://localhost:3000/api/analyse',
    );
    request.flush(
      { status: 'error', message: 'Analysis failed', data: null },
      { status: 500, statusText: 'Internal Server Error' },
    );

    expect(errorStatus).toBe(500);
  });
});
