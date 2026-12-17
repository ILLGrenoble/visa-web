import {Component, EventEmitter, Input, OnDestroy, OnInit, Output} from '@angular/core';
import {
    AbstractControl,
    ControlContainer,
    FormControl,
    FormGroup,
    FormGroupDirective,
    NgForm,
    ReactiveFormsModule,
    Validators,
} from '@angular/forms';
import {Subject} from 'rxjs';
import {CloudClient, CloudImage, Image, ImageInput, ImageProtocol} from '../../graphql';
import gql from 'graphql-tag';
import {map, takeUntil} from 'rxjs/operators';
import {Apollo} from 'apollo-angular';
import {ToastrService} from '@openng/ngx-toastr';
import { CommonModule } from '@angular/common';
import {
    ClrCheckboxModule,
    ClrComboboxModule,
    ClrInputModule,
    ClrModalModule,
    ClrSelectModule,
    ClrTextareaModule,
} from '@clr/angular';

@Component({
    selector: 'visa-admin-image-edit',
    templateUrl: './image-edit.component.html',
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ClrModalModule,
        ClrInputModule,
        ClrTextareaModule,
        ClrSelectModule,
        ClrComboboxModule,
        ClrCheckboxModule,
    ],
})
export class ImageEditComponent implements OnInit, OnDestroy {
    private _form: FormGroup;
    private _icons = ['data-analysis-1.jpg', 'data-analysis-2.jpg', 'data-analysis-3.jpg'];
    private _cloudClients: CloudClient[];
    private _cloudImages: CloudImage[] = [];
    private _protocols: ImageProtocol[] = [];
    private _title: string;
    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _multiCloudEnabled = false;

    private _imageId: number;
    private _clonePlansFromImageId: number;
    private _modalData$: Subject<{ image: Image; clone: boolean; cloneWithPlans: boolean }>;
    private _showEditModal = false;
    private _onSave$: EventEmitter<void> = new EventEmitter<void>();

    get showEditModal(): boolean {
        return this._showEditModal;
    }

    set showEditModal(value: boolean) {
        this._showEditModal = value;
    }

    @Input()
    set modalData$(value: Subject<{ image: Image; clone: boolean; cloneWithPlans: boolean }>) {
        this._modalData$ = value;
    }

    @Output()
    get onSave(): EventEmitter<void> {
        return this._onSave$;
    }

    get form(): FormGroup {
        return this._form;
    }

    get cloudClients(): CloudClient[] {
        return this._cloudClients;
    }

    get cloudImages(): CloudImage[] {
        return this._cloudImages;
    }

    get protocols(): ImageProtocol[] {
        return this._protocols;
    }

    get availableVdiProtocols(): ImageProtocol[] {
        const selectedProtocols = this._form?.value.protocols || [];
        return selectedProtocols.filter((protocol) => ['GUACD', 'WEBX'].includes(protocol.name));
    }

    get availableGuacamoleProtocols(): ImageProtocol[] {
        const selectedProtocols = this._form?.value.protocols || [];
        return selectedProtocols.filter((protocol) => ['RDP', 'VNC'].includes(protocol.name));
    }

    get icons(): string[] {
        return this._icons;
    }

    get title(): string {
        return this._title;
    }

    get multiCloudEnabled(): boolean {
        return this._multiCloudEnabled;
    }

    get isCloneWithPlans(): boolean {
        return this._clonePlansFromImageId != null;
    }

    constructor(
        private readonly _apollo: Apollo,
        private readonly _toastrService: ToastrService,
    ) {
        this._form = new FormGroup({
            name: new FormControl(null, Validators.required),
            version: new FormControl(null, Validators.required),
            icon: new FormControl('data-analysis-1.jpg', Validators.required),
            visible: new FormControl(false, Validators.required),
            cloudClient: new FormControl(null, Validators.required),
            cloudImage: new FormControl(null, Validators.required),
            description: new FormControl(null),
            protocols: new FormControl([]),
            autologin: new FormControl(null),
            extensionRequestPolicy: new FormControl(null),
            bootCommand: new FormControl(null),
            defaultVdiProtocol: new FormControl(null, Validators.required),
            secondaryVdiProtocol: new FormControl(
                null,
                this._secondaryVdiProtocolValidator.bind(this),
            ),
        });

        // this._form.get('defaultVdiProtocol')?.valueChanges.subscribe(() => {
        //     this._form.get('secondaryVdiProtocol')?.updateValueAndValidity();
        // });
        //
        // this._form.get('protocols')?.valueChanges.subscribe(protocols => {
        //     if (protocols) {
        //         const availableGuacamoleProtocols = protocols.filter(protocol => ['RDP', 'VNC'].includes(protocol.name));
        //         if (availableGuacamoleProtocols.length === 1) {
        //             this._form.controls.secondaryVdiProtocol.setValue(availableGuacamoleProtocols[0]);
        //         }
        //         if (availableGuacamoleProtocols.length === 0) {
        //             this._form.controls.secondaryVdiProtocol.setValue(null);
        //         }
        //
        //     } else {
        //         this._form.controls.secondaryVdiProtocol.setValue(null);
        //     }
        // });
    }

    public ngOnInit(): void {
        this._modalData$.pipe(takeUntil(this._destroy$)).subscribe((data) => {
            this._clonePlansFromImageId = null;
            const { image, clone, cloneWithPlans } = data;

            if (image) {
                if (clone) {
                    this._title = `Clone image`;
                    this._imageId = null;
                    this._clonePlansFromImageId = cloneWithPlans ? image.id : null;
                } else {
                    this._title = `Edit image`;
                    this._imageId = image.id;
                }
                this._createFormFromImage(image);
            } else {
                this._title = `Create image`;
                this._imageId = null;

                this._resetForm();
            }
            this._showEditModal = true;
        });

        this._apollo
            .query<any>({
                query: gql`
                    query {
                        imageProtocols {
                            id
                            name
                        }
                        cloudClients {
                            id
                            name
                        }
                    }
                `,
            })
            .pipe(
                map(({ data }) => ({
                    protocols: data.imageProtocols,
                    cloudClients: data.cloudClients,
                })),
                takeUntil(this._destroy$),
            )
            .subscribe(({ protocols, cloudClients }) => {
                this._protocols = protocols;
                this._cloudClients = cloudClients;
                this._multiCloudEnabled = cloudClients.length > 1;

                if (this._form.value.cloudClient == null) {
                    this.form.controls.cloudClient.reset(this._cloudClients[0]);
                    this._loadCloudImages(this._cloudClients[0].id);
                } else {
                    this._loadCloudImages(
                        this._form.value.cloudClient.id,
                        this._form.value.cloudImage,
                    );
                }
            });
    }

    ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public isGuacamoleAvailable(): boolean {
        return this.availableVdiProtocols.map((protocol) => protocol.name).includes('GUACD');
    }

    public compareCloudClient(cloudClient1: CloudClient, cloudClient2: CloudClient): boolean {
        if (cloudClient1 == null || cloudClient2 == null) {
            return false;
        }
        return cloudClient1.id === cloudClient2.id;
    }

    public compareCloudImage(image1: CloudImage, image2: CloudImage): boolean {
        if (image1 == null || image2 == null) {
            return false;
        }
        return image1.id === image2.id;
    }

    public compareProtocol(protocol1: ImageProtocol, protocol2: ImageProtocol): boolean {
        if (protocol1 == null || protocol2 == null) {
            return false;
        }
        return protocol1.id === protocol2.id;
    }

    private _resetForm(): void {
        this.form.reset({
            name: null,
            version: null,
            icon: null,
            visible: false,
            protocols: null,
            defaultVdiProtocol: null,
            secondaryVdiProtocol: null,
            autologin: null,
            extensionRequestPolicy: null,
            bootCommand: null,
            description: null,
            cloudClient: this._cloudClients[0],
            cloudImage: null,
        });
    }

    private _createFormFromImage(image: Image): void {
        const {
            name,
            version,
            icon,
            visible,
            cloudClient,
            cloudImage,
            description,
            protocols,
            defaultVdiProtocol,
            secondaryVdiProtocol,
            autologin,
            extensionRequestPolicy,
            bootCommand,
        } = image;
        this.form.reset({
            name,
            version,
            icon,
            visible,
            protocols: [...protocols],
            defaultVdiProtocol,
            secondaryVdiProtocol,
            autologin,
            extensionRequestPolicy:
                extensionRequestPolicy == null ? 'AVAILABLE_ALL' : extensionRequestPolicy,
            bootCommand,
            description,
            cloudClient,
            cloudImage,
        });

        if (secondaryVdiProtocol == null && this.isGuacamoleAvailable()) {
            if (this.availableGuacamoleProtocols.length === 1) {
                this._form.controls.secondaryVdiProtocol.setValue(
                    this.availableGuacamoleProtocols[0],
                );
            }
        }
    }

    public onCloudChange(): void {
        this._loadCloudImages(this._form.value.cloudClient.id);
        this.form.controls.cloudImage.reset();
    }

    private _loadCloudImages(cloudId: number, selectedCloudImage?: CloudImage): void {
        this._apollo
            .query<any>({
                query: gql`
                    query cloudImages($cloudId: Int!) {
                        cloudImages(cloudId: $cloudId) {
                            id
                            name
                        }
                    }
                `,
                variables: { cloudId },
            })
            .pipe(map(({ data }) => data.cloudImages))
            .subscribe((cloudImages) => {
                cloudImages = cloudImages || [];
                cloudImages.unshift(null);
                this._cloudImages = cloudImages;
                this.form.controls.cloudImage.reset(selectedCloudImage);
            });
    }

    public onCancel(): void {
        this._showEditModal = false;
    }

    public submit(): void {
        const {
            name,
            version,
            icon,
            cloudClient,
            cloudImage,
            visible,
            description,
            protocols,
            defaultVdiProtocol,
            secondaryVdiProtocol,
            autologin,
            extensionRequestPolicy,
            bootCommand,
        } = this.form.value;
        const input = {
            name,
            version,
            description,
            icon,
            cloudId: cloudClient.id,
            computeId: cloudImage.id,
            visible,
            protocolIds: protocols.map((protocol) => protocol.id),
            defaultVdiProtocolId: defaultVdiProtocol.id,
            secondaryVdiProtocolId: secondaryVdiProtocol?.id,
            bootCommand,
            autologin,
            extensionRequestPolicy,
            clonePlansFromImageId: this._clonePlansFromImageId,
        } as ImageInput;
        this._saveImage(input);
    }

    private _saveImage(input: ImageInput): void {
        if (this._imageId != null) {
            this._apollo
                .mutate({
                    mutation: gql`
                        mutation UpdateImage($id: Int!, $input: ImageInput!) {
                            updateImage(id: $id, input: $input) {
                                id
                            }
                        }
                    `,
                    variables: { id: this._imageId, input },
                })
                .pipe(takeUntil(this._destroy$))
                .subscribe({
                    next: () => {
                        this._toastrService.success('Image saved');
                        this._showEditModal = false;
                        this._onSave$.next();
                    },
                    error: (error) => {
                        this._toastrService.error(error);
                    },
                });
        } else {
            this._apollo
                .mutate<any>({
                    mutation: gql`
                        mutation CreateImage($input: ImageInput!) {
                            createImage(input: $input) {
                                id
                            }
                        }
                    `,
                    variables: { input },
                })
                .pipe(takeUntil(this._destroy$))
                .subscribe({
                    next: () => {
                        this._toastrService.success('Image created');
                        this._showEditModal = false;
                        this._onSave$.next();
                    },
                    error: (error) => {
                        this._toastrService.error(error);
                    },
                });
        }
    }

    private _secondaryVdiProtocolValidator(
        control: AbstractControl,
    ): { [key: string]: boolean } | null {
        if (this.isGuacamoleAvailable() && !control.value) {
            return { required: true };
        }
        return null;
    }
}
