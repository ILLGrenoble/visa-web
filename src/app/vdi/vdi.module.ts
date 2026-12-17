import { NgModule } from '@angular/core';
import { CommonModule, UpperCasePipe } from '@angular/common';
import {
    ConnectingMessageComponent,
    DisconnectedMessageComponent,
    DisplayComponent,
    ErrorMessageComponent,
    MessageComponent,
    RemoteDesktopComponent,
    StatusBarItemComponent,
    ToolbarItemComponent,
    ToolbarSelectComponent,
    WaitingMessageComponent,
} from './components';

const declarations = [
    DisplayComponent,
    MessageComponent,
    RemoteDesktopComponent,
    StatusBarItemComponent,
    ToolbarItemComponent,
    ToolbarSelectComponent,
    ErrorMessageComponent,
    DisconnectedMessageComponent,
    ConnectingMessageComponent,
    WaitingMessageComponent,
    StatusBarItemComponent,
];

@NgModule({
    imports: [CommonModule, UpperCasePipe],
    declarations: [...declarations],
    exports: [...declarations],
})
export class VdiModule {
    constructor() {
    }
}
