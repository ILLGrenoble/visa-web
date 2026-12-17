import { Component, Inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import {Instance, User} from '@core';
import {filter} from "rxjs/operators";
import { CommonModule } from '@angular/common';

@Component({
    selector: 'visa-instance-members-connected-dialog',
    styleUrls: ['./members-connected.component.scss'],
    templateUrl: './members-connected.component.html',
    imports: [CommonModule, MatDialogModule],
})
export class MembersConnectedComponent {

    readonly users = signal([]);
    private _user: User;
    private _instance: Instance;

    private _eventEmitter: (type: string, data: any) => void;

    get instance(): Instance {
        return this._instance;
    }

    set instance(value: Instance) {
        this._instance = value;
    }
    get user(): User {
        return this._user;
    }

    set user(value: User) {
        this._user = value;
    }

    constructor(private dialogRef: MatDialogRef<MembersConnectedComponent>,
                @Inject(MAT_DIALOG_DATA) private data: any) {
        this._instance = data.instance;
        this._eventEmitter = data.eventEmitter;
        this._user = data.user;
        data.users$.subscribe((users) => {
            this.users.set(users);
        });

        this.dialogRef.keydownEvents().pipe(filter(event => event.key === 'Escape')).subscribe(() => this.dialogRef.close());
        this.dialogRef.backdropClick().subscribe(() => this.dialogRef.close());
    }

    public onNoClick(): void {
        this.dialogRef.close();
    }

    public canDelete(user: User): boolean {
        if (this._user == null) {
            return false;
        }
        if (this._instance.membership.role !== 'OWNER') {
            return false;
        }
        if (this._instance.membership.user.id === user.id) {
            return false;
        }
        return true;
    }

    public dropUser(event, user: User): void {
        event.preventDefault();

        this._eventEmitter('vdi:access_revoked', {userId: user.id});
    }

}
