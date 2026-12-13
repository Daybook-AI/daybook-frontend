import {
  Component,
  DestroyRef,
  EventEmitter,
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
  styles: ['.active { color: #D9A441; background: #24252A; }'],
})
export class DaybookHeaderComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  @Input() showSidebarToggle = false;
  @Input() sidebarExpanded = false;
  @Output() sidebarToggle = new EventEmitter<void>();

  isProfileMenuOpen = false;
  isLoggingOut = false;

  toggleProfileMenu(): void {
    this.isProfileMenuOpen = !this.isProfileMenuOpen;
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
