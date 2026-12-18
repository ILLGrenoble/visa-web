import {Component, ViewEncapsulation} from '@angular/core';

@Component({
    selector: 'visa-dropdown-menu-button',
    template: '<ng-content></ng-content>',
    encapsulation: ViewEncapsulation.None,
    standalone: false,
})
export class DropdownMenuButtonComponent {

}
