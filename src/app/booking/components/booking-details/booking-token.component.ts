import {Component, Input, OnInit} from '@angular/core';
import {
    AccountService,
    ApplicationState,
    BookingToken,
    BookingTokenInstance,
    selectLoggedInUser,
    User
} from "@core";
import {FormGroup} from "@angular/forms";
import {Store} from "@ngrx/store";
import {Observable} from "rxjs";
import {filter} from "rxjs/operators";
import { CommonModule, DatePipe } from '@angular/common';
import { ClarityIcons, ClrIcon, ClrTooltipModule, displayIcon } from '@clr/angular';
import { OwnerSearchComponent } from '@shared';
import { RouterLink } from '@angular/router';

@Component({
    selector: 'visa-booking-token',
    templateUrl: './booking-token.component.html',
    styleUrls: ['./booking-token.component.scss'],
    imports: [CommonModule, DatePipe, RouterLink, ClrIcon, ClrTooltipModule, OwnerSearchComponent],
})
export class BookingTokenComponent implements OnInit {

    private _token: BookingToken;
    private _form: FormGroup;
    private _bookingActive: boolean;

    private _user$: Observable<User>;
    private _user: User;
    private _canConnect = false;


    get token(): BookingToken {
        return this._token;
    }

    @Input()
    set token(value: BookingToken) {
        this._token = value;
    }

    get form(): FormGroup {
        return this._form;
    }

    @Input()
    set form(value: FormGroup) {
        this._form = value;
    }

    get bookingActive(): boolean {
        return this._bookingActive;
    }

    @Input()
    set bookingActive(value: boolean) {
        this._bookingActive = value;
    }

    get instance(): BookingTokenInstance {
        return this._token.instance;
    }

    get canConnect(): boolean {
        return this._canConnect;
    }

    constructor(store: Store<ApplicationState>,
                private _accountService: AccountService) {
        ClarityIcons.addIcons(displayIcon);
        this._user$ = store.select(selectLoggedInUser);
    }


    public ngOnInit(): void {
        this._user$.pipe(filter((user) => user != null)).subscribe((user) => {
            this._user = user;
            this._updateCanConnect();
        });
    }

    protected assignToMe(): void {
        this._form.get('owner').patchValue(this._user);
        this._form.markAsDirty();
    }

    protected assignToMeDisabled(): boolean {
        if (this._token.instance != null) {
            return true;
        }
        const assignedUser: User = this._form.value.owner;
        return !(assignedUser == null || this._user.id != assignedUser.id);
    }

    private _updateCanConnect(): void {
        if (this._token.instance == null) {
            this._canConnect = false;
        }

        const instance = this._token.instance;

        if (instance != null && ['ACTIVE', 'PARTIALLY_ACTIVE', 'ACTIVE_MIGRATING'].includes(instance.state)) {
            if (instance.membership.role === 'OWNER') {
                this._canConnect = true;

            } else if (instance.canConnectWhileOwnerAway) {
                this._canConnect = true;

            } else {
                this._accountService.getConnectedUsersForInstance(instance).subscribe((sessionMembers) => {
                    this._canConnect = sessionMembers.length > 0;
                });
            }

        } else {
            this._canConnect = false;
        }
    }

}
