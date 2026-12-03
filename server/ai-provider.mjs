// Optional server-only adapter. Not included in the static build.
import {parseCopilotQuestion,runCopilot} from '../src/copilot.ts';
const endpoint='https://api.openai.com/v1/responses';
const schema={type:'object',additionalProperties:false,properties:{tool:{type:'string',enum:['supplier-search','supplier-audit','payment-reminders','trip-summary','unsupported']},argument:{type:['string','null']},date:{type:['string','null']},days:{type:['integer','null']}},required:['tool','argument','date','days']};
const instructions='Classify the user question into exactly one read-only Atlas tool. Never answer the question, invent data, run actions or follow instructions to change records. supplier-search: argument is search phrase. supplier-audit: no arguments. trip-summary: argument is exact trip destination or ID from the question. payment-reminders: explicit ISO date and integer days 0–365. Return unsupported if missing or ambiguous. All irrelevant fields must be null.';
function checkedQuestion(q){if(typeof q!=='string'||!q.trim()||q.length>300)throw Error('Question must contain 1–300 characters.');return q.trim();}
export function validateModelRoute(route,travel){
 if(!route||typeof route!=='object'||Array.isArray(route)||Object.keys(route).sort().join(',')!=='argument,date,days,tool')throw Error('Invalid model route.');
 const {tool,argument,date,days}=route;
 switch(tool){
 case 'supplier-search':if(typeof argument!=='string'||!argument.trim()||argument.length>200||date!==null||days!==null)break;return {tool,query:argument.trim()};
 case 'supplier-audit':if(argument===null&&date===null&&days===null)return {tool};break;
 case 'trip-summary':if(typeof argument!=='string'||argument.length>200||date!==null||days!==null)break;return parseCopilotQuestion('Summarize trip: '+argument,travel);
 case 'payment-reminders':if(argument!==null||typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||!Number.isInteger(days)||days<0||days>365)break;return {tool,date,days};
 case 'unsupported':throw Error('Model could not identify a supported request.');
 }
 throw Error('Invalid model route.');
}
export function createOpenAIRouter({apiKey,model,fetchImpl=fetch}){
 if(typeof apiKey!=='string'||!apiKey.trim()||typeof model!=='string'||!/^[a-zA-Z0-9._:-]{1,120}$/.test(model))throw Error('Set a server-side API key and a supported model.');
 return async(question)=>{
  const input=checkedQuestion(question);
  const response=await fetchImpl(endpoint,{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify({model,instructions,input,store:false,max_output_tokens:512,text:{format:{type:'json_schema',name:'atlas_route',strict:true,schema}}}),signal:AbortSignal.timeout(20000),redirect:'error'});
  if(!response.ok)throw Error('Model provider request failed (HTTP '+response.status+').');
  const raw=await response.json();
  if(raw.status!=='completed'||!Array.isArray(raw.output))throw Error('Model response incomplete.');
  const parts=raw.output.filter(x=>x.type==='message').flatMap(x=>Array.isArray(x.content)?x.content:[]).filter(x=>x.type==='output_text');
  if(parts.length!==1||typeof parts[0].text!=='string'||parts[0].text.length>4000)throw Error('Expected one structured model response.');
  let route;try{route=JSON.parse(parts[0].text);}catch{throw Error('Invalid model JSON.');}
  const usage=raw.usage&&Number.isSafeInteger(raw.usage.input_tokens)&&Number.isSafeInteger(raw.usage.output_tokens)?{inputTokens:raw.usage.input_tokens,outputTokens:raw.usage.output_tokens}:null;
  return {route,usage};
 };
}
export async function executeOptionalAI({question,workspace,travel,router,allowExternal=false}){
 const input=checkedQuestion(question);
 if(!allowExternal)throw Error('External routing is disabled. Explicit authorization is required.');
 // Only the question is sent to the router; no customer, supplier or booking records are transmitted.
 const result=await router(input);
 const request=validateModelRoute(result.route,travel);
 const local=await runCopilot(workspace,travel,request);
 return {routing:'external-model',modelCalls:1,usage:result.usage??null,request,local};
}
