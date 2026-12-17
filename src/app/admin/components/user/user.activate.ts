import {ActivatedRouteSnapshot, CanActivateFn, Router} from '@angular/router';
import {Observable} from 'rxjs';
import {inject} from '@angular/core';
import {Instance} from '../../graphql';
import {Apollo} from 'apollo-angular';
import gql from 'graphql-tag';
import {map} from 'rxjs/operators';
import {ToastrService} from '@openng/ngx-toastr';

export const userActivate: CanActivateFn = (route: ActivatedRouteSnapshot): Observable<boolean> => {
    const apollo = inject(Apollo);
    const router = inject(Router);
    const toastrService = inject(ToastrService);

    return apollo.query<Instance>({
        query: gql`
              query User($id: String!) {
                user(id: $id) {
                    id
                  }
                }
              `,
        variables: {
            id: route.params.id,
        },
    }).pipe(
        map((response) => {
            if (response.data) {
                return true;
            } else {
                router.navigate(['/admin']);
                toastrService.error('User not found');
                return false;
            }
        })
    );

}
