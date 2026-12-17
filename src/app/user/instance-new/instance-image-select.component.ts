import {Component, Input, Output, signal } from '@angular/core';
import {CatalogueService, ImagePlans, Plan} from '@core';
import {BehaviorSubject} from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'visa-instance-image-select',
    templateUrl: './instance-image-select.component.html',
    styleUrls: ['./instance-image-select.component.scss'],
    imports: [CommonModule, FormsModule]
})
export class InstanceImageSelectComponent {

    @Output()
    public selected: BehaviorSubject<ImagePlans> = new BehaviorSubject<ImagePlans>(null);

    @Input()
    set plans(plans: Plan[]) {
        this.selected.next(null);
        this.updateImages(plans);
    }

    readonly imagePlansArray = signal<ImagePlans[]>([]);

    constructor(private _catalogueService: CatalogueService) {
    }

    private updateImages(plans: Plan[]): void {
        this.imagePlansArray.set(this._catalogueService.convertPlansToImagePlans(plans));

        // Get the preset plan/image
        const presetImagePlans = this.imagePlansArray().find(imagePlans => imagePlans.plans.find(plan => plan.preset));
        if (presetImagePlans) {
            this.selected.next(presetImagePlans);

        } else if (this.imagePlansArray().length === 1) {
            this.selected.next(this.imagePlansArray()[0]);
        }
    }

}
