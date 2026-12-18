import {Component, OnDestroy, OnInit, signal, ViewEncapsulation} from '@angular/core';
import {MatDialog} from '@angular/material/dialog';
import {Title} from '@angular/platform-browser';
import {ActivatedRoute, Router} from '@angular/router';
import {
    AccountService,
    AnalyticsService,
    ApplicationState,
    ConfigService, Configuration, EventsGateway, GatewayEventSubscriber,
    Instance,
    selectLoggedInUser,
    User
} from '@core';
import {
    ScaleMode,
    VirtualDesktopManager,
    GuacamoleVirtualDesktopManager,
    WebXVirtualDesktopManager,
    ClipboardService,
    ToolbarSelectOption,
    VdiModule,
} from '@vdi';
import {ToastrService} from '@openng/ngx-toastr';
import md5 from 'blueimp-md5';
import * as FileSaver from 'file-saver';
import {BehaviorSubject, combineLatest, interval, Observable, Subject, Subscription, throwError, timer, debounceTime} from 'rxjs';
import {catchError, filter, finalize, map, scan, share, startWith, takeUntil, timeInterval} from 'rxjs/operators';
import {AccessRequestComponent} from './access-request';
import {ClipboardComponent} from './clipboard';
import {KeyboardComponent} from './keyboard';
import {MembersConnectedComponent} from './members-connected';
import {SettingsComponent} from './settings';
import {Store} from '@ngrx/store';
import {UrlComponent} from './url';
import {FileManagerComponent} from "./file-manager";
import {environment} from 'environments/environment';
import {InstanceDisplayHelper} from "../instance-new";
import {
    ClarityIcons,
    clipboardIcon,
    ClrIcon,
    disconnectIcon,
    displayIcon,
    errorStandardIcon,
    folderIcon,
    infoStandardIcon,
    keyboardIcon,
    popOutIcon,
    printerIcon,
    resizeIcon,
    shrinkIcon,
    windowRestoreIcon,
} from '@clr/angular';
import { AsyncPipe, CommonModule } from '@angular/common';
import { TimeDurationPipe } from '@shared';
import { PrinterComponent } from './printer';
import { VdiStats } from './vdi-stats.model';

type ScreenResolutionOption = { width?: number; height?: number; auto?: boolean; }
type KeyboardLayoutOption = { layout: string; name: string; };

@Component({
    encapsulation: ViewEncapsulation.None,
    templateUrl: './instance.component.html',
    styleUrls: ['./instance.component.scss'],
    imports: [CommonModule, ClrIcon, AsyncPipe, TimeDurationPipe, PrinterComponent, VdiModule]
})
export class InstanceComponent implements OnInit, OnDestroy {
    private static SCREEN_AUTORESIZING_DISABLED = 'user.instance.desktop.autoResizingDisabled';

    private _helper: InstanceDisplayHelper = new InstanceDisplayHelper();

    private _manager: VirtualDesktopManager;
    public instance: Instance;
    private _publicAccessToken: string;

    readonly error = signal<string>(null);

    public user: User;

    public users$: BehaviorSubject<[]> = new BehaviorSubject<[]>([]);

    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _gatewayEventSubscriber: GatewayEventSubscriber;

    public screenSizeOptions: ToolbarSelectOption<ScreenResolutionOption>[];
    public keyboardLayoutOptions: ToolbarSelectOption<string>[];
    private _keyboardLayouts: KeyboardLayoutOption[];
    private _screenResizingEnabled: boolean;
    private _autoScreenResize: boolean;

    public ownerNotConnected = false;
    public accessPending = false;
    public accessRevoked = false;
    private unlockedRole: string = null;

    private thumbnailChecksum: string = null;

    private _thumbnailInterval$: Subscription;
    private _vdiStats$: BehaviorSubject<VdiStats> = new BehaviorSubject<VdiStats>(new VdiStats({}));
    private _clipboardService: ClipboardService = new ClipboardService();
    private _currentScreenSize: {width: number, height: number} = {width: 0, height: 0};

    // Manager subscriptions
    private _managerState$: Subscription;
    private _managerDataReceivedMessages$: Subscription;
    private _managerClipboard$: Subscription;
    private _managerOnScreenInfo$: Subscription;
    private _managerViewportResize$: Subscription
    private _managerRemoteDesktopResize$: Subscription
    private _managerRemoteDesktopKeyboardLayout$: Subscription
    private _managerIsFullScreen$: Subscription

    get vdiStats$(): BehaviorSubject<VdiStats> {
        return this._vdiStats$;
    }

    get isAutoResizing(): boolean {
        return this._managerViewportResize$ != null;
    }

    readonly manager = signal<VirtualDesktopManager>(null);
    readonly managerIsConnected = signal<boolean>(false);
    readonly managerIsFullScreen = signal<boolean>(false);

    constructor(private route: ActivatedRoute,
                private router: Router,
                private accountService: AccountService,
                private dialog: MatDialog,
                private titleService: Title,
                private toastr: ToastrService,
                private analyticsService: AnalyticsService,
                private store: Store<ApplicationState>,
                private configurationService: ConfigService,
                private eventsGateway: EventsGateway) {
        ClarityIcons.addIcons(errorStandardIcon, printerIcon, clipboardIcon, keyboardIcon, folderIcon, infoStandardIcon, shrinkIcon, resizeIcon, displayIcon, popOutIcon, windowRestoreIcon, disconnectIcon)
    }

    public ngOnInit(): void {
        const instanceId = this.route.snapshot.paramMap.get('id');
        const accessToken = this.route.snapshot.queryParamMap.get('access_token');

        this.accountService.getInstance(instanceId, accessToken).subscribe({
            next: (instance) => {
                this.setInstance(instance);
                this.bindEventGatewayListeners();
                // Check whether the user is a real member (membership id is not null) if not use the public access token (if provided)
                if (instance.membership?.id == null) {
                    this._publicAccessToken = accessToken;
                }
                this._currentScreenSize = {width: instance.screenWidth, height: instance.screenHeight};
                this.handleConnect();
            },
            error: (error) => {
                if (error.status === 404) {
                    this.error.set('The requested instance does not exist');

                } else {
                    this.error.set('Failed to connect to the instance');
                }
            }
        });
        this.store.select(selectLoggedInUser).subscribe((user: User) => this.user = user);

        this.configurationService.configuration$().pipe(
            takeUntil(this._destroy$),
        ).subscribe((configuration: Configuration) => {
            this._keyboardLayouts = configuration.desktop.keyboardLayouts.map(layout => ({name: layout.name.replace(' keyboard', ''), layout: layout.layout}));
            this._screenResizingEnabled = configuration.desktop.screenResizingEnabled;
            this._autoScreenResize = configuration.desktop.autoScreenResize;
        })
    }

    /**
     * Clean up handlers and disconnect from services
     */
    public ngOnDestroy(): void {
        this.closeAllDialogs();
        this.unbindEventGatewayListeners();
        this.unbindManagerHandlers();
        this.unbindWindowListeners();
        if (this._manager) {
            this._manager.disconnect();
            this.unsetManager();
        }

        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    /**
     * Open the keyboard dialog
     */
    public handleKeyboard(): void {
        if (this.dialog.getDialogById('keyboard-dialog') === undefined) {
            this.createKeyboardDialog();
        }
    }

    /**
     * Connect to the remote desktop
     */
    public handleConnect(): void {
        this.ownerNotConnected = false;
        this.error.set(null);
        this.accessPending = false;
        this.accessRevoked = false;

        // Start the desktop streaming
        this.createAuthenticationTicket(this._publicAccessToken).subscribe(token => {
            if (this.createManager(token)) {
                this.bindManagerHandlers();
                this._manager.connect();
            }
        });
    }

    /**
     * Create a screenshot
     */
    public handleScreenshot(): void {
        this.createScreenshot();
    }

    /**
     * Open the clipboard dialog
     */
    public handleClipboard(): void {
        this.createClipboardDialog();
    }

    /**
     * Open the settings dialog
     */
    public handleSettings(): void {
        this.createSettingsDialog();
    }

    /**
     * Open the members connected dialog
     */
    public handleMembersConnected(): void {
        this.createMembersConnectedDialog();
    }

    /**
     * Open the file manager dialog
     */
    public handleFileManager(): void {
        this.createFileManagerDialog();
    }

    /**
     * Enter into full screen mode
     */
    public toggleScaledMode(): void {
        if (this._manager.getScaleMode() === ScaleMode.Scaled) {
            // this._manager.setScaleMode(ScaleMode.Unscaled);
            this._manager.setScaleMode(ScaleMode.Optimal);
            // } else if (this._manager.getScaleMode() === ScaleMode.Unscaled) {
            //     this._manager.setScaleMode(ScaleMode.Optimal);
        } else if (this._manager.getScaleMode() === ScaleMode.Optimal) {
            this._manager.setScaleMode(ScaleMode.Scaled);
        }
    }

    public isDisplayScaled(): boolean {
        return this._manager.getScaleMode() === ScaleMode.Scaled;
    }

    public isDisplayUnscaled(): boolean {
        return this._manager.getScaleMode() === ScaleMode.Unscaled;
    }

    public isDisplayOptimal(): boolean {
        return this._manager.getScaleMode() === ScaleMode.Optimal;
    }

    public isFilesAvailable(): boolean {
        return this.instance?.membership.role === 'OWNER' && this._manager.isConnected() && this.instance?.hasProtocolWithName('VISA_FS');
    }

    public isPrinterAvailable(): boolean {
        return this.instance?.membership.role === 'OWNER' && this.instance?.hasProtocolWithName('VISA_PRINT');
    }

    public isScreenResizingAvailable(): boolean {
        return this.instance?.membership.role === 'OWNER' && this._manager?.isScreenResizingAvailable() && this._screenResizingEnabled;
    }

    public onScreenResizeSelected(value: ScreenResolutionOption): void {
        localStorage.setItem(InstanceComponent.SCREEN_AUTORESIZING_DISABLED, value.auto ? 'false' : 'true');
        if (value.auto && this._managerViewportResize$ == null) {
            this._manager.setScaleMode(ScaleMode.Scaled);

            const screenSize = this._manager.viewportSize$.getValue();
            if (screenSize) {
                this._manager.resizeScreen(screenSize);
            }

            this._managerViewportResize$ = this._manager.viewportSize$.pipe(
                filter(screenSize => !!screenSize),
                takeUntil(this._destroy$),
                debounceTime(400)
            ).subscribe((screenSize) => {
                if (this._manager != null && this._manager.isConnected()) {
                    this._manager.resizeScreen(screenSize);
                }
            });

        } else if (!value.auto && this._managerViewportResize$ != null) {
            this._managerViewportResize$.unsubscribe();
            this._managerViewportResize$ = null;
        }

        if (this._manager != null && !value.auto) {
            this._manager.resizeScreen({width: value.width, height: value.height});
        }
    }

    public isKeyboardChangingAvailable(): boolean {
        return this.instance?.membership.role === 'OWNER' && this._manager?.isKeyboardChangingAvailable()
    }

    public onKeyboardLayoutSelected(keyboardLayout: string): void {
        if (this._manager != null) {
            this._manager.setKeyboardLayout(keyboardLayout);
        }
    }

    /**
     * Enter into full screen mode
     */
    public handleEnterFullScreen(): void {
        this._manager.setFullScreen(true);
    }

    /**
     * Exit out of full screen mode
     */
    public handleExitFullScreen(): void {
        this._manager.setFullScreen(false);
    }

    /**
     * Generate a screenshot of the remote desktop and download to the client
     */
    private createScreenshot(): void {
        this._manager.createScreenshot('image/jpeg', 0.9).then((blob) => {
            if (blob) {
                FileSaver.saveAs(blob, `screenshot.jpg`);
            }
        });
    }

    private setManager(manager: VirtualDesktopManager): void {
        this._manager = manager;
        this.manager.set(manager);
    }

    private unsetManager(): void {
        this._manager = null;
        this.manager.set(null);
    }

    private setInstance(instance: Instance): void {
        const title = `${instance.name} (${instance.id}) | Instances | VISA`;
        this.titleService.setTitle(title);
        this.analyticsService.trackPageView(title);
        this.instance = instance;
    }

    /**
     * If the manager does not exist, create it.
     */
    private createManager(token: string): boolean {
        if (this._manager) {
            if (this._manager.isConnected()) {
                return false;
            } else {
                this.unbindManagerHandlers();
            }
        }

        // Open VDI tunnel for different protocols
        if (this.instance.vdiProtocol?.name === 'WEBX') {
            const tunnel = this.accountService.createWebXRemoteDesktopTunnel(token, this.eventsGateway.clientId);
            this.setManager(new WebXVirtualDesktopManager(tunnel));

        } else {
            const tunnel = this.accountService.createGuacamoleRemoteDesktopTunnel(token, this.eventsGateway.clientId);
            this.setManager(new GuacamoleVirtualDesktopManager(tunnel));
        }
        return true;
    }

    /**
     * Create an authentication ticket and then connect to the remote desktop
     * Bind the manager handlers
     */
    private createAuthenticationTicket(publicAccessToken?: string): Observable<string> {
        return this.accountService.createInstanceAuthenticationTicket(this.instance, publicAccessToken).pipe(
            takeUntil(this._destroy$),
            filter((ticket: string) => ticket !== null),
            catchError(error => {
                if (error.status === 401) {
                    this.error.set('Failed to connect: the instance owner has not connected');

                } else {
                    this.error.set('Failed to connect to the instance');
                }
                return throwError(error);
            })
        );
    }

    /**
     * Bind all manager handlers
     */
    private bindManagerHandlers(): void {
        this.handleTunnelInstructionMessages();
        this.handleState();
        this.handleThumbnailGeneration();
        this.handleClipboardData();
        this.bindWindowListeners();
        this.bindScreenResizeHandler();
        this.bindKeyboardLayoutHandler()
        this.bindIsScreenFullHandler()
    }

    /**
     * Unbind all of the manager handlers
     */
    private unbindManagerHandlers(): void {
        if (this._managerDataReceivedMessages$) {
            this._managerDataReceivedMessages$.unsubscribe();
            this._managerDataReceivedMessages$ = null;
        }
        if (this._managerState$) {
            this._managerState$.unsubscribe();
            this._managerState$ = null;
        }
        if (this._thumbnailInterval$) {
            this._thumbnailInterval$.unsubscribe();
            this._thumbnailInterval$ = null;
        }
        if (this._managerClipboard$) {
            this._managerClipboard$.unsubscribe();
            this._managerClipboard$ = null;
        }
        if (this._managerOnScreenInfo$) {
            this._managerOnScreenInfo$.unsubscribe();
            this._managerOnScreenInfo$ = null
        }
        if (this._managerViewportResize$) {
            this._managerViewportResize$.unsubscribe();
            this._managerViewportResize$ = null;
        }
        if (this._managerRemoteDesktopResize$) {
            this._managerRemoteDesktopResize$.unsubscribe();
            this._managerRemoteDesktopResize$ = null;
        }
        if (this._managerRemoteDesktopKeyboardLayout$) {
            this._managerRemoteDesktopKeyboardLayout$.unsubscribe();
            this._managerRemoteDesktopKeyboardLayout$ = null;
        }
        if (this._managerIsFullScreen$) {
            this._managerIsFullScreen$.unsubscribe();
            this._managerIsFullScreen$ = null;
        }
        this._clipboardService.stop();
    }
    /**
     * Handle the current state of the remote desktop connection
     * If the state is disconnected, unbind all of the manager handles and close any relevant open dialogs
     */
    private handleState(): void {
        this._managerState$ = this._manager.onStateChange.subscribe((state) => {
            this.managerIsConnected.set(state == VirtualDesktopManager.STATE.CONNECTED);
            if (state === VirtualDesktopManager.STATE.DISCONNECTED) {
                this.removeDialog('keyboard-dialog');
                this.removeDialog('clipboard-dialog');

                this.unbindManagerHandlers();

            } else if (state === VirtualDesktopManager.STATE.CONNECTED) {
                this.accessPending = false;
                this._clipboardService.start(this._manager);
            }
        });

        this._managerOnScreenInfo$ = this._manager.onScreenInfo.pipe(
            takeUntil(this._destroy$),
            filter(value => !!value),
        ).subscribe(({screenSize, keyboardLayout}) => {
            this.buildScreenSizeOptions(screenSize.width, screenSize.height);
            this.buildKeyboardLayoutOptions(keyboardLayout);
            this.startScreenAutoResizing();
            this._currentScreenSize = screenSize;
        })
    }

    private buildScreenSizeOptions(currentWidth: number, currentHeight: number): void {
        this.screenSizeOptions = this._helper.baseScreenResolutions.map(resolution => {
            return {label: `${resolution.width}x${resolution.height}`, value: {width: resolution.width, height: resolution.height}};
        });

        const currentScreenSizeOption = this.screenSizeOptions.find(screenSizeOption => {
            return screenSizeOption.value.width === currentWidth && screenSizeOption.value.height === currentHeight;
        });

        if (currentScreenSizeOption != null) {
            currentScreenSizeOption.selected = true;

        } else {
            this.screenSizeOptions.push({label: `${currentWidth}x${currentHeight}`, value: {width: currentWidth, height: currentHeight}, selected: true, hidden: true});
        }

        if (this.isScreenResizingAvailable()) {
            this.screenSizeOptions.unshift({label: 'Auto resize', value: {auto: true}})
        }
    }

    private startScreenAutoResizing(): void {
        const userDisabledAutoResizing = (localStorage.getItem(InstanceComponent.SCREEN_AUTORESIZING_DISABLED) === 'true');

        if (this.isScreenResizingAvailable() && this._autoScreenResize && !userDisabledAutoResizing) {
            const autoOption = this.screenSizeOptions.find(option => option.value.auto === true);
            if (autoOption) {
                this.screenSizeOptions.forEach(option => option.selected = false);
                autoOption.selected = true;
                this.onScreenResizeSelected(autoOption.value);
            }
        }
    }

    private buildKeyboardLayoutOptions(currentKeyboardLayout: string): void {
        const baseKeyboardLayouts = this._keyboardLayouts.map(keyboardLayoutOption => {
            return {label: keyboardLayoutOption.name, value: keyboardLayoutOption.layout, selected: keyboardLayoutOption.layout === currentKeyboardLayout, hidden: false}
        });


        if (this._keyboardLayouts.find(keyboardLayoutOption => keyboardLayoutOption.layout === currentKeyboardLayout)) {
            this.keyboardLayoutOptions = baseKeyboardLayouts;
        } else {
            this.keyboardLayoutOptions = [{label: currentKeyboardLayout, value: currentKeyboardLayout, selected: true, hidden: true}, ... baseKeyboardLayouts];
        }

        this.keyboardLayoutOptions.sort((a,b) => (a.label > b.label) ? 1 : ((b.label > a.label) ? -1 : 0))
    }

    private handleThumbnailGeneration() {
        if (!this._thumbnailInterval$ && this.instance.membership.isRole('OWNER', 'SUPPORT')) {
            // take a screenshot every minute
            this._thumbnailInterval$ = timer(10000, 60000).subscribe(() => {
                if (this._manager && this._manager.isConnected()) {
                    const {width, height} = this._currentScreenSize;
                    const thumbnailWidth = 320;
                    this._manager.createThumbnail(thumbnailWidth, (height / width) * thumbnailWidth)
                        .then((blob) => {
                            if (blob) {
                                this.createChecksumForThumbnail(blob).then((checksum) => {
                                    if (checksum !== this.thumbnailChecksum) {
                                        this.accountService.createThumbnailForInstance(this.instance, blob).subscribe({
                                            error: error => {
                                                console.log(`Failed to upload thumbnail for instance ${this.instance.uid}: ${error.message}`);
                                            }
                                        })
                                    }
                                });
                            }
                        });
                }
            });
        }
    }

    private handleWindowFocus(event: FocusEvent): void {
        if (event.target === window) {
        }
    }

    private bindWindowListeners(): void {
        window.addEventListener('focus', this.handleWindowFocus.bind(this));
    }

    private unbindWindowListeners(): void {
        window.removeEventListener('focus', this.handleWindowFocus.bind(this));
    }

    private handleClipboardData(): void {
        this.configurationService.configuration$()
            .pipe(takeUntil(this._destroy$))
            .subscribe((configuration) => {
                const isValidUri = (url) => {
                    const pattern = new RegExp('^((([a-z\\d]([a-z\\d-]*[a-z\\d])*)\\.)+[a-z]{2,})' + // domain name
                        '(\\:\\d+)?(\\/[-a-z\\d%_.~+]*)*' + // port and path
                        '(\\?[;&a-z\\d%_.~+=-]*)?' + // query string
                        '(\\#[-a-z\\d_]*)?$', 'i'); // fragment locator
                    return !!pattern.test(url);
                };

                const getHostForUri = (url: string) => {
                    const allowedHosts = configuration.desktop.allowedClipboardUrlHosts;
                    for (const host of allowedHosts) {
                        if (url.startsWith(host.host)) {
                            return host;
                        }
                    }
                    return null;
                };

                const getClipboardUrl = (data) => {
                    if (data.startsWith('visa://')) {
                        const url = data.substring(7);
                        if (isValidUri(url)) {
                            const host = getHostForUri(url);
                            if (host) {
                                return `${host.https ? 'https' : 'http'}://${url}`;
                            }
                        }
                    }
                    return null;
                };

                this._managerClipboard$ = this._manager.onRemoteClipboardData.pipe(
                    filter(data => data.event === 'received'),
                    map(data => data.content)
                ).subscribe(data => {
                    const url = getClipboardUrl(data);
                    if (url == null) {
                        // this.sendAsyncClipboard(data);
                    } else {
                        this.createUrlDialog(url);
                    }
                });
            });
    }

    private sendAsyncClipboard(): void {
        // const options = {name: 'clipboard-write', allowWithoutGesture: false};
        // // @ts-ignore
        // navigator.permissions.query(options).then(result => {
        //     if (result.state === 'granted' || result.state === 'prompt') {
        //         // @ts-ignore
        //         navigator.clipboard.writeText(data);
        //     }
        // });
    }

    private createUrlDialog(url: string): void {
        const dialog = this.dialog.open(UrlComponent, {
            height: 'auto',
            width: '600px',
            maxWidth: 'none',
            data: {
                url
            },
        });
        dialog.afterClosed()
            .pipe(
                finalize(() => this._manager.setFocused(true)),
                filter(confirm => confirm === true)
            )
            .subscribe(() => window.open(url));
    }

    /**
     * Update the connection stats when a new tunnel instruction is received from the remote desktop
     */
    private handleTunnelInstructionMessages(): void {
        let messages: {size: number, time: number}[] = [];

        this._managerDataReceivedMessages$ = combineLatest([
            this._manager.onDataReceived
                .pipe(
                    share(),
                    filter(data => data != null),
                    map(data => data.length),
                    scan((ms, total) => {
                        if (this._manager.isConnected()) {
                            messages.push({size: total, time: Date.now()});
                            return total + ms;
                        } else {
                            return 0;
                        }
                    }, 0),
                    startWith(0),
                ),
            interval(1000)
                .pipe(
                    share(),
                    timeInterval(),
                    map((x) => x.interval),
                    scan((ms, total) => {
                        if (this._manager.isConnected()) {
                            return total + ms;
                        }
                        return 0;
                    }, 0),
                    startWith(0),
                )])
            .subscribe(([dataReceived , timeElapsed]) => {
                const now = Date.now();
                messages = messages.filter(message => now - message.time <= 1000);
                const bytesPerSecond = messages.map(message => message.size).reduce((a, b) => a + b, 0);
                this._vdiStats$.next(new VdiStats({timeElapsed, totalDataReceived: dataReceived, dataReceivedRate: bytesPerSecond}));
            });
    }

    private bindScreenResizeHandler(): void {
        this._managerRemoteDesktopResize$ = this._manager.onScreenResized.pipe(
            takeUntil(this._destroy$),
            filter(data => !!data),
        ).subscribe(remoteDesktopResolution => {
            const viewportSize = this._manager.viewportSize$.getValue();
            if (remoteDesktopResolution.width != viewportSize.width || remoteDesktopResolution.height != viewportSize.height) {
                // Stop auto-resizing if resize event came from somewhere else
                if (this._managerViewportResize$ != null) {
                    this._managerViewportResize$.unsubscribe();
                    this._managerViewportResize$ = null;
                }

                // Rebuild screen resizing options
                this.buildScreenSizeOptions(remoteDesktopResolution.width, remoteDesktopResolution.height);
            }
            this._currentScreenSize = remoteDesktopResolution;
        });
    }

    private bindKeyboardLayoutHandler(): void {
        this._managerRemoteDesktopKeyboardLayout$ = this._manager.onKeyboardLayoutChanged.pipe(
            takeUntil(this._destroy$),
            filter(data => !!data),
        ).subscribe(keyboardLayout => {
            this.buildKeyboardLayoutOptions(keyboardLayout);
        });
    }

    private bindIsScreenFullHandler(): void {
        this._managerIsFullScreen$ = this._manager.onFullScreen.pipe(
            takeUntil(this._destroy$),
        ).subscribe(fullScreen => {
            this.managerIsFullScreen.set(fullScreen);
        });
    }

    private bindEventGatewayListeners(): void {
        this._gatewayEventSubscriber = this.eventsGateway.subscribe()
            .on('vdi:users_connected', ({users}) => {
                this.users$.next(users);
            })
            .on('vdi:user_connected', ({user}) => {
                this.toastr.success(`${user.fullName} has connected to the instance`);
            })
            .on('vdi:user_disconnected', (data) => {
                if (data) {
                    const {user} = data;
                    this.toastr.success(`${user.fullName} has disconnected from the instance`);
                }
            })
            .on('vdi:owner_away', () => {
                this.ownerNotConnected = true;
                this.accessPending = false;
            })
            .on('vdi:session_locked', () => {
                this.unlockedRole = this.instance.membership.role;
                if (this.instance.membership.role === 'USER') {
                    this.toastr.warning(`The instance owner, ${this.instance.owner.fullName}, is no longer connected. All connections are now read-only.`);
                    this.instance.membership.role = 'GUEST';

                } else {
                    this.toastr.warning(`The instance owner, ${this.instance.owner.fullName}, is no longer connected.`);
                }
            })
            .on('vdi:session_unlocked', () => {
                if (this.unlockedRole === 'USER') {
                    this.toastr.success(`The instance owner, ${this.instance.owner.fullName}, is now connected. You have full control of this instance.`);
                    this.instance.membership.role = this.unlockedRole;
                    this.unlockedRole = null;

                } else {
                    this.toastr.success(`The instance owner, ${this.instance.owner.fullName}, is now connected.`);
                }
            })
            .on('vdi:access_denied', () => {
                this.error.set('You have not been given access to this instance');
            })
            .on('vdi:access_pending', () => {
                this.accessPending = true;
            })
            .on('vdi:access_request', ({connectionId, user, requesterClientId}) => {
                const dialogId = 'access-request-dialog-' + requesterClientId;
                this.createAccessRequestDialog(dialogId, user.fullName, (response: string) => {
                    this.eventsGateway.emit('vdi:access_reply', {connectionId, requesterClientId, response});
                });
            })
            .on('vdi:access_reply', ({requesterClientId}) => {
                // Check for open access request dialog and close it
                const dialogId = 'access-request-dialog-' + requesterClientId;
                const dialog = this.dialog.getDialogById(dialogId);
                if (dialog) {
                    dialog.close();
                }
            })
            .on('vdi:access_cancel', ({userFullName, requesterClientId}) => {
                const dialogId = 'access-request-dialog-' + requesterClientId;
                const dialog = this.dialog.getDialogById(dialogId);
                if (dialog) {
                    dialog.close();
                    this.toastr.success(`${userFullName} has cancelled their request to access your instance`);
                }
            })
            .on('vdi:access_granted', (data) => {
                const grant = data === 'GUEST' ? 'read-only' : (data === 'USER' || data === 'SUPPORT') ? 'full' : '';
                this.instance.membership.role = data;
                this.toastr.success(`${this.instance.owner.fullName} has granted you ${grant} access to the instance`);

                this.accessPending = true;
            })
            .on('vdi:access_revoked', () => {
                this.accessRevoked = true;
            })
    }

    private unbindEventGatewayListeners(): void {
        if (this._gatewayEventSubscriber != null) {
            this.eventsGateway.unsubscribe(this._gatewayEventSubscriber);
            this._gatewayEventSubscriber = null;
        }
    }

    private createChecksumForThumbnail(blob: Blob): Promise<string> {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.readAsBinaryString(blob);
            reader.onloadend = () => {
                const hash = md5((reader.result as string)).toString();
                resolve(hash);
            };
        });
    }

    private handleSendRemoteClipboardData(text: string): void {
        if (text) {
            // this.toastr.success('Sent clipboard data to instance');
            this._manager.sendRemoteClipboardData(text);
        }
    }

    private removeDialog(id: string): void {
        const dialog = this.dialog.getDialogById(id);
        if (dialog) {
            dialog.close();
        }
        this._manager.setFocused(true);
    }


    private createMembersConnectedDialog(): void {
        this.dialog.open(MembersConnectedComponent, {
            height: 'auto',
            id: 'members-connected-dialog',
            width: '450px',
            maxWidth: 'none',
            data: {
                instance: this.instance,
                users$: this.users$,
                user: this.user,
                eventEmitter: (type: string, data?: any) => {
                    this.eventsGateway.emit(type, data);
                }
            },
        });
    }

    private createKeyboardDialog(): void {
        if (!this._manager.isConnected()) {
            return;
        }
        this.dialog.open(KeyboardComponent, {
            id: 'keyboard-dialog',
            height: 'auto',
            width: '750px',
            maxWidth: 'none',
            panelClass: 'mat-dialog-container-semi-transparent',
            data: {
                manager: this._manager,
            },
            hasBackdrop: false,
        });
    }

    private createClipboardDialog(): void {
        if (!this._manager.isConnected()) {
            return;
        }
        this._manager.setFocused(false);
        this.dialog.open(ClipboardComponent, {
                height: 'auto',
                id: 'clipboard-dialog',
                width: '850px',
                maxWidth: 'none',
                panelClass: 'mat-dialog-container-semi-transparent',
                hasBackdrop: true,
                data: {
                    manager: this._manager,
                },
            }).afterClosed()
                .pipe(
                    finalize(() => this._manager.setFocused(true)),
                    filter((text) => text != null),
                )
                .subscribe((text) => this.handleSendRemoteClipboardData(text.toString()));
    }

    private createSettingsDialog(): void {
        this.dialog.open(SettingsComponent, {
            id: 'settings-dialog',
            width: '450px',
            maxWidth: 'none',
            data: {
                vdiStats$: this._vdiStats$,
                manager: this._manager.isConnectionTestAvailable() ? this._manager : null,
                isAdmin: this._manager.isConnectionTestAvailable() ? this.user.admin : false,
            },
            hasBackdrop: false,
        });
    }

    private createAccessRequestDialog(dialogId: string, userFullName: string, callback: (response: string) => void): void {
        this.dialog.open(AccessRequestComponent, {
            id: dialogId,
            height: 'auto',
            maxWidth: 'none',
            data: {
                userFullName,
                callback,
            },
            hasBackdrop: true,
        });
    }

    private createFileManagerDialog(): void {
        this._manager?.setFocused(false);
        const dialog = this.dialog.open(FileManagerComponent, {
            id: 'file-manager-dialog',
            height: 'auto',
            width: '850px',
            maxWidth: 'none',
            hasBackdrop: true,
            data: {
                context: {
                    basePath: `${environment.paths.visafs}/${this.instance.id}`,
                    accessToken: this.instance.computeId,
                }
            },
        });
        dialog.afterClosed().subscribe(() => this._manager.setFocused(true));
    }

    private closeAllDialogs(): void {
        this.dialog.closeAll();
    }

}
