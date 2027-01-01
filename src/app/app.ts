import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgxSonnerToaster } from 'ngx-sonner';
import { catchError, EMPTY, filter, merge, switchMap, timer } from 'rxjs';
import { LucideCircleAlert } from '@lucide/angular';

import { BottomNavigationComponent } from './core/shared/components/bottom-navigation/bottom-navigation';
import { DaybookHeaderComponent } from './core/shared/components/daybook-header/daybook-header';
import { AppConstants } from './core/constants/app.constants';
import { ChatService } from './core/services/chat.service';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    NgxSonnerToaster,
    DaybookHeaderComponent,
    BottomNavigationComponent,
    LucideCircleAlert,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly http = inject(HttpClient);
  private readonly chatService = inject(ChatService);

  readonly showAuthenticatedChrome = signal(false);
  readonly showDefaultHeader = signal(false);
  readonly showHomeGreeting = signal(false);
  readonly aiUnavailable = signal(false);
  readonly aiStatusOpen = signal(false);
  private statusTimer?: ReturnType<typeof setTimeout>;

  @HostListener('document:pointerdown', ['$event'])
  onPointerDown(event: PointerEvent): void {
    if (this.aiStatusOpen() && event.target instanceof Element && !event.target.closest('.ai-status')) {
      this.closeAiStatus();
    }
  }

  @HostListener('document:keydown.escape')
  closeAiStatus(): void {
    clearTimeout(this.statusTimer);
    this.aiStatusOpen.set(false);
  }

  toggleAiStatus(): void {
    clearTimeout(this.statusTimer);
    this.aiStatusOpen.update(open => !open);
    if (this.aiStatusOpen()) {
      this.statusTimer = setTimeout(() => this.aiStatusOpen.set(false), 5000);
    }
  }

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.statusTimer));
    merge(timer(0, 30_000), this.chatService.generationStatusChanged$).pipe(
      switchMap(() => this.http.get<{ available: boolean }>(`${AppConstants.domain}/health/ai`).pipe(
        catchError(() => EMPTY),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(({ available }) => {
      if (available === true) {
        this.aiUnavailable.set(false);
        this.aiStatusOpen.set(false);
        clearTimeout(this.statusTimer);
      } else if (available === false) {
        this.aiUnavailable.set(true);
      }
    });

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => {
        const firstSegment = this.router.parseUrl(event.urlAfterRedirects)
          .root.children['primary']?.segments[0]?.path;
        const isAuthenticatedRoute =
          firstSegment === 'home' || firstSegment === 'journal' || firstSegment === 'chat' || firstSegment === 'insights';
        this.showHomeGreeting.set(firstSegment === 'home');
        this.showAuthenticatedChrome.set(isAuthenticatedRoute);
        this.showDefaultHeader.set(
          isAuthenticatedRoute && firstSegment !== 'chat',
        );
      });
  }
}
