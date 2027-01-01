import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { pendingChangesGuard } from './core/guards/pending-changes.guard';

export const routes: Routes = [
    {
        path: 'auth/reset-password',
        loadComponent: () => import('./features/auth/pages/reset-password/reset-password')
            .then(m => m.ResetPasswordComponent)
    },
    {
        path: 'settings',
        canActivate: [authGuard],
        loadComponent: () => import('./features/settings/account-settings')
            .then(m => m.AccountSettingsComponent)
    },
    {
        path: 'auth',
        canActivate: [guestGuard],
        children: [

            {
                path: 'register',
                loadComponent: () =>
                    import('../app/features/auth/pages/register-user/register-user')
                        .then(m => m.RegisterComponent)
            },

            {
                path: 'verify-otp',
                loadComponent: () =>
                    import('../app/features/auth/pages/otp-verify/otp-verify')
                        .then(m => m.VerifyOtpComponent)
            },

            {
                path: 'login',
                loadComponent: () =>
                    import('../app/features/auth/pages/login/login')
                        .then(m => m.LoginComponent)
            },


        ]
    },

    {
        path: 'home',
        canActivate: [authGuard],
        loadComponent: () =>
            import('../app/features/journal/pages/journal/journal')
                .then(c => c.JournalComponenet)
    },
    {
        path: 'journal',
        canActivate: [authGuard],
        children: [
            {
                path: '',
                pathMatch: 'full',
                loadComponent: () =>
                    import('../app/features/journal/pages/all-journals/all-journals')
                        .then(c => c.AllJournalsComponent)
            },
            {
                path: 'write',
                canDeactivate: [pendingChangesGuard],
                loadComponent: () =>
                    import('../app/features/journal/pages/journal-write/journal-write')
                        .then(c => c.JournalWritePageComponent)
            },
            {
                path: ':id',
                canDeactivate: [pendingChangesGuard],
                loadComponent: () =>
                    import('../app/features/journal/pages/journal-write/journal-write')
                        .then(c => c.JournalWritePageComponent)
            }
        ]
    },

    {
        path: 'chat',
        canActivate: [authGuard],
        loadComponent: () =>
            import('../app/features/chat/page/chat-page/chat-page')
                .then(c => c.ChatPageComponent)
    },

    {
        path: 'insights',
        canActivate: [authGuard],
        children: [
            {
                path: '',
                loadComponent: () =>
                    import('../app/features/insights/pages/insights/insights')
                        .then(c => c.InsightsPageComponent)
            },
            {
                path: 'history',
                loadComponent: () =>
                    import('../app/features/insights/pages/insight-history/insight-history')
                        .then(c => c.InsightHistoryComponent)
            },
            {
                path: ':id',
                loadComponent: () =>
                    import('../app/features/insights/pages/insight-detail/insight-detail')
                        .then(c => c.InsightDetailComponent)
            }
        ]
    },

    {
        path: '',
        redirectTo: 'auth/login',
        pathMatch: 'full'
    },
    {
        path: 'auth',
        redirectTo: 'auth/login',
        pathMatch: 'full'
    },

    {
        path: '**',
        redirectTo: 'auth/login'
    }
];
