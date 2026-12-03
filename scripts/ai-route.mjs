import {createOpenAIRouter,executeOptionalAI} from '../server/ai-provider.mjs';
import {seedWorkspace} from '../src/demo-model.ts';
import {seedShowcaseTravel} from '../src/travel.ts';
const question=process.argv.slice(2).join(' ');
try{
 if(process.env.ATLAS_AI_ENABLED!=='1')throw Error('Optional AI disabled. Set ATLAS_AI_ENABLED=1 only if you authorize a paid external model call. Use synthetic, non-confidential questions.');
 const router=createOpenAIRouter({apiKey:process.env.OPENAI_API_KEY,model:process.env.ATLAS_OPENAI_MODEL});
 const result=await executeOptionalAI({question,workspace:seedWorkspace(),travel:seedShowcaseTravel(),router,allowExternal:true});
 console.log(JSON.stringify(result,null,2));
}catch(e){console.error(e instanceof Error?e.message:'Routing failed.');process.exitCode=1;}
