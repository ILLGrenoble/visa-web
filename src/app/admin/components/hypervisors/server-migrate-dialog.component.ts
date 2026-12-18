import {
    Component,
    EventEmitter,
    Input,
    model,
    OnDestroy,
    OnInit,
    Output,
    signal,
} from '@angular/core';
import {Hypervisor, HypervisorResource, Instance, InstanceState} from "../../graphql";
import {Subject} from "rxjs";
import {takeUntil} from "rxjs/operators";
import {Apollo} from "apollo-angular";
import {ToastrService} from '@openng/ngx-toastr';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from "@angular/forms";
import gql from "graphql-tag";
import { CommonModule } from '@angular/common';
import { ClrFormsModule, ClrInputModule, ClrModalModule } from '@clr/angular';

@Component({
    selector: 'visa-admin-server-migrate-dialog',
    templateUrl: './server-migrate-dialog.component.html',
    styleUrls: ['./server-migrate-dialog.component.scss'],
    imports: [CommonModule, ReactiveFormsModule, ClrModalModule, ClrFormsModule, ClrInputModule],
})
export class ServerMigrateDialogComponent implements OnInit, OnDestroy {

    private readonly _form: FormGroup;

    readonly instance = signal<Instance>(null);
    readonly source = signal<Hypervisor>(null);
    readonly showModal = model<boolean>();

    private _hypervisors: Hypervisor[] = [];
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    private _migrationData$: Subject<{instance: Instance, source: Hypervisor, target: Hypervisor, callback: (instance: Instance) => void}>;
    private _onClose$: EventEmitter<{instance: Instance, callback: (instance: Instance) => void}> = new EventEmitter();
    private _submitting = false;
    private _callback: (instance: Instance) => void;


    get form(): FormGroup {
        return this._form;
    }

    get hypervisors(): Hypervisor[] {
        return this._hypervisors;
    }

    @Input()
    set hypervisors(value: Hypervisor[]) {
        this._hypervisors = value;
    }

    @Input()
    set migrationData$(value: Subject<{ instance: Instance; source: Hypervisor; target: Hypervisor, callback: (instance: Instance) => void }>) {
        this._migrationData$ = value;
    }

    @Output()
    get onClose$(): EventEmitter<{instance: Instance, callback: (instance: Instance) => void}> {
        return this._onClose$;
    }

    get submitting(): boolean {
        return this._submitting;
    }

    constructor(private readonly _apollo: Apollo,
                private readonly _toastrService: ToastrService) {
        this._form = new FormGroup({
            target: new FormControl(null, Validators.required),
            blockMigration: new FormControl(false, Validators.required),
            diskOverCommit: new FormControl(false, Validators.required),
            availableUnits: new FormControl(null, [Validators.required, Validators.min(1)]),
        });

        this._form.get('target').valueChanges.subscribe((target) => {
            this._form.controls.availableUnits.reset(this._calculateAvailableUnits(target));
        });
    }

    public ngOnInit(): void {
        this._migrationData$.pipe(
            takeUntil(this._destroy$),
        ).subscribe(data => {
            const {instance, source, target, callback} = data;
            this.instance.set(instance);
            this.source.set(source);
            this._callback = callback;

            this._form.reset({
                target,
                blockMigration: false,
                diskOverCommit: false,
                availableUnits: this._calculateAvailableUnits(target),
            })

            this.showModal.set(true);
        });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public submit(): void {
        this._submitting = true;
        const {target, blockMigration, diskOverCommit } = this._form.value;
        this._apollo.mutate({
            mutation: gql`
                  mutation migrateCloudInstance($cloudId: Int!, $computeId: String!, $host: String!, $blockMigration: Boolean!, $diskOverCommit: Boolean!) {
                      migrateCloudInstance(cloudId: $cloudId, computeId: $computeId, host: $host, blockMigration: $blockMigration, diskOverCommit: $diskOverCommit)
                  }
                `,
            variables: {
                cloudId: this.source().cloudId,
                computeId: this.instance().computeId,
                host: target.hostname,
                blockMigration,
                diskOverCommit,
            },
        }).subscribe({
            next: () => {
                this._submitting = false;
                this._toastrService.success(`Migration of instance ${this.instance().name} (${this.instance().id}) in progress`);
                this.showModal.set(false);
                this.instance().state = this.instance().state == InstanceState.Active ? InstanceState.ActiveMigrating : InstanceState.Migrating;
                this._onClose$.emit({instance: this.instance(), callback: this._callback});
            },
            error: (error) => {
                this._submitting = false;
                this._toastrService.error(error);
            }
        });


    }

    public onCancel(): void {
        this.showModal.set(false);
        this._onClose$.emit(null);
    }


    public getResourcesView(): string {
        if (this.instance() && this.instance().plan.flavour) {
            let value = this._getCpuView() + ', ' + this._getRamView();
            const devices = this._getDevicesView();
            if (devices) {
               value += ', ' + devices;
            }
            return value;
        }
        return null;
    }

    private _getCpuView(): string {
        if (this.instance() && this.instance().plan.flavour) {
            return this.instance().plan.flavour.cpu + ' VCPU' + (this.instance().plan.flavour.cpu !== 1 ? 's' : '');
        }
        return null;
    }

    private _getRamView(): string {
        if (this.instance() && this.instance().plan.flavour) {
            return (Math.round(this.instance().plan.flavour.memory / 1024 * 10) / 10) + ' GB RAM';
        }
        return null;
    }

    private _getDevicesView(): string {
        if (this.instance() && this.instance().plan.flavour && this.instance().plan.flavour.devices.length > 0) {
            return this.instance().plan.flavour.devices.map(device => {
                return device.unitCount + ' x ' + device.devicePool.name;
            }).join(', ');
        }
        return null;
    }

    private _getResourceValue(resources: HypervisorResource[], resourceClass: string) {
        return resources.find((resource) => resource.resourceClass === resourceClass);
    }

    private _calculateAvailableUnits(hypervisor: Hypervisor) {
        const flavour = this.instance().plan.flavour;
        const cpuData = this._getResourceValue(hypervisor.resources, 'VCPU');
        const ramData = this._getResourceValue(hypervisor.resources, 'MEMORY_MB');

        const ramUnitsAvailable = Math.floor((ramData.total - ramData.usage) / flavour.memory);
        const cpuUnitsAvailable = Math.floor((cpuData.total - cpuData.usage) / flavour.cpu);
        const hypervisorResourceClasses = hypervisor.resources.map(resource => resource.resourceClass);

        const customUnitsAvailable = flavour.devices
            .filter(device => device.devicePool.resourceClass != null)
            .map(device => {
                if (hypervisorResourceClasses.includes(device.devicePool.resourceClass)) {
                    const resourceData = this._getResourceValue(hypervisor.resources, device.devicePool.resourceClass);
                    return Math.floor(resourceData.total - resourceData.usage) / device.unitCount;

                } else {
                    return 0;
                }
            });

        return Math.min(cpuUnitsAvailable, ramUnitsAvailable, ...customUnitsAvailable);
    }

}
