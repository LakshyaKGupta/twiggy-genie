import {APICallError, RetryError, wrapLanguageModel} from "ai";
import {createGoogleGenerativeAI} from "@ai-sdk/google";
import {createOpenAI} from "@ai-sdk/openai";

export function providerFailure(error:unknown):string {
  if(RetryError.isInstance(error))return providerFailure(error.lastError);
  if(APICallError.isInstance(error)&&error.statusCode)return `HTTP ${error.statusCode}`;
  return error instanceof Error?error.name:"ModelError";
}

export function configuredModel(onFallback:(status:number)=>void=()=>{}) {
  const modelId=process.env.MODEL_ID;
  const baseURL=process.env.MODEL_BASE_URL;
  const apiKey=process.env.MODEL_API_KEY;
  if(process.env.MODEL_PROVIDER==="google"&&apiKey){
    const google=createGoogleGenerativeAI({apiKey});
    const primary=google(modelId==="gemini-2.5-flash"?"gemini-3.5-flash-lite":modelId||"gemini-helium");
    const fallbackId=process.env.MODEL_FALLBACK_ID??"gemini-3.1-flash-lite";
    if(!fallbackId||fallbackId===primary.modelId)return primary;
    const fallback=google(fallbackId);
    async function recover<T>(start:()=>PromiseLike<T>,retry:()=>PromiseLike<T>,signal?:AbortSignal){
      try{return await start();}
      catch(error){
        if(!APICallError.isInstance(error)||!error.statusCode||
          ![429,500,502,503,504].includes(error.statusCode)||signal?.aborted)throw error;
        onFallback(error.statusCode);
        return retry();
      }
    }
    return wrapLanguageModel({model:primary,middleware:{
      specificationVersion:"v4",
      wrapStream({doStream,params}){
        // A failed stream start has emitted no tools. Keep completed steps in
        // the SDK's prompt and retry only this model step.
        return recover(doStream,()=>fallback.doStream(params),params.abortSignal);
      },
      wrapGenerate({doGenerate,params}){
        return recover(doGenerate,()=>fallback.doGenerate(params),params.abortSignal);
      },
    }});
  }
  const id=modelId||"openai/gpt-4o-mini";
  return baseURL&&apiKey?createOpenAI({baseURL,apiKey}).chat(id):id;
}
