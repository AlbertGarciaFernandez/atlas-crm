import {moduleArea,moduleLabels} from '../react-ui/app/navigation.ts';

const areaByLabel=new Map(Array.from(moduleArea,([key,area])=>[moduleLabels[key],area]));

// Navigate through the real menu; legacy is intentionally still a flat list.
export async function openModule(page,label){
 const side=page.getByRole('complementary');
 if(new URL(page.url()).pathname.endsWith('/legacy.html')){
  await page.getByRole('button',{name:label,exact:true}).click();return;
 }
 const mobile=side.getByRole('button',{name:'Toggle navigation'});
 if(await mobile.isVisible()&&await mobile.getAttribute('aria-expanded')==='false')await mobile.click();
 // Screens without their own menu entry are reached by address.
 const hidden={'Customer request form':'intake','Archived inquiries':'archive','Commercial workflow':'commercial'}[label];
 if(hidden){await page.evaluate(h=>{location.hash=h;},'#/'+hidden);return;}
 const area=areaByLabel.get(label);
 if(!area)throw Error(`Unknown workspace module: ${label}`);
 if(area!=='Home'&&area!=='Settings'){
  const group=side.getByRole('button',{name:area,exact:true});
  if(await group.getAttribute('aria-expanded')==='false')await group.click();
 }
 await side.getByRole('button',{name:label,exact:true}).click();
}
