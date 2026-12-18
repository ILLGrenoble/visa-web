import {Component, Input, OnDestroy, OnInit, signal } from '@angular/core';
import {environment} from "environments/environment";
import {PrintJobAvailableEvent, PrintJobChunkEvent, VisaPrintService} from '@illgrenoble/visa-print-client';
import {VirtualDesktopManager} from "@vdi";
import {Instance} from "@core";
import { BehaviorSubject, Subject, Subscription } from 'rxjs';
import {MatDialog, MatDialogRef} from "@angular/material/dialog";
import {PrintRequestComponent} from "./print-request";
import {ToastrService} from "@openng/ngx-toastr";
import {PrintDialogFailComponent} from "./print-dialog-fail";
import { CommonModule, DecimalPipe, TitleCasePipe } from '@angular/common';
import { ClarityIcons, ClrIcon, printerIcon } from '@clr/angular';

@Component({
    selector: 'visa-printer',
    templateUrl: './printer.component.html',
    styleUrls: ['./printer.component.scss'],
    imports: [CommonModule, DecimalPipe, TitleCasePipe, ClrIcon]
})
export class PrinterComponent implements OnInit, OnDestroy {

    private _manager: VirtualDesktopManager;
    private _instance: Instance;

    private _printerConnectionId: string;
    private _printerEnabled: boolean = true;

    private _managerState$: Subscription;

    private _statusVisible = false;

    private _requestDialogs: MatDialogRef<PrintRequestComponent>[] = [];

    readonly state = signal<'UNAVAILABLE' | 'CONNECTING' | 'ENABLED' | 'DISABLED' | 'RECEIVING_DATA' | 'ERROR'>('UNAVAILABLE');

    get manager(): VirtualDesktopManager {
        return this._manager;
    }

    @Input()
    set manager(value: VirtualDesktopManager) {
        this._manager = value;
    }

    get instance(): Instance {
        return this._instance;
    }

    @Input()
    set instance(value: Instance) {
        this._instance = value;
    }

    get statusVisible(): boolean {
        return this._statusVisible;
    }

    readonly transferStates = signal<{ jobId: number; progress$: Subject<number> }[]>([]);

    constructor(private _printService: VisaPrintService,
                private _toastr: ToastrService,
                private _dialog: MatDialog) {
        ClarityIcons.addIcons(printerIcon)
    }

    public ngOnInit(): void {
        this.handleState();
    }

    public ngOnDestroy() {
        this.disconnectPrinter();
        if (this._managerState$) {
            this._managerState$.unsubscribe();
            this._managerState$ = null;
        }
    }

    private handleState(): void {
        this._managerState$ = this._manager.onStateChange.subscribe((state) => {
            if (state === 'DISCONNECTED') {
                this.disconnectPrinter();

            } else if (state === 'CONNECTED') {
                this.connectPrinter();
            }
        });
    }

    public connectPrinter(): void {
        if (this.instance.membership.role === 'OWNER') {
            this.state.set('CONNECTING');
            this._printService.connect({path: `${environment.paths.print}/${this.instance.id}`, token: this.instance.computeId}).subscribe(event => {
                // console.log(event.type);
                if (event.type === 'CONNECTING') {
                    this._printerConnectionId = event.connectionId;

                } else if (event.type === 'CONNECTED') {
                    if (this._printerEnabled) {
                        this._printService.enablePrinting(this._printerConnectionId);
                    }

                } else if (event.type === 'PRINT_ENABLED') {
                    this.state.set('ENABLED');

                } else if (event.type === 'PRINT_DISABLED') {
                    this.state.set('DISABLED');

                } else if (event.type === 'ERROR') {
                    this.state.set('ERROR');

                } else if (event.type === 'PRINT_JOB_CHUNK_RECEIVED') {
                    const data = event.data as PrintJobChunkEvent;
                    const transferState = this.transferStates().find(state => state.jobId === event.jobId);
                    transferState.progress$.next((100.0 * data.chunkId) / data.chunkCount);

                } else if (event.type === 'PRINT_JOB_TRANSFER_STARTED') {
                    this.state.set('RECEIVING_DATA');
                    if (!this._statusVisible) {
                        this._toastr.success(`Print job ${event.jobId} is being received`);
                    }
                    this.transferStates.set([...this.transferStates(), {jobId: event.jobId, progress$: new BehaviorSubject<number>(0.0)}]);

                } else if (event.type === 'PRINT_JOB_TRANSFER_TERMINATED') {
                    this.state.set('ENABLED');
                    this.transferStates.set(this.transferStates().filter(state => state.jobId !== event.jobId));

                } else if (event.type === 'PRINT_DIALOG_FAILED') {
                    const jobId = event.jobId;
                    const id = `${event.connectionId}-${jobId}`;

                    this._dialog.open(PrintDialogFailComponent, {
                        height: 'auto',
                        width: '640px',
                        maxWidth: 'none',
                        id,
                        data: {jobId: jobId}
                    });

                } else if (event.type === 'PRINT_JOB_HANDLED') {
                    const jobId = event.jobId;
                    const id = `${event.connectionId}-${jobId}`;
                    const dialog = this._requestDialogs.find(dialog => dialog.id === id);
                    if (dialog) {
                        dialog.close(false);
                    }

                    this._requestDialogs = this._requestDialogs.filter(dialog => dialog.id !== id);

                } else if (event.type === 'PRINT_JOB_AVAILABLE') {
                    this.state.set('ENABLED');

                    const printJob = event.data as PrintJobAvailableEvent;
                    const id = `${event.connectionId}-${printJob.jobId}`;
                    const dialog = this._dialog.open(PrintRequestComponent, {
                        height: 'auto',
                        width: '480px',
                        maxWidth: 'none',
                        id,
                        data: {jobId: printJob.jobId}
                    });
                    this._requestDialogs.push(dialog);

                    dialog.afterClosed().subscribe((accepted) => {
                        if (accepted) {
                            this._printService.openPrintable(event.connectionId, printJob.jobId);
                        }
                    });

                }
            });
        }
    }

    public disconnectPrinter(): void {
        if (this._printerConnectionId) {
            this._printService.disconnect(this._printerConnectionId);
            this._printerConnectionId = null;
        }
    }

    public toggleStatusVisible(): void {
        this._statusVisible = !this._statusVisible;
    }

    public isPrinterEnabled(): boolean {
        return this._printerEnabled;
    }

    public isPrinterConnected(): boolean {
        return this._printerConnectionId != null;
    }

}
