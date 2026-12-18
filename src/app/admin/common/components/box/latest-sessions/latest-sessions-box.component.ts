import {Component, Input, OnDestroy, OnInit, signal } from '@angular/core';
import {ToastrService} from '@openng/ngx-toastr';
import {Apollo} from 'apollo-angular';
import {InstanceDesktopSession} from '../../../../graphql';
import gql from 'graphql-tag';
import {Observable, Subject} from 'rxjs';
import {switchMap, takeUntil, tap} from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import {TimeConversionPipe, TimeDurationPipe} from '@shared';
import { ClrTooltipModule } from '@clr/angular';

@Component({
    selector: 'visa-admin-latest-instance-sessions-box',
    templateUrl: './latest-sessions-box.component.html',
    imports: [CommonModule, RouterLink, TimeDurationPipe, ClrTooltipModule, TimeConversionPipe],
})
export class LatestSessionsBoxComponent implements OnInit, OnDestroy {
    private _refresh$: Subject<void>;
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    readonly data = signal<InstanceDesktopSession[]>([]);
    readonly loading = signal<boolean>(true);

    public get destroy$(): Subject<boolean> {
        return this._destroy$;
    }

    public set destroy$(value: Subject<boolean>) {
        this._destroy$ = value;
    }

    @Input('refresh')
    set refresh$(value: Subject<void>) {
        this._refresh$ = value;
    }

    constructor(private apollo: Apollo,
                private toastrService: ToastrService) {
    }

    public ngOnInit(): void {
        this._refresh$
            .pipe(
                takeUntil(this.destroy$),
                tap(() => this.loading.set(true)),
                switchMap(() => this.fetch()),
            )
            .subscribe(({data, error}) => {
                if (error) {
                    this.toastrService.error(`There was an error fetching the latest sessions`);
                }
                this.data.set(data.sessions.data);
                this.loading.set(false);
            });
    }

    public ngOnDestroy(): void {
        this.destroy$.next(true);
        this.destroy$.unsubscribe();
    }

    private fetch(): Observable<Apollo.QueryResult<any>> {
        return this.apollo.query<any>({
            query: gql`
                 query allSessions($pagination: Pagination!) {
                    sessions(pagination:$pagination) {
                       pageInfo {
                            currentPage
                            totalPages
                            count
                            offset
                            limit
                            hasNextPage
                            hasPrevPage
                        }
                        data {
                            id
                            createdAt
                            role
                            duration
                            instance {
                                id
                                name
                            }
                            user {
                                id
                                fullName
                                firstName
                                lastName
                                affiliation {
                                  name
                                }
                            }
                        }
                    }
                }
            `,
            variables: {
                pagination: {offset: 0, limit: 10},
            },
        });
    }
}
