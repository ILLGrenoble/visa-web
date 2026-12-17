import {Component, OnInit } from '@angular/core';
import {Title} from '@angular/platform-browser';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { calendarIcon, ClarityIcons, ClrIcon, eventIcon, wrenchIcon } from '@clr/angular';
import { NotificationBadgeComponent } from '@shared';

@Component({
    selector: 'visa-booking-admin-header',
    styleUrls: ['./booking-header.component.scss'],
    templateUrl: './booking-header.component.html',
    imports: [ClrIcon, RouterLink, RouterLinkActive, NotificationBadgeComponent],
})
export class BookingHeaderComponent implements OnInit {

    constructor(private router: Router, private titleService: Title) {
        ClarityIcons.addIcons(eventIcon, calendarIcon, wrenchIcon)
    }

    public ngOnInit(): void {
        if (!this.titleService.getTitle().endsWith(`Bookings | Admin | VISA`)) {
            this.titleService.setTitle(`Bookings | Admin | VISA`);
        }
    }
}
