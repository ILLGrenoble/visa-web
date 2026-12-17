import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import {AnalyticsService, ApplicationState, ConfigService, DocumentationSection, selectLoggedInUser, User} from '@core';
import {Observable, Subject} from 'rxjs';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {Title} from '@angular/platform-browser';
import {Store} from '@ngrx/store';
import {takeUntil} from "rxjs/operators";
import { CommonModule } from '@angular/common';

@Component({
    selector: 'visa-documentation',
    styleUrls: ['./documentation.component.scss'],
    templateUrl: './documentation.component.html',
    imports: [RouterLink, CommonModule]
})
export class DocumentationComponent implements OnInit, OnDestroy {

    private _contactEmail;

    private _user$: Observable<User>;

    readonly sections = signal<DocumentationSection[]>(null);

    private _destroy$: Subject<boolean> = new Subject<boolean>();

    get contactEmail(): string {
        return this._contactEmail;
    }

    constructor(private route: ActivatedRoute,
                private titleService: Title,
                private analyticsService: AnalyticsService,
                store: Store<ApplicationState>,
                private configService: ConfigService) {
        this._user$ = store.select(selectLoggedInUser);
    }

    ngOnInit(): void {
        const title = `Help | VISA`;
        this.titleService.setTitle(title);
        this.analyticsService.trackPageView(title);

        this.configService.configuration$()
            .pipe(takeUntil(this._destroy$))
            .subscribe((config) => {
                this._contactEmail = config.contactEmail;
            });

        this._user$.subscribe(user => {
            // Remove any items that are not valid for the roles of the user
            this.sections.set(this.route.snapshot.data.sections.map((section: DocumentationSection) => {
                section.items = section.items.filter(item => {
                    return item.roles == null || (user != null && user.hasAnyRole(item.roles));
                });
                return section;
            }));
        });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }
}
