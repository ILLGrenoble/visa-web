import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TabComponent } from './tab.component';
import { TabActionsComponent } from './tab-actions.component';
import { TabContentComponent } from './tab-content.component';
import { TabTitleComponent } from './tab-title.component';
import { TabsComponent } from './tabs.component';
import { TabTitleIconComponent } from './tab-title-icon.component';

const declarations = [
    TabComponent,
    TabActionsComponent,
    TabContentComponent,
    TabTitleComponent,
    TabTitleIconComponent,
    TabsComponent,
];

@NgModule({
    imports: [CommonModule],
    declarations: [...declarations],
    exports: [...declarations],
})
export class TabsModule {
    constructor() {
    }
}
