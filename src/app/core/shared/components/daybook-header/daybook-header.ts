import {
  Component,
  DestroyRef,
  EventEmitter,
  ElementRef,
  HostListener,
  inject,
  Input,
  Output,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../services/auth.service';

@Component({
  selector: 'app-daybook-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './daybook-header.html',
  styles: ['.active { color: #D9A441; background: #24252A; }', '.brand-link { text-decoration: none; } .brand-link:focus-visible { outline: 2px solid #D9A441; outline-offset: 4px; border-radius: 4px; } .brand-active > span:first-child { border-color: #D9A441; }'],
})
export class DaybookHeaderComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly element = inject(ElementRef<HTMLElement>);

  readonly user = this.authService.user;

  @Input() showGreeting = false;
  @Input() showSidebarToggle = false;
  @Input() sidebarExpanded = false;
  @Output() sidebarToggle = new EventEmitter<void>();

  isProfileMenuOpen = false;
  isLoggingOut = false;

  toggleProfileMenu(): void {
    this.isProfileMenuOpen = !this.isProfileMenuOpen;
  }

  @HostListener('document:click', ['$event'])
  closeProfileOnOutsideClick(event: MouseEvent): void {
    if (event.target instanceof Node && !this.element.nativeElement.contains(event.target)) {
      this.isProfileMenuOpen = false;
    }
  }

  @HostListener('document:keydown.escape')
  closeProfileOnEscape(): void {
    if (this.isProfileMenuOpen) {
      this.isProfileMenuOpen = false;
      (this.element.nativeElement.querySelector('[aria-label="Open profile menu"]') as HTMLButtonElement | null)?.focus();
    }
  }

  logout(): void {
    if (this.isLoggingOut) {
      return;
    }

    this.isProfileMenuOpen = false;
    this.isLoggingOut = true;

    this.authService.logout()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isLoggingOut = false;
        }),
      )
      .subscribe({
        next: () => {
          this.router.navigate(['/auth/login'], { replaceUrl: true });
        },
        error: () => {
          this.authService.clearSession();
          this.router.navigate(['/auth/login'], { replaceUrl: true });
        },
      });
  }
}
