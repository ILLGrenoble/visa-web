import {Component, ElementRef, OnDestroy, OnInit, signal, ViewChild, ViewEncapsulation} from '@angular/core';
import {ToastrService} from '@openng/ngx-toastr';
import {Apollo} from 'apollo-angular';
import {InstanceDesktopSession} from '../../graphql';
import gql from 'graphql-tag';
import {BehaviorSubject, fromEvent, Observable, Subject} from 'rxjs';
import {delay, switchMap, takeUntil, tap} from 'rxjs/operators';
import screenfull from 'screenfull';
import {Title} from '@angular/platform-browser';
import { ComputeHeaderComponent, HeaderComponent } from '../../common';
import {
    InstanceThumbnailComponent,
    StatsPanelComponent,
    TabsModule, TimeConversionPipe,
    TimeDurationPipe,
} from '@shared';
import {
    ClarityIcons,
    ClrDatagridModule,
    ClrIcon,
    ClrSpinnerModule,
    ClrTooltipModule,
    displayIcon,
    gridViewIcon,
    mouseIcon,
    resizeIcon,
    viewListIcon,
} from '@clr/angular';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'visa-admin-sessions',
    styleUrls: ['./sessions.component.scss'],
    templateUrl: './sessions.component.html',
    encapsulation: ViewEncapsulation.None,
    imports: [CommonModule, HeaderComponent, FormsModule, ClrDatagridModule, ClrIcon, ClrSpinnerModule, ClrTooltipModule, InstanceThumbnailComponent, RouterLink, DatePipe, TimeDurationPipe, ComputeHeaderComponent, TabsModule, StatsPanelComponent, TimeConversionPipe],
})
export class SessionsComponent implements OnInit, OnDestroy {

    private static SELECTED_TAB_KEY = 'admin.sessions.selectedTab';

    readonly sessions = signal<InstanceDesktopSession[]>([]);
    readonly loading = signal<boolean>(false);
    readonly isFullScreen = signal<boolean>(false);

    private _refreshEvent$: Subject<void> = new BehaviorSubject<void>(null);
    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _gridContainer: ElementRef;
    private _selectedTab: string;

    get refreshEvent$(): Subject<void> {
        return this._refreshEvent$;
    }

    set refreshEvent$(value: Subject<void>) {
        this._refreshEvent$ = value;
    }

    get selectedTab(): string {
        return this._selectedTab;
    }

    set selectedTab(value) {
        this._selectedTab = value;
        if (value != null) {
            localStorage.setItem(SessionsComponent.SELECTED_TAB_KEY, value);
        }
    }

    get gridContainer(): ElementRef {
        return this._gridContainer;
    }

    @ViewChild('gridContainer')
    set gridContainer(value: ElementRef) {
        this._gridContainer = value;
    }

    constructor(private apollo: Apollo,
                private toastrService: ToastrService,
                private titleService: Title) {
        ClarityIcons.addIcons(mouseIcon, displayIcon, gridViewIcon, viewListIcon, resizeIcon)
    }

    public handleRefresh(): void {
        this.refreshEvent$.next();
    }

    public ngOnInit(): void {
        this.titleService.setTitle(`Sessions | Compute | Admin | VISA`);

        this._selectedTab = localStorage.getItem(SessionsComponent.SELECTED_TAB_KEY);

        this.refreshEvent$
            .pipe(
                takeUntil(this._destroy$),
                tap(() => this.loading.set(true)),
                switchMap(() => this.fetch()),
            )
            .subscribe(({data, error}) => {
                if (error) {
                    this.toastrService.error(`There was an error loading the sessions`);
                }
                const sessions = data.sessions.data;

                sessions.forEach(session => {
                    session['clientNetworkData'] = this.clientNetworkData(session);
                    session['instanceNetworkData'] = this.instanceNetworkData(session);
                })
                this.sessions.set(sessions);
                this.loading.set(false);
            });

        fromEvent(screenfull, 'change').pipe(
               takeUntil(this._destroy$)
            ).subscribe(() => {
                this.isFullScreen.set(screenfull.isFullscreen)
        });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public isInteractiveSession(instanceDesktopSession: InstanceDesktopSession): boolean {
        const timeSinceLastInteractionAtS = (new Date().getTime() - new Date(instanceDesktopSession.lastInteractionAt).getTime()) / 1000;
        return timeSinceLastInteractionAtS < 300;
    }

    /**
     * Enter full screen mode and auto hide the toolbar
     */
    public enterFullScreen(): void {
        if (screenfull.isFullscreen) {
            return;
        }
        const containerElement = this._gridContainer.nativeElement;
        screenfull.request(containerElement);
    }

    public clientNetworkData(instanceDesktopSession: InstanceDesktopSession): number[] {
        return instanceDesktopSession.rttSamples.map(sample => sample.clientMeanRttMs);
    }

    public instanceNetworkData(instanceDesktopSession: InstanceDesktopSession): number[] {
        return instanceDesktopSession.rttSamples.map(sample => sample.instanceMeanRttMs);
    }

    private _roundTimes(times: number[]): number {
        return times.reduce((max: number, val: number) => (max == null || (val != null && val > max)) ? val : max, null);
    }

    private fetch(): Observable<Apollo.QueryResult<any>> {
        return this.apollo
            .query<any>({
                query: gql`
                query allSessions($pagination: Pagination!) {
                    sessions(pagination:$pagination) {
                       pageInfo {
                            currentPage
                            totalPages
                            count
                            offset
                            limit
                            hasNextPage
                            hasPrevPage
                        }
                        data {
                            id
                            instanceId
                            instance {
                                id
                                uid
                                name
                                plan {
                                    image {
                                        name
                                        version
                                    }
                                }
                            }
                            userId
                            user {
                                id
                                fullName
                                firstName
                                lastName
                                affiliation {
                                    name
                                }
                            }
                            connectionId
                            clientId
                            role
                            protocol
                            createdAt
                            lastSeenAt
                            lastInteractionAt
                            closedAt
                            duration
                            rttSamples {
                              id
                              clientMeanRttMs
                              instanceMeanRttMs
                            }
                        }

                    }
                }
            `,
                variables: {
                    pagination: {offset: 0},
                },
            });
    }

}
