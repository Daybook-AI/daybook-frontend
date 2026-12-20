import { Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgxSonnerToaster } from 'ngx-sonner';
import { filter } from 'rxjs';

import { BottomNavigationComponent } from './core/shared/components/bottom-navigation/bottom-navigation';
import { DaybookHeaderComponent } from './core/shared/components/daybook-header/daybook-header';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    NgxSonnerToaster,
    DaybookHeaderComponent,
    BottomNavigationComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly showAuthenticatedChrome = signal(false);
  readonly showDefaultHeader = signal(false);

  constructor() {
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
        this.showAuthenticatedChrome.set(isAuthenticatedRoute);
        this.showDefaultHeader.set(
          isAuthenticatedRoute && firstSegment !== 'chat',
        );
      });
  }
}
