import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { InsightService } from '../../../../core/services/insight.service';
import { IInsightDetail } from '../../interfaces/insight.interface';
import { InsightDetailComponent } from './insight-detail';

describe('Insight detail confidence', () => {
  function renderConfidence(confidence: number | null): string | undefined {
    const timestamp = '2026-09-01T12:00:00Z';
    const insight: IInsightDetail = {
      id: 7,
      title: 'Sleep routine',
      description: 'Earlier bedtimes have become more frequent.',
      category: 'sleep',
      status: 'ACTIVE',
      confidence,
      evidenceCount: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
      resolvedAt: null,
      startCheckpoint: 1,
      endCheckpoint: null,
      firstObservedAt: timestamp,
      lastObservedAt: timestamp,
      periodStart: null,
      periodEnd: null,
    };

    TestBed.configureTestingModule({
      imports: [InsightDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '7' }) } },
        },
        {
          provide: InsightService,
          useValue: {
            findDetail: () => of(insight),
            findEvidence: () => of({ data: [], meta: { total: 0 } }),
          },
        },
      ],
    });

    const fixture = TestBed.createComponent(InsightDetailComponent);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const label = Array.from(page.querySelectorAll('.detail-meta dt'))
      .find(term => term.textContent?.trim() === 'Confidence');
    return label?.nextElementSibling?.textContent?.trim();
  }

  it('displays a fractional confidence as a percentage', () => {
    expect(renderConfidence(0.84)).toBe('84%');
  });

  it('displays zero confidence as 0%', () => {
    expect(renderConfidence(0)).toBe('0%');
  });

  it('labels missing confidence as unavailable', () => {
    expect(renderConfidence(null)).toBe('Unavailable');
  });
});
