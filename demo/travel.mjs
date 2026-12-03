import {seedShowcaseTravel as seedTravel,addCustomer,addTrip,addBooking,recordPayment,addItem,travelerView,paymentReminders} from './core/travel.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const euro=c=>new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR'}).format(c/100);
const field=(name,label,type='text',value='')=>'<label>'+label+'<input required name="'+name+'" type="'+type+'" value="'+esc(value)+'"></label>';
const select=(name,label,rows,display)=>'<label>'+label+'<select required name="'+name+'"><option value="">Select…</option>'+rows.map(r=>'<option value="'+esc(r.id)+'">'+esc(display(r))+'</option>').join('')+'</select></label>';
const table=(heads,rows)=>'<div class="table-wrap"><table><thead><tr>'+heads.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const form=(id,fields,label)=>'<form class="form-grid" id="'+id+'">'+fields+'<button>'+label+'</button></form>';
const panel=(title,body)=>'<div class="panel"><h2>'+title+'</h2>'+body+'</div>';
export function renderTravel(view,page,workspace,change,refresh,say){
 const t=workspace.travel??seedTravel();
 const tripName=r=>r.destination+' · '+r.start;
 const tripSelect=()=>select('trip','Trip',t.trips,tripName);
 const bind=(id,fn)=>{const el=view.querySelector('#'+id);if(!el)return;el.onsubmit=async e=>{e.preventDefault();const f=new FormData(el);const get=k=>String(f.get(k)??'');if(await change(s=>({...s,travel:fn(s.travel??seedTravel(),get)}))){refresh();say('Saved locally.');}};};
 const intro='<p class="muted">Synthetic travel records only. No bookings, payments or messages are sent externally.</p>';
 if(page==='customers'){
 view.innerHTML='<h1>Customers</h1>'+intro+panel('New demo customer',form('customer',field('name','Name'),'Add customer'))+panel('Customer directory',table(['Customer','Trips'],t.customers.map(c=>[c.name,t.trips.filter(x=>x.customerId===c.id).length])));
 bind('customer',(s,g)=>addCustomer(s,crypto.randomUUID(),g('name')));
 }else if(page==='trips'){
 view.innerHTML='<h1>Trips & itineraries</h1>'+intro+panel('Plan a trip',form('trip',select('customer','Customer',t.customers,r=>r.name)+field('destination','Destination')+field('start','Start','date')+field('end','End','date'),'Create trip'))+panel('Trips',table(['Destination','Customer','Start','End'],t.trips.map(r=>[r.destination,t.customers.find(c=>c.id===r.customerId)?.name,r.start,r.end])))+panel('Add itinerary activity',form('item',tripSelect()+field('date','Date','date')+field('title','Activity'),'Add activity'))+panel('Itinerary',table(['Trip','Date','Activity'],t.items.map(i=>[t.trips.find(r=>r.id===i.tripId)?.destination,i.date,i.title])));
 bind('trip',(s,g)=>addTrip(s,crypto.randomUUID(),g('customer'),g('destination'),g('start'),g('end')));
 bind('item',(s,g)=>addItem(s,crypto.randomUUID(),g('trip'),g('date'),g('title')));
 }else if(page==='bookings'){
 view.innerHTML='<h1>Bookings & payments</h1>'+intro+panel('Record example booking',form('booking',tripSelect()+field('title','Description')+field('total','Total EUR')+field('paid','Paid EUR','text','0'),'Add booking'))+panel('Booking register',table(['Description','Trip','Total','Paid','Outstanding'],t.bookings.map(b=>[b.title,t.trips.find(x=>x.id===b.tripId)?.destination,euro(b.total),euro(b.paid),euro(b.total-b.paid)])))+panel('Record simulated payment',form('payment',select('booking','Booking',t.bookings.filter(b=>b.paid<b.total),r=>r.title)+field('amount','Amount EUR')+field('receipt','Receipt reference'),'Record payment'));
 bind('booking',(s,g)=>addBooking(s,crypto.randomUUID(),g('trip'),g('title'),g('total'),g('paid')));
 bind('payment',(s,g)=>recordPayment(s,g('booking'),g('amount'),new Date().toISOString(),g('receipt')));
 }else if(page==='portal'){
 view.innerHTML='<h1>Traveler portal preview</h1><p class="muted">Read-only local preview, not a secured or shareable traveler link.</p>'+panel('Choose a demo trip',select('portalTrip','Trip',t.trips,tripName)+'<div id="portalDetails"></div>');
 const input=view.querySelector('[name=portalTrip]'),out=view.querySelector('#portalDetails');
 input.onchange=()=>{if(!input.value){out.textContent='';return;}const r=travelerView(t,input.value);out.innerHTML='<h2>'+esc(r.destination)+'</h2><p>'+esc(r.start)+' to '+esc(r.end)+'</p><p>Outstanding: '+euro(r.outstanding)+'</p>'+table(['Date','Activity'],r.items.map(i=>[i.date,i.title]))+table(['Booking','Total','Paid'],r.bookings.map(b=>[b.title,euro(b.total),euro(b.paid)]));};if(t.trips.length){input.value=t.trips[0].id;input.onchange();}
 }else{
 view.innerHTML='<h1>Payment reminder simulation</h1>'+intro+panel('Run a dry run',form('reminders',field('today','Reference date','date','2027-03-15')+field('days','Days ahead','number','30'),'Preview reminders')+'<div id="reminderResults" aria-live="polite"></div>');
 view.querySelector('#reminders').onsubmit=e=>{e.preventDefault();try{const f=new FormData(e.target),r=paymentReminders(t,String(f.get('today')),Number(f.get('days')));view.querySelector('#reminderResults').innerHTML='<p>'+r.length+' reminder candidates. No messages sent.</p>'+table(['Trip','Departure','Outstanding'],r.map(x=>[x.destination,x.start,euro(x.outstanding)]));}catch(err){say(err.message,true);}};
 }
}
