import {Component, Input, OnDestroy, OnInit, signal } from '@angular/core';
import {ToastrService} from '@openng/ngx-toastr';
import {Apollo} from 'apollo-angular';
import { Instance } from '../../../../graphql';
import gql from 'graphql-tag';
import {Observable, Subject} from 'rxjs';
import {switchMap, takeUntil, tap} from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TimeDurationPipe } from '@shared';
import { ClrTooltipModule } from '@clr/angular';

@Component({
    selector: 'visa-admin-latest-instances-box',
    templateUrl: './latest-instances-box.component.html',
    imports: [CommonModule, RouterLink, TimeDurationPipe, ClrTooltipModule],
})
export class LatestInstancesBoxComponent implements OnInit, OnDestroy {

    private _refresh$: Subject<void>;
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    readonly data = signal<Instance[]>([]);
    readonly loading = signal<boolean>(true);
    readonly multiCloudEnabled = signal<boolean>(false);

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
                    this.toastrService.error(`There was an error fetching the latest instances`);
                } else {
                    this.data.set(data.recentInstances.data);
                    this.multiCloudEnabled.set(data.cloudClients.length > 1);
                }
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
                  recentInstances(pagination: { limit: 15, offset: 0 }) {
                    data {
                      id
                      uid
                      name
                      createdAt
                      ipAddress
                      plan {
                        image {
                          name
                          version
                        }
                        flavour {
                          name
                        }
                      }
                      state
                      owner {
                        id
                        fullName
                        affiliation {
                          name
                        }
                      }
                      cloudClient {
                        id
                        name
                      }
                    }
                  }
                  cloudClients {
                    id
                  }
                }
            `,
        });
    }

    public formatImageName(image): string {
        return image.version ? `${image.name} (${image.version})` : image.name;
    }

}
