import {
    AfterViewChecked,
    ChangeDetectorRef,
    Component,
    OnDestroy,
    OnInit,
    signal,
} from '@angular/core';
import {Title} from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
    AccountService,
    AnalyticsService,
    ApplicationState, BookingToken,
    CatalogueService, ConfigService, CustomFlavour,
    Experiment,
    HelperService,
    ImagePlans,
    Instance,
    Plan,
    Protocol,
    Quota,
    selectLoggedInUser,
    User,
} from '@core';
import {Store} from '@ngrx/store';
import { InstanceForm, LifetimeDurationPipe, QueryParameterBag } from '@shared';
import {BehaviorSubject, Observable, Subject} from 'rxjs';
import {filter, map, takeUntil} from 'rxjs/operators';
import {InstanceExperimentSelectComponent} from './instance-experiment-select.component';
import {MatDialog} from '@angular/material/dialog';
import {ToastrService} from '@openng/ngx-toastr';
import { AbstractControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import {InstanceDisplayHelper, ScreenArrangement, ScreenResolution} from "./instance-display-helper";
import { CommonModule } from '@angular/common';
import {
    ClarityIcons,
    ClarityModule,
    ClrIcon,
    displayIcon,
    exclamationTriangleIcon,
    keyboardIcon,
    syncIcon,
    windowCloseIcon,
} from '@clr/angular';
import { NgSelectModule } from '@ng-select/ng-select';
import { InstanceDisplaySelectComponent } from './instance-display-select.component';
import { InstanceFlavourSelectComponent } from './instance-flavour-select.component';
import { InstanceImageSelectComponent } from './instance-image-select.component';
import { toSignal } from '@angular/core/rxjs-interop';

type KeyboardLayout = { layout: string; name: string; selected: boolean };

@Component({
    selector: 'visa-instance-new',
    templateUrl: './instance-new.component.html',
    styleUrls: ['./instance-new.component.scss'],
    imports: [CommonModule, FormsModule, ClrIcon, LifetimeDurationPipe, ClarityModule, ReactiveFormsModule, NgSelectModule, InstanceDisplaySelectComponent, InstanceFlavourSelectComponent, InstanceImageSelectComponent, RouterLink]
})
export class InstanceNewComponent implements OnInit, OnDestroy, AfterViewChecked {
    private static readonly USER_INSTANCE_KEYBOARD_LAYOUT_KEY = 'user.instance.keyboard.layout';
    private static readonly USER_INSTANCE_EXPERIMENT_FREE = 'user.instance.experimentFree';

    private _user$: Observable<User>;
    private _user: User;
    private _bookingToken: BookingToken;

    private _destroy$: Subject<boolean> = new Subject<boolean>();

    private _experiments$: BehaviorSubject<Experiment[]> = new BehaviorSubject<Experiment[]>([]);
    private _selectedImagePlans: ImagePlans = null;
    private _selectedPlan: Plan = null;
    private _selectedLifetimeMinutes: number = null;
    private _instanceDisplayHelper: InstanceDisplayHelper = new InstanceDisplayHelper();
    private _selectedScreenResolution: ScreenResolution = null;
    private _selectedScreenArrangement: ScreenArrangement = null;

    private _keyboardLayouts: KeyboardLayout[] = [];
    private _selectedKeyboardLayout: KeyboardLayout = null;

    private _form: InstanceForm = new InstanceForm();

    private _canSubmit = true;
    private _experimentFree = false;
    private _quotas: Quota;
    private _totalExperiments: number;
    private _openDataIncluded: boolean;
    private _customiseInstance = false;
    private _contactEmail: string;

    private _errors: string[];

    readonly experiments = toSignal(this._experiments$, {initialValue: []});
    readonly plans = signal<Plan[]>([]);

    get user(): User {
        return this._user;
    }

    get instanceDisplayHelper(): InstanceDisplayHelper {
        return this._instanceDisplayHelper;
    }

    get form(): InstanceForm {
        return this._form;
    }

    set form(value: InstanceForm) {
        this._form = value;
    }

    get name(): AbstractControl {
        return this._form.get('name');
    }

    get comments(): AbstractControl {
        return this._form.get('comments');
    }

    get selectedImagePlans(): ImagePlans {
        return this._selectedImagePlans;
    }

    get selectedScreenResolution(): ScreenResolution {
        return this._selectedScreenResolution;
    }

    get selectedScreenArrangement(): ScreenArrangement {
        return this._selectedScreenArrangement;
    }

    get selectedKeyboardLayout(): KeyboardLayout {
        return this._selectedKeyboardLayout;
    }

    set selectedKeyboardLayout(value: KeyboardLayout) {
        this._selectedKeyboardLayout = value;
    }


    get keyboardLayouts(): KeyboardLayout[] {
        return this._keyboardLayouts;
    }

    get stage(): number {
        if (this._bookingToken == null && this._experiments$.getValue().length === 0 && this._experimentFree === false) {
            return 0;
        } else if (this._selectedPlan == null) {
            return 1;
        } else {
            return 2;
        }
    }

    get canBeExperimentFree(): boolean {
        return this._user != null && this._user.hasAnyRole(['ADMIN', 'STAFF', 'GUEST']);
    }

    get experimentFree(): boolean {
        return this._experimentFree;
    }

    set experimentFree(value: boolean) {
        localStorage.setItem(InstanceNewComponent.USER_INSTANCE_EXPERIMENT_FREE, `${value}`);
        this._experimentFree = value;
        this._selectedPlan = null;
        if (value) {
            this._experiments$.next([]);
        }
    }

    get customiseInstance(): boolean {
        return this._customiseInstance;
    }

    set customiseInstance(value: boolean) {
        this._customiseInstance = value;
    }

    get canSkipCustomisation(): boolean {
        return this.plans().find(plan => plan.preset) != null;
    }

    get quotas(): Quota {
        return this._quotas;
    }

    set quotas(value: Quota) {
        this._quotas = value;
    }

    get bookingToken(): BookingToken {
        return this._bookingToken;
    }

    get selectedPlan(): Plan {
        return this._selectedPlan;
    }

    get errors(): string[] {
        return this._errors;
    }

    get hasExperiments(): boolean {
        return this._totalExperiments > 0 || this._openDataIncluded;
    }

    get contactEmail(): string {
        return this._contactEmail;
    }

    constructor(private _accountService: AccountService,
                private _router: Router,
                private _helperService: HelperService,
                private _catalogueService: CatalogueService,
                private toastr: ToastrService,
                private route: ActivatedRoute,
                private analyticsService: AnalyticsService,
                private titleService: Title,
                private store: Store<ApplicationState>,
                private cdr: ChangeDetectorRef,
                private configurationService: ConfigService,
                private dialog: MatDialog) {
        this._user$ = store.select(selectLoggedInUser);
        ClarityIcons.addIcons(exclamationTriangleIcon, windowCloseIcon, displayIcon, keyboardIcon, syncIcon);
    }

    public ngOnInit(): void {
        const title = `New instance | VISA`;
        this.titleService.setTitle(title);
        this.analyticsService.trackPageView(title);
        const {quotas, totalExperiments, bookingToken} = this.route.snapshot.data;
        this.quotas = quotas;
        this._totalExperiments = totalExperiments;
        this._bookingToken = bookingToken;
        this._user$.pipe(filter((user) => user != null)).subscribe((user) => {
            this._user = user;
        });

        this.configurationService.configuration$()
            .pipe(takeUntil(this._destroy$))
            .subscribe((config) => {
                this._openDataIncluded = config.experiments.openDataIncluded;
                this._contactEmail = config.contactEmail;

                this._keyboardLayouts = config.desktop.keyboardLayouts.map(layout => ({name: layout.name.replace(' keyboard', ''), layout: layout.layout, selected: layout.selected}));
                const localKeyboardLayout = localStorage.getItem(InstanceNewComponent.USER_INSTANCE_KEYBOARD_LAYOUT_KEY);
                if (localKeyboardLayout != null) {
                    const keyboardLayout = this._keyboardLayouts.find(layout => layout.layout === localKeyboardLayout);
                    if (keyboardLayout) {
                        this.setKeyboardLayout(keyboardLayout);
                    }
                } else {
                    this.setKeyboardLayout(this._keyboardLayouts.find(layout => layout.selected));
                }

                this.route.queryParams.pipe(
                    map((params) => new QueryParameterBag(params)),
                ).subscribe((params: QueryParameterBag) => {
                    const proposals = params.getList('proposals', null);
                    const dois = params.getList('dois', null);
                    if (proposals || dois) {
                        const filters = {
                            ...(proposals && { proposals }),
                            ...(dois && { dois }),
                            includeOpenData: config.experiments.openDataIncluded,
                        };
                        this._accountService.getExperiments(100, 1, filters)
                            .subscribe((data) => {
                                this._experiments$.next(data.items);
                                this._errors = data.errors;
                            });
                    }
                });

                // If user has no experiments and is allowed to create instances without experiments, then skip the experiment stage
                if (this._totalExperiments === 0 && this.canBeExperimentFree && !config.experiments.openDataIncluded) {
                    this.experimentFree = true;
                } else if (this.canBeExperimentFree) {
                    const experimentFreeText = localStorage.getItem(InstanceNewComponent.USER_INSTANCE_EXPERIMENT_FREE);
                    this.experimentFree = experimentFreeText === 'true';
                }
            });

        if (this._bookingToken == null) {
            this._experiments$.pipe(takeUntil(this._destroy$))
                .subscribe(experiments => {
                const experimentIds = experiments.map((experiment) => experiment.id);
                this._catalogueService.getPlansForExperiments(experimentIds).subscribe((plans) => {
                    this.plans.set(plans);
                });
            });

        } else {
            this._catalogueService.getPlansForFlavour(this._bookingToken.flavour.id).subscribe((plans) => {
                if (plans.length == 1) {
                    plans[0].preset = true;
                }
                this.plans.set(plans);
            });
        }

        this.handleGenerateRandomName();
        this._selectedScreenArrangement = this._instanceDisplayHelper.defaultArrangement;
        this.setScreenResolution(this._instanceDisplayHelper.defaultScreenResolution);
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public ngAfterViewChecked(): void {
        this.cdr.detectChanges();
    }

    public addExperiment(newExperiment: Experiment): void {
        let experiments = this._experiments$.getValue();
        if (experiments.find((experiment) => experiment.id === newExperiment.id) == null) {
            // Concat rather than push to force an update of the image select component
            experiments = experiments.concat(newExperiment);
            this._experiments$.next(experiments);
        }
    }

    public handleGenerateRandomName(): void {
        this._helperService.getRandomInstanceName().subscribe((randomName) => {
            this.form.get('name').setValue(randomName);
        });
    }

    public removeExperiment(experiment: Experiment): void {
        let experiments = this._experiments$.getValue();

        experiments = experiments.filter((experiment2) => experiment.id !== experiment2.id);
        this._experiments$.next(experiments);
    }

    public setSelectedImagePlans(value: ImagePlans): void {
        this._selectedImagePlans = value;
    }

    public setSelectedCustomFlavour(value: CustomFlavour): void {
        this._selectedPlan = value?.plan;
        this._selectedLifetimeMinutes = value ? value.lifetimeValue * value.lifetimeMinutesMultiplier : null;
    }

    public isValidData(): boolean {
        return this._selectedPlan != null &&
            (this._experiments$.getValue().length > 0 || this._experimentFree || this._bookingToken != null) &&
            this.form.valid;
    }

    public canSubmit(): boolean {
        return this.isValidData() && this._canSubmit;
    }

    public createInstance(): void {

        if (this.isValidData()) {
            const {name, comments, screenResolution, keyboardLayout, vdiProtocol} = this.form.value;

            const instance: Instance = new Instance();
            instance.name = name;
            instance.comments = comments;
            instance.screenWidth = screenResolution.width;
            instance.screenHeight = screenResolution.height;
            instance.keyboardLayout = keyboardLayout;
            instance.plan = this._selectedPlan;
            instance.lifetimeMinutes = this._selectedLifetimeMinutes;
            instance.vdiProtocol = vdiProtocol;
            this._experiments$.getValue().forEach((experiment) => instance.addExperiment(experiment));

            this._canSubmit = false;

            this._accountService.createInstance(instance, this._bookingToken, true)
                .subscribe({next: () => {
                    this._router.navigate([''], {replaceUrl: true});
                    this.toastr.success('Your instance is being created.');

                }, error: (error) => {
                    console.log('An error occurred: ' + error.message);
                    this._canSubmit = true;
                }});
        }
    }

    public setScreenResolution(resolution: ScreenResolution): void {
        this._selectedScreenResolution = resolution;
        this.form.get('screenResolution').setValue({width: this._selectedScreenResolution.width * this._selectedScreenArrangement.screens, height: this._selectedScreenResolution.height});
    }

    public setScreenArrangement(arrangement: ScreenArrangement): void {
        this._selectedScreenArrangement = arrangement;
        this.form.get('screenResolution').setValue({width: this._selectedScreenResolution.width * this._selectedScreenArrangement.screens, height: this._selectedScreenResolution.height});
    }

    public setVdiProtocol(protocol: Protocol): void {
        this.form.get('vdiProtocol').setValue(protocol);
    }

    public setKeyboardLayout(value: KeyboardLayout): void {
        if (value != null) {
            this._selectedKeyboardLayout = value;
            localStorage.setItem(InstanceNewComponent.USER_INSTANCE_KEYBOARD_LAYOUT_KEY, value.layout);
            this.form.get('keyboardLayout').setValue(value.layout);
        }
    }

    public openExperimentSearch(): void {
        const dialogRef = this.dialog.open(InstanceExperimentSelectComponent, {
            width: 'max(1000px, 70%)', maxWidth: 'none', data: { totalUserExperiments: this._totalExperiments, openDataIncluded: this._openDataIncluded },
        });
        dialogRef.componentInstance.selected.subscribe((experiment: Experiment) => {
            this.addExperiment(experiment);
        });
    }

    public removeError(index: number): void {
        if (this._errors && this._errors.length > index) {
            this._errors.splice(index, 1);
        }
    }

    public navigateToExperimentURL(experiment: Experiment): void {
        const url = experiment.url || experiment.proposal.url;
        if (url) {
            window.open(url, '_blank');
        }
    }

    protected readonly Array = Array;
}
