import {Component, EventEmitter, Input, OnDestroy, OnInit, Output, signal } from '@angular/core';
import {
    FlavourAvailabilitiesFuture,
    Instance,
    InstanceExtensionRequest,
    InstanceExtensionResponseInput
} from '../../graphql';
import {AbstractControl, FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import moment from 'moment';
import {ApplicationState, selectLoggedInUser, User as CoreUser} from '../../../core';
import {filter, map, take, takeUntil} from 'rxjs/operators';
import gql from "graphql-tag";
import {Apollo} from "apollo-angular";
import {Subject} from "rxjs";
import {ToastrService} from '@openng/ngx-toastr';
import {Store} from "@ngrx/store";
import { CommonModule } from '@angular/common';
import { ClrDatepickerModule, ClrFormsModule, ClrModalModule } from '@clr/angular';
import { TimeDurationPipe } from '@shared';
import { RouterLink } from '@angular/router';
import { AvailabilityComponent } from '../availabilities';

@Component({
    selector: 'visa-admin-extension-request-handler',
    styleUrls: ['./extension-request-handler.component.scss'],
    templateUrl: './extension-request-handler.component.html',
    imports: [CommonModule, ReactiveFormsModule, ClrModalModule, TimeDurationPipe, ClrFormsModule, RouterLink, AvailabilityComponent, ClrDatepickerModule],
})
export class ExtensionRequestHandlerComponent implements OnInit, OnDestroy {

    private _user: CoreUser;

    readonly extensionRequest = signal<InstanceExtensionRequest>(null);
    readonly instance = signal<Instance>(null);
    readonly availability = signal<FlavourAvailabilitiesFuture>(null);

    private _form: FormGroup;
    private _accepted: boolean = null;
    private _terminationDate: Date;
    private _minDate: string;

    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _modalData$: Subject<{request: InstanceExtensionRequest}>;
    private _showHandlerModal = false;
    private _onHandled: EventEmitter<void> = new EventEmitter<void>();

    get showHandlerModal(): boolean {
        return this._showHandlerModal;
    }

    set showHandlerModal(value: boolean) {
        this._showHandlerModal = value;
    }

    @Input()
    set modalData$(value: Subject<{ request: InstanceExtensionRequest }>) {
        this._modalData$ = value;
    }

    @Output()
    get onHandled(): EventEmitter<void> {
        return this._onHandled;
    }

    get form(): FormGroup {
        return this._form;
    }

    get handlerCommentsRefused(): AbstractControl {
        return this._form.get('handlerCommentsRefused');
    }

    get handlerCommentsAccepted(): AbstractControl {
        return this._form.get('handlerCommentsAccepted');
    }

    get accepted(): boolean {
        return this._accepted;
    }

    set accepted(value: boolean) {
        this._accepted = value;
    }

    get minDate(): string {
        return this._minDate;
    }

    get terminationDate(): Date {
        return this._terminationDate;
    }

    set terminationDate(value: Date) {
        const hours = this._terminationDate.getHours();
        const minutes = this._terminationDate.getMinutes();
        this._terminationDate = value;
        value.setHours(hours);
        value.setMinutes(minutes);
    }

    constructor(private apollo: Apollo,
                private _store: Store<ApplicationState>,
                private readonly _toastrService: ToastrService) {

        this._store.select(selectLoggedInUser).pipe(filter(user => !!user), take(1)).subscribe((user: CoreUser) => {
            this._user = user;
        });
    }

    public ngOnInit(): void {
        this._modalData$.pipe(
            takeUntil(this._destroy$),
        ).subscribe(data => {
            const {request} = data;

            this.extensionRequest.set(request);
            this._accepted = null;
            this.instance.set(this.extensionRequest().instance);
            this._terminationDate = new Date(this.instance().terminationDate);
            this._minDate = `${this._terminationDate.getFullYear()}-${this._terminationDate.getMonth() + 1}-${this._terminationDate.getDate()}`;
            this._getFlavourAvailabilities(this.instance().plan.flavour.id);
            this.createForm();

            this._showHandlerModal = true;
        });
    }

    ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public isAcceptedValue(value: boolean): boolean {
        return this._accepted === value;
    }

    public setAcceptedValue(value: boolean): void {
        this._accepted = value;
    }

    private createForm(): void {
        this._form = new FormGroup({
            handlerCommentsRefused: new FormControl('', Validators.compose([Validators.maxLength(4000), Validators.required])),
            handlerCommentsAccepted: new FormControl('', Validators.maxLength(4000)),
        });
    }

    public formatImageName(image): string {
        return image.version ? `${image.name} (${image.version})` : image.name;
    }

    public isValid(): boolean {
        if (this._accepted === null) {
            return false;

        } else if (this._accepted === true) {
            return this._form.get('handlerCommentsAccepted').valid;

        } else {
            return this._form.get('handlerCommentsRefused').valid;
        }
    }

    public onCancel(): void {
        this._showHandlerModal = false;
    }

    public submit(): void {
        const {handlerCommentsRefused, handlerCommentsAccepted} = this._form.value;
        const dateString = moment(this._terminationDate).format('YYYY-MM-DD HH:mm');
        const response = {
            handlerId: this._user.id,
            handlerComments: this._accepted ? handlerCommentsAccepted : handlerCommentsRefused,
            accepted: this._accepted,
            terminationDate: dateString,
        } as InstanceExtensionResponseInput;
        this._handleRequest(response);
    }

    private _handleRequest(input: InstanceExtensionResponseInput): void {
        this.apollo.mutate<any>({
                mutation: gql`
                    mutation handleInstanceExtensionRequest($requestId: Int!, $response: InstanceExtensionResponseInput!){
                        handleInstanceExtensionRequest(requestId:$requestId, response:$response) {
                            id
                            comments
                            state
                        }
                    }
                `,
                variables: {requestId: this.extensionRequest().id, response: input},
            }).pipe(
                takeUntil(this._destroy$),
            ).subscribe({
                next: () => {
                    this._toastrService.success('Instance extension request has been handled successfully');
                    this._showHandlerModal = false;
                    this._onHandled.next();
                },
                error: (error) => {
                    this._toastrService.error(error);
                }
            });
    }

    private _getFlavourAvailabilities(flavourId: number): void {
        this.apollo.query<any>({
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
                flavourIds: [flavourId],
            },
        }).pipe(
            map(({data}) => data),
        ).subscribe(({flavourAvailabilitiesFutures}) => {
            this.availability.set(flavourAvailabilitiesFutures[0]);
        });

    }

}
