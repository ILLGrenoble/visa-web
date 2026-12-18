import {
    ApplicationConfig,
    importProvidersFrom,
    inject,
    LOCALE_ID,
    provideAppInitializer,
    provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { MarkedOptions, Tokens } from 'marked';
import { MARKED_OPTIONS, MarkedRenderer, provideMarkdown } from 'ngx-markdown';
import { provideStore } from '@ngrx/store';
import { provideEffects } from '@ngrx/effects';
import { AccountEffects } from './core/effects';
import {
    accountReducer,
    AnalyticsService,
    analyticsServiceInitializerFactory,
    AuthenticationService,
    authenticationServiceInitializerFactory,
    ConfigService,
    configServiceInitializerFactory,
    EventsGateway,
    eventsGatewayInitializerFactory,
    notificationsReducer,
    oauthInterceptorFn,
} from '@core';
import { OAuthModule } from 'angular-oauth2-oidc';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideToastr } from '@openng/ngx-toastr';
import { FullscreenOverlayContainer, OverlayContainer } from '@angular/cdk/overlay';
import { MAT_DIALOG_DEFAULT_OPTIONS } from '@angular/material/dialog';
import { CookieService } from 'ngx-cookie-service';
import { provideApollo } from 'apollo-angular';
import { HttpLink } from 'apollo-angular/http';
import { environment } from 'environments/environment';
import { InMemoryCache } from '@apollo/client';
import { provideHighcharts } from 'highcharts-angular';
import { registerLocaleData } from '@angular/common';
import localeEnGB from '@angular/common/locales/en-GB';

registerLocaleData(localeEnGB);

declare module "@apollo/client" {
    namespace ApolloClient {
        namespace DeclareDefaultOptions {
            interface WatchQuery {
                errorPolicy: "ignore";
            }
            interface Query {
                errorPolicy: "all";
            }
        }
    }
}

export function markedOptionsFactory(): MarkedOptions {
    const renderer = new MarkedRenderer();

    renderer.image = ({ href, title, text, tokens }: Tokens.Image) => {
        const renderCaption = () => {
            if (text && text.length > 0) {
                return `<figcaption class="md-figcaption">${text}</figcaption>`;
            }
            return '';
        };
        return `
        <figure class="md-figure">
            <span class="md-wrapper">
                <a  href="${href}" style="display: block" target="_blank" rel="noopener">
                    <img class="md-image" alt="${title}" title="${text}" src="${href}"/>
                </a>
            </span>
            ${renderCaption()}
        </figure>
        `;
    };

    renderer.link = ({href, title, text, tokens, autolink}: Tokens.Link) => {
        return `
            <a href="${href}" target="_blank">${text}</a>
        `;
    };

    return {
        renderer,
        gfm: true,
        breaks: false,
        pedantic: false,
    };
}

export const appConfig: ApplicationConfig = {
    providers: [
        provideBrowserGlobalErrorListeners(),
        provideRouter(routes),
        provideHttpClient(withInterceptors([oauthInterceptorFn])),
        importProvidersFrom(
            OAuthModule.forRoot({
                resourceServer: {
                    sendAccessToken: true,
                    customUrlValidation: (url) => {
                        const excludedUrls = ['/api/docs/(.*)+', '/api/configuration'];
                        for (const excludedUrl of excludedUrls) {
                            if (url.match(excludedUrl)) {
                                return false;
                            }
                        }
                        return true;
                    },
                },
            }),
        ),
        provideToastr({
            positionClass: 'toast-bottom-right',
        }),
        provideAppInitializer(() => {
            const initializerFn = configServiceInitializerFactory(inject(ConfigService));
            return initializerFn();
        }),
        provideAppInitializer(() => {
            const initializerFn = authenticationServiceInitializerFactory(
                inject(AuthenticationService),
            );
            return initializerFn();
        }),
        provideAppInitializer(() => {
            const initializerFn = eventsGatewayInitializerFactory(inject(EventsGateway));
            return initializerFn();
        }),
        provideAppInitializer(() => {
            const initializerFn = analyticsServiceInitializerFactory(inject(AnalyticsService));
            return initializerFn();
        }),
        provideApollo(() => {
            const httpLink = inject(HttpLink);
            return {
                cache: new InMemoryCache(),
                defaultOptions: {
                    watchQuery: {
                        fetchPolicy: 'no-cache',
                        errorPolicy: 'ignore',
                    },
                    query: {
                        fetchPolicy: 'no-cache',
                        errorPolicy: 'all',
                    },
                },
                link: httpLink.create({
                    uri: `${window.location.origin}${environment.paths.graphql}`,
                    withCredentials: true
                }),
            };
        }),
        provideHighcharts(),
        provideMarkdown({
            markedOptions: {
                provide: MARKED_OPTIONS,
                useFactory: markedOptionsFactory,
            },
        }),
        CookieService,
        provideStore({ account: accountReducer, notifications: notificationsReducer }),
        provideEffects(AccountEffects),
        {provide: OverlayContainer, useClass: FullscreenOverlayContainer},
        {provide: MAT_DIALOG_DEFAULT_OPTIONS, useValue: {disableClose: true, hasBackdrop: true}},
        {provide: LOCALE_ID, useValue: 'en-GB'},
    ],
};
