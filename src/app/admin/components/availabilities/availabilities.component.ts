import {Component, OnDestroy, OnInit, signal } from '@angular/core';
import {BehaviorSubject, min, Subject} from 'rxjs';
import gql from 'graphql-tag';
import {Apollo} from 'apollo-angular';
import {delay, filter, map, startWith, switchMap, takeUntil, tap} from 'rxjs/operators';
import {Title} from '@angular/platform-browser';
import {BookingRequest, CloudClient, FlavourAvailabilitiesFuture} from '../../graphql';
import { CommonModule } from '@angular/common';
import { BookingHeaderComponent, HeaderComponent } from '../../common';
import { ClrSelectModule, ClrSpinnerModule } from '@clr/angular';
import { FormsModule } from '@angular/forms';
import { AvailabilityComponent } from './availability.component';

@Component({
    selector: 'visa-admin-availabilities',
    templateUrl: './availabilities.component.html',
    styleUrls: ['./availabilities.component.scss'],
    imports: [CommonModule, FormsModule, ClrSpinnerModule, ClrSelectModule, HeaderComponent, BookingHeaderComponent, AvailabilityComponent],
})
export class AvailabilitiesComponent implements OnInit, OnDestroy {

    readonly loading = signal<boolean>(false);
    readonly resetDisabled = signal<boolean>(true);

    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _refresh$: Subject<void> = new Subject();
    private _resetCharts$: Subject<void> = new Subject();
    private _allAvailabilities: FlavourAvailabilitiesFuture[] = [];
    private _availabilities: FlavourAvailabilitiesFuture[] = [];
    private _allBookingRequests: BookingRequest[];
    private _bookingRequests: BookingRequest[];
    private _cloudClients: CloudClient[] = [];
    private _multiCloudEnabled = false;
    private _selectedCloudClient$: BehaviorSubject<CloudClient> = new BehaviorSubject<CloudClient>(null);
    private _axisData$: Subject<{min: number, max: number}> = new Subject<{min: number; max: number}>();

    constructor(private readonly _apollo: Apollo,
                private readonly _titleService: Title) {
    }

    get availabilities(): FlavourAvailabilitiesFuture[] {
        return this._availabilities;
    }

    get cloudClients(): CloudClient[] {
        return this._cloudClients;
    }

    get bookingRequests(): BookingRequest[] {
        return this._bookingRequests;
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

    get axisData$(): Subject<{ min: number; max: number }> {
        return this._axisData$;
    }

    get resetCharts$(): Subject<void> {
        return this._resetCharts$;
    }

    public ngOnInit(): void {
        this._titleService.setTitle(`Availabilities | Bookings | Admin | VISA`);
        this._refresh$
            .pipe(
                startWith(0),
                takeUntil(this._destroy$),
                tap(() => this.loading.set(true)),
                delay(250),
                switchMap(() => this._apollo.query<any>({
                    query: gql`
                        query flavourAvailabilitiesFutures {
                            flavourAvailabilitiesFutures {
                                flavour {
                                    id
                                    name
                                    memory
                                    cpu
                                    cloudId
                                    devices {
                                        devicePool {
                                            id
                                            name
                                            description
                                            resourceClass
                                        }
                                        unitCount
                                    }
                                }
                                confidence
                                availabilities {
                                    date
                                    confidence
                                    availableUnits
                                    totalUnits
                                    usedUnits
                                }
                            }
                            cloudClients {
                                id
                                name
                            }
                            bookingRequests {
                                startDate
                                endDate
                                name
                            }

                        }
                    `
                })),
                map(({data}) => data),
                tap(() => this.loading.set(false))
            )
            .subscribe(({flavourAvailabilitiesFutures, cloudClients, bookingRequests}) => {
                this._allAvailabilities = flavourAvailabilitiesFutures;
                this._cloudClients = cloudClients;
                this._allBookingRequests = bookingRequests;
                this.selectedCloudClient = this._cloudClients[0];

                this._multiCloudEnabled = cloudClients.length > 1 || flavourAvailabilitiesFutures
                    .map(flavourAvailabilitiesFuture => flavourAvailabilitiesFuture.flavour)
                    .map(flavour => flavour.cloudId || 0)
                    .filter((value, index, array) => array.indexOf(value) === index)
                    .length > 1;
            });

        this._selectedCloudClient$.pipe(
            takeUntil(this._destroy$),
            filter(value => !!value),
        ).subscribe(cloudClient => {
            const cloudId = cloudClient.id == null ? -1 : cloudClient.id;
            this._availabilities = this._allAvailabilities
                .filter(flavourAvailabilitiesFuture => {
                    const flavour = flavourAvailabilitiesFuture.flavour;
                    const flavourCloudId = flavour.cloudId == null ? -1 : flavour.cloudId;
                    return flavourCloudId == cloudId;
                })
        });

        this._axisData$.subscribe(() => {
            this.resetDisabled.set(false);
        })
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public onRefresh(): void {
        this._refresh$.next();
    }

    public resetCharts(): void {
        this.resetDisabled.set(true);
        this._resetCharts$.next();
    }

    public showBookingRequests(): void {
        this._bookingRequests = this._allBookingRequests;
    }

    public hideBookingRequests(): void {
        this._bookingRequests = null;
    }
}
