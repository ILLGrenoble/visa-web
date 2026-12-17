import { Component, Input, OnDestroy, OnInit, Output, signal } from '@angular/core';
import {Apollo} from 'apollo-angular';
import gql from 'graphql-tag';
import {delay, map, startWith, switchMap, takeUntil, tap} from 'rxjs/operators';
import {BehaviorSubject, Subject} from 'rxjs';
import {CloudClient, SecurityGroup} from '../../graphql';
import {ToastrService} from '@openng/ngx-toastr';
import {Title} from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import {
    ClarityIcons,
    ClrDatagridModule,
    ClrModalModule,
    exclamationCircleIcon,
    trashIcon,
} from '@clr/angular';
import { SecurityGroupImportComponent } from '../security-group-import';

@Component({
    selector: 'visa-admin-security-groups',
    templateUrl: './security-groups.component.html',
    imports: [CommonModule, ClrModalModule, ClrDatagridModule, SecurityGroupImportComponent],
})

export class SecurityGroupsComponent implements OnInit, OnDestroy {

    readonly loading = signal<boolean>(false);

    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _refresh$: Subject<void> = new Subject();

    private _multiCloudEnabled: boolean;
    private _securityGroups: SecurityGroup[] = [];
    private _filteredSecurityGroups: SecurityGroup[] = [];
    private _cloudClient$: BehaviorSubject<CloudClient> = new BehaviorSubject<CloudClient>(null);

    private _modalData$ = new Subject<{ currentSecurityGroups: SecurityGroup[], cloudClient: CloudClient, multiCloudEnabled: boolean }>();
    private _securityGroupToDelete: SecurityGroup;

    get filteredSecurityGroups(): SecurityGroup[] {
        return this._filteredSecurityGroups;
    }

    get securityGroups(): SecurityGroup[] {
        return this._securityGroups;
    }

    set securityGroups(value: SecurityGroup[]) {
        this._securityGroups = value;
    }

    @Output('onRefresh')
    get refresh$(): Subject<void> {
        return this._refresh$;
    }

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

    get multiCloudEnabled(): boolean {
        return this._multiCloudEnabled;
    }

    get modalData$(): Subject<{ currentSecurityGroups: SecurityGroup[], cloudClient: CloudClient, multiCloudEnabled: boolean }> {
        return this._modalData$;
    }

    get showDeleteModal(): boolean {
        return this._securityGroupToDelete != null;
    }

    get securityGroupToDelete(): SecurityGroup {
        return this._securityGroupToDelete;
    }

    constructor(private _apollo: Apollo,
                private _toastrService: ToastrService,
                private _titleService: Title) {
        ClarityIcons.addIcons(exclamationCircleIcon, trashIcon);
    }

    public ngOnInit(): void {
        this._titleService.setTitle(`Security Groups | Cloud | Admin | VISA`);
        this._refresh$
            .pipe(
                startWith(0),
                takeUntil(this._destroy$),
                tap(() => this.loading.set(true)),
                switchMap(() => this._apollo.query<any>({
                    query: gql`
                      query {
                          securityGroups {
                            id
                            name
                            cloudClient {
                                id
                                name
                            }
                          }
                        }
                    `
                })),
                map(({data}) => ({securityGroups: data.securityGroups})),
                tap(() => this.loading.set(false))
            )
            .subscribe(({securityGroups}) => {
                this._securityGroups = securityGroups.filter(securityGroup => !!securityGroup.cloudClient) || [];
                this._filteredSecurityGroups = this._securityGroups
                    .filter(securityGroup => securityGroup.cloudClient.id === this._cloudClient$.getValue()?.id);
            });

        this._cloudClient$
            .pipe(takeUntil(this._destroy$))
            .subscribe(cloudClient => {
                this._filteredSecurityGroups = this._securityGroups
                    .filter(securityGroup => securityGroup.cloudClient.id === cloudClient.id);
            });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public onRefresh(): void {
        this._refresh$.next();
    }

    public onDelete(securityGroup: SecurityGroup): void {
        this._securityGroupToDelete = securityGroup;
    }

    public onConfirmDelete(): void {
        if (this._securityGroupToDelete) {
            this._apollo.mutate({
                mutation: gql`
                mutation DeleteSecurityGroup($id: Int!){
                  deleteSecurityGroup(id: $id) {
                    id
                  }
                }
            `,
                variables: {
                    id: this._securityGroupToDelete.id
                },
            }).subscribe({
                next: () => {
                    this._toastrService.success('Successfully deleted security group');
                    this._refresh$.next();
                    this._securityGroupToDelete = null;
                },
                error: (error) => {
                    this._toastrService.error(error);
                }
            });
        }
    }

    public onDeleteModalClosed(): void {
        this._securityGroupToDelete = null;
    }

    public onImport(): void {
        this._modalData$.next({cloudClient: this._cloudClient$.getValue(), currentSecurityGroups: this._filteredSecurityGroups, multiCloudEnabled: this._multiCloudEnabled});
    }

    public onSecurityGroupSaved(): void {
        this._refresh$.next();
    }

}
