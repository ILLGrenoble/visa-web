import {Component, OnDestroy, OnInit, signal, ViewEncapsulation} from '@angular/core';
import {Subject} from 'rxjs';
import {Apollo} from 'apollo-angular';
import {map, takeUntil} from 'rxjs/operators';
import gql from 'graphql-tag';
import {CloudClient} from '../../graphql';
import { CommonModule } from '@angular/common';
import { CloudHeaderComponent, HeaderComponent } from '../../common';
import { ClrSelectModule } from '@clr/angular';
import { SecurityGroupFiltersComponent } from '../security-group-filters';
import { SecurityGroupsComponent } from '../security-groups';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'visa-admin-security-groups-overview',
    templateUrl: './security-groups-overview.component.html',
    encapsulation: ViewEncapsulation.None,
    styleUrls: ['./security-groups-overview.component.scss'],
    imports: [CommonModule, FormsModule, HeaderComponent, CloudHeaderComponent, ClrSelectModule, SecurityGroupsComponent, SecurityGroupFiltersComponent],
})

export class SecurityGroupsOverviewComponent implements OnInit, OnDestroy {

    readonly multiCloudEnabled = signal<boolean>(false);

    private _cloudClients: CloudClient[];
    private _refreshSecurityGroupLimits$: Subject<void> = new Subject();
    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _selectedCloudClient: CloudClient;

    constructor(private readonly _apollo: Apollo) {
    }


    get selectedCloudClient(): CloudClient {
        return this._selectedCloudClient;
    }

    set selectedCloudClient(value: CloudClient) {
        this._selectedCloudClient = value;
    }

    get refreshSecurityGroupLimits$(): Subject<void> {
        return this._refreshSecurityGroupLimits$;
    }

    get cloudClients(): CloudClient[] {
        return this._cloudClients;
    }

    public ngOnInit(): void {
        this._apollo.query<any>({
            query: gql`
                query {
                    cloudClients {
                        id
                        name
                    }
                }
            `
        }).pipe(
            map(({data}) => ({
                cloudClients: data.cloudClients,
                })
            ),
            takeUntil(this._destroy$)
        ).subscribe(({cloudClients}) => {
            this._cloudClients = cloudClients;
            this._selectedCloudClient = this._cloudClients[0];
            this.multiCloudEnabled.set(cloudClients.length > 1);
        });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    handleSecurityGroupRefresh(): void {
        this._refreshSecurityGroupLimits$.next();
    }
}
