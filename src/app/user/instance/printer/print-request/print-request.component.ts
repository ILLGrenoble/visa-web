import {Component, Inject} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'visa-instance-print-request-dialog',
    templateUrl: './print-request.component.html',
    styleUrls: ['./print-request.component.scss'],
    imports: [CommonModule, MatDialogModule],
})
export class PrintRequestComponent {

    jobId: number;

    constructor(private dialogRef: MatDialogRef<PrintRequestComponent>,
                @Inject(MAT_DIALOG_DATA) private data: { jobId: number }) {
        this.jobId = data.jobId;
    }

    public onAccept(): void {
        this.dialogRef.close(true);
    }

    public onReject(): void {
        this.dialogRef.close(false);
    }
}
