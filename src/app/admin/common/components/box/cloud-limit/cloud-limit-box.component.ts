import {Component, Input, OnDestroy, OnInit, signal } from '@angular/core';
import {ToastrService} from '@openng/ngx-toastr';
import {Apollo} from 'apollo-angular';
import { DetailedCloudLimit } from '../../../../graphql';
import gql from 'graphql-tag';
import {Observable, Subject} from 'rxjs';
import {switchMap, takeUntil, tap} from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { FileSizePipe } from '@shared';

@Component({
    selector: 'visa-admin-cloud-limit-box',
    templateUrl: './cloud-limit-box.component.html',
    imports: [CommonModule, FileSizePipe],
})
export class CloudLimitBoxComponent implements OnInit, OnDestroy {

    private _refresh$: Subject<void>;
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    readonly detailedCloudLimits = signal<DetailedCloudLimit[]>([]);
    readonly loading = signal<boolean>(true);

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
                takeUntil(this._destroy$),
                tap(() => this.loading.set(true)),
                switchMap(() => this.fetch()),
            )
            .subscribe(({data, error}) => {
                if (error) {
                    this.toastrService.error(`There was an error fetching the cloud limits`);
                }

                data.cloudLimits.forEach(detailedCloudLimit => {
                    if (detailedCloudLimit.cloudLimit == null) {
                        detailedCloudLimit.error = "Failed to fetch cloud limit";
                    }
                })

                this.detailedCloudLimits.set(data.cloudLimits);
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
                cloudLimits {
                    cloudClient {
                        id
                        name
                    }
                    cloudLimit {
                        maxTotalRAMSize
                        totalRAMUsed
                        maxTotalInstances
                        totalInstancesUsed
                        maxTotalCores
                        totalCoresUsed
                    }
                    devicePoolUsage {
                        devicePoolId
                        devicePoolName
                        totalUnits
                        usedUnits
                    }
                    error
                }
              }
            `,
            });
    }

}
