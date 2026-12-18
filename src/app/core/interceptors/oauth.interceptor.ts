import { HttpEvent, HttpHandlerFn, HttpRequest } from '@angular/common/http';
import { Observable } from 'rxjs';
import { inject } from '@angular/core';
import {
    DefaultOAuthInterceptor,
    OAuthModuleConfig,
    OAuthResourceServerErrorHandler,
    OAuthService,
} from 'angular-oauth2-oidc';

export function oauthInterceptorFn(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> {
    // SC: Surely I don't need to do this...
    //     ... anyone who manages to get the DefaultOAuthInterceptor to run without this wins a beer

    const oauthService = inject(OAuthService);
    const errorHandler = inject(OAuthResourceServerErrorHandler);
    const config = inject(OAuthModuleConfig);

    const oauthInterceptor = new DefaultOAuthInterceptor(oauthService, errorHandler, config);

    return oauthInterceptor.intercept(req, {
        handle(req: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
            return next(req);
        },
    });
}
