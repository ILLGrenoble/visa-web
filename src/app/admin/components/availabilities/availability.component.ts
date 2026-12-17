import {Component, Input, OnDestroy, OnInit, signal, ViewEncapsulation} from '@angular/core';
import {BookingRequest, Flavour, FlavourAvailabilitiesFuture} from '../../graphql';
import * as Highcharts from "highcharts";
import {AvailabilityChartData} from "./availability-chart-data";
import {Subject} from "rxjs";
import {filter} from "rxjs/operators";
import { CommonModule } from '@angular/common';
import { FlavourDevicePipe } from '../../common';
import { HighchartsChartComponent } from 'highcharts-angular';
import { ExtremesObject } from 'highcharts';

@Component({
    selector: 'visa-admin-availability',
    templateUrl: './availability.component.html',
    styleUrls: ['./availability.component.scss'],
    encapsulation: ViewEncapsulation.None,
    imports: [CommonModule, FlavourDevicePipe, HighchartsChartComponent],
})
export class AvailabilityComponent implements OnInit, OnDestroy {

    readonly chartData = signal<AvailabilityChartData>(null);

    private _availability: FlavourAvailabilitiesFuture;

    private _highcharts: typeof Highcharts = Highcharts;
    private _axisData$: Subject<{min: number, max: number}>;
    private _reset$: Subject<void>;
    private _bookings: BookingRequest[];
    private _showUncertaintyRegion: boolean = true;
    private _redrawCharts$: Subject<void>;
    private _extremes: ExtremesObject;

    private chart: Highcharts.Chart;

    chartCallback = (chart: Highcharts.Chart) => {
        this.chart = chart;
    };

    constructor() {
    }

    get availability(): FlavourAvailabilitiesFuture {
        return this._availability;
    }

    @Input()
    set availability(value: FlavourAvailabilitiesFuture) {
        this._availability = value;
        this.redraw();
    }

    @Input('axisData')
    set axisData$(value: Subject<{ min: number; max: number }>) {
        this._axisData$ = value;
        this.redraw();
    }

    @Input('reset')
    set reset$(value: Subject<void>) {
        this._reset$ = value;
    }

    @Input()
    set bookings(bookings: BookingRequest[]) {
        this._bookings = bookings;
        this.redraw();
    }

    @Input()
    set showUncertaintyRegion(value: boolean) {
        this._showUncertaintyRegion = value;
    }

    get flavour(): Flavour {
        return this._availability.flavour;
    }

    public ngOnInit(): void {
        this._highcharts.setOptions({
            time: {timezone: undefined},
        })
        this.chartData.set(new AvailabilityChartData(this._availability.flavour, this._availability.availabilities, this._axisData$, this._bookings, this._showUncertaintyRegion));
        this._redrawCharts$ = new Subject<void>();
        this._redrawCharts$.subscribe(() => {
            this.chartData.set(new AvailabilityChartData(this._availability.flavour, this._availability.availabilities, this._axisData$, this._bookings, this._showUncertaintyRegion));
        })


        if (this._axisData$) {
            this._axisData$.pipe(
                filter(value => !!value)
            ).subscribe(data => {
                if (this._extremes == null) {
                    this._extremes = this.chart.xAxis[0].getExtremes();
                }
                this.chart.xAxis[0].setExtremes(data.min, data.max, true, false);
            });
        }

        if (this._reset$) {
            this._reset$.subscribe(() => {
                this.chart.xAxis[0].setExtremes(this._extremes.min, this._extremes.max, true, false);
                this.chart.zoomOut();
            });
        }
    }

    public ngOnDestroy(): void {
        if (this._redrawCharts$) {
            this._redrawCharts$.unsubscribe();
        }
    }

    private redraw(): void {
        if (this._redrawCharts$) {
            this._redrawCharts$.next();
        }
    }

}
