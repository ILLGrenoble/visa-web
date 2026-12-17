import { Component, Input, OnDestroy, OnInit, signal } from '@angular/core';
import {ToastrService} from '@openng/ngx-toastr';
import {Apollo} from 'apollo-angular';
import gql from 'graphql-tag';
import {Observable, Subject} from 'rxjs';
import {switchMap, takeUntil, tap} from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { ClarityIcons, ClrIcon, wrenchIcon } from '@clr/angular';
import { RouterLink } from '@angular/router';

@Component({
    selector: 'visa-admin-instance-session-count-stat',
    templateUrl: './instance-session-count-stat.component.html',
    imports: [CommonModule, ClrIcon, RouterLink]
})
export class InstanceSessionCountStatComponent implements OnInit, OnDestroy {

    private _refresh$: Subject<void>;

    private _destroy$: Subject<boolean> = new Subject<boolean>();

    readonly data = signal<number>(null);
    readonly loading = signal<boolean>(true);

    @Input('refresh')
    set refresh$(value: Subject<void>) {
        this._refresh$ = value;
    }

    constructor(private apollo: Apollo, private toastrService: ToastrService) {
        ClarityIcons.addIcons(wrenchIcon);
    }

    public ngOnInit(): void {
        this._refresh$
            .pipe(
                takeUntil(this._destroy$),
                tap(() => this.loading.set(true)),
                switchMap(() => this.fetch()),
            )
            .subscribe(({data, error}) => {
                if (error) {
                    this.toastrService.error(`There was an error fetching the instance session count`);
                } else {
                    this.data.set(data.countSessions);
                }
                this.loading.set(false);
            });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    private fetch(): Observable<Apollo.QueryResult<any>> {
        return this.apollo
            .query<any>({
                query: gql`
              {
                countSessions
              }
            `,
            });
    }

}
