import {Component, Inject, ViewEncapsulation} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import {BehaviorSubject} from 'rxjs';
import {filter} from "rxjs/operators";
import {VirtualDesktopManager} from "@vdi";
import { AsyncPipe } from '@angular/common';
import { CdkDragModule, ClarityModule } from '@clr/angular';
import { StatsComponent } from '../stats';
import { CdkDrag, CdkDragHandle } from '@angular/cdk/drag-drop';
import { VdiStats } from '../vdi-stats.model';

@Component({
    selector: 'visa-instance-settings-dialog',
    styleUrls: ['./settings.component.scss'],
    templateUrl: './settings.component.html',
    encapsulation: ViewEncapsulation.None,
    imports: [MatDialogModule, AsyncPipe, ClarityModule, StatsComponent, CdkDragHandle, CdkDrag, CdkDragModule],
})
export class SettingsComponent {

    private _vdiStats$: BehaviorSubject<VdiStats> = new BehaviorSubject<VdiStats>(new VdiStats({}));
    private _manager: VirtualDesktopManager;
    private _isAdmin: boolean;


    get vdiStats$(): BehaviorSubject<VdiStats> {
        return this._vdiStats$;
    }

    get manager(): VirtualDesktopManager {
        return this._manager;
    }

    get isAdmin(): boolean {
        return this._isAdmin;
    }


    constructor(private dialogRef: MatDialogRef<SettingsComponent>,
                @Inject(MAT_DIALOG_DATA) private data: any) {
        this._vdiStats$ = data.vdiStats$;
        this._manager = data.manager;
        this._isAdmin = data.isAdmin;

        this.dialogRef.keydownEvents().pipe(filter(event => event.key === 'Escape')).subscribe(() => this.dialogRef.close());
    }


    public handleClose(): void {
        this.dialogRef.close();
    }

}
