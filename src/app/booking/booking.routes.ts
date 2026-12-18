import {AuthenticatedContainerComponent} from '@shared';
import {BookingDetailsComponent, BookingHomeComponent, BookingNewComponent} from './components';
import {authenticationGuard} from "@core";
import { Routes } from '@angular/router';

export const routes: Routes = [
    {
        path: '',
        component: AuthenticatedContainerComponent,
        children: [
            {
                path: '',
                component: BookingHomeComponent,
                canActivate: [authenticationGuard],
            },
            {
                path: 'new',
                component: BookingNewComponent,
                canActivate: [authenticationGuard],
            },
            {
                path: ':uid',
                component: BookingDetailsComponent,
                canActivate: [authenticationGuard],
            },
            {
                path: ':uid/edit',
                component: BookingNewComponent,
                canActivate: [authenticationGuard],
            },
        ]
    }
];
