import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DropdownMenuComponent } from './dropdown-menu.component';
import { DropdownMenuButtonComponent } from './dropdown-menu-button.component';
import { DropdownMenuItemComponent } from './dropdown-menu-item.component';

const declarations = [
    DropdownMenuComponent,
    DropdownMenuButtonComponent,
    DropdownMenuItemComponent,
];

@NgModule({
    imports: [CommonModule],
    declarations: [...declarations],
    exports: [...declarations],
})
export class DropdownMenuModule {
    constructor() {
    }
}
