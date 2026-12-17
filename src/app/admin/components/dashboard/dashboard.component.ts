import {Component, OnDestroy, OnInit, signal } from '@angular/core';
import {BehaviorSubject, Subject} from 'rxjs';
import {Apollo} from "apollo-angular";
import gql from "graphql-tag";
import {map, takeUntil} from 'rxjs/operators';
import {Title} from "@angular/platform-browser";
import { CommonModule } from '@angular/common';
import {
    ActivatedUsersCountComponent,
    ActiveInstanceSessionCountStatComponent,
    CloudClientDistributionBoxComponent,
    CloudLimitBoxComponent,
    FlavourCountStatComponent,
    FlavourDistributionBoxComponent,
    HeaderComponent,
    ImageCountStatComponent,
    ImageDistributionBoxComponent,
    InstanceCountStatComponent,
    InstanceSessionCountStatComponent,
    InstanceStatesBoxComponent,
    JupyterSessionCountStatComponent,
    LatestActiveUsersBoxComponent,
    LatestInstancesBoxComponent,
    LatestJupyterSessionsBoxComponent,
    LatestSessionsBoxComponent,
} from '../../common';

@Component({
    selector: 'visa-admin-dashboard',
    templateUrl: './dashboard.component.html',
    imports: [CommonModule, HeaderComponent, InstanceCountStatComponent, InstanceSessionCountStatComponent, ActiveInstanceSessionCountStatComponent, JupyterSessionCountStatComponent, LatestSessionsBoxComponent, LatestJupyterSessionsBoxComponent, LatestInstancesBoxComponent, LatestActiveUsersBoxComponent, ImageDistributionBoxComponent, FlavourDistributionBoxComponent, CloudClientDistributionBoxComponent, ImageCountStatComponent, FlavourCountStatComponent, ActivatedUsersCountComponent, CloudLimitBoxComponent, InstanceStatesBoxComponent],
})
export class DashboardComponent implements OnInit, OnDestroy {

    private _refreshEvent$: Subject<void> = new BehaviorSubject<void>(null);
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    readonly multiCloudEnabled = signal<boolean>(false);

    constructor(private readonly _apollo: Apollo,
                private readonly _titleService: Title) {
    }

    get refreshEvent$(): Subject<void> {
        return this._refreshEvent$;
    }

    public handleRefresh(): void {
        this._refreshEvent$.next();
    }

    ngOnInit(): void {
        this._titleService.setTitle(`Dashboard | Admin | VISA`);

        this._apollo.query<any>({
            query: gql`
                query {
                    cloudClients  {
                        id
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
            this.multiCloudEnabled.set(cloudClients.length > 1);
        });
    }

    ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }
}
