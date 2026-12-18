import {Component, OnDestroy, OnInit, signal } from '@angular/core';
import {Subject} from 'rxjs';
import {Apollo} from 'apollo-angular';
import {ToastrService} from '@openng/ngx-toastr';
import {Title} from '@angular/platform-browser';
import gql from "graphql-tag";
import {map, takeUntil, tap} from "rxjs/operators";
import {BookingRequest, FlavourAvailabilitiesFuture} from "../../graphql";
import {EventsGateway, GatewayEventSubscriber} from '@core';
import { CommonModule } from '@angular/common';
import { ClrDatagridModule, ClrSpinnerModule } from '@clr/angular';
import { BookingHeaderComponent, HeaderComponent } from '../../common';
import { BookingRequestListComponent } from './booking-request-list.component';
import { AvailabilityComponent } from '../availabilities';


@Component({
    selector: 'visa-admin-booking-requests',
    templateUrl: './booking-requests.component.html',
    styleUrls: ['./booking-requests.component.scss'],
    imports: [CommonModule, ClrDatagridModule, HeaderComponent, BookingHeaderComponent, ClrSpinnerModule, BookingRequestListComponent, AvailabilityComponent],
})
export class BookingRequestsComponent implements OnInit, OnDestroy {

    readonly loading = signal<boolean>(false);
    readonly allBookingRequests = signal<BookingRequest[]>(null);
    readonly acceptedBookingRequests = signal<BookingRequest[]>(null);
    readonly pendingBookingRequests = signal<BookingRequest[]>(null);
    readonly availabilities = signal<FlavourAvailabilitiesFuture[]>([]);

    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _availabilityLoading: boolean;
    private _gatewayEventSubscriber: GatewayEventSubscriber;


    constructor(private readonly _apollo: Apollo,
                private readonly _toastrService: ToastrService,
                private readonly _titleService: Title,
                private readonly _eventsGateway: EventsGateway) {
    }

    public ngOnInit(): void {
        this._titleService.setTitle(`Requests | Bookings | Admin | VISA`);
        this._load();
        this._bindEventGatewayListeners();
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
        this._unbindEventGatewayListeners();
    }

    private _load(): void {
        this.loading.set(true);
        this._apollo.query<any>({
            query: gql`
                query bookingRequests {
                    bookingRequests {
                        id
                        uid
                        name

                        createdAt
                        startDate
                        endDate
                        owner {
                            id
                            firstName
                            lastName
                            fullName
                            email
                            affiliation {
                                name
                            }
                        }
                        state
                        flavours {
                            id
                            flavour {
                                id
                                name
                            }
                            quantity
                        }
                        history {
                            id
                            state
                            actor {
                                fullName
                            }
                            comments
                            date
                        }
                    }
                }
            `,
        }).pipe(
            takeUntil(this._destroy$),
            map(({data}) => data),
            tap(() => this.loading.set(false))
        ).subscribe(({bookingRequests}) => {
            this.allBookingRequests.set(bookingRequests);
            this.pendingBookingRequests.set(bookingRequests.filter(bookingRequest => bookingRequest.state === 'CREATED'));
            this.acceptedBookingRequests.set(bookingRequests.filter(bookingRequest => bookingRequest.state === 'ACCEPTED'));

            const flavourIds = bookingRequests
                .flatMap(bookingRequest => bookingRequest.flavours).map(flavourRequest => flavourRequest.flavour.id)
                .filter((value, index, array) => array.indexOf(value) === index);

            if (flavourIds.length > 0) {
                this._getFlavourAvailabilities(flavourIds);
            }
        });
    }

    private _getFlavourAvailabilities(flavourIds: number[]): void {
        this._availabilityLoading = true;
        this._apollo.query<any>({
            query: gql`
                query flavourAvailabilitiesFutures($flavourIds: [Int]) {
                    flavourAvailabilitiesFutures(flavourIds: $flavourIds) {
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
                }
            `,
            variables: {
                flavourIds,
            },
        }).pipe(
            takeUntil(this._destroy$),
            map(({data}) => data),
            tap(() => this._availabilityLoading = false)
        ).subscribe(({flavourAvailabilitiesFutures}) => {
            this.availabilities.set(flavourAvailabilitiesFutures);
        });

    }

    private _bindEventGatewayListeners(): void {
        this._gatewayEventSubscriber = this._eventsGateway.subscribe()
            .on('admin:booking_requests_changed', _ => {
                this._load();
            });
    }

    private _unbindEventGatewayListeners(): void {
        if (this._gatewayEventSubscriber != null) {
            this._eventsGateway.unsubscribe(this._gatewayEventSubscriber);
            this._gatewayEventSubscriber = null;
        }
    }
}
