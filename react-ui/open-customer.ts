// Carries "open this customer" from another screen; the customers screen picks it up once.
import {routeHash} from './app/route.ts';

export const OPEN_CUSTOMER_KEY = 'atlas-open-customer';
export function openCustomer(id: string) {
  sessionStorage.setItem(OPEN_CUSTOMER_KEY, id);
  location.hash = routeHash({module: 'customers'});
}
