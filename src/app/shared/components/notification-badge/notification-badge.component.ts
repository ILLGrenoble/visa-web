import { Component, input, Input, OnDestroy, OnInit, signal } from '@angular/core';
import {Subject} from 'rxjs';
import {filter, map, takeUntil} from 'rxjs/operators';
import {Store} from '@ngrx/store';
import {ApplicationState, ClientNotification, selectAdminNotifications} from '@core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'visa-notification-badge',
    styleUrls: ['./notification-badge.component.scss'],
    templateUrl: './notification-badge.component.html',
    imports: [CommonModule],
})
export class NotificationBadgeComponent implements OnInit , OnDestroy {

    private _destroy$: Subject<boolean> = new Subject<boolean>();

    @Input()
    public badgeTags: string[];

    readonly showCount = input<boolean>();
    readonly backgroundColor = input<string>();
    readonly count = signal<number>(null);
    readonly isActive = signal<boolean>(false);

    constructor(private store: Store<ApplicationState>) {
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public ngOnInit(): void {

        this.store.select(selectAdminNotifications)
            .pipe(
                takeUntil(this._destroy$),
                filter(clientNotifications => !!clientNotifications),
                map((clientNotifications: ClientNotification[]) =>
                    clientNotifications.filter((clientNotification: ClientNotification) => {
                        if (this.badgeTags == null || this.badgeTags.length === 0) {
                            return true;
                        } else {
                            return this.badgeTags.includes(clientNotification.tag);
                        }
                    }))
            ).subscribe((clientNotifications: ClientNotification[]) => {
            this.count.set(clientNotifications.reduce((previousSum, notification) => previousSum + notification.count, 0));
            this.isActive.set(this.count() > 0);
        });
    }
}
