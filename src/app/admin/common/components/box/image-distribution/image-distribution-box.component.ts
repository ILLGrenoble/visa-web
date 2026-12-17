import { Component, Input, OnDestroy, OnInit, signal } from '@angular/core';
import {ToastrService} from '@openng/ngx-toastr';
import {Apollo} from 'apollo-angular';
import gql from 'graphql-tag';
import {Observable, Subject} from 'rxjs';
import {switchMap, takeUntil, tap} from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { HighchartsChartComponent } from 'highcharts-angular';

@Component({
    selector: 'visa-admin-image-distribution-box',
    templateUrl: './image-distribution-box.component.html',
    imports: [CommonModule, HighchartsChartComponent],
})
export class ImageDistributionBoxComponent implements OnInit, OnDestroy {

    private _refresh$: Subject<void>;
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    readonly loading = signal<boolean>(true);
    readonly options = signal(null);

    @Input('refresh')
    set refresh$(value: Subject<void>) {
        this._refresh$ = value;
    }

    constructor(private apollo: Apollo, private toastrService: ToastrService) {
    }

    public ngOnInit(): void {
        this.createDefaultOptions();
        this._refresh$
            .pipe(
                takeUntil(this._destroy$),
                tap(() => this.loading.set(true)),
                switchMap(() => this.fetch()),
            )
            .subscribe(({data, error}) => {
                if (error) {
                    this.toastrService.error(`There was an error fetching the image distribution statistics`);
                }
                const series = [{
                    type: 'pie',
                    name: 'Instances',
                    colorByPoint: true,
                    data: data.countInstancesByImages.map((image) => {
                        return {name: image.version ? `${image.name} (${image.version})` : image.name, y: image.total};
                    }),
                }];
                this.options.update(options => ({ ...options, series, }));
                this.loading.set(false);
            });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    private createDefaultOptions(): void {
        this.options.set({
            chart: {
                plotBackgroundColor: null,
                plotBorderWidth: null,
                plotShadow: false,
                type: 'pie',
            },
            title: {
                text: '',
            },
            tooltip: {
                pointFormat: '{point.name}: <b>{point.y} instances ({point.percentage:.1f}%)</b>',
            },
            plotOptions: {
                pie: {
                    allowPointSelect: true,
                    cursor: 'pointer',
                    dataLabels: {
                        enabled: true,
                        format: `<b>{point.name}</b>: {point.y} instances`,
                    },
                    showInLegend: true,
                },
            },
            credits: {
                enabled: false,
            },
        });
    }

    private fetch(): Observable<Apollo.QueryResult<any>> {
        return this.apollo.query<any>({
                query: gql`
                {
                    countInstancesByImages {
                        id
                        name
                        version
                        total
                    }
                }
                `,
            },
        );
    }

}
