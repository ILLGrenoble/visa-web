import {Component, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {Apollo} from 'apollo-angular';
import {User} from '../../graphql';
import gql from 'graphql-tag';
import { forkJoin, Observable, Subject} from 'rxjs';
import { filter, map, take, takeUntil } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { HeaderComponent } from '../../common';
import { UserEditComponent } from '../user-edit';
import { ClarityIcons, ClrDatagridModule, ClrIcon, pencilIcon } from '@clr/angular';
import { TabsModule } from '@shared';
import { UserExperimentsComponent } from '../user-experiments';
import { Store } from '@ngrx/store';
import { ApplicationState, selectLoggedInUser, User as CoreUser } from '@core';

@Component({
    selector: 'visa-admin-user',
    templateUrl: './user.component.html',
    imports: [CommonModule, HeaderComponent, UserEditComponent, RouterLink, ClrDatagridModule, ClrIcon, TabsModule, UserExperimentsComponent],
})
export class UserComponent implements OnInit, OnDestroy {

    readonly user = signal<User>(null);
    private _user$: Observable<CoreUser>;
    private _connectedUser: CoreUser;
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    private _modalData$ = new Subject<{ user: User, connectedUserId: string }>();

    get modalData$(): Subject<{ user: User, connectedUserId: string }> {
        return this._modalData$;
    }

    constructor(private apollo: Apollo,
                private route: ActivatedRoute,
                store: Store<ApplicationState>) {
        this._user$ = store.select(selectLoggedInUser).pipe(filter(user => !!user), take(1));
        ClarityIcons.addIcons(pencilIcon)
    }

    public ngOnInit(): void {
        this.refresh();
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    public handleEdit(): void {
        this.modalData$.next({user: this.user(), connectedUserId: this._connectedUser.id});
    }

    public refresh(): void {
        const id = this.route.snapshot.params.id;
        forkJoin({
            connectedUser: this._user$,
            user: this.apollo.query<any>({
                query: gql`
                query User($id: String!) {
                    user(id: $id) {
                        id
                        firstName
                        lastName
                        email
                        fullName
                        affiliation {
                            name
                        }
                        instanceQuota
                        lastSeenAt
                        activatedAt
                        activeUserRoles {
                            role {
                                id
                                name
                            }
                            expiresAt
                        }
                        groups {
                            id
                            name
                        }
                        instances {
                            id
                            name
                            uid
                            username
                            ipAddress
                            owner {
                                id
                            }
                            terminationDate
                        }
                    }
                }
                `,
                variables: {
                    id,
                },
            })
                .pipe(
                    map(({data}) => data.user),
                    takeUntil(this._destroy$)
                )
        }).subscribe(({user, connectedUser}) => {
            this.user.set(user);
            this._connectedUser = connectedUser;
        });
    }

    public onUserSaved(): void {
        this.refresh();
    }
}
