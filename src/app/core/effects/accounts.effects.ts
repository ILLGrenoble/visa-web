import {AccountService, BookingService} from '../services';

import { inject, Injectable} from '@angular/core';
import {Actions, createEffect, ofType} from '@ngrx/effects';
import {EMPTY, forkJoin, switchMap} from 'rxjs';
import {catchError, map } from 'rxjs/operators';
import {AccountActions} from '../actions';

@Injectable()
export class AccountEffects {
    private actions$: Actions = inject(Actions);
    private accountService: AccountService = inject(AccountService);
    private bookingService: BookingService = inject(BookingService);

    public loadAccount$ = createEffect(() => this.actions$.pipe(
        ofType('[Account] Load account'),
        switchMap(() => {
            return forkJoin({
                user: this.accountService.getInformation(),
                bookingAccess: this.bookingService.getAccess()
            })
        }),
        catchError(() => EMPTY),
        map(({user, bookingAccess}) => AccountActions.loadAccountSuccess({user, bookingAccess}))
    ));
}
