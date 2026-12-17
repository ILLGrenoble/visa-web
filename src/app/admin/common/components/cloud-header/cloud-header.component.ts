import {Component, OnDestroy, OnInit, signal } from '@angular/core';
import {Title} from '@angular/platform-browser';
import {Apollo} from "apollo-angular";
import gql from "graphql-tag";
import {map, takeUntil} from "rxjs/operators";
import {Subject} from "rxjs";
import { CommonModule } from '@angular/common';
import {
    ClarityIcons,
    ClrIcon,
    hostIcon,
    imageIcon,
    lockIcon,
    mapIcon,
    organizationIcon,
    rackServerIcon,
} from '@clr/angular';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
    selector: 'visa-cloud-admin-header',
    styleUrls: ['./cloud-header.component.scss'],
    templateUrl: './cloud-header.component.html',
    imports: [CommonModule, ClrIcon, RouterLink, RouterLinkActive],
})
export class CloudHeaderComponent implements OnInit, OnDestroy {
    private _destroy$: Subject<boolean> = new Subject<boolean>();
    readonly hypervisorsAvailable = signal<boolean>(false);

    constructor(private readonly apollo: Apollo,
                private titleService: Title) {
        ClarityIcons.addIcons(rackServerIcon, hostIcon, imageIcon, organizationIcon, mapIcon, lockIcon);
    }

    public ngOnInit(): void {
        if (!this.titleService.getTitle().endsWith(`Cloud | Admin | VISA`)) {
            this.titleService.setTitle(`Cloud | Admin | VISA`);
        }

        this.apollo.query<any>({
            query: gql`
                query {
                    hypervisorsAvailable
                }
            `,
            fetchPolicy: 'cache-first'
        }).pipe(
            map(({data}) => ({ hypervisorsAvailable: data.hypervisorsAvailable })),
            takeUntil(this._destroy$)
        ).subscribe(({hypervisorsAvailable}) => {
            this.hypervisorsAvailable.set(hypervisorsAvailable);
        });
    }

    ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }
}
