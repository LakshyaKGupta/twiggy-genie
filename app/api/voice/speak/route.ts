import {generateSpeech} from "ai";
import {createGoogleGenerativeAI} from "@ai-sdk/google";
import {z} from "zod";
import {HttpError, identity, limit} from "@/lib/auth";

export const maxDuration=30;
const input=z.strictObject({text:z.string().trim().min(1).max(1000)});

export async function POST(req:Request){
  try{
    const origin=req.headers.get("origin");
    if(origin&&origin!==new URL(req.url).origin)throw new HttpError(403,"Invalid origin");
    const user=await identity(req);
    if(Number(req.headers.get("content-length"))>8192)throw new HttpError(413,"The reply is too long to read.");
    const {text}=input.parse(await req.json());
    if(process.env.MODEL_PROVIDER!=="google"||!process.env.MODEL_API_KEY)
      throw new HttpError(503,"Speech playback is unavailable.");
    await limit(req,"speech:"+user,6);
    const google=createGoogleGenerativeAI({apiKey:process.env.MODEL_API_KEY});
    const {audio}=await generateSpeech({
      model:google.speech("gemini-2.5-flash-preview-tts"),
      text,voice:"Kore",maxRetries:0,abortSignal:AbortSignal.any([req.signal,AbortSignal.timeout(20000)]),
    });
    return new Response(new Uint8Array(audio.uint8Array),{
      headers:{"content-type":audio.mediaType,"cache-control":"no-store"},
    });
  }catch(error){
    const status=error instanceof HttpError?error.status:error instanceof z.ZodError||error instanceof SyntaxError?400:503;
    return Response.json({error:error instanceof HttpError?error.message:"Speech playback could not start."},{status});
  }
}
