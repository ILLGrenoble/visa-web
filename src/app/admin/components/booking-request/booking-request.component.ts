import {Component, OnDestroy, OnInit, signal } from "@angular/core";
import {Subject} from "rxjs";
import gql from "graphql-tag";
import {map, takeUntil, tap} from "rxjs/operators";
import {Apollo} from "apollo-angular";
import {ToastrService} from '@openng/ngx-toastr';
import {Title} from "@angular/platform-browser";
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {BookingRequest, FlavourAvailabilitiesFuture, Flavour, BookingToken, Image} from "../../graphql";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule, DatePipe, TitleCasePipe } from '@angular/common';
import { ClrDatagridModule, ClrFormsModule } from '@clr/angular';
import { BookingHeaderComponent, HeaderComponent } from '../../common';
import { AvailabilityComponent } from '../availabilities';

@Component({
    selector: 'visa-admin-booking-request',
    templateUrl: './booking-request.component.html',
    styleUrls: ['./booking-request.component.scss'],
    imports: [CommonModule, ReactiveFormsModule, DatePipe, TitleCasePipe, ClrFormsModule, ClrDatagridModule, RouterLink, HeaderComponent, BookingHeaderComponent, AvailabilityComponent],
})
export class BookingRequestComponent implements OnInit, OnDestroy {

    readonly loading = signal<boolean>(false);
    readonly bookingRequest = signal<BookingRequest>(null);
    readonly availabilities = signal<FlavourAvailabilitiesFuture[]>([]);
    readonly tokens = signal<BookingToken[]>([]);

    private _destroy$: Subject<boolean> = new Subject<boolean>();

    private _form = new FormGroup({
        comments: new FormControl(null, Validators.compose([Validators.maxLength(2500)])),
    });
    private _accepted: boolean = null;

    get form(): FormGroup {
        return this._form;
    }

    get accepted(): boolean {
        return this._accepted;
    }

    set accepted(value: boolean) {
        this._accepted = value;
    }

    get formValid(): boolean {
        const comments = this._form.value.comments;
        const commentsEmpty = comments == null || comments.length === 0;
        return this._form.valid && this._accepted != null && (this._accepted || !commentsEmpty);
    }

    constructor(private readonly _apollo: Apollo,
                private _route: ActivatedRoute,
                private _router: Router,
                private readonly _toastrService: ToastrService,
                private readonly _titleService: Title) {
    }

    ngOnInit() {
        const id = +this._route.snapshot.params.id;

        this._titleService.setTitle(`Requests | Bookings | Admin | VISA`);

        this.loading.set(true);
        this._apollo.query<any>({
            query: gql`
                query bookingRequest($id: Int!) {
                    bookingRequest(id: $id) {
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
                            activeUserRoles {
                                role {
                                    name
                                }
                            }
                            groups {
                                name
                            }
                        }
                        organisers {
                            id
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
                                memory
                                cpu
                                devices {
                                    devicePool {
                                        id
                                        name
                                    }
                                    unitCount
                                }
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
            variables: {
                id,
            },
        }).pipe(
            takeUntil(this._destroy$),
            map(({data}) => data),
        ).subscribe(({bookingRequest}) => {
            this.bookingRequest.set(bookingRequest);
            const flavours = this.bookingRequest().flavours.map(flavour => flavour.flavour);
            this._getFlavourAvailabilities(flavours);
            if (bookingRequest.state === 'ACCEPTED') {
                this._getTokens();
            }
        });
    }

    ngOnDestroy() {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    protected creationHistory() {
        return this.bookingRequest().history.find(history => history.state === 'CREATED');
    }

    protected acceptedHistory() {
        return this.bookingRequest().history.find(history => history.state === 'ACCEPTED');
    }

    protected refusedHistory() {
        return this.bookingRequest().history.find(history => history.state === 'REFUSED');
    }

    protected durationDays() {
        return (new Date(this.bookingRequest().endDate).getTime() - new Date(this.bookingRequest().startDate).getTime()) / (24 * 60 * 60 * 1000);
    }

    protected getCpuView(flavour: Flavour): string {
        return flavour.cpu + ' Core' + (flavour.cpu !== 1 ? 's' : '');
    }

    protected getRamView(flavour: Flavour): string {
        return (Math.round(flavour.memory / 1024 * 10) / 10) + 'GB';
    }

    protected isAcceptedValue(value: boolean): boolean {
        return this._accepted === value;
    }

    protected setAcceptedValue(value: boolean): void {
        this._accepted = value;
    }

    protected formatImageName(image?: Image): string {
        if (image) {
            return image.version ? `${image.name} (${image.version})` : image.name;
        }
        return null;
    }

    protected submit(): void {
        const comments = this._form.value.comments;
        const data = {
            accepted: this._accepted,
            comments,
        }

        this._apollo.mutate<any>({
            mutation: gql`
                    mutation bookingRequestResponse($id: Int!, $response: BookingRequestResponseInput!){
                        bookingRequestResponse(id:$id, response:$response) {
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
                                activeUserRoles {
                                    role {
                                        name
                                    }
                                }
                                groups {
                                    name
                                }
                            }
                            organisers {
                                id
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
                                    memory
                                    cpu
                                    devices {
                                        devicePool {
                                            id
                                            name
                                        }
                                        unitCount
                                    }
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
            variables: {id: this.bookingRequest().id, response: data},
        }).pipe(
            takeUntil(this._destroy$),
            map(({data}) => data),
        ).subscribe({
            next: ({bookingRequestResponse}) => {
                this._toastrService.success('Booking request has been successfully modified');
                this.bookingRequest.set(bookingRequestResponse);
                this._getTokens();
            },
            error: (error) => {
                this._toastrService.error(error);
            }
        })

    }

    private _getFlavourAvailabilities(flavours: Flavour[]): void {
        const ids = flavours.map(flavour => flavour.id);
        this._apollo.query<any>({
            query: gql`
                query flavourAvailabilitiesFutures($ids: [Int]) {
                    flavourAvailabilitiesFutures(flavourIds: $ids) {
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
                ids,
            },
        }).pipe(
            takeUntil(this._destroy$),
            map(({data}) => data),
            tap(() => this.loading.set(false))
        ).subscribe(({flavourAvailabilitiesFutures}) => {
            this.availabilities.set(flavourAvailabilitiesFutures);
        });

    }

    private _getTokens(): void {
        this._apollo.query<any>({
            query: gql`
                query bookingTokens($bookingRequestId: Int!) {
                    bookingTokens(bookingRequestId: $bookingRequestId) {
                        id
                        uid
                        flavour {
                            name
                        }
                        owner {
                            id
                            firstName
                            lastName
                            fullName
                            affiliation {
                                name
                            }
                        }
                        instance {
                            id
                            name
                            state
                            createdAt
                            plan {
                                image {
                                    name
                                }
                            }
                        }
                    }
                }
            `,
            variables: {
                bookingRequestId: this.bookingRequest().id,
            },
        }).pipe(
            takeUntil(this._destroy$),
            map(({data}) => data),
        ).subscribe(({bookingTokens}) => {
            this.tokens.set(bookingTokens);
        });

    }
}
