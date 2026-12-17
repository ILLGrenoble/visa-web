import {Component, OnDestroy, OnInit, signal } from '@angular/core';
import {BehaviorSubject, interval, Observable, Subject, timer} from 'rxjs';
import gql from 'graphql-tag';
import {Apollo} from 'apollo-angular';
import {delay, filter, map, startWith, switchMap, takeUntil, tap} from 'rxjs/operators';
import {Title} from '@angular/platform-browser';
import {Hypervisor, DevicePool, Flavour, CloudClient, Instance} from '../../graphql';
import { CloudHeaderComponent, HeaderComponent } from '../../common';
import { CommonModule } from '@angular/common';
import { ClrSelectModule, ClrSpinnerModule } from '@clr/angular';
import { ServerMigrateDialogComponent } from './server-migrate-dialog.component';
import { HypervisorComponent } from './hypervisor.component';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'visa-admin-hypervisors',
    templateUrl: './hypervisors.component.html',
    styleUrls: ['./hypervisors.component.scss'],
    imports: [CommonModule, FormsModule, ClrSpinnerModule, ClrSelectModule, HypervisorComponent, ServerMigrateDialogComponent, HeaderComponent, CloudHeaderComponent]
})
export class HypervisorsComponent implements OnInit, OnDestroy {

    readonly loading = signal<boolean>(false);

    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _refresh$: Subject<void> = new Subject();
    private _allHypervisors: Hypervisor[] = [];
    private _hypervisors: Hypervisor[] = [];
    private _cloudClients: CloudClient[] = [];
    private _devicePools: DevicePool[] = [];
    private _flavours: Flavour[] = [];
    private _multiCloudEnabled = false;
    private _selectedCloudClient$: BehaviorSubject<CloudClient> = new BehaviorSubject<CloudClient>(null);
    private _selectedHypervisor$: BehaviorSubject<Hypervisor> = new BehaviorSubject<Hypervisor>(null);
    private _draggable: {instance: Instance, hypervisor: Hypervisor, callback: (instance: Instance) => void};
    private _migrationData$: Subject<{instance: Instance, source: Hypervisor, target: Hypervisor, callback: (instance: Instance) => void}> = new Subject();
    private _targetHypervisors: Hypervisor[];
    private _reloadAllocations$: Subject<void> = new Subject();


    constructor(private readonly _apollo: Apollo,
                private readonly _titleService: Title) {
    }

    get hypervisors(): Hypervisor[] {
        return this._hypervisors;
    }

    get cloudClients(): CloudClient[] {
        return this._cloudClients;
    }

    get devicePools(): DevicePool[] {
        return this._devicePools;
    }

    get flavours(): Flavour[] {
        return this._flavours;
    }

    get multiCloudEnabled(): boolean {
        return this._multiCloudEnabled;
    }

    get selectedCloudClient(): CloudClient {
        return this._selectedCloudClient$.value;
    }

    set selectedCloudClient(value: CloudClient) {
        this._selectedCloudClient$.next(value);
    }

    get selectedHypervisor$(): BehaviorSubject<Hypervisor> {
        return this._selectedHypervisor$;
    }

    get draggable(): { instance: Instance; hypervisor: Hypervisor, callback: (instance: Instance) => void } {
        return this._draggable;
    }

    set draggable(value: { instance: Instance; hypervisor: Hypervisor, callback: (instance: Instance) => void }) {
        this._draggable = value;
    }

    get migrationData$(): Subject<{ instance: Instance; source: Hypervisor; target: Hypervisor, callback: (instance: Instance) => void }> {
        return this._migrationData$;
    }

    get targetHypervisors(): Hypervisor[] {
        return this._targetHypervisors;
    }

    get reloadAllocations$(): Subject<void> {
        return this._reloadAllocations$;
    }

    public ngOnInit(): void {
        this._titleService.setTitle(`Hypervisors | Cloud | Admin | VISA`);
        this._refresh$
            .pipe(
                startWith(0),
                takeUntil(this._destroy$),
                tap(() => this.loading.set(true)),
                delay(250),
                switchMap(() => this._apollo.query<any>({
                    query: gql`
                        query hypervisors {
                            hypervisors {
                                id
                                computeId
                                hostname
                                state
                                status
                                cloudId
                                resources {
                                    resourceClass
                                    total
                                    usage
                                }
                                instanceRTTStats {
                                    mean
                                    standardDeviation
                                    sampleCount
                                    firstSampleDate
                                }
                            }
                            devicePools {
                                name
                                resourceClass
                            }
                            flavours {
                                id
                                name
                                memory
                                cpu
                                devices {
                                    devicePool {
                                        id
                                        name
                                        resourceClass
                                    }
                                    unitCount
                                }
                            }
                            cloudClients {
                                id
                                name
                            }
                        }
                    `
                })),
                map(({data}) => ({hypervisors: data.hypervisors, cloudClients: data.cloudClients, devicePools: data.devicePools, flavours: data.flavours})),
                tap(() => this.loading.set(false))
            )
            .subscribe(({hypervisors, cloudClients, devicePools, flavours}) => {
                this._allHypervisors = hypervisors;
                this._cloudClients = cloudClients;
                this.selectedCloudClient = this._cloudClients[0];
                this._devicePools = devicePools;
                this._flavours = flavours;

                this._multiCloudEnabled = cloudClients.length > 1 || hypervisors
                    .map((hypervisors) => hypervisors.cloudId || 0)
                    .filter((value, index, array) => array.indexOf(value) === index)
                    .length > 1;
            });

        this._selectedCloudClient$.pipe(
            takeUntil(this._destroy$),
            filter(value => !!value),
        ).subscribe(cloudClient => {
            this._hypervisors = this._allHypervisors.filter(hypervisor => hypervisor.cloudId == cloudClient.id);
        })

        interval(60000).pipe(
            takeUntil(this._destroy$),
        ).subscribe(() => {
            this._reloadAllocations$.next();
        })

        this._migrationData$.pipe(
            takeUntil(this._destroy$),
        ).subscribe(migrationData => {
            this._targetHypervisors = this._hypervisors
                .filter(hypervisor => hypervisor.id != migrationData.source.id)
                .filter(hypervisor => hypervisor.status !== 'disabled' && hypervisor.state !== 'down')
            });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public onRefresh(): void {
        this._refresh$.next();
    }

    public onMigrateRequest(data: {instance: Instance, source: Hypervisor, target: Hypervisor, callback: (instance: Instance) => void}): void {
        this._migrationData$.next(data);
    }

    public onMigrateDialogClosed(event: {instance: Instance, callback: (instance: Instance) => void}): void {
        const {instance, callback} = event;
        if (instance) {
            if (callback) {
                callback(instance);
            }
            timer(15000).pipe(
                takeUntil(this._destroy$),
            ).subscribe(() => {
                this._reloadAllocations$.next();
            })
        }
    }
}
