import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EChartsCoreOption } from 'echarts/core';
import { Subscription } from 'rxjs';
import { InsightService } from '../../../../core/services/insight.service';
import { InsightCardComponent } from '../../../insights/components/insight-card/insight-card';
import { IInsightListItem } from '../../../insights/interfaces/insight.interface';
import { DashboardChartComponent } from './dashboard-chart';
import { DashboardAnalytics, DashboardService, PatternFrequency } from './dashboard.service';

const gold = '#D9A441';
const muted = '#9A9DA5';
const colors = [gold, '#80A89C', '#A798C6', '#C98275', '#80A7C4'];
const label = (value: string) => value.replaceAll('_', ' ').replace(/^./, (char) => char.toUpperCase());
const percent = (frequency: number) => Math.round(frequency * 100);
const shortDate = (date: string) =>
  new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(date));
const base = {
  backgroundColor: 'transparent',
  textStyle: { color: muted },
  color: colors,
  aria: { enabled: true },
  tooltip: {
    backgroundColor: '#23262D',
    borderColor: '#353942',
    textStyle: { color: '#F4F1EA' },
    confine: true,
  },
};
const categoryAxis = {
  axisLabel: { color: muted },
  axisLine: { lineStyle: { color: '#343740' } },
  axisTick: { show: false },
};
const valueAxis = { axisLabel: { color: muted }, splitLine: { lineStyle: { color: '#2A2E37' } } };

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DashboardChartComponent, InsightCardComponent],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class DashboardComponent implements OnInit {
  private readonly service = inject(DashboardService);
  private readonly insightService = inject(InsightService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;
  readonly periods = [7, 30, 90];
  readonly skeletonBars = [40, 65, 50, 82, 58, 70];
  days = 30;
  loading = true;
  error = false;
  data?: DashboardAnalytics;
  insights: IInsightListItem[] = [];
  insightsLoading = true;
  insightsError = false;
  activity!: EChartsCoreOption;
  emotionalDistribution!: EChartsCoreOption;
  themeDistribution!: EChartsCoreOption;
  emotionalTrends!: EChartsCoreOption;
  themeTrends!: EChartsCoreOption;
  relationships!: EChartsCoreOption;
  frequency!: EChartsCoreOption;
  writing!: EChartsCoreOption;

  get calendarSkeletonCells(): number[] {
    return Array.from({ length: Math.ceil(this.days / 7) * 7 }, (_, index) => index);
  }

  ngOnInit(): void {
    this.reload();
    this.loadInsights();
  }

  selectPeriod(days: number): void {
    if (days === this.days) return;
    this.days = days;
    this.reload();
  }

  reload(): void {
    this.request?.unsubscribe();
    this.loading = true;
    this.error = false;
    this.data = undefined;
    this.request = this.service
      .getAnalytics(this.days)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (!response.data?.statistics || !Array.isArray(response.data.dailyActivity)) {
            this.loading = false;
            this.error = true;
            return;
          }
          this.data = response.data;
          this.buildCharts(response.data);
          this.loading = false;
        },
        error: () => {
          this.error = true;
          this.loading = false;
        },
      });
  }

  loadInsights(): void {
    this.insightsLoading = true;
    this.insightsError = false;
    this.insightService
      .findActive({ page: 1, limit: 3 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.insights = response.data;
          this.insightsLoading = false;
        },
        error: () => {
          this.insightsError = true;
          this.insightsLoading = false;
        },
      });
  }

  private distribution(patterns: PatternFrequency[], color: string): EChartsCoreOption {
    const items = patterns.slice(0, 6).reverse();
    return {
      ...base,
      grid: { left: 6, right: 34, top: 10, bottom: 27, containLabel: true },
      tooltip: {
        ...base.tooltip,
        trigger: 'item',
        formatter: (item: { name: string; value: number; data: { count: number } }) =>
          `${item.name}: ${item.value}% (${item.data.count} entries)`,
      },
      xAxis: { ...valueAxis, type: 'value', max: 100, axisLabel: { color: muted, formatter: '{value}%' } },
      yAxis: {
        ...categoryAxis,
        type: 'category',
        data: items.map((item) => label(item.name)),
        axisLabel: { color: muted, width: 110, overflow: 'truncate' },
      },
      series: [
        {
          type: 'bar',
          data: items.map((item) => ({ value: percent(item.frequency), count: item.count })),
          barMaxWidth: 15,
          itemStyle: { color, borderRadius: [0, 5, 5, 0] },
          label: { show: true, position: 'right', formatter: '{c}%', color: '#E7D4AF' },
        },
      ],
    };
  }

  private buildCharts(data: DashboardAnalytics): void {
    this.activity = {
      ...base,
      tooltip: {
        ...base.tooltip,
        formatter: (item: { value: [string, number] }) =>
          `${shortDate(item.value[0])} · ${item.value[1]} entries`,
      },
      calendar: {
        range: [data.start, data.end],
        orient: 'vertical',
        top: 30,
        left: 33,
        right: 6,
        cellSize: ['auto', 18],
        itemStyle: { color: '#272A31', borderColor: '#191B20', borderWidth: 3 },
        dayLabel: { color: muted, firstDay: 1 },
        monthLabel: { color: muted },
        yearLabel: { show: false },
        splitLine: { show: false },
      },
      visualMap: {
        show: false,
        min: 0,
        max: Math.max(1, ...data.dailyActivity.map((day) => day.entries)),
        inRange: { color: ['#272A31', '#946B32', gold] },
      },
      series: [
        {
          type: 'heatmap',
          coordinateSystem: 'calendar',
          data: data.dailyActivity.map((day) => [day.date, day.entries]),
        },
      ],
    };
    this.emotionalDistribution = this.distribution(data.emotions, '#80A89C');
    this.themeDistribution = this.distribution(data.themes, gold);
    this.emotionalTrends = {
      ...base,
      tooltip: {
        ...base.tooltip,
        trigger: 'axis',
        valueFormatter: (value: number | null) => (value === null ? 'No analyzed entries' : `${value}%`),
      },
      legend: { bottom: 0, textStyle: { color: muted }, type: 'scroll' },
      grid: { left: 8, right: 15, top: 15, bottom: 43, containLabel: true },
      xAxis: { ...categoryAxis, type: 'category', data: data.weekly.map((week) => shortDate(week.date)) },
      yAxis: {
        ...valueAxis,
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { color: muted, formatter: '{value}%' },
      },
      series: data.emotions
        .slice(0, 4)
        .map((emotion) => ({
          name: label(emotion.name),
          type: 'line',
          symbolSize: 6,
          data: data.weekly.map((week) =>
            week.analyzedEntries
              ? percent(week.emotions.find((item) => item.name === emotion.name)?.frequency ?? 0)
              : null,
          ),
        })),
    };
    const compare = data.themeTrends.slice(0, 5).reverse();
    this.themeTrends = {
      ...base,
      tooltip: { ...base.tooltip, trigger: 'axis', valueFormatter: (value: number) => `${value}%` },
      legend: { bottom: 0, textStyle: { color: muted } },
      grid: { left: 6, right: 20, top: 10, bottom: 45, containLabel: true },
      xAxis: { ...valueAxis, type: 'value', max: 100, axisLabel: { color: muted, formatter: '{value}%' } },
      yAxis: { ...categoryAxis, type: 'category', data: compare.map((item) => label(item.name)) },
      series: [
        {
          name: 'Current',
          type: 'bar',
          data: compare.map((item) => percent(item.current)),
          itemStyle: { color: gold },
        },
        {
          name: 'Previous',
          type: 'bar',
          data: compare.map((item) => percent(item.previous)),
          itemStyle: { color: '#737F91' },
        },
      ],
    };
    const themes = data.themes.slice(0, 5).map((item) => item.name);
    const emotions = data.emotions.slice(0, 5).map((item) => item.name);
    this.relationships = {
      ...base,
      grid: { left: 6, right: 10, top: 10, bottom: 18, containLabel: true },
      tooltip: {
        ...base.tooltip,
        formatter: (item: { value: [number, number, number] }) =>
          `${label(themes[item.value[1]])} · ${label(emotions[item.value[0]])}: ${item.value[2]} entries`,
      },
      xAxis: {
        ...categoryAxis,
        type: 'category',
        data: emotions.map(label),
        axisLabel: { color: muted, rotate: 35, interval: 0 },
      },
      yAxis: { ...categoryAxis, type: 'category', data: themes.map(label) },
      visualMap: {
        show: false,
        min: 0,
        max: Math.max(1, ...data.relationships.map((item) => item.count)),
        inRange: { color: ['#292C35', '#88693B', gold] },
      },
      series: [
        {
          type: 'heatmap',
          data: data.relationships.map((item) => [
            emotions.indexOf(item.emotion),
            themes.indexOf(item.theme),
            item.count,
          ]),
          label: { show: true, color: '#F4F1EA' },
          itemStyle: { borderColor: '#191B20', borderWidth: 3 },
        },
      ],
    };
    this.frequency = this.weeklyChart(data, 'entries', gold);
    this.writing = this.weeklyChart(data, 'words', '#80A89C');
  }

  private weeklyChart(data: DashboardAnalytics, key: 'entries' | 'words', color: string): EChartsCoreOption {
    return {
      ...base,
      tooltip: { ...base.tooltip, trigger: 'axis' },
      grid: { left: 8, right: 10, top: 15, bottom: 25, containLabel: true },
      xAxis: { ...categoryAxis, type: 'category', data: data.weekly.map((week) => shortDate(week.date)) },
      yAxis: { ...valueAxis, type: 'value', minInterval: 1 },
      series: [
        {
          name: key === 'entries' ? 'Entries' : 'Words',
          type: 'bar',
          barMaxWidth: 24,
          data: data.weekly.map((week) => week[key]),
          itemStyle: { color, borderRadius: [5, 5, 0, 0] },
        },
      ],
    };
  }
}
