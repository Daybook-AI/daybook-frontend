import { Component } from '@angular/core';

import { BottomNavigationComponent } from '../../../../core/shared/components/bottom-navigation/bottom-navigation';
import { DaybookHeaderComponent } from '../../../../core/shared/components/daybook-header/daybook-header';

@Component({
  selector: 'app-insights-page',
  standalone: true,
  imports: [DaybookHeaderComponent, BottomNavigationComponent],
  templateUrl: './insights.html',
  styleUrl: './insights.scss',
})
export class InsightsPageComponent {}
