import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, ViewChild } from '@angular/core';
import { init, use, EChartsCoreOption, EChartsType } from 'echarts/core';
import { BarChart, HeatmapChart, LineChart } from 'echarts/charts';
import {
  AriaComponent,
  CalendarComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

use([
  BarChart,
  HeatmapChart,
  LineChart,
  AriaComponent,
  CalendarComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

@Component({
  selector: 'app-dashboard-chart',
  template:
    '<div #surface class="chart-surface" [style.height.px]="height" [attr.aria-label]="label" role="img"></div>',
  styles: [':host { display: block; width: 100%; min-width: 0; }', '.chart-surface { width: 100%; min-width: 0; overflow: hidden; }'],
})
export class DashboardChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) options!: EChartsCoreOption;
  @Input({ required: true }) label!: string;
  @Input() height = 240;
  @ViewChild('surface', { static: true }) surface!: ElementRef<HTMLDivElement>;
  private chart?: EChartsType;
  private observer?: ResizeObserver;

  ngAfterViewInit(): void {
    this.chart = init(this.surface.nativeElement);
    this.chart.setOption(this.options);
    this.observer = new ResizeObserver(() => this.chart?.resize());
    this.observer.observe(this.surface.nativeElement);
  }

  ngOnChanges(): void {
    this.chart?.setOption(this.options, { notMerge: true });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    this.chart?.dispose();
  }
}
