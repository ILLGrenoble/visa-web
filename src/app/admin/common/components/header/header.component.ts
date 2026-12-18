import {Component, OnDestroy, OnInit, Output} from '@angular/core';
import {Title} from '@angular/platform-browser';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import {Subject, timer} from 'rxjs';
import {filter, takeUntil} from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import {
    calendarIcon,
    ClarityIcons, ClarityModule,
    cloudIcon,
    ClrIcon,
    cogIcon,
    cpuIcon,
    dashboardIcon,
    syncIcon,
    usersIcon,
} from '@clr/angular';
import { NotificationBadgeComponent } from '@shared';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'visa-admin-header',
    templateUrl: './header.component.html',
    imports: [CommonModule, FormsModule, ClrIcon, ClarityModule, RouterLink, RouterLinkActive, NotificationBadgeComponent],
})
export class HeaderComponent implements OnInit , OnDestroy{

    private static REFRESH_DASHBOARD_KEY = 'admin.header.refreshDashboard';

    @Output()
    private _refresh$: Subject<void> = new Subject<void>();

    private _autoRefresh = false;

    private _destroy$: Subject<boolean> = new Subject<boolean>();

    get autoRefresh(): boolean {
        return this._autoRefresh;
    }

    set autoRefresh(autoRefresh: boolean) {
        this._autoRefresh = autoRefresh;
        localStorage.setItem(HeaderComponent.REFRESH_DASHBOARD_KEY, autoRefresh ? 'true' : 'false');
    }

    @Output('refresh')
    get refresh$(): Subject<void> {
        return this._refresh$;
    }

    set refresh$(value: Subject<void>) {
        this._refresh$ = value;
    }

    constructor(private router: Router, private titleService: Title) {
        ClarityIcons.addIcons(dashboardIcon, cpuIcon, cloudIcon, calendarIcon, usersIcon, cogIcon, syncIcon);
    }

    public handleRefresh(): void {
        this.refresh$.next();
    }

    public isRouteActive(url: string): boolean {
        return this.router.url.split('?')[0] === url;
    }

    public routeStartsWith(url: string): boolean {
        const urlBase = this.router.url.split('?')[0];
        return urlBase.startsWith(url);
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public ngOnInit(): void {
        if (!this.titleService.getTitle().endsWith(`Admin | VISA`)) {
            this.titleService.setTitle(`Admin | VISA`);
        }
        this._autoRefresh = (localStorage.getItem(HeaderComponent.REFRESH_DASHBOARD_KEY) === 'true');

        timer(1, 30000)
            .pipe(
                takeUntil(this._destroy$),
                filter(() => this.autoRefresh),
            )
            .subscribe(() => this.refresh$.next());
    }
}
