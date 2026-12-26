import {streamText} from "ai";
import {afterEach, expect, it, vi} from "vitest";
import {configuredModel, providerFailure} from "../lib/agent/model";

afterEach(()=>{
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([503,401])("handles a provider HTTP %i before the first stream event",async status=>{
  vi.stubEnv("MODEL_PROVIDER","google");
  vi.stubEnv("MODEL_API_KEY","test-key");
  vi.stubEnv("MODEL_ID","gemini-2.5-flash");
  vi.stubEnv("MODEL_FALLBACK_ID","gemini-3.6-flash");
  const requests:string[]=[];
  vi.stubGlobal("fetch",async (input:string|URL|Request)=>{
    const url=new URL(input instanceof Request?input.url:input);
    requests.push(url.pathname);
    if(requests.length===1)return Response.json({error:{code:status,message:"Test failure"}},{status});
    const part={
      candidates:[{content:{role:"model",parts:[{text:"Recovered"}]},finishReason:"STOP",index:0}],
      usageMetadata:{promptTokenCount:10,candidatesTokenCount:1,totalTokenCount:11},
    };
    return new Response(`data: ${JSON.stringify(part)}\n\n`,{headers:{"content-type":"text/event-stream"}});
  });
  const fallback=vi.fn();
  const result=streamText({model:configuredModel(fallback),prompt:"Test fallback.",maxRetries:0,onError:()=>{}});
  if(status===503){
    expect(await result.text).toBe("Recovered");
    expect(fallback).toHaveBeenCalledExactlyOnceWith(503);
    expect(requests).toHaveLength(2);
    expect(requests[1]).toContain("gemini-3.6-flash");
  }else{
    const parts=await Array.fromAsync(result.fullStream);
    const failed=parts.find(part=>part.type==="error");
    expect(providerFailure(failed?.error)).toBe("HTTP 401");
    expect(fallback).not.toHaveBeenCalled();
    expect(requests).toHaveLength(1);
  }
  expect(requests[0]).toContain("gemini-3.5-flash-lite");
});
