import type {Page,TripPanel} from './route.ts';

// Every existing hash belongs to one workspace area; no new routes are implied.
export const areas={
 'Home':['overview'],
 'Sales & CRM':['customers','inquiries','sales','proposals','archive'],
 'Travel Operations':['trips','bookings','calendar','portal'],
 'Commercial Intelligence':['suppliers','pricing','commercial'],
 'Finance':['commission-ledger'],
 'Communication & Marketing':['communications','campaigns'],
 'Automation':['tasks','alerts','agency-automation','rules','automation','reminders'],
 'Intelligence':['copilot','analytics','documents'],
} as const satisfies Record<string,readonly Page[]>;

export const moduleArea=new Map<Page,string>(Object.entries(areas).flatMap(([area,pages])=>pages.map(page=>[page,area] as const)));
export const tripPanelLabel:Record<TripPanel,string>={
 overview:'Overview',travelers:'Travelers',sourcing:'Suppliers',quotes:'Quotes',reservations:'Reservations & payments',
 itinerary:'Itinerary',documents:'Documents',commissions:'Commissions',guide:'Destination guide',publication:'Client pack',copilot:'Copilot',activity:'Activity',
};
