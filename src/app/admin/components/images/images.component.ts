import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import {Subject} from 'rxjs';
import gql from 'graphql-tag';
import {Apollo} from 'apollo-angular';
import {delay, map, startWith, switchMap, takeUntil, tap} from 'rxjs/operators';
import {ToastrService} from '@openng/ngx-toastr';
import {Title} from '@angular/platform-browser';
import {Image} from '../../graphql';
import { CloudHeaderComponent, HeaderComponent } from '../../common';
import { CommonModule } from '@angular/common';
import {
    ClarityIcons,
    ClrButtonModule,
    ClrDatagridModule,
    ClrModalModule,
    exclamationCircleIcon,
    refreshIcon,
} from '@clr/angular';
import { ImageEditComponent } from '../image-edit';

@Component({
    selector: 'visa-admin-images',
    templateUrl: './images.component.html',
    imports: [CommonModule, ClrModalModule, ImageEditComponent, ClrDatagridModule, ClrButtonModule, HeaderComponent, CloudHeaderComponent],
})

export class ImagesComponent implements OnInit, OnDestroy {

    readonly loading = signal<boolean>(false);

    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _refresh$: Subject<void> = new Subject();
    private _images: Image[] = [];
    private _multiCloudEnabled = false;

    private _modalData$ = new Subject<{ image: Image, clone: boolean, cloneWithPlans: boolean }>();
    private _imageToDelete: Image;

    get images(): Image[] {
        return this._images;
    }

    set images(value: Image[]) {
        this._images = value;
    }

    public onRefresh(): void {
        this._refresh$.next();
    }

    get multiCloudEnabled(): boolean {
        return this._multiCloudEnabled;
    }

    get modalData$(): Subject<{ image: Image; clone: boolean, cloneWithPlans: boolean }> {
        return this._modalData$;
    }

    get showDeleteModal(): boolean {
        return this._imageToDelete != null;
    }

    get imageToDelete(): Image {
        return this._imageToDelete;
    }

    constructor(private readonly _apollo: Apollo,
                private readonly _toastrService: ToastrService,
                private readonly _titleService: Title) {
        ClarityIcons.addIcons(refreshIcon, exclamationCircleIcon);
    }

    public ngOnInit(): void {
        this._titleService.setTitle(`Images | Cloud | Admin | VISA`);
        this._refresh$
            .pipe(
                startWith(0),
                takeUntil(this._destroy$),
                tap(() => this.loading.set(true)),
                delay(250),
                switchMap(() => this._apollo.query<any>({
                    query: gql`
                        query allImages {
                            images {
                                id
                                name
                                version
                                description
                                visible
                                icon
                                computeId
                                cloudClient {
                                    id
                                    name
                                }
                                cloudImage {
                                    id
                                    name
                                }
                                bootCommand
                                visible
                                autologin
                                protocols {
                                    id
                                    name
                                }
                                defaultVdiProtocol {
                                  id
                                  name
                                }
                                secondaryVdiProtocol {
                                  id
                                  name
                                }
                                extensionRequestPolicy
                            }
                            cloudClients {
                                id
                            }
                        }
                    `
                })),
                map(({data}) => ({images: data.images, cloudClients: data.cloudClients})),
                tap(() => this.loading.set(false))
            )
            .subscribe(({images, cloudClients}) => {
                this._images = images;

                this._multiCloudEnabled = cloudClients.length > 1 || images
                    .map((image) => image.cloudClient?.id || 0)
                    .filter((value, index, array) => array.indexOf(value) === index)
                    .length > 1;
            });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }


    public onCreate(image?: Image, cloneWithPlans?: boolean): void {
        this.modalData$.next({image: image, clone: !!image, cloneWithPlans: !!image && cloneWithPlans});
    }

    public onDelete(image: Image): void {
        this._imageToDelete = image;
    }

    public onConfirmDelete(): void {
        if (this._imageToDelete) {
            this._apollo.mutate({
                mutation: gql`
                mutation DeleteImage($id: Int!) {
                    deleteImage(id: $id) {
                        id
                    }
                }
            `,
                variables: {id: this._imageToDelete.id},
            }).pipe(
                takeUntil(this._destroy$),
            ).subscribe({
                next: () => {
                    this._imageToDelete = null;
                    this._toastrService.success('Successfully deleted image');
                    this._refresh$.next();
                },
                error: (error) => {
                    this._toastrService.error(error);
                }
            });
        }
    }

    public onDeleteModalClosed(): void {
        this._imageToDelete = null;
    }

    public onUpdate(image: Image): void {
        this.modalData$.next({image: image, clone: false, cloneWithPlans: false});
    }

    public onImageSaved(): void {
        this._refresh$.next();
    }

}
