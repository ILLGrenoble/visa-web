import {Component, ElementRef, OnDestroy, OnInit, signal, ViewChild} from '@angular/core';
import {Title} from '@angular/platform-browser';
import {AccountService, AnalyticsService, Instance} from '@core';
import {ActivatedRoute, Router} from '@angular/router';
import {environment} from 'environments/environment';
import {takeUntil} from "rxjs/operators";
import {Subject, timer} from "rxjs";
import { SanitizerPipe } from '@shared';
import { ClarityIcons, ClrIcon, errorStandardIcon } from '@clr/angular';
import { CommonModule } from '@angular/common';

@Component({
    styleUrls: ['./jupyter.component.scss'],
    templateUrl: './jupyter.component.html',
    imports: [CommonModule, SanitizerPipe, ClrIcon],
})
export class JupyterComponent implements OnInit, OnDestroy {

    @ViewChild('jupyter_iframe') jupyterIframe: ElementRef;

    readonly instance = signal<Instance>(null);
    readonly error = signal<string>(null);
    readonly jupyterUrl = signal<string>(null);
    private _destroy$: Subject<boolean> = new Subject<boolean>();

    constructor(private route: ActivatedRoute,
                private accountService: AccountService,
                private analyticsService: AnalyticsService,
                private titleService: Title) {
        ClarityIcons.addIcons(errorStandardIcon);
    }

    public ngOnInit(): void {
        this.handleConnect();

        timer(0, 60000)
            .pipe(
                takeUntil(this._destroy$),
            )
            .subscribe(() => {
                this.verifyInstance();
            });
    }

    public ngOnDestroy(): void {
        this._destroy$.next(true);
        this._destroy$.unsubscribe();
    }

    private setInstance(instance: Instance): void {
        if (instance != null) {
            const title = `${instance.name} (${instance.id}) | Jupyter | VISA`;
            this.titleService.setTitle(title);
            this.analyticsService.trackPageView(title);
            this.instance.set(instance);

            const baseUrl = environment.paths.jupyter;
            this.jupyterUrl.set(`${baseUrl}/${instance.id}/lab`);

        } else {
            this.instance.set(null);
            this.jupyterUrl.set(null);
        }
    }

    public handleConnect(): void {
        const instanceId = this.route.snapshot.paramMap.get('id');
        this.updateInstance(instanceId);
    }

    private verifyInstance(): void {
        if (!this.instance()) {
            return;
        }
        this.updateInstance(this.instance().uid);
    }

    private updateInstance(uid: string): void {
        this.accountService.getInstance(uid).subscribe({
            next: (instance) => {
                this.setInstance(instance);
            },
            error: (error) => {
                this.setInstance(null);
                if (error.status === 404) {
                    this.error.set('The requested instance does not exist');

                } else {
                    this.error.set('Failed to connect to the instance');
                }
            }
        });
    }

    public resizeJupyter(retry?: number): void {
        retry = retry || 0;
        let jupyterMain;
        if (this.jupyterIframe) {
            jupyterMain = this.jupyterIframe.nativeElement.contentWindow.document.getElementById('main');
        }
        if (this.jupyterIframe == null || jupyterMain == null) {
            if (retry < 50) {
                setTimeout(() => {
                    this.resizeJupyter.call(this, ++retry);
                }, 200);
            }
        } else {
            jupyterMain.style.height = '100vh';
        }
    }

}
