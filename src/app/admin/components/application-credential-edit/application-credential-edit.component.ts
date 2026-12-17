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
import {
    ApplicationCredential, ApplicationCredentialDetail,
    ApplicationCredentialInput,
} from '../../graphql';
import {takeUntil} from 'rxjs/operators';
import {Subject} from "rxjs";
import gql from "graphql-tag";
import {Apollo} from "apollo-angular";
import {ToastrService} from '@openng/ngx-toastr';
import { CommonModule } from '@angular/common';
import { ClrInputModule, ClrModalModule } from '@clr/angular';
import { FormsModule } from '@angular/forms';

@Component({
    selector: 'visa-admin-application-credential-edit',
    styleUrls: ['./application-credential-edit.component.scss'],
    templateUrl: './application-credential-edit.component.html',
    imports: [CommonModule, FormsModule, ClrModalModule, ClrInputModule],
})
export class ApplicationCredentialEditComponent implements OnInit, OnDestroy {

    readonly showEditModal = model<boolean>();

    private _destroy$: Subject<boolean> = new Subject<boolean>();
    private _applicationCredentialInput: ApplicationCredentialInput = {
        name: null,
    };
    private _title: string;

    private _applicationCredentialId: number;
    private _modalData$: Subject<{applicationCredential: ApplicationCredentialDetail}>;
    private _onSave$: EventEmitter<ApplicationCredential> = new EventEmitter<ApplicationCredential>();

    @Input()
    set modalData$(value: Subject<{ applicationCredential: ApplicationCredentialDetail }>) {
        this._modalData$ = value;
    }

    @Output()
    get onSave(): EventEmitter<ApplicationCredential> {
        return this._onSave$;
    }

    get applicationCredentialInput(): ApplicationCredentialInput {
        return this._applicationCredentialInput;
    }

    get title(): string {
        return this._title;
    }

    constructor(private readonly _apollo: Apollo,
                private readonly _toastrService: ToastrService) {
    }

    public ngOnInit(): void {
        this._modalData$.pipe(
            takeUntil(this._destroy$),
        ).subscribe(data => {
            const {applicationCredential} = data;

            if (applicationCredential) {
                this._title = `Edit application credential`;
                this._applicationCredentialId = applicationCredential.id;
                this._applicationCredentialInput = {
                    name: applicationCredential.name,
                };

            } else {
                this._title = `Create application credential`;
                this._applicationCredentialId = null;
                this._applicationCredentialInput = {
                    name: null,
                };
            }
            this.showEditModal.set(true);
        });
    }

    ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public onCancel(): void {
        this.showEditModal.set(false);
    }

    public submit(): void {
        if (this._applicationCredentialId != null) {
            this._apollo.mutate<any>({
                mutation: gql`
                    mutation updateApplicationCredential($id: Int!,$input: ApplicationCredentialInput!){
                        updateApplicationCredential(id:$id, input:$input) {
                            id
                        }
                    }
            `,
                variables: {id: this._applicationCredentialId, input: this._applicationCredentialInput},
            }).subscribe({
                next: () => {
                    this.showEditModal.set(false);
                    this._toastrService.success('Application Credentials updated');
                    this._onSave$.next(null);
                },
                error: (error) => {
                    this._toastrService.error(error);
                }
            });

        } else {
            this._apollo.mutate<any>({
                mutation: gql`
                    mutation createApplicationCredential($input: ApplicationCredentialInput!){
                        createApplicationCredential(input:$input) {
                          id
                          name
                          applicationId
                          applicationSecret
                        }
                    }
                `,
                variables: {input: this._applicationCredentialInput},
            }).subscribe({
                next: (data: any) => {
                    this.showEditModal.set(false);
                    this._toastrService.success('Application Credentials created');
                    this._onSave$.next(data.data.createApplicationCredential);
                },
                error: (error) => {
                    this._toastrService.error(error);
                }
            });
        }

    }

}
