const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const eligibility=v=>v===true?'Yes':v===false?'No':'Unknown';
export function renderSupplierDetails(view,state){
 const suppliers=state.suppliers;
 view.innerHTML='<h1>Supplier profiles</h1><p class="muted">Research provenance and data completeness. Raw contracts, contact details, source URLs and commission percentages are not persisted by this public demo.</p><div class="panel"><label>Supplier <select id="profile"><option value="">Select…</option>'+suppliers.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.name)+'</option>').join('')+'</select></label><div id="profileResult"></div></div>';
 const selector=view.querySelector('#profile'),out=view.querySelector('#profileResult');
 selector.onchange=()=>{const s=suppliers.find(x=>x.id===selector.value);if(!s){out.replaceChildren();return;}const d=s.details;
 const rows=[['Category',s.category],['Record type',s.kind],['Origin',s.origin],['Registration',s.registration],['Spain eligibility',eligibility(s.eligibility)],['Research score',s.score??'Unknown'],['EU eligibility',eligibility(d?.euEligibility)],['Brands',d?.brands.join(', ')||'Not imported'],['Research priority',d?.priority??'Unknown'],['Commission records',d?.commissionRows??'Not imported'],['Commission records without gross/min/max',d?.unknownCommissionRows??'Not imported'],['Pending fields',d?.pendingFields.join(', ')||'Not available'],['Source references (IDs only)',d?.sourceIds.join(', ')||'Not imported']];
 out.innerHTML='<h2>'+esc(s.name)+'</h2><dl>'+rows.map(([k,v])=>'<dt><strong>'+esc(k)+'</strong></dt><dd>'+esc(v)+'</dd>').join('')+'</dl><p>Research data is not a verified commercial agreement.</p>';};
}
