import {createQuote,QuoteLeadChoiceRequired} from './core/application/quotes.js';
const legacyOnly=fn=>{try{return fn();}catch(e){if(e instanceof QuoteLeadChoiceRequired)throw new Error('Several open inquiries match this trip. Create the quote from the travel file in the main interface to choose one. Nothing was saved.');throw e;}};
import {inspectDocument,reviewedActivity,addProposal,approveProposal,proposalText} from './core/documents.js';
import {seedShowcaseTravel as seedTravel,addItem} from './core/travel.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const sample='Example voucher\nActivity: Park day\nDate: 2027-04-04\nTotal EUR: 120.50';
export function renderDocuments(view,page,state,change,refresh,say){
 const travel=state.travel??seedTravel();
 const options=travel.trips.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.destination+' · '+t.start)+'</option>').join('');
 const tripSelect='<label>Trip <select name="trip" required><option value="">Select…</option>'+options+'</select></label>';
 const q=id=>view.querySelector('#'+id);
 if(page==='documents'){
  view.innerHTML='<h1>Document intelligence</h1><p class="muted">Deterministic extraction from explicitly labeled text (English or Spanish). Use synthetic or authorized text only. Source text is not saved. PDF/OCR and free-form AI extraction are not available.</p><div class="panel"><form id="inspect"><label for="sourceText">Document text</label><textarea id="sourceText" maxlength="20000" rows="8" required></textarea><p><button>Inspect document</button> <button type="button" class="secondary" id="sampleText">Load example</button></p></form><div id="findings" aria-live="polite"></div></div>';
  const source=q('sourceText'),out=q('findings');
  const clear=()=>{out.replaceChildren();};
  source.oninput=clear;
  q('sampleText').onclick=()=>{source.value=sample;clear();};
  q('inspect').onsubmit=e=>{e.preventDefault();clear();try{
   const snapshot=source.value,r=inspectDocument(snapshot);
   out.innerHTML='<h2>Extracted fields</h2>'+Object.entries(r).map(([name,f])=>'<p><strong>'+esc(name)+'</strong>: '+esc(f.value??f.issue)+'</p><ul>'+f.evidence.map(v=>'<li>Line '+v.line+': '+esc(v.excerpt)+'</li>').join('')+'</ul>').join('')+(r.title.value&&r.date.value?'<form id="apply" class="form-grid">'+tripSelect+'<label><span>Review extracted activity</span><span><input type="checkbox" name="approved" required> I reviewed the source and date</span></label><button>Add planned activity</button></form>':'<p>Title and date must be unambiguous before applying.</p>');
   const apply=q('apply');
   if(apply)apply.onsubmit=async ev=>{ev.preventDefault();try{
    if(source.value!==snapshot)throw Error('Reinspect changed source.');
    const f=new FormData(apply),item=reviewedActivity(snapshot,{title:r.title.value,date:r.date.value,approved:f.get('approved')==='on'});
    if(await change(s=>({...s,travel:addItem(s.travel??seedTravel(),crypto.randomUUID(),String(f.get('trip')),item.date,item.title)}))){clear();source.value='';say('Planned activity added. No booking was confirmed.');}
   }catch(err){say(err.message,true);}};
  }catch(err){say(err.message,true);}};
 }else{
  const rows=state.proposals??[];
  view.innerHTML='<h1>Commercial proposals</h1><p class="muted">Manual, single-line EUR quote drafts for example trips. Approval is internal review, not customer acceptance or a booking.</p><div class="panel"><form id="draft" class="form-grid">'+tripSelect+'<label>Description<input name="title" maxlength="180" required></label><label>Total EUR<input name="amount" required inputmode="decimal"></label><button>Create draft</button></form></div><div class="panel"><h2>Proposals</h2><div class="table-wrap"><table><thead><tr><th>Trip</th><th>Description</th><th>Total EUR</th><th>Status</th><th>Action</th></tr></thead><tbody>'+rows.map(p=>'<tr><td>'+esc(travel.trips.find(t=>t.id===p.tripId)?.destination??'Unknown')+'</td><td>'+esc(p.title)+'</td><td>'+esc((p.amountCents/100).toFixed(2))+'</td><td>'+esc(p.status)+'</td><td><button data-proposal="'+esc(p.id)+'">'+(p.status==='draft'?'Approve':'Preview text')+'</button></td></tr>').join('')+'</tbody></table></div><div id="export" aria-live="polite"></div></div>';
  q('draft').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target);// Legacy keeps automatic linking only; several open inquiries must be resolved in the main interface.
  if(await change(s=>({...s,...legacyOnly(()=>createQuote(s,s.travel??seedTravel(),{kind:'quick',id:crypto.randomUUID(),tripId:String(f.get('trip')),title:String(f.get('title')),amount:String(f.get('amount'))}))}))){refresh();say('Proposal draft created.');}};
  view.querySelectorAll('[data-proposal]').forEach(button=>button.onclick=async()=>{const p=rows.find(x=>x.id===button.dataset.proposal);if(!p)return;if(p.status==='draft'){if(confirm('Approve this example proposal for internal review?')&&await change(s=>({...s,proposals:approveProposal(s.proposals??[],p.id)}))){refresh();say('Approved locally. Nothing sent.');}}else{const trip=travel.trips.find(t=>t.id===p.tripId);if(!trip){say('Trip not found.',true);return;}const out=q('export');out.innerHTML='<label for="proposalText">Approved text (copy manually)</label><textarea id="proposalText" readonly rows="6"></textarea>';q('proposalText').value=proposalText(p,trip.destination);}});
 }
}
