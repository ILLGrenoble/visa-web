import { Component, Inject, Input, OnInit, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import {
    AccountService,
    ConfigService,
    Configuration,
    Instance,
    Member,
    PersonalAccessToken,
    User,
} from '@core';
import {Observable} from 'rxjs';
import {filter, map} from 'rxjs/operators';
import {ToastrService} from '@openng/ngx-toastr';
import { CommonModule } from '@angular/common';
import { NgSelectModule } from '@ng-select/ng-select';
import {
    ClarityIcons,
    ClarityModule,
    ClrIcon,
    copyToClipboardIcon,
    exclamationTriangleIcon,
    trashIcon,
} from '@clr/angular';
import { FormsModule } from '@angular/forms';
import { NgPipesModule } from 'ngx-pipes';

@Component({
    selector: 'visa-instance-list-members-dialog',
    templateUrl: 'members.component.html',
    styleUrls: ['./members.component.scss'],
    imports: [CommonModule, MatDialogModule, NgSelectModule, ClrIcon, ClarityModule, FormsModule, NgPipesModule],
})
export class MembersDialog implements OnInit {

    private _configuration: Configuration;

    @Input()
    public instance: Instance;

    public $users: Observable<{ value: User, label: string }[]>;
    public $sciSupportUsers: Observable<{ value: User, label: string }[]>;

    public selectedUser: User;
    public selectedSupportUser: User;

    public members = signal<Member[]>(null);
    public personalAccessTokens = signal<PersonalAccessToken[]>(null);


    public roles = [
        {
            id: 'OWNER',
            value: 'Owner',
        },
        {
            id: 'USER',
            value: 'Full control',
        },
        {
            id: 'GUEST',
            value: 'Guest',
        },
    ];
    public selectedRole = this.roles[1];
    public selectedSupportRole = this.roles[1];

    public publicAccessTokenEnabled = signal<boolean>(false);
    public instanceHasPublicAccessToken = signal<boolean>(false);
    public publicAccessRole = this.roles[1];
    public showPublicAccessToken = false;

    constructor(private accountService: AccountService,
                configService: ConfigService,
                private toastr: ToastrService,
                private dialogRef: MatDialogRef<MembersDialog>,
                @Inject(MAT_DIALOG_DATA)
                data: { instance: Instance }) {

        ClarityIcons.addIcons(exclamationTriangleIcon, copyToClipboardIcon, trashIcon);

        configService.configuration$().subscribe(configuration => {
            this._configuration = configuration;
            this.updateInstance(data.instance);
            this.showPublicAccessToken = configuration.instance.publicAccessTokenEnabled;
        })
    }

    public ngOnInit(): void {
        this.loadUsers();
        this.loadScientificSupportUsers();
        this.loadMembers();
        this.loadPersonalAccessTokens();

        this.dialogRef.keydownEvents().pipe(filter(event => event.key === 'Escape')).subscribe(() => this.dialogRef.close());
        this.dialogRef.backdropClick().subscribe(() => this.dialogRef.close());
    }

    /**
     * Add a new member to the instance
     */
    public handleAdd(): void {
        const member = Member.create(this.selectedUser, this.selectedRole.id);
        if (this.isMember(this.selectedUser)) {
            this.showNotification('User selected is already a member of this instance');
        } else {
            this.accountService.createMemberForInstance(this.instance, member).subscribe(() => {
                this.loadMembers();
                this.showNotification('Successfully added member');
                this.selectedUser = null;
            });
        }
    }

    /**
     * Add a new member to the instance
     */
    public handleAddSupport(): void {
        const member = Member.create(this.selectedSupportUser, this.selectedSupportRole.id);
        if (this.isMember(this.selectedSupportUser)) {
            this.showNotification('User selected is already a member of this instance');
        } else {
            this.accountService.createMemberForInstance(this.instance, member).subscribe(() => {
                this.loadMembers();
                this.showNotification('Successfully added member');
                this.selectedSupportUser = null;
            });
        }
    }

    public handleClose(): void {
        this.dialogRef.close();
    }

    public getRoles(member: Member): any {
        if (member.isRole('OWNER') || !this.instance.membership.isRole('OWNER')) {
            return this.roles;
        }
        return this.roles.filter((role) => role.id !== 'OWNER');
    }

    /**
     * Remove the member from the instance
     */
    public handleRemove($event, member): void {
        const confirmation = window.confirm('Are you sure you want to remove this member from your instance?');
        if (confirmation) {
            this.accountService.deleteMemberFromInstance(this.instance, member).subscribe(() => {
                this.loadMembers();
                this.showNotification('Deleted member');
            });
        }
    }

    /**
     * Update the members role
     */
    public handleRoleChange($event, member): void {
        this.accountService.updateMemberForInstance(this.instance, member).subscribe({
            next: () => {
                this.showNotification('Successfully updated members role');
                this.loadMembers();
            },
            error: () => {
                this.loadMembers();
            }
        });
    }

    private isMember(user: User): Member {
        return this.members().find((member) => member.user.id === user.id);
    }

    private showNotification(text: string): void {
        this.toastr.success(text);
    }

    private loadUsers(): void {
        this.$users = this.accountService.getExperimentalTeamForInstance(this.instance).pipe(map((users: User[]) => {
            if (users.length > 0) {
                return users.map(this.toOption);
            }
            return [];
        }));
    }

    private loadScientificSupportUsers(): void {
        this.$sciSupportUsers = this.accountService.getScientificSupportUsers().pipe(map((users: User[]) => {
            return users.map(this.toSupportOption);
        }));
    }

    private loadMembers(): void {
        this.accountService.getMembersForInstance(this.instance).subscribe((members) => {
            this.members.set(members);
        });
    }

    private loadPersonalAccessTokens(): void {
        this.accountService.getPersonalAccessTokens(this.instance).subscribe((tokens) => {
            this.personalAccessTokens.set(tokens);
        });
    }

    private toOption(user: User): { value: User, label: string } {
        return {
            value: user,
            label: user.affiliation != null ? `${user.fullName} (${user.affiliation.name})` : `${user.fullName}`,
        };
    }

    private toSupportOption(user: User): { value: User, label: string } {
        return {
            value: user,
            label: user.humanReadableSupportRole != null ? `${user.fullName} (${user.humanReadableSupportRole})` : `${user.fullName}`,
        };
    }

    public onUnrestrictedAccessChanged(): void {
        this.accountService.updateInstance(this.instance, {
            name: this.instance.name,
            comments: this.instance.comments,
            screenWidth: this.instance.screenWidth,
            screenHeight: this.instance.screenHeight,
            keyboardLayout: this.instance.keyboardLayout,
            unrestrictedAccess: this.instance.unrestrictedAccess,
            vdiProtocolId: this.instance.vdiProtocol.id,
        }).subscribe((instance) => {
            this.updateInstance(instance);
            this.showNotification('Member access has been updated');
        });
    }

    public onPublicAccessTokenToggled(): void {
        if (this.publicAccessTokenEnabled()) {
            this.accountService.createPublicAccessToken(this.instance, this.publicAccessRole.id).subscribe({
                next: (instance) => {
                    this.updateInstance(instance);
                    this.showNotification('The public access link is active for this instance');
                },
                error: () => {
                    this.publicAccessTokenEnabled.set(false);
                    this.toastr.error('Could not activate the public access link for this instance');
                }
            });
        } else {
            this.accountService.deletePublicAccessToken(this.instance).subscribe({
                next: (instance) => {
                    this.updateInstance(instance);
                    this.showNotification('The public access link was removed for this instance');
                },
                error: () => {
                    this.publicAccessTokenEnabled.set(true);
                    this.toastr.error('Could not deactivate the public access link for this instance');
                }
            });

        }
    }

    public onPublicAccessRoleChanged(): void {
        if (this.publicAccessTokenEnabled()) {
            this.accountService.updatePublicAccessToken(this.instance, this.publicAccessRole.id).subscribe({
                next: (instance) => {
                    this.updateInstance(instance);
                    this.showNotification('The public access link has been updated');
                },
                error: () => {
                    this.toastr.error('Could not update the public access link');
                }
            });
        }
    }

    public copyPublicUrlToClipboard(): void {
        this.copyTokenLink(this.instance.publicAccessToken);
    }

    public createPersonalAccessToken(): void {
        const nTokens = this.personalAccessTokens().length;
        const tokenId = nTokens > 0 ? this.personalAccessTokens()[nTokens - 1].id + 1 : 1;
        const tokenName = `Instance invitation link ${tokenId}`;
        this.accountService.createPersonalAccessToken(this.instance, tokenName, this.roles[1].id).subscribe({
            next: (token) => {
                const tokens = [...this.personalAccessTokens(), token];
                this.personalAccessTokens.set(tokens);
                this.showNotification('The personal invitation link has been created');
            },
            error: () => {
                this.toastr.error('Could not create a personal invitation link');
            }
        });
    }

    public onPersonalAccessTokenChanged(token: PersonalAccessToken): void {
        this.accountService.updatePersonalAccessToken(this.instance, token).subscribe({
            next: (token) => {
                const existingToken = this.personalAccessTokens().find((it) => it.id === token.id);
                existingToken.name = token.name;
                existingToken.role = token.role;
                this.showNotification('Updated the personal invitation link');
            },
            error: () => {
                this.toastr.error('Could not update the personal invitation link');
            }
        });
    }

    public deletePersonalAccessUrlToClipboard(token: PersonalAccessToken): void {
        this.accountService.deletePersonalAccessToken(this.instance, token.id).subscribe({
            next: () => {
                this.personalAccessTokens.set(this.personalAccessTokens().filter((it) => it.id !== token.id));
                this.showNotification('Deleted the personal invitation link');
            },
            error: () => {
                this.toastr.error('Could not delete the personal invitation link');
            }
        });
    }

    public copyPersonalAccessUrlToClipboard(token: PersonalAccessToken): void {
        this.copyTokenLink(token.token);
    }

    private updateInstance(instance: Instance): void {
        this.instance = instance;
        this.publicAccessTokenEnabled.set(instance.publicAccessToken != null);
        this.instanceHasPublicAccessToken.set(instance.publicAccessToken != null);
        this.publicAccessTokenEnabled.set(this.instance.publicAccessToken != null && this._configuration.instance.publicAccessTokenEnabled);
        this.publicAccessRole = this.instance.publicAccessRole != null ? this.roles.find(role => role.id === this.instance.publicAccessRole) : this.roles[1];
    }

    private copyTokenLink(token: string): void {
        const location = window.location;
        const protocol = location.protocol;
        const hostname = location.hostname;
        const port = location.port ? `:${location.port}` : '';

        const link = `${protocol}//${hostname}${port}/instances/${this.instance.uid}?access_token=${token}`;

        if (!navigator.clipboard) {
            this.fallbackCopyTextToClipboard(link);
            return;
        }
        navigator.clipboard.writeText(link).then(() => {
            this.showNotification('Link copied to the clipboard');
        }, () => {
            this.toastr.error('Failed to copy link to the clipboard');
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

        let successful = false;
        try {
            successful = document.execCommand('copy');
        } catch (err) {
        }

        if (successful) {
            this.showNotification('Link copied to the clipboard');
        } else {
            this.toastr.error('Failed to copy link to the clipboard');
        }

        document.body.removeChild(textArea);
    }

}
