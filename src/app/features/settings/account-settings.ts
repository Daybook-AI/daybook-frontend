import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-account-settings',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <main class="mx-auto max-w-2xl px-5 py-8 pb-28 text-[#F1EEE8]">
      <a routerLink="/home" class="text-sm text-[#D9A441]">← Back to home</a>
      <h1 class="mt-5 text-3xl font-semibold">Account settings</h1>
      <p class="mt-2 text-base text-[#C0C3CB]">Manage your account and understand how your data is used.</p>
      <section class="mt-6 rounded-2xl border border-[#3B404A] bg-[#20232A] p-5 sm:p-6">
        <h2 class="text-xl font-semibold">Account details</h2>
        <dl class="mt-4 grid gap-3">
          <div><dt class="text-sm text-[#B8BDC7]">Name</dt><dd class="mt-1 text-base font-medium">{{ auth.user()?.username }}</dd></div>
          <div><dt class="text-sm text-[#B8BDC7]">Email</dt><dd class="mt-1 break-all text-base font-medium">{{ auth.user()?.email }}</dd></div>
        </dl>
        <button type="button" (click)="sendReset()" [disabled]="sending()"
          class="mt-5 rounded-lg border border-[#D9A441] px-4 py-3 text-sm font-semibold text-[#E8B653] hover:bg-[#343128] focus-visible:outline focus-visible:outline-[#D9A441] disabled:opacity-50">
          {{ sending() ? 'Sending…' : 'Email password reset link' }}
        </button>
        <p role="status" class="mt-2 text-sm text-[#AEB0B8]">{{ message() }}</p>
      </section>
      <section class="mt-4 rounded-2xl border border-[#714343] bg-[#252023] p-5 sm:p-6">
        <h2 class="text-xl font-semibold text-[#F0AAAA]">Delete account</h2>
        <p class="mt-3 text-sm leading-6 text-[#C0C1C7]">
          Permanently delete your account, journals, chats, insights and memory profile.
          This cannot be undone. Anonymized AI usage records may be retained.
        </p>
        @if (!confirming()) {
          <button type="button" (click)="confirming.set(true)"
            class="mt-4 rounded-lg border border-[#BD6767] px-4 py-3 text-sm font-semibold text-[#F0AAAA]">
            Delete my account
          </button>
        } @else {
          <form (ngSubmit)="deleteAccount()" class="mt-4 space-y-3">
            <label for="delete-password" class="block text-sm">Enter your current password to confirm</label>
            <input id="delete-password" name="password" type="password" autocomplete="current-password"
              [(ngModel)]="password" required class="w-full rounded-lg border border-[#55515A] bg-[#17191E] px-3 py-2" />
            <p role="alert" class="text-sm text-[#F0AAAA]">{{ deleteError() }}</p>
            <div class="flex flex-wrap gap-3">
              <button type="button" (click)="cancelDelete()" [disabled]="deleting()"
                class="rounded-lg border border-[#55515A] px-4 py-2 text-sm">Cancel</button>
              <button type="submit" [disabled]="!password || deleting()"
                class="rounded-lg bg-[#A34444] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {{ deleting() ? 'Deleting…' : 'Permanently delete account' }}
              </button>
            </div>
          </form>
        }
      </section>
      <section class="mt-4 rounded-2xl border border-[#3B404A] bg-[#20232A] p-5 sm:p-6">
        <h2 class="text-xl font-semibold">Privacy and data</h2>
        <p class="mt-3 text-sm leading-6 text-[#C0C1C7]">
          Your journal entries, chats and insights are associated with your account.
          AI features may send relevant journal or chat content to the configured AI provider
          to generate responses and insights.
        </p>
      </section>
    </main>
  `,
})
export class AccountSettingsComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly confirming = signal(false);
  readonly deleting = signal(false);
  readonly deleteError = signal('');
  password = '';

  cancelDelete(): void {
    this.password = '';
    this.deleteError.set('');
    this.confirming.set(false);
  }

  deleteAccount(): void {
    if (!this.password || this.deleting()) return;
    this.deleting.set(true);
    this.deleteError.set('');
    this.auth.deleteAccount(this.password).subscribe({
      next: () => {
        this.password = '';
        void this.router.navigate(['/auth/login']);
      },
      error: (error) => {
        this.deleting.set(false);
        this.deleteError.set(error?.error?.message ?? 'Could not delete your account. Please try again.');
      },
    });
  }
  readonly sending = signal(false);
  readonly message = signal('');

  sendReset(): void {
    const email = this.auth.user()?.email;
    if (!email || this.sending()) return;
    this.sending.set(true);
    this.message.set('');
    this.auth.sendResetLink(email).subscribe({
      next: () => { this.sending.set(false); this.message.set('Password reset link requested. Check your email.'); },
      error: () => { this.sending.set(false); this.message.set('Could not request a reset link. Please try again.'); },
    });
  }
}
