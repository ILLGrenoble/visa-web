import {
    Component, computed,
    ElementRef,
    Input,
    OnDestroy,
    OnInit,
    Output,
    signal,
    ViewChild,
    ViewEncapsulation,
} from '@angular/core';
import {
    AccountService,
    Configuration,
    Instance,
    User,
    ApplicationState,
    selectLoggedInUser,
    GatewayEventSubscriber,
    EventsGateway,
    InstanceStateChangedEvent,
    BookingToken,
} from '@core';
import {Observable, Subject, timer} from 'rxjs';
import {DetailsDialog, ExperimentsDialog, MembersDialog, RequestExtensionDialog} from '../dialogs';
import {MatDialog} from '@angular/material/dialog';
import {ToastrService} from '@openng/ngx-toastr';
import moment from 'moment';
import {Store} from '@ngrx/store';
import {filter,takeUntil} from 'rxjs/operators';
import { DropdownMenuModule, InstanceThumbnailComponent } from '@shared';
import { CommonModule, LowerCasePipe } from '@angular/common';
import {
    ClarityIcons,
    ClrIcon,
    ClrTooltipModule,
    cogIcon,
    displayIcon,
    exclamationCircleIcon,
    pencilIcon,
} from '@clr/angular';
import { RouterLink } from '@angular/router';

@Component({
    selector: 'visa-instance-list-card',
    templateUrl: './card.component.html',
    // tslint:disable-next-line:no-host-metadata-property
    host: {
        '(document:click)': 'onDocumentClick($event)',
    },
    styleUrls: ['./card.component.scss'],
    encapsulation: ViewEncapsulation.None,
    imports: [CommonModule, InstanceThumbnailComponent, LowerCasePipe, ClrIcon, ClrTooltipModule, RouterLink, DropdownMenuModule],
})
export class CardComponent implements OnInit, OnDestroy {

    private _user$: Observable<User>;
    private _user: User;

    private _instance: Instance;
    private _bookingToken: BookingToken;
    private _configuration: Configuration;
    private _gatewayEventSubscriber: GatewayEventSubscriber;
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    readonly instanceState = signal<string>(null);
    readonly instanceIpAddress = signal<string>(null);
    readonly instanceExpirationDate = signal<Date>(null);

    @ViewChild('dropdown')
    public dropdownElement: ElementRef;

    @Output()
    public doUpdateParent: Subject<void> = new Subject();

    @Input()
    set instance(value: Instance) {
        this.updateInstance(value);
    }

    get instance(): Instance {
        return this._instance;
    }

    get bookingToken(): BookingToken {
        return this._bookingToken;
    }

    @Input()
    set bookingToken(value: BookingToken) {
        this._bookingToken = value;
    }

    @Input()
    set configuration(value: Configuration) {
        this._configuration = value;
    }

    get user(): User {
        return this._user;
    }

    readonly extensionState = signal<string>(null);
    readonly isSettingsOpen = signal<boolean>(false);
    readonly expirationCountdown = signal<string>('');
    readonly canConnect = signal<boolean>(false);

    constructor(private ref: ElementRef,
                private toastr: ToastrService,
                private dialog: MatDialog,
                store: Store<ApplicationState>,
                private accountService: AccountService,
                private eventsGateway: EventsGateway) {
        this._user$ = store.select(selectLoggedInUser);
        ClarityIcons.addIcons(exclamationCircleIcon, pencilIcon, cogIcon, displayIcon)
    }

    public ngOnInit(): void {
        this._user$.pipe(filter((user) => user != null)).subscribe((user) => {
            this._user = user;
        });

        this.bindEventGatewayListeners();

        timer(0, 30000).pipe(
            takeUntil(this._destroy$),
        ).subscribe(() => {
            this.updateExpirationCountdown();
        });
    }

    public ngOnDestroy(): void {
        this.unbindEventGatewayListeners();
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public toggleSettings(): void {
        this.isSettingsOpen.set(!this.isSettingsOpen());
    }

    public onDocumentClick(event): void {
        if (!this.ref.nativeElement.contains(event.target)) {
            this.isSettingsOpen.set(false);
        }
    }

    public onDetailsClicked($event): void {
        $event.preventDefault();
        this.toggleSettings();
        const dialogRef = this.dialog.open(DetailsDialog, {
            width: '1000px',
            maxWidth: 'none',
            data: {instance: this.instance},
        });

        dialogRef.afterClosed().subscribe(({instance, reboot}) => {
            if (instance) {
                this.toastr.success('Successfully updated instance details');
                this.doUpdateParent.next();
            }
            if (reboot) {
                this.accountService.instanceReboot(this.instance).subscribe((instance) => {
                    this.updateInstance(instance);
                    this.toastr.success('Rebooting instance');
                });
            }
        });
    }

    public onMembersClicked(event): void {
        event.preventDefault();
        this.toggleSettings();
        const dialogRef = this.dialog.open(MembersDialog, {
            width: '1000px',
            maxWidth: 'none',
            data: {instance: this.instance},
        });

        dialogRef.afterClosed().subscribe((result) => {
            if (result == null) {
                return;
            }
            this.toastr.success('Successfully updated members');
        });
    }

    public onExperimentsClicked(event): void {
        event.preventDefault();
        this.toggleSettings();
        this.dialog.open(ExperimentsDialog, {
            width: 'max(1000px, 70%)',
            maxWidth: 'none',
            data: {experiments: this.instance.experiments},
        });
    }

    public canStartInstance(): boolean {
        return this.instance.state === 'STOPPED' && this.instance.membership.isRole('OWNER');
    }

    public canShutdownInstance(): boolean {
        return ['STARTING', 'PARTIALLY_ACTIVE', 'ACTIVE', 'ACTIVE_MIGRATING'].includes(this._instance.state) && this.instance.membership.isRole('OWNER');
    }

    public canRebootInstance(): boolean {
        return ['STARTING', 'PARTIALLY_ACTIVE', 'ACTIVE', 'ACTIVE_MIGRATING'].includes(this._instance.state) && this.instance.membership.isRole('OWNER');
    }

    public canAccessJupyter(): boolean {
        const hasJupyterProtocol = this.instance.hasProtocolWithName('JUPYTER');

        return (this.canConnect() &&  hasJupyterProtocol && this.instance.membership.isRole('OWNER'));
    }

    readonly canRequestExtension = computed(() => {
        if (!this.isOwner()) {
            return false;
        }
        const extensionPolicy = this._instance.plan.image.extensionRequestPolicy;
        if (extensionPolicy == 'UNAVAILABLE') {
            return false;
        }
        if (this.extensionState() == 'REFUSED') {
            return false;
        }
        return !this.willExpireFromInactivity();
    });

    readonly multiEnvAvailable = computed(() => {
        return this.canAccessJupyter();
    });

    private isOwner(): boolean {
        return this.instance.membership.isRole('OWNER');
    };

    public onRebootClicked(event): void {
        event.preventDefault();
        this.toggleSettings();

        this.accountService.instanceReboot(this.instance).subscribe((instance) => {
            this.updateInstance(instance);
            this.toastr.success('Rebooting instance');
        });
    }

    public onShutdownClicked(event): void {
        event.preventDefault();
        this.toggleSettings();

        this.accountService.instanceShutdown(this.instance).subscribe((instance) => {
            this.updateInstance(instance);
            this.toastr.success('Shutting down instance');
        });
    }

    public onDeleteClicked(event): void {
        event.preventDefault();
        if (this.isSettingsOpen()) {
            this.isSettingsOpen.set(false);
        }
        if (this.instance.membership.isRole('OWNER')) {
            const confirmation = window.confirm('Are you sure you want to delete this instance?');
            if (confirmation) {
                this.accountService.deleteInstance(this.instance).subscribe((instance) => {
                    this.updateInstance(instance);
                    this.toastr.success('Your instance is being deleted');
                });
            }
        }
    }

    public onStartClicked(event): void {
        event.preventDefault();
        this.toggleSettings();

        this.accountService.instanceStart(this.instance).subscribe((instance) => {
            this.updateInstance(instance);
            this.toastr.success('Your instance is starting');
        });

    }

    readonly getCpuView = computed(() => {
        if (this.instance && this.instance.plan.flavour) {
            return this.instance.plan.flavour.cpu + ' VCPU' + (this.instance.plan.flavour.cpu !== 1 ? 's' : '');
        }
        return null;
    });

    readonly getRamView = computed(() => {
        if (this.instance && this.instance.plan.flavour) {
            return (Math.round(this.instance.plan.flavour.memory / 1024 * 10) / 10) + ' GB RAM';
        }
        return null;
    });

    readonly willExpireWarning = computed<boolean>(() => {
        if (this.willExpireCritical()) {
            return false;
        }

        if (this.willExpireFromInactivity()) {
            // Show warning 24 hours if expiring due to inactivity
            return this.instance.willExpireInHours(24);

        } else {
            // Show warning 48 hours max in advance if expiring due to lifetime
            if (this._instance.terminationDate != null) {
                const instanceLifetimeHours = (this._instance.terminationDate.getTime() - this._instance.createdAt.getTime()) / (1000 * 60 * 60) ;
                const hoursBeforeWarning = Math.max(Math.min(48, Math.ceil(0.25 * instanceLifetimeHours)), 6); // 2 days => 12 hours
                return this.instance.willExpireInHours(hoursBeforeWarning);

            } else {
                return false;
            }
        }
    });

    readonly willExpireCritical = computed(() => {
        return this.instance.willExpireInHours(1);
    });

    readonly willExpireFromInactivity = computed(() => {
        if (this.instance.terminationDate == null) {
            return false;
        }
        const terminationDate = moment(this.instance.terminationDate).format('YYYY-MM-DD hh:mm');
        const expirationDate = moment(this.instance.expirationDate).format('YYYY-MM-DD hh:mm');
        return terminationDate !== expirationDate;
    });

    public requestExtension($event): void {
        $event.preventDefault();
        const dialogRef = this.dialog.open(RequestExtensionDialog, {
            width: '950px',
            maxWidth: 'none',
            data: {instance: this._instance, configuration: this._configuration},
        });

        dialogRef.afterClosed().subscribe((result) => {
            if (result == null) {
                return;
            }
            this.toastr.success('Successfully requested lifetime extension');
            this.extensionState.set('PENDING');
        });

    }

    private updateInstanceFromStateEvent(event: InstanceStateChangedEvent): void {
        if (this._instance == null || this._instance.plan == null) {
            return;
        }

        this._instance.name = event.name;
        this._instance.comments = event.comments;
        this._instance.state = event.state;
        this._instance.ipAddress = event.ipAddress
        this._instance.terminationDate = new Date(event.terminationDate);
        this._instance.expirationDate = new Date(event.expirationDate);
        this._instance.deleteRequested = event.deleteRequested;
        this._instance.unrestrictedAccess = event.unrestrictedMemberAccess;
        this._instance.activeProtocols = event.activeProtocols;
        this._instance.vdiProtocol = event.vdiProtocol ? event.vdiProtocol : this._instance.vdiProtocol;

        this.onStateChanged();
    }

    private updateInstance(instance: Instance): void {
        this._instance = instance;
        this.onStateChanged();
    }

    private onStateChanged() {
        if (['STOPPED', 'STOPPING', 'ACTIVE', 'PARTIALLY_ACTIVE', 'ACTIVE_MIGRATING'].includes(this._instance.state) && this._instance.deleteRequested) {
            this._instance.state = 'DELETING';
        }

        this.updateCanConnect();
        this.updateExpirationCountdown();

        if (this._instance.state === 'DELETED') {
            this.doUpdateParent.next(null);
        }

        if (this.willExpireWarning() && !this.willExpireFromInactivity()) {
            this.accountService.getInstanceLifetimeExtension(this._instance).subscribe((instanceLifetimeExtension) => {
                this.extensionState.set((instanceLifetimeExtension == null) ? null : instanceLifetimeExtension.state);
            });
        }

        this.instanceState.set(this._instance.state);
        this.instanceIpAddress.set(this._instance.ipAddress);
        this.instanceExpirationDate.set(this._instance.expirationDate);
    }

    private updateCanConnect(): void {
        if (this._instance != null && ['ACTIVE', 'PARTIALLY_ACTIVE', 'ACTIVE_MIGRATING'].includes(this._instance.state)) {
            if (this._instance.membership.role === 'OWNER') {
                this.canConnect.set(true);

            } else if (this._instance.canConnectWhileOwnerAway) {
                this.canConnect.set(true);

            } else {
                this.accountService.getConnectedUsersForInstance(this._instance).subscribe((sessionMembers) => {
                    this.canConnect.set(sessionMembers.length > 0);
                });
            }

        } else {
            this.canConnect.set(false);
        }
    }

    private updateExpirationCountdown(): void {
        if (this.instance.expirationDate instanceof Date) {
            const second = 1000;
            const minute = second * 60;
            const hour = minute * 60;

            const durationMs = (this.instance.expirationDate.getTime() - new Date().getTime());
            const hours = Math.floor(durationMs / hour);
            const minutes = Math.floor((durationMs % hour) / minute);

            if (durationMs > hour) {
                this.expirationCountdown.set(` in ${hours} hour${hours > 1 ? 's' : ''} and ${minutes} minute${minutes > 1 ? 's' : ''}`);

            } else if (durationMs > 0) {
                this.expirationCountdown.set(` in ${minutes} minute${minutes > 1 ? 's' : ''}`);

            } else {
                this.expirationCountdown.set('');
            }

        } else {
            this.expirationCountdown.set('');
        }
    }

    private bindEventGatewayListeners(): void {
        this._gatewayEventSubscriber = this.eventsGateway.subscribe()
            .on('user:instance_state_changed', (event: InstanceStateChangedEvent) => {
                if (event.instanceId === this._instance.id) {
                    this.updateInstanceFromStateEvent(event);
                }
            })
    }

    private unbindEventGatewayListeners(): void {
        if (this._gatewayEventSubscriber != null) {
            this.eventsGateway.unsubscribe(this._gatewayEventSubscriber);
            this._gatewayEventSubscriber = null;
        }
    }
}
