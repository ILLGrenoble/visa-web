import {
    AfterViewChecked,
    AfterViewInit,
    Component,
    ElementRef, EventEmitter,
    Input,
    OnDestroy,
    OnInit, Output, signal,
    ViewChild,
    ViewEncapsulation
} from '@angular/core';
import {BehaviorSubject, fromEvent, min, Subject} from 'rxjs';
import {Apollo} from 'apollo-angular';
import {Hypervisor, HypervisorResource, DevicePool, Flavour, Instance, SampleStats} from '../../graphql';
import {map, takeUntil, tap} from "rxjs/operators";
import gql from "graphql-tag";
import {HypervisorResourceChartData} from "./hypervisor-resource-chart-data";
import {FlavourStats, HypervisorFlavoursChartData} from "./hypervisor-flavours-chart-data";
import { DndDropEvent, DndModule } from 'ngx-drag-drop';
import { CommonModule } from '@angular/common';
import { HighchartsChartComponent } from 'highcharts-angular';
import { ServerComponent } from './server.component';

@Component({
    selector: 'visa-admin-hypervisor',
    templateUrl: './hypervisor.component.html',
    styleUrls: ['./hypervisor.component.scss'],
    encapsulation: ViewEncapsulation.None,
    imports: [CommonModule, DndModule, HighchartsChartComponent, ServerComponent]
})
export class HypervisorComponent implements OnInit, OnDestroy, AfterViewInit, AfterViewChecked {

    readonly vcpuChartData = signal<HypervisorResourceChartData>(null);
    readonly ramChartData = signal<HypervisorResourceChartData>(null);
    readonly customChartData = signal<HypervisorResourceChartData[]>(null);
    readonly flavoursChartData = signal<HypervisorFlavoursChartData>(null);
    readonly acceptDrop = signal<boolean>(false);

    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _hypervisor: Hypervisor;
    private _index: number = 0;
    private _devicePools: DevicePool[];
    private _flavours: Flavour[];
    private _selectedHypervisor$: BehaviorSubject<Hypervisor>;
    private _selectedHypervisor: Hypervisor;
    private _isSelected: boolean = false;

    private _instanceCount: number;
    private instances = signal<Instance[]>([]);

    private _flavourData: FlavourStats[];

    private _draggable: {instance: Instance, hypervisor: Hypervisor, callback: (instance: Instance) => void};
    private _draggableChange: EventEmitter<{instance: Instance, hypervisor: Hypervisor, callback: (instance: Instance) => void}> = new EventEmitter();
    private _onMigrateRequest$: EventEmitter<{instance: Instance, source: Hypervisor, target: Hypervisor, callback: (instance: Instance) => void}> = new EventEmitter();
    private _reloadAllocations$: Subject<void>;

    private _latestInstanceRTTMean: number;
    private _maxInstanceRTTMean: number;
    private _minInstanceRTTMean: number;

    @ViewChild('hyperv') _hypervisorElement: ElementRef;
    @ViewChild('hypervinstances') _instancesElement: ElementRef;
    @ViewChild('hypervspacer') _spacerElement: ElementRef;

    constructor(private readonly _apollo: Apollo,
                private _el: ElementRef) {
    }

    get hypervisor(): Hypervisor {
        return this._hypervisor;
    }

    @Input()
    set hypervisor(value: Hypervisor) {
        this._hypervisor = value;
    }

    @Input()
    set index(index: number) {
        this._index = index;
    }

    @Input()
    set devicePools(value: DevicePool[]) {
        this._devicePools = value;
    }

    @Input()
    set flavours(value: Flavour[]) {
        this._flavours = value;
    }

    @Input()
    set selectedHypervisor$(value: BehaviorSubject<Hypervisor>) {
        this._selectedHypervisor$ = value;
    }

    get selectedHypervisor(): Hypervisor {
        return this._selectedHypervisor;
    }

    @Input()
    set reloadAllocations$(value: Subject<void>) {
        this._reloadAllocations$ = value;
    }

    get isSelected(): boolean {
        return this._isSelected;
    }

    get instanceCount(): number {
        return this._instanceCount;
    }

    get latestInstanceRTTMean(): number {
        return this._latestInstanceRTTMean;
    }

    get maxInstanceRTTMean(): number {
        return this._maxInstanceRTTMean;
    }

    get minInstanceRTTMean(): number {
        return this._minInstanceRTTMean;
    }

    @Input()
    set draggable(value: { instance: Instance; hypervisor: Hypervisor; callback: (instance: Instance) => void }) {
        this._draggable = value;

        if (value) {
            const flavour = value.instance.plan.flavour;
            const flavourStats = this._flavourData == null ? null : this._flavourData.find(data => data.flavour.id === flavour.id);
            const instancePossible = flavourStats == null ? true : flavourStats.available > 0;

            this.acceptDrop.set(value.hypervisor != this._hypervisor &&
                this._hypervisor?.status !== 'disabled' &&
                this._hypervisor?.state !== 'down' &&
                instancePossible);

        } else {
            this.acceptDrop.set(false);
        }
    }

    @Output()
    get draggableChange(): EventEmitter<{ instance: Instance, hypervisor: Hypervisor, callback: (instance: Instance) => void }> {
        return this._draggableChange;
    }

    @Output()
    get onMigrateRequest(): EventEmitter<{ instance: Instance; source: Hypervisor; target: Hypervisor, callback: (instance: Instance) => void }> {
        return this._onMigrateRequest$;
    }

    public ngOnInit(): void {
        this._calculateRTTStats();

        this._reloadAllocations();

        this._reloadAllocations$.pipe(
            takeUntil(this._destroy$),
        ).subscribe(() => {
            this._reloadAllocations();
        });

        this._selectedHypervisor$.pipe(
            takeUntil(this._destroy$),
        ).subscribe(hypervisor => {
            this._selectedHypervisor = hypervisor;
            if (this._selectedHypervisor == this._hypervisor) {
                this._instancesElement.nativeElement.style.display = 'block';
                this._spacerElement.nativeElement.style.display = 'block';
                this._isSelected = true;
            } else if (this._instancesElement) {
                this._instancesElement.nativeElement.style.display = 'none';
                this._spacerElement.nativeElement.style.display = 'none';
                this._isSelected = false;
            }
        });

        fromEvent(window, 'resize')
            .pipe(takeUntil(this._destroy$))
            .subscribe((event: Event) => {
                this.updateInstancesElement();
            });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public ngAfterViewInit() {
        this.updateInstancesElement();
    }

    public ngAfterViewChecked() {
        this.updateInstancesElement();
    }

    public hypervisorStateClass(hypervisor: Hypervisor) {
        return `hypervisor__${hypervisor.state}_${hypervisor.status}`;
    }

    public onClick(): void {
        if (this._hypervisor.state !== 'down') {
            if (this._selectedHypervisor == this._hypervisor) {
                this._selectedHypervisor$.next(null);

            } else {
                this._selectedHypervisor$.next(this._hypervisor);
            }
        }
    }

    public onDraggable(draggable: {instance: Instance}) {
        this._draggableChange.emit({instance: draggable.instance, hypervisor: this._hypervisor, callback: (instance) => this.onDragEnd(instance)});
    }

    public onDragEnd(instance: Instance): void {
        this.instances.update(instances => {
            return instances.map(anInstance => {
                // Copy the instance object to force angular to think it is a new object and force re-render
                return (anInstance.id === instance.id) ? {...instance} : anInstance;
            })
        })
    }

    public onDrop(event: DndDropEvent): void {
        const instance = event.data;
        if (instance.id == this._draggable.instance.id) {
            this._onMigrateRequest$.next({instance: this._draggable.instance, source: this._draggable.hypervisor, target: this._hypervisor, callback: this._draggable.callback });
        }
    }

    private _reloadAllocations(): void {
        const cpuData = this._getResourceValue(this._hypervisor.resources, 'VCPU');
        const ramData = this._getResourceValue(this._hypervisor.resources, 'MEMORY_MB');
        const deviceResourceClasses = this._devicePools.map(devicePool => devicePool.resourceClass).filter(value => !!value);
        const hypervisorResourceClasses = this._hypervisor.resources.map(resource => resource.resourceClass);
        const customResources = this._hypervisor.resources
            .filter(resource => !['VCPU', 'MEMORY_MB', 'DISK_GB'].includes(resource.resourceClass))
            .filter(resource => deviceResourceClasses.includes(resource.resourceClass));
        const hypervisorEnabled = this._hypervisor.status === 'enabled';

        this.customChartData.set(customResources.map(resource => {
            const device = this._devicePools.find(device => device.resourceClass === resource.resourceClass);
            return new HypervisorResourceChartData(device.name, resource.total, resource.usage, hypervisorEnabled);
        }));
        this.vcpuChartData.set(cpuData ? new HypervisorResourceChartData('vCPU', cpuData.total, cpuData.usage, hypervisorEnabled) : null);
        this.ramChartData.set(ramData ? new HypervisorResourceChartData('RAM GB', ramData.total / 1024, ramData.usage / 1024, hypervisorEnabled) : null);

        this._apollo.query<any>({
            query: gql`
                    query hypervisor($hypervisorId: Int!) {
                        hypervisor(id: $hypervisorId) {
                            id
                            allocations {
                                serverComputeId
                                instance {
                                    id
                                    name
                                    createdAt
                                    terminationDate
                                    state
                                    computeId
                                    owner {
                                        fullName
                                    }
                                    plan {
                                        image {
                                            id
                                            name
                                            version
                                        }
                                        flavour {
                                            id
                                            name
                                            memory
                                            cpu
                                            devices {
                                                devicePool {
                                                    id
                                                    name
                                                }
                                                unitCount
                                            }
                                        }
                                    }
                                }
                            }
                            instanceRTTStats {
                                mean
                                standardDeviation
                                sampleCount
                                firstSampleDate
                            }
                        }
                    }
                `,
                variables: { hypervisorId: this._hypervisor.id },
            }).pipe(
                takeUntil(this._destroy$),
                map(({data}) => ({hypervisor: data.hypervisor})),
            ).subscribe(({hypervisor}) => {
                this._hypervisor.allocations = hypervisor.allocations;
                this._hypervisor.instanceRTTStats = hypervisor.instanceRTTStats;

                this._calculateRTTStats();

                this._instanceCount = hypervisor.allocations?.reduce((acc, current) => {
                    acc = acc + (current.instance != null ? 1 : 0);
                    return acc;
                }, 0);
                const instances = hypervisor.allocations?.map(allocation => allocation.instance).filter(instance => !!instance);
                instances.sort((i1, i2) => i1.id - i2.id);
                this.instances.set(instances);

                this._flavourData = cpuData ? this._flavours.map(flavour => {
                    const instanceCount = hypervisor.allocations
                        .filter(allocation => allocation.instance != null)
                        .filter(allocation => allocation.instance.plan.flavour.id === flavour.id)
                        .length;

                    const ramUnitsAvailable = Math.floor((ramData.total - ramData.usage) / flavour.memory);
                    const cpuUnitsAvailable = Math.floor((cpuData.total - cpuData.usage) / flavour.cpu);
                    const customUnitsAvailable = flavour.devices
                        .filter(device => device.devicePool.resourceClass != null)
                        .map(device => {
                            if (hypervisorResourceClasses.includes(device.devicePool.resourceClass)) {
                                const resourceData = this._getResourceValue(this._hypervisor.resources, device.devicePool.resourceClass);
                                return Math.floor(resourceData.total - resourceData.usage) / device.unitCount;

                            } else {
                                return 0;
                            }
                        });


                    const unitsAvailable = Math.min(cpuUnitsAvailable, ramUnitsAvailable, ...customUnitsAvailable);
                    return {
                        flavour,
                        used: instanceCount,
                        available: unitsAvailable,
                    };
                }) : null;

                this.flavoursChartData.set(this._flavourData ? new HypervisorFlavoursChartData(this._flavourData, hypervisorEnabled) : null);
            });
    }

    private updateInstancesElement(): void {
        const parentWidth = this._el.nativeElement.parentElement.clientWidth;
        const width = this._el.nativeElement.clientWidth;
        const height = this._hypervisorElement.nativeElement.clientHeight;

        const columns = Math.floor(parentWidth / width);
        const column = this._index % columns;

        this._instancesElement.nativeElement.style.top = `${(height + 21)}px`;
        this._instancesElement.nativeElement.style.left = `-${(column * width)}px`;
        this._instancesElement.nativeElement.style.width = `${(columns * width) - 16}px`;

        const instancesHeight = this._instancesElement.nativeElement.clientHeight;
        this._spacerElement.nativeElement.style.height = `${(instancesHeight + 1)}px`;

    }

    private _getResourceValue(resources: HypervisorResource[], resourceClass: string) {
        return resources.find((resource) => resource.resourceClass === resourceClass);
    }

    private _calculateRTTStats(): void {
        this._latestInstanceRTTMean = this._hypervisor.instanceRTTStats.length > 0 ? this._hypervisor.instanceRTTStats[this._hypervisor.instanceRTTStats.length - 1].mean : null;
        this._minInstanceRTTMean = this._hypervisor.instanceRTTStats.reduce((min: number, stat: SampleStats) => {
            if (min == null || stat.mean < min) {
                return stat.mean;
            }
            return min;
        }, null)
        this._maxInstanceRTTMean = this._hypervisor.instanceRTTStats.reduce((max: number, stat: SampleStats) => {
            if (max == null || stat.mean > max) {
                return stat.mean;
            }
            return max;
        }, null)
    }
}
