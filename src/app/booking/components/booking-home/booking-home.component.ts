import {Component, OnInit, signal } from '@angular/core';
import {BookingRequest, BookingService} from "@core";
import {Subject} from "rxjs";
import {takeUntil} from "rxjs/operators";
import {Title} from "@angular/platform-browser";
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ClrSpinnerModule } from '@clr/angular';
import { BookingListComponent } from '../booking-list';

@Component({
    selector: 'visa-booking-home',
    templateUrl: './booking-home.component.html',
    styleUrls: ['./booking-home.component.scss'],
    imports: [CommonModule, RouterLink, ClrSpinnerModule, BookingListComponent],
})
export class BookingHomeComponent implements OnInit {

    readonly loading = signal<boolean>(false);
    readonly ownerBookings = signal<BookingRequest[]>([]);
    readonly organiserBookings = signal<BookingRequest[]>([]);

    private _destroy$: Subject<boolean> = new Subject<boolean>();

    constructor(private _bookingService: BookingService,
                private _titleService: Title) {
    }

    ngOnInit() {
        this._titleService.setTitle(`Bookings | VISA`);
        this.loading.set(true);
        this._bookingService.getBookingRequests()
            .pipe(takeUntil(this._destroy$))
            .subscribe(accountBookingRequests => {
                this.loading.set(false);
                this.ownerBookings.set(accountBookingRequests.ownerBookingRequests);
                this.organiserBookings.set(accountBookingRequests.organiserBookingRequests);
            })
    }
}
