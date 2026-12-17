import {Component, OnInit } from '@angular/core';
import {Title} from '@angular/platform-browser';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { ClarityIcons, clockIcon, ClrIcon, displayIcon, wrenchIcon } from '@clr/angular';
import { NotificationBadgeComponent } from '@shared';

@Component({
    selector: 'visa-compute-admin-header',
    styleUrls: ['./compute-header.component.scss'],
    templateUrl: './compute-header.component.html',
    imports: [ClrIcon, RouterLink, RouterLinkActive, NotificationBadgeComponent],
})
export class ComputeHeaderComponent implements OnInit {

    constructor(private router: Router, private titleService: Title) {
        ClarityIcons.addIcons(displayIcon, wrenchIcon, clockIcon)
    }

    public ngOnInit(): void {
        if (!this.titleService.getTitle().endsWith(`Compute | Admin | VISA`)) {
            this.titleService.setTitle(`Compute | Admin | VISA`);
        }
    }
}
