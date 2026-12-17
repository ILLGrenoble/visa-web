import {Component, Input, OnDestroy, OnInit, signal } from '@angular/core';
import {ToastrService} from '@openng/ngx-toastr';
import {Apollo} from 'apollo-angular';
import { User } from '../../../../graphql';
import gql from 'graphql-tag';
import {Observable, Subject} from 'rxjs';
import {delay, switchMap, takeUntil, tap} from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { ClrTooltipModule } from '@clr/angular';
import { TimeDurationPipe } from '@shared';
import { RouterLink } from '@angular/router';

@Component({
    selector: 'visa-admin-latest-active-users-box',
    templateUrl: './latest-active-users-box.component.html',
    imports: [CommonModule, ClrTooltipModule, TimeDurationPipe, RouterLink],
})
export class LatestActiveUsersBoxComponent implements OnInit, OnDestroy {

    private _refresh$: Subject<void>;
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    readonly data = signal<User[]>([]);
    readonly loading = signal<boolean>(true);

    @Input('refresh')
    set refresh$(value: Subject<void>) {
        this._refresh$ = value;
    }

    constructor(private apollo: Apollo, private toastrService: ToastrService) {
    }

    public ngOnInit(): void {
        this._refresh$
            .pipe(takeUntil(this._destroy$),
                tap(() => this.loading.set(true)),
                switchMap(() => this.fetch()),
            )
            .subscribe(({data, error}) => {
                if (error) {
                    this.toastrService.error(`There was an error fetching the latest active users`);
                }
                this.data.set(data.recentActiveUsers.data);
                this.loading.set(false);
            });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    private fetch(): Observable<Apollo.QueryResult<any>> {
        return this.apollo.query<any>({
            query: gql`
                {
                  recentActiveUsers(pagination: { limit: 15, offset: 0 }) {
                    data {
                      id
                      fullName
                      firstName
                      lastName
                      lastSeenAt
                      affiliation {
                        name
                      }
                    }
                  }
                }
            `,
        });
    }
}
