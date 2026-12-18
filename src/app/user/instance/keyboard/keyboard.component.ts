import {AfterViewInit, Component, ElementRef, Inject, Renderer2, ViewChild, ViewEncapsulation} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import {VirtualDesktopManager} from '@vdi';
import {de, en, fr} from './layouts';
import Guacamole from "guacamole-common-js";
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CdkDrag, CdkDragHandle } from '@angular/cdk/drag-drop';
import { CdkDragModule } from '@clr/angular';

@Component({
    selector: 'visa-instance-keyboard-dialog',
    templateUrl: './keyboard.component.html',
    styleUrls: ['./keyboard.component.scss'],
    encapsulation: ViewEncapsulation.None,
    imports: [MatDialogModule, CommonModule, FormsModule, CdkDragHandle, CdkDrag, CdkDragModule]
})
export class KeyboardComponent implements AfterViewInit {

    public manager: VirtualDesktopManager;

    public layouts = [
        {id: 'en', value: 'Qwerty', layout: en},
        {id: 'fr', value: 'Azerty', layout: fr},
        {id: 'de', value: 'Qwertz', layout: de},
    ];

    public selectedLayout = this.layouts[0];

    private keyboard: Guacamole.OnScreenKeyboard;

    @ViewChild('container')
    private container: ElementRef;

    constructor(private dialogRef: MatDialogRef<KeyboardComponent>,
                @Inject(MAT_DIALOG_DATA)
                private data: any,
                private el: ElementRef,
                private renderer: Renderer2) {
        this.manager = data.manager;
        const keyboardLayout = this.manager.getKeyboardLayout();
        if (keyboardLayout) {
            const layout = this.layouts.find(layout => keyboardLayout.startsWith(layout.id));
            if (layout) {
                this.selectedLayout = layout;
            }
        }
    }

    public onNoClick(): void {
        this.dialogRef.close();
    }

    public handleLayoutChange(): void {
        this.removeKeyboardDisplay();
        this.createKeyboardDisplay(this.selectedLayout.layout);
    }

    public ngAfterViewInit(): void {
        this.createKeyboardDisplay(this.selectedLayout.layout);
    }

    private createKeyboard(layoutId: string): Guacamole.OnScreenKeyboard {
        const layout = new Guacamole.OnScreenKeyboard.Layout(layoutId);
        return new Guacamole.OnScreenKeyboard(layout);
    }

    private bindKeyboardHandlers(): void {
        this.keyboard.onkeydown = this.handleKeyDown.bind(this);
        this.keyboard.onkeyup = this.handleKeyUp.bind(this);
    }

    private handleKeyDown(key: number): void {
        this.manager.getClient().sendKeyEvent(true, key);
    }

    private handleKeyUp(key: number): void {
        this.manager.getClient().sendKeyEvent(false, key);
    }

    private removeKeyboardDisplay(): void {
        const element = this.container.nativeElement;
        this.renderer.removeChild(element, this.keyboard.getElement());
    }

    private createKeyboardElement(): void {
        const element = this.container.nativeElement;
        this.renderer.appendChild(element, this.keyboard.getElement());
        this.keyboard.resize(element.offsetWidth);
    }

    private createKeyboardDisplay(layoutId): void {
        this.keyboard = this.createKeyboard(layoutId);
        this.createKeyboardElement();
        this.bindKeyboardHandlers();
    }

}
