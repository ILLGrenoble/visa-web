import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
    ClarityIcons,
    ClrDatagridModule,
    ClrDatagridSortOrder,
    ClrDatagridStateInterface,
    ClrIcon,
    ClrTooltipModule,
    refreshIcon,
} from '@clr/angular';
import {Apollo} from 'apollo-angular';
import {Instance, InstanceConnection, InstanceFilterInput} from '../../graphql';
import gql from 'graphql-tag';
import {Subject} from 'rxjs';
import {map, takeUntil, tap} from 'rxjs/operators';
import {QueryParameterBag} from '../../http';
import {InstancesFilterState} from './instances-filter-state';
import {Title} from '@angular/platform-browser';
import {InstancesColumnsState} from "./instances-columns-state";
import { CommonModule } from '@angular/common';
import {
    ComputeHeaderComponent,
    HeaderComponent,
    InstanceDeviceAllocationPipe,
} from '../../common';
import { InstancesFilterComponent } from './instances-filter.component';
import { TimeDurationPipe } from '@shared';

@Component({
    selector: 'visa-admin-instances',
    templateUrl: './instances.component.html',
    imports: [CommonModule, ClrDatagridModule, ClrIcon, RouterLink, TimeDurationPipe, ClrTooltipModule, InstanceDeviceAllocationPipe, InstancesFilterComponent, HeaderComponent, ComputeHeaderComponent],
})
export class InstancesComponent implements OnInit, OnDestroy {

    readonly instances = signal<InstanceConnection>(null);
    readonly loading = signal<boolean>(true);
    readonly multiCloudEnabled = signal<boolean>(false);

    private _filterState: InstancesFilterState;
    private _columnsState: InstancesColumnsState = { vdiProtocol: false, cloudClient: false, flavour: false, image: false, devices: false}

    private _destroy$: Subject<boolean> = new Subject<boolean>();

    private _state$ = new Subject<InstancesFilterState>();


    public get state$(): Subject<InstancesFilterState> {
        return this._state$;
    }

    public get filterState(): InstancesFilterState {
        return this._filterState;
    }

    public set filterState(value: InstancesFilterState) {
        this._filterState = value;
    }

    get columnsState(): InstancesColumnsState {
        return this._columnsState;
    }

    constructor(
        private apollo: Apollo,
        private router: Router,
        private route: ActivatedRoute,
        private titleService: Title) {
        ClarityIcons.addIcons(refreshIcon);
    }

    public ngOnInit(): void {
        this.titleService.setTitle(`Instances | Compute | Admin | VISA`);

        this.state$.pipe(
            takeUntil(this._destroy$),
        ).subscribe((state) => {
            this.filterState = state;
            this.reload();
        });

        this.route.queryParams.pipe(
            takeUntil(this._destroy$),
            map((params) => new QueryParameterBag(params)),
        ).subscribe((params: QueryParameterBag) => {
            const state = {
                filters: {
                    name: params.getString('name', null),
                    id: params.getNumber('id', null),
                    image: params.getNumber('image', null),
                    flavour: params.getNumber('flavour', null),
                    instrument: params.getNumber('instrument', null),
                    state: params.getString('state', null),
                    user: params.getString('user', null),
                    devicePool: params.getNumber('devicePool', null),
                },
                page: params.getNumber('page', 1),
                descending: params.getBoolean('descending', true),
                orderBy: params.getString('orderBy', 'id'),
            };
            this.state$.next(state);
        });
    }

    public handleRefresh(): void {
        this.reload();
    }

    public reload(): void {
        const filters = this.processFilters();
        const state = this.filterState;
        this.loading.set(true);
        this.apollo.query<any>({
            query: gql`
                      query allInstances($filter: InstanceFilterInput, $orderBy: OrderBy, $pagination: Pagination!) {
                        instances(filter: $filter, pagination: $pagination, orderBy: $orderBy) {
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
                                uid
                                name
                                state
                                vdiProtocol {
                                  id
                                  name
                                }
                                deviceAllocations {
                                  unitCount
                                  devicePool {
                                    id
                                    name
                                  }
                                }
                                terminationDate
                                lastSeenAt
                                lastInteractionAt
                                ipAddress
                                owner {
                                    fullName
                                    affiliation {
                                      name
                                    }
                                }
                                createdAt
                                plan {
                                    image {
                                        name
                                        version
                                    }
                                    flavour {
                                        name
                                    }
                                }
                                activeSessions {
                                    id
                                    user {
                                      id
                                      firstName
                                      lastName
                                      fullName
                                    }
                                    createdAt
                                    role
                                    duration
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
            variables: {
                filter: filters,
                pagination: {
                    limit: 25,
                    offset: (state.page - 1) * 25,
                },
                orderBy: {
                    name: state.orderBy, ascending: !state.descending,
                },
            },
        })
            .pipe(
                takeUntil(this._destroy$),
                map(({data}) => ({instances: data.instances, cloudClients: data.cloudClients})),
                tap(() => this.loading.set(false)),
            )
            .subscribe(({instances, cloudClients}) => {
                this.instances.set(instances);
                this.multiCloudEnabled.set(cloudClients.length > 1);
                this.updateUrl();
            });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public onGridChange(data: ClrDatagridStateInterface): void {
        this.state$.next({
            ...this.filterState,
            page: data.page ? Math.floor(data.page.from / 25) + 1 : 1,
            descending: !data.sort?.reverse,
            orderBy: data.sort.by.toString(),
        });
    }

    public onFilter(state: InstancesFilterState): void {
        this.state$.next(state);
    }

    /**
     * Check if the column should be sorted or not
     * @param column the column to check
     */
    public isColumnSorted(column: string): ClrDatagridSortOrder {
        const currentState = this.filterState;
        if (column === currentState.orderBy) {
            if (currentState.descending) {
                return ClrDatagridSortOrder.ASC;
            } else {
                return ClrDatagridSortOrder.DESC;
            }
        }
        return ClrDatagridSortOrder.UNSORTED;
    }

    public isInteractiveSession(instance: Instance): boolean {
        const timeSinceLastInteractionAtS = (new Date().getTime() - new Date(instance.lastInteractionAt).getTime()) / 1000;
        return timeSinceLastInteractionAtS < 300;
    }

    private updateUrl(): void {
        const currentState = this.filterState;
        this.router.navigate([],
            {
                relativeTo: this.route,
                queryParams: {
                    ...this.filterState.filters,
                    page: currentState.page === 1 ? null : currentState.page,
                    orderBy: currentState.orderBy === 'id' ? null : currentState.orderBy,
                    descending: currentState.descending === true ? null : currentState.descending,
                },
                queryParamsHandling: 'merge',
                replaceUrl: true,
            },
        );
    }

    private processFilters(): InstanceFilterInput {
        const {name, id, flavour, image, instrument, state, user, devicePool} = this.filterState.filters;
        return {
            ids: id ? [id] : null,
            nameLike: name,
            instrumentId: instrument,
            imageId: image,
            flavourId: flavour,
            state,
            ownerId: user,
            devicePoolId: devicePool,
        }
    }

    public formatImageName(image): string {
        return image.version ? `${image.name} (${image.version})` : image.name;
    }

}
