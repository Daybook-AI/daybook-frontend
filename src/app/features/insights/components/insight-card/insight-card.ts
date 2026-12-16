import { CommonModule, DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IInsightListItem } from '../../interfaces/insight.interface';

@Component({
  selector: 'app-insight-card',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink],
  templateUrl: './insight-card.html',
  styleUrl: './insight-card.scss',
})
export class InsightCardComponent {
  readonly insight = input.required<IInsightListItem>();
}
