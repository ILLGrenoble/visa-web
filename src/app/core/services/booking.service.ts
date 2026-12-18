import {HttpClient} from '@angular/common/http';
import {Injectable} from '@angular/core';
import {environment} from 'environments/environment';
import {Observable} from 'rxjs';
import {map} from 'rxjs/operators';
import {
    AccountBookingAccess, AccountBookingRequests,
    BookingFlavourConfiguration,
    BookingRequest,
    BookingToken,
    FlavourAvailabilitiesFuture, User
} from '../models';
import {ObjectMapperService} from './object-mapper.service';
import {Response} from "./visa-response";

export type BookingFlavourRequestInput = {
    flavourId: number;
    quantity: number;
}

export type BookingRequestInput = {
    uid?: string;
    startDate: string;
    endDate: string;
    name: string;
    comments: string;
    flavourRequests: BookingFlavourRequestInput[];
    requestValidation?: boolean;
}

@Injectable({
    providedIn: 'root',
})
export class BookingService {
    constructor(private http: HttpClient,
                private objectMapper: ObjectMapperService) {
    }

    public getAccess(): Observable<AccountBookingAccess> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/access`;
        return this.http.get<Response<AccountBookingAccess>>(url)
            .pipe(map((result) => {
                const data = result.data;
                return this.objectMapper.deserialize(data, AccountBookingAccess);
            }));
    }

    public getFlavourConfigurations(): Observable<BookingFlavourConfiguration[]> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/flavour-configurations`;
        return this.http.get<Response<BookingFlavourConfiguration[]>>(url)
            .pipe(
                map(({data}) => {
                    return data.map(element => this.objectMapper.deserialize(element, BookingFlavourConfiguration))
                })
            );
    }

    public getBookingRequests(): Observable<AccountBookingRequests> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings`;
        return this.http.get<Response<AccountBookingRequests>>(url)
            .pipe(
                map(({data}) => {
                    return this.objectMapper.deserialize(data, AccountBookingRequests);
                })
            );
    }

    public getBookingRequest(uid: string): Observable<BookingRequest> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/${uid}`;
        return this.http.get<Response<BookingRequest>>(url)
            .pipe(
                map(({data}) => {
                    return this.objectMapper.deserialize(data, BookingRequest);
                })
            );
    }

    public deleteBookingRequest(uid: string): Observable<BookingRequest> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/${uid}`;
        return this.http.delete<Response<BookingRequest>>(url)
            .pipe(
                map(({data}) => {
                    return this.objectMapper.deserialize(data, BookingRequest);
                })
            );
    }

    public createOrUpdateBookingRequest(input: BookingRequestInput): Observable<{data?: BookingRequest, errors?: string[]}> {
        if (input.uid != null) {
            const baseUrl = environment.paths.api;
            const url = `${baseUrl}/account/bookings/${input.uid}`;
            return this.http.put<Response<BookingRequest>>(url, input)
                .pipe(map((result) => {
                    if (result.data) {
                        return {data: this.objectMapper.deserialize(result.data, BookingRequest)}
                    }
                    return {errors: result.errors}
                }));

        } else {
            const baseUrl = environment.paths.api;
            const url = `${baseUrl}/account/bookings`;
            return this.http.post<Response<BookingRequest>>(url, input)
                .pipe(map((result) => {
                    if (result.data) {
                        return {data: this.objectMapper.deserialize(result.data, BookingRequest)}
                    }
                    return {errors: result.errors}
                }));

        }
    }

    public addBookingRequestOrganiser(booking: BookingRequest, organiser: User): Observable<BookingRequest> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/${booking.uid}/organisers`;
        const body = {
            userId: organiser.id,
        };
        return this.http.post<Response<BookingRequest>>(url, body)
            .pipe(map(({data}) => {
                return this.objectMapper.deserialize(data, BookingRequest);
            }));
    }

    public removeBookingRequestOrganiser(booking: BookingRequest, organiser: User): Observable<BookingRequest> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/${booking.uid}/organisers/${organiser.id}`;
        return this.http.delete<Response<BookingRequest>>(url)
            .pipe(map(({data}) => {
                return this.objectMapper.deserialize(data, BookingRequest);
            }));
    }

    public getBookingTokensForBookingRequestUid(uid: string): Observable<BookingToken[]> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/${uid}/tokens`;
        return this.http.get<Response<BookingToken[]>>(url)
            .pipe(
                map(({data}) => {
                    return data.map(element => this.objectMapper.deserialize(element, BookingToken))
                })
            );
    }

    public getAssignedBookingTokens(): Observable<BookingToken[]> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/tokens`;
        return this.http.get<Response<BookingToken[]>>(url)
            .pipe(
                map(({data}) => {
                    return data.map(element => this.objectMapper.deserialize(element, BookingToken))
                })
            );
    }

    public getAssignedBookingTokenByUid(uid: string): Observable<BookingToken> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/tokens/${uid}`;
        return this.http.get<Response<BookingToken>>(url)
            .pipe(
                map(({data}) => {
                    return this.objectMapper.deserialize(data, BookingToken);
                })
            );
    }

    public updateBookingRequestTokens(uid: string, input: {id: number, ownerId: string, checkId: string}[]): Observable<BookingToken[]> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/${uid}/tokens`;
        return this.http.put<Response<BookingToken[]>>(url, input)
            .pipe(
                map(({data}) => {
                    return data.map(element => this.objectMapper.deserialize(element, BookingToken))
                })
            );
    }

    public getFlavourAvailabilities(startDate: string, endDate: string): Observable<FlavourAvailabilitiesFuture[]> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/flavours/availabilities`;
        return this.http.get<Response<FlavourAvailabilitiesFuture[]>>(url, {params: {startDate, endDate}})
            .pipe(
                map(({data}) => {
                    return data.map(element => this.objectMapper.deserialize(element, FlavourAvailabilitiesFuture))
                })
            );
    }

    public calculateFlavourAvailabilities(input: BookingRequestInput): Observable<FlavourAvailabilitiesFuture[]> {
        const baseUrl = environment.paths.api;
        const url = `${baseUrl}/account/bookings/flavours/availabilities`;
        return this.http.post<Response<FlavourAvailabilitiesFuture[]>>(url, input)
            .pipe(
                map(({data}) => {
                    return data.map(element => this.objectMapper.deserialize(element, FlavourAvailabilitiesFuture))
                })
            );
    }

}
