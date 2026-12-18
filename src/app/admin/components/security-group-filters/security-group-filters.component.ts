import { Component, Input, OnDestroy, OnInit, signal } from '@angular/core';
import {Apollo} from 'apollo-angular';
import gql from 'graphql-tag';
import {delay, map, startWith, switchMap, takeUntil, tap} from 'rxjs/operators';
import {BehaviorSubject, Subject} from 'rxjs';
import {CloudClient, SecurityGroupFilter} from '../../graphql';
import {ToastrService} from '@openng/ngx-toastr';
import {
    ClarityIcons,
    ClrDatagridModule,
    ClrModalModule,
    exclamationCircleIcon,
    trashIcon,
} from '@clr/angular';
import { SecurityGroupFilterNewComponent } from '../security-group-filter-new';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'visa-admin-security-group-filters',
    templateUrl: './security-group-filters.component.html',
    imports: [CommonModule, ClrModalModule, ClrDatagridModule, SecurityGroupFilterNewComponent],
})
export class SecurityGroupFiltersComponent implements OnInit, OnDestroy {

    readonly loading = signal<boolean>(false);

    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _refresh$: Subject<void> = new Subject();
    private _cloudClient$: BehaviorSubject<CloudClient> = new BehaviorSubject<CloudClient>(null);

    private _multiCloudEnabled: boolean;
    private _securityGroupFilters: SecurityGroupFilter[] = [];
    private _filteredSecurityGroupFilters: SecurityGroupFilter[] = [];

    private _modalData$ = new Subject<{ objectType: string, cloudClient: CloudClient, multiCloudEnabled: boolean }>();
    private _filterToDelete: SecurityGroupFilter;

    get filteredSecurityGroupFilters(): SecurityGroupFilter[] {
        return this._filteredSecurityGroupFilters;
    }

    get securityGroupFilters(): SecurityGroupFilter[] {
        return this._securityGroupFilters;
    }

    set securityGroupFilters(value: SecurityGroupFilter[]) {
        this._securityGroupFilters = value;
    }


    get refresh$(): Subject<void> {
        return this._refresh$;
    }

    @Input('refresh')
    set refresh$(value: Subject<void>) {
        this._refresh$ = value;
    }

    @Input('cloudClient')
    set cloudClient(cloudClient: CloudClient) {
        this._cloudClient$.next(cloudClient);
    }

    @Input('multiCloudEnabled')
    set multiCloudEnabled(multiCloudEnabled: boolean) {
        this._multiCloudEnabled = multiCloudEnabled;
    }

    get modalData$(): Subject<{ objectType: string; cloudClient: CloudClient; multiCloudEnabled: boolean }> {
        return this._modalData$;
    }

    get showDeleteModal(): boolean {
        return this._filterToDelete != null;
    }

    constructor(private _apollo: Apollo,
                private _toastrService: ToastrService) {
        ClarityIcons.addIcons(exclamationCircleIcon, trashIcon);
    }

    public ngOnInit(): void {
        this._refresh$
            .pipe(
                startWith(0),
                takeUntil(this._destroy$),
                tap(() => this.loading.set(true)),
                switchMap(() => this._apollo.query<any>({
                    query: gql`
                      query {
                          securityGroupFilters {
                            id
                            securityGroup {
                              id
                              name
                              cloudClient {
                                id
                                name
                              }
                            }
                            objectId
                            objectType
                            objectName
                          }
                        }
                    `
                })),
                map(({data}) => ({securityGroupFilters: data.securityGroupFilters})),
                tap(() => this.loading.set(false))
            )
            .subscribe(({securityGroupFilters}) => {
                this._securityGroupFilters = securityGroupFilters.filter(securityGroupFilter => !!securityGroupFilter.securityGroup.cloudClient) || [];
                this._filteredSecurityGroupFilters = this._securityGroupFilters
                    .filter(securityGroupFilter => securityGroupFilter.securityGroup.cloudClient.id === this._cloudClient$.getValue()?.id);
            });

        this._cloudClient$
            .pipe(takeUntil(this._destroy$))
            .subscribe(cloudClient => {
                this._filteredSecurityGroupFilters = this._securityGroupFilters
                    .filter(securityGroupFilter => securityGroupFilter.securityGroup.cloudClient.id === cloudClient.id);
            });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public onRefresh(): void {
        this._refresh$.next();
    }

    public onCreate(objectType: string): void {
        this._modalData$.next({objectType, cloudClient: this._cloudClient$.getValue(), multiCloudEnabled: this._multiCloudEnabled});
    }

    public onDelete(securityGroupFilter: SecurityGroupFilter): void {
        this._filterToDelete = securityGroupFilter;
    }

    public onConfirmDelete(): void {
        if (this._filterToDelete) {
            this._apollo.mutate({
                mutation: gql`
                    mutation DeleteSecurityGroupFilter($id: Int!){
                      deleteSecurityGroupFilter(id: $id) {
                        id
                      }
                    }
                `,
                variables: {
                    id: this._filterToDelete.id
                },
            }).subscribe(() => {
                this._toastrService.success('Successfully delete security group filter rule');
                this._refresh$.next();
                this._filterToDelete = null;
            });
        }
    }

    public onDeleteModalClosed(): void {
        this._filterToDelete = null;
    }

    public onFilterCreated(): void {
        this._refresh$.next();
    }

}
