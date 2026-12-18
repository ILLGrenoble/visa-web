import { Routes } from '@angular/router';
import {
    accountBookingTokenResolver,
    accountExperimentCountResolver,
    accountQuotaResolver,
    authenticationGuard,
    bookingGuard,
} from '@core';
import { AuthenticatedContainerComponent, LoginComponent, NotfoundComponent } from '@shared';
import { HomeComponent } from '@user';

export const routes: Routes = [
    {
        path: '',
        component: AuthenticatedContainerComponent,
        children: [
            {
                path: 'login', component: LoginComponent,
            },
            {
                path: '', redirectTo: 'home', pathMatch: 'full'
            },
            {
                path: 'home', component: HomeComponent,
                canActivate: [authenticationGuard]
            },
            {
                path: 'instances/new',
                canActivate: [authenticationGuard],
                loadComponent: () => import('./user/instance-new/instance-new.component').then(c => c.InstanceNewComponent),
                resolve: {quotas: accountQuotaResolver, totalExperiments: accountExperimentCountResolver},
            },
            {
                path: 'instances/new/:tokenUid',
                canActivate: [authenticationGuard],
                loadComponent: () => import('./user/instance-new/instance-new.component').then(c => c.InstanceNewComponent),
                resolve: {quotas: accountQuotaResolver, totalExperiments: accountExperimentCountResolver, bookingToken: accountBookingTokenResolver},
            },
            {
                path: 'instances/:id',
                loadComponent: () => import('./user/instance/instance.component').then(c => c.InstanceComponent),
                canActivate: [authenticationGuard],
            },
            {
                path: 'instances/:id/jupyter',
                loadComponent: () => import('./user/jupyter/jupyter.component').then(c => c.JupyterComponent),
                canActivate: [authenticationGuard],
            },
        ],
    },
    {
        path: 'admin',
        canActivate: [authenticationGuard],
        data: {roles: ['ADMIN']},
        loadChildren: () => import(`./admin/admin.routes`).then((r) => r.routes),
    },
    {
        canActivate: [authenticationGuard],
        data: {roles: ['IT_SUPPORT', 'INSTRUMENT_CONTROL', 'INSTRUMENT_SCIENTIST']},
        path: 'support',
        loadChildren: () => import(`./support/support.routes`).then((r) => r.routes),
    },
    {
        canActivate: [authenticationGuard, bookingGuard],
        path: 'bookings',
        loadChildren: () => import(`./booking/booking.routes`).then((r) => r.routes),
    },
    {
        path: 'help',
        canActivate: [authenticationGuard],
        loadChildren: () => import(`./documentation/documentation.routes`).then(r => r.routes),
    },
    {
        path: '**', component: NotfoundComponent,
    }
];
