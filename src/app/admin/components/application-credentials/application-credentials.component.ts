import {Component, OnDestroy, OnInit, signal } from '@angular/core';
import {Subject} from 'rxjs';
import gql from 'graphql-tag';
import {Apollo} from 'apollo-angular';
import {map, takeUntil} from 'rxjs/operators';
import {ToastrService} from '@openng/ngx-toastr';
import {
    ApplicationCredential,
    ApplicationCredentialDetail,
} from '../../graphql';
import {Title} from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import {
    checkCircleIcon,
    ClarityIcons,
    ClrDatagridModule,
    ClrModalModule,
    ClrTooltipModule,
    copyToClipboardIcon,
    exclamationCircleIcon,
    infoStandardIcon,
    refreshIcon,
} from '@clr/angular';
import { HeaderComponent, SettingsHeaderComponent } from '../../common';
import { ApplicationCredentialEditComponent } from '../application-credential-edit';
import { TimeDurationPipe } from '@shared';

@Component({
    selector: 'visa-admin-application-credentials',
    styleUrls: ['./application-credentials.component.scss'],
    templateUrl: './application-credentials.component.html',
    imports: [CommonModule, ClrDatagridModule, ClrModalModule, ClrTooltipModule, TimeDurationPipe, HeaderComponent, SettingsHeaderComponent, ApplicationCredentialEditComponent],
})

export class ApplicationCredentialsComponent implements OnInit, OnDestroy {

    readonly loading = signal<boolean>(false);

    public applicationCredentials: ApplicationCredentialDetail[] = [];

    private _destroy$: Subject<boolean> = new Subject<boolean>();

    private _createdApplicationCredential: ApplicationCredential;

    private _modalData$ = new Subject<{ applicationCredential: ApplicationCredentialDetail }>();
    private _applicationCredentialToDelete: ApplicationCredentialDetail;

    get createdApplicationCredential(): ApplicationCredential {
        return this._createdApplicationCredential;
    }

    get modalData$(): Subject<{ applicationCredential: ApplicationCredentialDetail }> {
        return this._modalData$;
    }

    get showDeleteModal(): boolean {
        return this._applicationCredentialToDelete != null;
    }

    get applicationCredentialToDelete(): ApplicationCredentialDetail {
        return this._applicationCredentialToDelete;
    }

    constructor(private apollo: Apollo,
                private toastrService: ToastrService,
                private titleService: Title) {
        ClarityIcons.addIcons(refreshIcon, exclamationCircleIcon, checkCircleIcon, copyToClipboardIcon)
    }

    public ngOnInit(): void {
        this.titleService.setTitle(`Application Credentials | Settings | Admin | VISA`);
        this._createdApplicationCredential = null;
        this.loadApplicationCredentials();
    }

    public ngOnDestroy(): void {
        this._createdApplicationCredential = null;

        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public onRefresh(): void {
        this.loadApplicationCredentials();
    }

    public loadApplicationCredentials(): void {
        this._createdApplicationCredential = null;

        this.loading.set(true);

        this.apollo.query<any>({
            query: gql`
                query All {
                    applicationCredentials {
                        id
                        name
                        applicationId
                        lastUsedAt
                    }
                }
            `,
        }).pipe(
            map(({data}) => ({applicationCredentials: data.applicationCredentials})),
            takeUntil(this._destroy$)
        ).subscribe(({applicationCredentials}) => {
            this.applicationCredentials = applicationCredentials;
            this.loading.set(false);
        });
    }

    public onCreate(): void {
        this.modalData$.next({applicationCredential: null});
    }

    public onDelete(applicationCredential: ApplicationCredentialDetail): void {
        this._applicationCredentialToDelete = applicationCredential;
    }

    public onConfirmDelete(): void {
        if (this._applicationCredentialToDelete) {
            this.apollo.mutate<any>({
                mutation: gql`
                    mutation deleteApplicationCredential($id: Int!){
                        deleteApplicationCredential(id:$id) {
                            id
                        }
                    }
                `,
                variables: {id: this._applicationCredentialToDelete.id},
            }).subscribe({
                next:() => {
                    this._applicationCredentialToDelete = null;
                    this.toastrService.success('Application Credentials deleted');
                    this.loadApplicationCredentials();
                },
                error: (error) => {
                    this.toastrService.error(error);
                }
            });
        }
    }

    public onDeleteModalClosed(): void {
        this._applicationCredentialToDelete = null;
    }

    public onUpdate(applicationCredential: ApplicationCredentialDetail): void {
        this.modalData$.next({applicationCredential: applicationCredential});
    }

    public onApplicationCredentialSaved(createdApplicationCredential: ApplicationCredential): void {
        this.loadApplicationCredentials();
        this._createdApplicationCredential = createdApplicationCredential;
    }


    public copyToClipboard(text: string): void {
        if (!navigator.clipboard) {
            this.fallbackCopyTextToClipboard(text);
            return;
        }
        navigator.clipboard.writeText(text).then(() => {
            this.toastrService.success('Value copied to clipboard');
        }, () => {
            console.error('Failed to copy value to clipboard:');
        });

    }

    private fallbackCopyTextToClipboard(text: string): void {
        const textArea = document.createElement('textarea');
        textArea.value = text;

        // Avoid scrolling to bottom
        textArea.style.top = '0';
        textArea.style.left = '0';
        textArea.style.position = 'fixed';

        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();

        try {
            const successful = document.execCommand('copy');
            const msg = successful ? 'successful' : 'unsuccessful';
            console.log('Fallback: Copying text command was ' + msg);
        } catch (err) {
            console.error('Fallback: Oops, unable to copy', err);
        }

        document.body.removeChild(textArea);
    }

}
