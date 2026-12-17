import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import {Plan} from '../../graphql';
import gql from 'graphql-tag';
import {delay, map, startWith, switchMap, takeUntil, tap} from 'rxjs/operators';
import {Apollo} from 'apollo-angular';
import {Subject} from 'rxjs';
import {ToastrService} from '@openng/ngx-toastr';
import {Title} from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { CloudHeaderComponent, HeaderComponent } from '../../common';
import {
    ClarityIcons,
    ClrButtonModule,
    ClrDatagridModule,
    ClrModalModule,
    exclamationCircleIcon,
    refreshIcon,
} from '@clr/angular';
import { PlanEditComponent } from '../plan-edit';

@Component({
    selector: 'visa-admin-plans',
    templateUrl: './plans.component.html',
    imports: [CommonModule, ClrModalModule, ClrDatagridModule, ClrButtonModule, PlanEditComponent, HeaderComponent, CloudHeaderComponent],
})

export class PlansComponent implements OnInit, OnDestroy {

    readonly loading = signal<boolean>(false);

    private _plans: Plan[] = [];
    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _refresh$: Subject<void> = new Subject();
    private _multiCloudEnabled = false;

    private _modalData$ = new Subject<{ plan: Plan, clone: boolean }>();
    private _planToDelete: Plan;

    get modalData$(): Subject<{ plan: Plan; clone: boolean }> {
        return this._modalData$;
    }

    get showDeleteModal(): boolean {
        return this._planToDelete != null;
    }

    constructor(private readonly _apollo: Apollo,
                private readonly _toastrService: ToastrService,
                private readonly _titleService: Title) {
        ClarityIcons.addIcons(refreshIcon, exclamationCircleIcon);
    }

    get plans(): Plan[] {
        return this._plans;
    }

    public onRefresh(): void {
        this._refresh$.next();
    }

    get multiCloudEnabled(): boolean {
        return this._multiCloudEnabled;
    }

    public ngOnInit(): void {
        this._titleService.setTitle(`Plans | Cloud | Admin | VISA`);

        this._refresh$
            .pipe(
                startWith(0),
                takeUntil(this._destroy$),
                tap(() => this.loading.set(true)),
                delay(250),
                switchMap(() => this._apollo.query<any>({
                    query: gql`
                        query allPlans {
                            plans {
                                id
                                image {
                                    id
                                    name
                                    description
                                    version
                                    icon
                                    computeId
                                    visible
                                    cloudClient {
                                        id
                                        name
                                    }
                                }
                                flavour {
                                    id
                                    name
                                    memory
                                    cpu
                                    computeId
                                }
                                preset
                            }
                            cloudClients {
                                id
                            }
                        }
                    `
                })),
                map(({data}) => ({
                    plans: data.plans,
                    cloudClients: data.cloudClients,
                })),
                tap(() => this.loading.set(false))
            )
            .subscribe(({plans, cloudClients}) => {
                this._plans = plans;
                this._multiCloudEnabled = cloudClients.length > 1 || plans
                    .map((plan) => plan.image.cloudClient?.id || 0)
                    .filter((value, index, array) => array.indexOf(value) === index)
                    .length > 1;
            });

    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public onCreate(plan?: Plan): void {
        this.modalData$.next({plan: plan, clone: !!plan});
    }

    public onUpdate(plan: Plan): void {
        this.modalData$.next({plan: plan, clone: false});
    }

    public onDelete(plan: Plan): void {
        this._planToDelete = plan;
    }

    public onConfirmDelete(): void {
        if (this._planToDelete) {
            this._apollo.mutate({
                mutation: gql`
                        mutation DeletePlan($id: Int!){
                            deletePlan(id:$id) {
                                id
                            }
                        }
                    `,
                variables: {id: this._planToDelete.id},
            }).pipe(
                takeUntil(this._destroy$)
            ).subscribe({
                next: () => {
                    this._planToDelete = null;
                    this._toastrService.success('Successfully deleted plan');
                    this._refresh$.next();
                },
                error: (error) => {
                    this._toastrService.error(error);
                }
            });
        }
    }

    public onDeleteModalClosed(): void {
        this._planToDelete = null;
    }


    public onPlanSaved(): void {
        this._refresh$.next();
    }

}
