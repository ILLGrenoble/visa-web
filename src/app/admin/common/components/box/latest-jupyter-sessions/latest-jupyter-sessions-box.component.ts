import {Component, Input, OnDestroy, OnInit, signal } from '@angular/core';
import {ToastrService} from '@openng/ngx-toastr';
import {Apollo} from 'apollo-angular';
import { InstanceJupyterSession } from '../../../../graphql';
import gql from 'graphql-tag';
import {Observable, Subject} from 'rxjs';
import {delay, switchMap, takeUntil, tap} from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { ClrTooltipModule } from '@clr/angular';
import {TimeConversionPipe, TimeDurationPipe} from '@shared';
import { RouterLink } from '@angular/router';


@Component({
    selector: 'visa-admin-latest-instance-jupyter-sessions-box',
    templateUrl: './latest-jupyter-sessions-box.component.html',
    imports: [CommonModule, ClrTooltipModule, TimeDurationPipe, RouterLink, TimeConversionPipe],
})
export class LatestJupyterSessionsBoxComponent implements OnInit, OnDestroy {
    private _refresh$: Subject<void>;
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    readonly data = signal<InstanceJupyterSession[]>([]);
    readonly loading = signal<boolean>(true);

    @Input('refresh')
    set refresh$(value: Subject<void>) {
        this._refresh$ = value;
    }

    constructor(
        private apollo: Apollo,
        private toastrService: ToastrService,
    ) {}

    public ngOnInit(): void {
        this._refresh$
            .pipe(
                takeUntil(this._destroy$),
                tap(() => (this.loading.set(true))),
                switchMap(() => this.fetch()),
            )
            .subscribe(({ data, error }) => {
                if (error) {
                    this.toastrService.error(
                        `There was an error fetching the latest Jupyter sessions`,
                    );
                }
                this.data.set(data.jupyterSessions.data.reduce((reduced, session) => {
                    const existingSession = reduced.find(
                        (reducedSession) =>
                            reducedSession.instance.id === session.instance.id &&
                            reducedSession.user.id === session.user.id,
                    );
                    if (existingSession) {
                        if (existingSession.duration > session.duration) {
                            reduced = reduced.filter(
                                (aSession) => aSession.id !== existingSession.id,
                            );
                            reduced.push(session);
                            reduced.kernelCount = existingSession.kernelCount + 1;
                        } else {
                            existingSession.kernelCount++;
                        }
                    } else {
                        session.kernelCount = 1;
                        reduced.push(session);
                    }
                    return reduced;
                }, []));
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
                query jupyterSessions($pagination: Pagination!) {
                    jupyterSessions(pagination: $pagination) {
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
                            active
                            duration
                            instance {
                                id
                                uid
                                name
                            }
                            sessionId
                            kernelId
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
                pagination: { offset: 0, limit: 10 },
            },
        });
    }
}
