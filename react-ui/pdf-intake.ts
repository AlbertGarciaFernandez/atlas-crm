// Same-origin PDF.js worker; no CDN, remote API, or OCR.
export async function extractPdfText(file:Blob):Promise<string>{
 if(file.size<5||file.size>5*1024*1024)throw Error('Choose a PDF up to 5 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error('Invalid PDF signature.');
 const {getDocument,GlobalWorkerOptions}=await import('pdfjs-dist');
 GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.mjs',import.meta.url).href;
 const loading=getDocument({data:bytes,disableFontFace:true,useSystemFonts:false,stopAtErrors:true});
 try{
  const doc=await loading.promise;
  if(doc.numPages>30)throw Error('PDF exceeds 30 pages. Select a smaller document.');
  const pages:string[]=[];let count=0;
  for(let n=1;n<=doc.numPages;n++){
   const page=await doc.getPage(n);
   const content=await page.getTextContent();
   let line='',lastY:number|null=null;const lines:string[]=[];
   for(const item of content.items){
    if(!('str' in item))continue;
    const y=item.transform[5];
    if(lastY!==null&&Math.abs(y-lastY)>2&&line.trim()){lines.push(line.trim());line='';}
    line+=(line&&!line.endsWith(' ')&&!item.str.startsWith(' ')?' ':'')+item.str;
    lastY=y;if(item.hasEOL&&line.trim()){lines.push(line.trim());line='';}
   }
   if(line.trim())lines.push(line.trim());
   const text=lines.join('\n');count+=text.length;
   if(count+pages.length*20>20000)throw Error('Extracted text exceeds 20,000 characters.');
   pages.push('[PDF page '+n+']\n'+text);
   page.cleanup();
  }
  if(!pages.some(p=>p.split('\n').slice(1).join('').trim()))throw Error('No extractable text. Scanned PDFs require OCR or manual transcription.');
  return pages.join('\n\n');
 }finally{await loading.destroy();}
}
