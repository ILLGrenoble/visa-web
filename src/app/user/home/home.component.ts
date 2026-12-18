import { Component, computed, OnDestroy, OnInit, signal } from '@angular/core';
import {Title} from '@angular/platform-browser';
import {
    AccountService,
    ApplicationState,
    ConfigService,
    Experiment,
    Instance,
    selectLoggedInUser,
    User,
    Configuration,
    EventsGateway,
    GatewayEventSubscriber,
    NotificationService,
    SystemNotification,
    BookingService,
    BookingToken
} from '@core';
import {BehaviorSubject, forkJoin, Observable, Subject} from 'rxjs';
import {filter, take, takeUntil, tap} from 'rxjs/operators';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {Store} from '@ngrx/store';
import {MatDialog} from "@angular/material/dialog";
import {UserNotificationDialog} from "./dialogs";
import { ClarityIcons, ClrIcon, ClrSpinnerModule, infoCircleIcon, syncIcon } from '@clr/angular';
import { CommonModule } from '@angular/common';
import { NgSelectModule } from '@ng-select/ng-select';
import { InstanceFilterPipe, TabsModule } from '@shared';
import { InstanceTokenComponent } from './instance-token';
import { ListComponent } from '../instance-list';

@Component({
    styleUrls: ['./home.component.scss'],
    templateUrl: './home.component.html',
    imports: [ClrIcon, CommonModule, RouterLink, NgSelectModule, TabsModule, ClrSpinnerModule, InstanceTokenComponent, InstanceFilterPipe, ListComponent],
})
export class HomeComponent implements OnInit, OnDestroy {

    private _user$: Observable<User>;
    private _user: User;

    readonly instances = signal<Instance[]>([]);
    readonly allTokens = signal<BookingToken[]>([]);
    readonly freeTokens = signal<BookingToken[]>([]);
    readonly tokensRedeemable = computed(() => {
        const now = Date.now();

        return this.freeTokens().filter(token => {
            return now > token.bookingRequest.startTime.getTime() && now < token.bookingRequest.endTime.getTime();
        }).length > 0;
    });

    private _selectedExperiment: Experiment = null;
    private _refresh$: Subject<void> = new BehaviorSubject<void>(null);
    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _loading = false;
    private _experiments: Experiment[] = [];
    private _configuration: Configuration;
    private _gatewayEventSubscriber: GatewayEventSubscriber;

    get selectedExperiment(): Experiment {
        return this._selectedExperiment;
    }

    set selectedExperiment(value: Experiment) {
        this._selectedExperiment = value;
    }

    get experiments(): Experiment[] {
        return this._experiments;
    }

    set experiments(value: Experiment[]) {
        this._experiments = value;
    }

    get loading(): boolean {
        return this._loading;
    }

    set loading(value: boolean) {
        this._loading = value;
    }

    get isGuest(): boolean {
        return this._user != null && this._user.hasOnlyRole('GUEST');
    }

    get guestExpiryDate(): Date {
        if (this.isGuest) {
            return this._user.getUserRole('GUEST').expiresAt;
        }
        return null;
    }

    get configuration(): Configuration {
        return this._configuration;
    }

    get user(): User {
        return this._user;
    }

    get defaultTab(): string {
        if (this.freeTokens().length > 0 && this.instances().length === 0) {
            return 'tokens';
        }
        return 'instances';
    }

    constructor(private accountService: AccountService,
                private bookingService: BookingService,
                private titleService: Title,
                private route: ActivatedRoute,
                store: Store<ApplicationState>,
                private configService: ConfigService,
                private notificationService: NotificationService,
                private dialog: MatDialog,
                private eventsGateway: EventsGateway) {
        this._user$ = store.select(selectLoggedInUser);
        ClarityIcons.addIcons(infoCircleIcon, syncIcon)
    }

    get refresh$(): Subject<void> {
        return this._refresh$;
    }

    set refresh$(value: Subject<void>) {
        this._refresh$ = value;
    }

    public ngOnInit(): void {
        this.experiments = this.route.snapshot.data.instanceExperiments;
        this.titleService.setTitle(`Home | VISA`);
        this.refresh$.pipe(
            tap(() => this.loading = true),
            takeUntil(this._destroy$),
        ).subscribe(() => this.refresh());

        this._user$.pipe(filter((user) => user != null)).subscribe((user) => {
            this._user = user;
        });

        this.configService.configuration$()
            .pipe(takeUntil(this._destroy$))
            .subscribe((configuration) => {
                this._configuration = configuration;
            });

        forkJoin([
            this.notificationService.getAll(),
            this.notificationService.getAllAcknowledged()
        ]).pipe(take(1))
            .subscribe((response) => {
                const acknowledgedNotifications: number[] = response[1];
                const newNotifications = response[0].systemNotifications
                    .filter(notification => notification.type === 'MODAL')
                    .filter(notification => {
                        return !acknowledgedNotifications.includes(notification.id);
                    })
                    .reverse();

                    this.showNotificationDialog(newNotifications);
            });

        this.bindEventGatewayListeners();
    }

    private showNotificationDialog(notifications: SystemNotification[]): void {
        if (notifications.length > 0) {
            const oldestNotification = notifications[0];
            const dialogRef = this.dialog.open(UserNotificationDialog, {
                width: '700px',
                maxWidth: 'none',
                data: { notification: oldestNotification },
            });

            dialogRef.componentInstance.onAck$.subscribe(() => {
                notifications.shift();
                this.notificationService.acknowledgeNotification(oldestNotification.id).subscribe();
                this.showNotificationDialog(notifications);
            })
        }
    }

    public ngOnDestroy(): void {
        this.unbindEventGatewayListeners();
    }

    public refresh(): void {
        this.loading = true;
        forkJoin({
            instances: this.accountService.getInstances(),
            tokens: this.bookingService.getAssignedBookingTokens()
        }).subscribe(({instances, tokens}) => {
            this.mergeInstances(instances);
            this.experiments = [].concat(...instances.map(instance => instance.experiments))
                .filter((v, i, a) => {
                    return a.findIndex(t => (t.id === v.id)) === i;
                });
            this.allTokens.set(tokens);
            this.freeTokens.set(tokens.filter((token) => token.instance == null));
            this.loading = false;
        });
    }

    public handleExperimentFilter(experiment: Experiment): void {
        this.selectedExperiment = experiment;
        this.refresh$.next();
    }

    public handleUpdate(): void {
        this.refresh$.next();
    }

    private mergeInstances(instances: Instance[]) {
        const originalMap = new Map(this.instances().map(instance => [instance.id, instance]));
        this.instances.set(instances.map(newInstance => {
            return originalMap.get(newInstance.id) || newInstance;
        }));
    }

    private bindEventGatewayListeners(): void {
        this._gatewayEventSubscriber = this.eventsGateway.subscribe()
            .on('user:instances_changed', _ => {
                this.refresh();
            });
    }

    private unbindEventGatewayListeners(): void {
        if (this._gatewayEventSubscriber != null) {
            this.eventsGateway.unsubscribe(this._gatewayEventSubscriber);
            this._gatewayEventSubscriber = null;
        }
    }
}
