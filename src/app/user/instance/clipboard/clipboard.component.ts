import {
    AfterViewInit,
    Component,
    Inject,
    OnDestroy,
    OnInit,
    ViewChild,
    ViewEncapsulation,
} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import {BehaviorSubject, ReplaySubject, Subject, timer} from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import {VirtualDesktopManager} from '@vdi';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CodeEditor } from '@acrodata/code-editor';
import { CdkDrag, CdkDragHandle } from '@angular/cdk/drag-drop';
import { CdkDragModule } from '@clr/angular';

@Component({
    selector: 'visa-instance-clipboard-dialog',
    templateUrl: './clipboard.component.html',
    styleUrls: ['./clipboard.component.scss'],
    encapsulation: ViewEncapsulation.None,
    imports: [MatDialogModule, FormsModule, ReactiveFormsModule, CodeEditor, CdkDragHandle, CdkDrag, CdkDragModule],
})
export class ClipboardComponent implements OnInit, OnDestroy, AfterViewInit {
    private _text = '';
    private _clipboardSubscription$: ReplaySubject<{ content: string; event: string }>;
    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _manager: VirtualDesktopManager;

    @ViewChild('codeEditor')
    private _codeEditorCmp: CodeEditor;


    get text(): string {
        return this._text;
    }

    set text(value: string) {
        this._text = value;
    }

    get manager(): VirtualDesktopManager {
        return this._manager;
    }

    set manager(value: VirtualDesktopManager) {
        this._manager = value;
    }

    constructor(
        private dialogRef: MatDialogRef<ClipboardComponent>,
        @Inject(MAT_DIALOG_DATA) private data: { manager: VirtualDesktopManager },
    ) {
        this._manager = data.manager;
        this._clipboardSubscription$ = this._manager.onRemoteClipboardData;
        this._clipboardSubscription$
            .pipe(takeUntil(this._destroy$))
            .subscribe((text) => (this._text = text.content));
    }

    private handleOnKeydown(event: KeyboardEvent): void {
        if (event.ctrlKey && event.key === 'Enter') {
            this.dialogRef.close(this._text);
        }
    }

    public onNoClick(): void {
        this.dialogRef.close();
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
        const inputField = this._codeEditorCmp.view.contentDOM;
        inputField.removeEventListener('keydown', this.handleOnKeydown.bind(this));
    }

    public ngOnInit(): void {
        this.dialogRef.backdropClick().subscribe(() => this.dialogRef.close());
    }

    public ngAfterViewInit(): void {
        const inputField = this._codeEditorCmp.view.contentDOM;
        inputField.addEventListener('keydown', this.handleOnKeydown.bind(this));
        this._codeEditorCmp.autoFocus = true;
    }
}
