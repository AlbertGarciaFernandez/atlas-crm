import {openModule} from './workspace-navigation.mjs';
import {test,expect} from '@playwright/test';import {PDFDocument,StandardFonts} from 'pdf-lib';
test('digital PDF text is extracted locally with literal evidence',async({page})=>{
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica),p=pdf.addPage();
 for(const [i,t] of ['Activity: Example museum','Date: 2027-04-04','Total EUR: 120.50'].entries())p.drawText(t,{x:40,y:700-i*25,font,size:12});
 const buffer=Buffer.from(await pdf.save());
 await page.goto('/');await openModule(page,'Document intelligence');
 await page.getByLabel('Digital PDF document').setInputFiles({name:'example.pdf',mimeType:'application/pdf',buffer});
 await expect(page.getByLabel('Document text',{exact:true})).toHaveValue(/Activity: Example museum/,{timeout:20000});
 await expect(page.getByLabel('Document text',{exact:true})).toHaveValue(/\[PDF page 1\]/);
 await page.getByRole('button',{name:'Inspect document',exact:true}).click();
 await expect(page.getByRole('cell',{name:'Example museum',exact:true})).toBeVisible();
});
