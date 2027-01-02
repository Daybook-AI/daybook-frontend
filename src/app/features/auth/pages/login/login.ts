
import { Component, inject } from '@angular/core';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../../../core/services/auth.service';
import { demoAccount } from '../../../../../environments/demo-account';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
})
export class LoginComponent {
  private readonly _fb = inject(FormBuilder);
  private readonly _router = inject(Router);
  private readonly _authService = inject(AuthService);

  isLoading = false;
  showPassword = false;
  errorMessage = '';
  isForgotPassword = false;
  resetLinkSuccessMessage = '';

  readonly loginForm = this._fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  onSubmit(): void {
    if (this.loginForm.invalid || this.isLoading) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.resetLinkSuccessMessage = '';

    if (this.isForgotPassword) {
      const payload = this.loginForm.getRawValue();

      if (!payload.email) {
        this.errorMessage = 'Please enter the email';
        return;
      }

      this._authService.sendResetLink(payload.email)
        .pipe(finalize(() => (this.isLoading = false)))
        .subscribe({
          next: (res) => {
            this.resetLinkSuccessMessage = res.message;
          },
          error: (err) => (this.errorMessage = err.error?.message ?? 'Failed to send reset link.')
        })
      return;
    }

    this._authService
      .login(this.loginForm.getRawValue())
      .pipe(finalize(() => (this.isLoading = false)))
      .subscribe({
        next: () => {
          this._router.navigate(['/home']);
        },
        error: (error) => {
          this.errorMessage =
            error?.error?.message ?? 'Unable to sign in. Please try again.';
        },
      });
  }

  signInAsDemo(): void {
    if (this.isLoading) return;
    this.isForgotPassword = false;
    this.loginForm.get('password')?.enable();
    this.loginForm.setValue(demoAccount);
    this.onSubmit();
  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  resetPasswordLink() {
    this.isForgotPassword = true;
    this.loginForm.reset();
    this.errorMessage = '';
    this.loginForm.get('password')?.disable();
  }
}
