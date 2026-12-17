import {Component, Input} from '@angular/core';
import {Instance} from '../../graphql';
import { ClrDatagridModule } from '@clr/angular';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'visa-admin-instance-attributes',
    templateUrl: './instance-attributes.component.html',
    imports: [CommonModule, ClrDatagridModule],
})
export class InstanceAttributesComponent {

    private _instance: Instance;

    @Input()
    public get instance(): Instance {
        return this._instance;
    }

    public set instance(instance: Instance) {
        this._instance = instance;
    }
}
