import {Component, EventEmitter, Input, Output} from '@angular/core';
import {SystemNotification} from '@core';
import { CommonModule, NgClass } from '@angular/common';
import {
    ClarityIcons,
    ClrIcon,
    errorStandardIcon,
    infoStandardIcon,
    warningStandardIcon,
} from '@clr/angular';

@Component({
    selector: 'visa-system-notification',
    templateUrl: './system-notification.component.html',
    styleUrls: ['./system-notification.component.scss'],
    imports: [NgClass, CommonModule, ClrIcon],
})
export class SystemNotificationComponent {

    @Output()
    public dismissNotification: EventEmitter<SystemNotification> = new EventEmitter();

    @Input()
    public notification: SystemNotification;

    constructor() {
        ClarityIcons.addIcons(infoStandardIcon, warningStandardIcon, errorStandardIcon)
    }

    onDismiss(): void{
        this.dismissNotification.emit(this.notification);
    }


}
