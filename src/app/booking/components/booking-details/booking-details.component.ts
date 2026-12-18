import { Component, computed, model, OnInit, signal } from '@angular/core';
import {
    ApplicationState,
    BookingRequest,
    BookingService,
    BookingToken,
    Flavour,
    selectLoggedInUser, User
} from "@core";
import {forkJoin, Subject} from "rxjs";
import {filter, takeUntil} from "rxjs/operators";
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {ToastrService} from '@openng/ngx-toastr';
import {Title} from "@angular/platform-browser";
import {FormArray, FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators} from "@angular/forms";
import {Store} from "@ngrx/store";
import { CommonModule, DatePipe } from '@angular/common';
import { BookingTokenComponent } from './booking-token.component';
import { OwnerSearchComponent } from '@shared';
import {
    checkIcon,
    ClarityIcons, ClrFormsModule,
    ClrIcon,
    ClrModalModule,
    ClrSpinnerModule,
    errorStandardIcon,
} from '@clr/angular';

type BookingTokenContainer = {
    token: BookingToken;
    form: FormGroup;
};

type BookingFlavourTokensContainer = {
    flavour: Flavour;
    tokens: BookingTokenContainer[];
};

@Component({
    selector: 'visa-booking-details',
    templateUrl: './booking-details.component.html',
    styleUrls: ['./booking-details.component.scss'],
    imports: [CommonModule, FormsModule, ReactiveFormsModule, DatePipe, RouterLink, ClrModalModule, ClrSpinnerModule, ClrIcon, ClrFormsModule, BookingTokenComponent, OwnerSearchComponent],
})
export class BookingDetailsComponent implements OnInit {

    readonly loading = signal<boolean>(false);
    readonly error = signal<string>(null);
    readonly booking = signal<BookingRequest>(null);
    readonly isOwner = signal<boolean>(false);
    readonly flavourTokens = signal<BookingFlavourTokensContainer[]>(null);
    readonly showDeleteModal = signal<boolean>(false);
    readonly sendingDeleteRequest = signal<boolean>(false);
    readonly sendingDeleteOrganiserRequest = signal<boolean>(false);

    readonly showOrganisersSearch = model<boolean>(false);

    readonly organiserToDelete = signal<User>(null);
    readonly bookingActive = computed(() => {
        const now = Date.now();
        return now > this.booking().startTime.getTime() && now < this.booking().endTime.getTime();
    })

    private _organiserForm: FormGroup = new FormGroup({
        owner: new FormControl(null, Validators.required),
    });
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    private readonly _form: FormGroup;

    get organiserForm(): FormGroup {
        return this._organiserForm;
    }

    get tokensFormArray(): FormArray {
        return this._form.get('tokens') as FormArray;
    }

    get form(): FormGroup {
        return this._form;
    }

    constructor(private _route: ActivatedRoute,
                private _toastrService: ToastrService,
                private _router: Router,
                private _bookingService: BookingService,
                private _formBuilder: FormBuilder,
                private _store: Store<ApplicationState>,
                private _titleService: Title) {
        ClarityIcons.addIcons(checkIcon, errorStandardIcon);
        this._form = new FormGroup({
            tokens: this._formBuilder.array([]),
        });
    }

    ngOnInit() {
        this._titleService.setTitle(`Booking details | VISA`);
        const uid = this._route.snapshot.paramMap.get('uid');

        this.loading.set(true);

        forkJoin({
                booking: this._bookingService.getBookingRequest(uid),
                tokens: this._bookingService.getBookingTokensForBookingRequestUid(uid)
            }).pipe(takeUntil(this._destroy$))
            .subscribe({
                next: ({booking, tokens}) => {
                    this.loading.set(false);
                    this.booking.set(booking);
                    this._buildFlavourTokens(tokens);
                    this._titleService.setTitle(`Booking details (${booking.name}) | VISA`);
                    this._store.select(selectLoggedInUser).pipe(
                        filter(user => !!user)
                    ).subscribe((user) => {
                        this.isOwner.set(user.id == this.booking()?.owner.id);
                    })
                },
                error: (error) => {
                    this.loading.set(false);
                    if (error.status === 404) {
                        this.error.set('The requested reservation request does not exist');

                    } else {
                        this.error.set('Failed to obtain the reservation request');
                    }
                }
            })
    }

    protected getCpuView(flavour: Flavour): string {
        return flavour.cpu + ' Core' + (flavour.cpu !== 1 ? 's' : '');
    }

    protected getRamView(flavour: Flavour): string {
        return (Math.round(flavour.memory / 1024 * 10) / 10) + 'GB';
    }

    protected addOrganiser(): void {
        if (this._organiserForm.valid) {
            const organiser: User = this._organiserForm.value.owner;
            this._bookingService.addBookingRequestOrganiser(this.booking(), organiser).subscribe(booking => {
                this.booking.set(booking);
                this._organiserForm.reset({owner: null});
                this.showOrganisersSearch.set(false);
                this._toastrService.success(`${organiser.fullName} has been added as an organiser of the booking request`);
            })
        }
    }

    protected removeOrganiser(organiser: User): void {
        this.organiserToDelete.set(organiser);
    }

    protected confirmDeleteOrganiserRequest(): void {
        this.sendingDeleteOrganiserRequest.set(true);
        this._bookingService.removeBookingRequestOrganiser(this.booking(), this.organiserToDelete()).subscribe(booking => {
            this.booking.set(booking);
            this.sendingDeleteOrganiserRequest.set(false);
            this._toastrService.success(`${this.organiserToDelete().fullName} has been removed as organiser of the booking request`);
            this.organiserToDelete.set(null);
        });
    }

    protected closeDeleteOrganiserModal(): void {
        this.organiserToDelete.set(null);
    }

    protected modifyBookingRequest(): void {
        if (this.booking().state == 'CREATED' && !this.bookingActive()) {
            this._router.navigate(['bookings', this.booking().uid, 'edit']);
        }
    }

    protected deleteBookingRequest(): void {
        this.showDeleteModal.set(true);
    }

    protected confirmDeleteRequest(): void {
        this.sendingDeleteRequest.set(true);
        this._bookingService.deleteBookingRequest(this.booking().uid)
            .pipe(takeUntil(this._destroy$))
            .subscribe({
                next: () => {
                    this.sendingDeleteRequest.set(false);
                    this._toastrService.success('The instance reservation has been deleted');
                    this._router.navigate(['bookings'], {replaceUrl: true});
                },
            })
    }

    protected closeDeleteModal(): void {
        this.showDeleteModal.set(false);
    }

    protected submitTokens(): void {
        const tokensFormsArray = this._form.get('tokens') as FormArray;
        const changedTokenForms = tokensFormsArray.controls
            .filter(control => !control.pristine)
            .map(control => control.value);

        const tokenInputs = changedTokenForms.map(tokenForm => {
            const {id, owner, check} = tokenForm;
            return {id, ownerId: owner ? owner.id : null, checkId: check ? check.id : null}
        });

        this._bookingService.updateBookingRequestTokens(this.booking().uid, tokenInputs).subscribe({
            next: (tokens) => {
                this._toastrService.success('Tokens successfully updated');
                this._form.markAsPristine();
                this._buildFlavourTokens(tokens);
            },
            error: (error) => {
                this._bookingService.getBookingTokensForBookingRequestUid(this.booking().uid).subscribe(tokens => {
                    const checkFailTokens = tokenInputs.filter(tokenInput => tokens.find(token => token.id == tokenInput.id && token.owner?.id != tokenInput.checkId));
                    if (checkFailTokens.length > 0) {
                        this._toastrService.warning('Tokens could not be updated as they had already been changed');

                    } else {
                        this._toastrService.error('Tokens could not be updated');
                    }

                    this._form.markAsPristine();
                    this._buildFlavourTokens(tokens);
                })
            }
        });
    }

    private _buildFlavourTokens(allTokens: BookingToken[]): void {
        this.tokensFormArray.clear();

        const flavours = this.booking().flavours.map(flavour => flavour.flavour);
        this.flavourTokens.set(flavours.map(flavour => {
            const tokens = allTokens
                .filter(token => token.flavour.id === flavour.id)
                .map(token => {
                    const formGroup = this._addTokenFormGroup(token);
                    return {
                        token,
                        form: formGroup
                    }
                });

            return {flavour, tokens}
        }));
    }

    private _addTokenFormGroup(token: BookingToken): FormGroup {
        const tokenFormGroup = this._formBuilder.group({
            id: [token.id],
            owner: [token.owner],
            check: [token.owner],
        });

        if (token.instance != null) {
            tokenFormGroup.get('owner').disable();
        }

        tokenFormGroup.get('owner').valueChanges.subscribe((user) => {
            if (user == null && token.owner != null) {
                this._form.markAsDirty();
            } else if (user != null && token.owner == null) {
                this._form.markAsDirty();
            } else if (token.owner != null && user.id != token.owner.id) {
                this._form.markAsDirty();
            }
        });

        this.tokensFormArray.push(tokenFormGroup);
        return tokenFormGroup;
    }

}
