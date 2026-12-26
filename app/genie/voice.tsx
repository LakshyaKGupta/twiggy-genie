"use client";

import {useEffect, useRef, useState} from "react";
import type {Turn} from "../reply";

const recordingTypes=["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/mp4"];

function speechText(reply:Turn) {
  if(!reply.preview)return reply.text.replace(/[*#`]/g,"").slice(0,1000);
  const {items,total_paise,eta_min}=reply.preview.snapshot;
  const names=items.map(item=>item.quantity+" "+item.name).join(", ");
  return "Review your cart. "+names+". Total "+(total_paise/100)+" rupees. Estimated arrival "+
    eta_min+" minutes. "+(reply.preview.second?"Please confirm again on screen.":"Confirm on screen when ready.");
}

type Recording={recorder:MediaRecorder;stream:MediaStream;timer:number};
type Mode="idle"|"permission"|"recording"|"transcribing"|"speaking";

export default function VoiceControls({disabled,reply,onTranscript,onBusy}:{
  disabled:boolean;reply?:Turn;onTranscript:(text:string)=>void;onBusy:(busy:boolean)=>void;
}){
  const [mode,setMode]=useState<Mode>("idle");
  const [status,setStatus]=useState("");
  const active=useRef<Recording|null>(null);
  const pending=useRef<AbortController|null>(null);
  const generation=useRef(0);
  const spoken=useRef(false);
  const player=useRef<HTMLAudioElement>(null);
  const playback=useRef<AbortController|null>(null);
  const audioUrl=useRef("");
  const [hasAudio,setHasAudio]=useState(false);

  function stopPlayback(){
    spoken.current=false;
    playback.current?.abort();
    playback.current=null;
    window.speechSynthesis?.cancel();
    player.current?.pause();
  }

  function transition(next:Mode){
    setMode(next);
    onBusy(next==="permission"||next==="recording"||next==="transcribing");
  }

  useEffect(()=>()=>{
    generation.current++;
    pending.current?.abort();
    if(active.current){
      window.clearTimeout(active.current.timer);
      active.current.stream.getTracks().forEach(track=>track.stop());
    }
    playback.current?.abort();
    if(audioUrl.current)URL.revokeObjectURL(audioUrl.current);
    if(spoken.current)window.speechSynthesis?.cancel();
  },[]);

  async function record(){
    const type=typeof MediaRecorder!=="undefined"?
      recordingTypes.find(value=>MediaRecorder.isTypeSupported(value)):undefined;
    if(!navigator.mediaDevices?.getUserMedia||!type){
      setStatus("Microphone recording is unavailable here. You can type your request.");
      return;
    }
    stopPlayback();
    const attempt=++generation.current;
    transition("permission");
    setStatus("Allow microphone access to record.");
    let stream:MediaStream|undefined;
    function release(){
      if(active.current)window.clearTimeout(active.current.timer);
      active.current=null;
      stream?.getTracks().forEach(track=>track.stop());
    }
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(generation.current!==attempt){
        release();
        return;
      }
      const recorder=new MediaRecorder(stream,{mimeType:type});
      const chunks:Blob[]=[];
      recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
      recorder.onerror=()=>{
        release();
        if(generation.current!==attempt)return;
        generation.current++;
        transition("idle");
        setStatus("Recording failed. Try again or type your request.");
      };
      recorder.onstop=async()=>{
        release();
        if(generation.current!==attempt)return;
        const controller=new AbortController();
        pending.current=controller;
        transition("transcribing");
        setStatus("Transcribing your recording…");
        try{
          const audio=new Blob(chunks,{type});
          const response=await fetch("/api/voice",{method:"POST",body:audio,signal:controller.signal});
          const result=await response.json();
          if(!response.ok||typeof result.transcript!=="string")throw Error(result.error??"Transcription failed.");
          if(generation.current===attempt){
            onTranscript(result.transcript);
            setStatus("Review and edit the transcript before sending.");
          }
        }catch(error){
          if(generation.current===attempt)setStatus(error instanceof Error?error.message:"Transcription failed.");
        }finally{
          if(generation.current===attempt){
            pending.current=null;
            transition("idle");
          }
        }
      };
      recorder.start();
      active.current={recorder,stream,timer:window.setTimeout(()=>{if(recorder.state==="recording")recorder.stop();},12000)};
      transition("recording");
      setStatus("Recording for up to 12 seconds.");
    }catch{
      release();
      if(generation.current===attempt){
        transition("idle");
        setStatus("Microphone access failed. Try again or type your request.");
      }
    }
  }

  async function speak(){
    if(!reply)return;
    if(mode==="speaking"){
      stopPlayback();
      transition("idle");
      return;
    }
    const text=speechText(reply).slice(0,1000);
    const native=window.speechSynthesis;
    if(!native?.getVoices().length||typeof SpeechSynthesisUtterance==="undefined"){
      const controller=new AbortController();
      playback.current=controller;
      transition("speaking");
      setStatus("Preparing speech playback…");
      try{
        const response=await fetch("/api/voice/speak",{
          method:"POST",headers:{"content-type":"application/json"},
          body:JSON.stringify({text}),signal:controller.signal,
        });
        if(!response.ok)throw Error("Speech playback is unavailable. Read the reply above.");
        const audio=await response.blob();
        if(controller.signal.aborted||!player.current)return;
        if(audioUrl.current)URL.revokeObjectURL(audioUrl.current);
        audioUrl.current=URL.createObjectURL(audio);
        player.current.src=audioUrl.current;
        setHasAudio(true);
        setStatus("");
        try{await player.current.play();}
        catch{
          if(!controller.signal.aborted){
            transition("idle");
            setStatus("Playback is ready. Press Play to listen.");
          }
        }
      }catch(error){
        if(!controller.signal.aborted){
          transition("idle");
          setStatus(error instanceof Error?error.message:"Speech playback failed.");
        }
      }finally{
        if(playback.current===controller)playback.current=null;
      }
      return;
    }
    const utterance=new SpeechSynthesisUtterance(text);
    utterance.lang="en-IN";
    utterance.onend=()=>{if(spoken.current){spoken.current=false;transition("idle");}};
    utterance.onerror=()=>{
      if(!spoken.current)return;
      spoken.current=false;
      transition("idle");
      setStatus("Speech playback was interrupted.");
    };
    spoken.current=true;
    setStatus("");
    transition("speaking");
    native.speak(utterance);
  }

  return <div className="voice-controls">
    <div className="voice-actions">
      <button type="button" className="secondary" disabled={disabled||mode==="permission"||mode==="transcribing"}
        onClick={()=>{
          if(mode!=="recording")void record();
          else if(active.current?.recorder.state==="recording")active.current.recorder.stop();
        }}>
        {mode==="recording"?"Stop recording":"Record voice request"}
      </button>
      {reply&&<button type="button" className="secondary"
        disabled={disabled||mode==="permission"||mode==="recording"||mode==="transcribing"} onClick={()=>void speak()}>
        {mode==="speaking"?"Stop reading":"Read Genie’s reply"}
      </button>}
    </div>
    <audio ref={player} controls hidden={!hasAudio||mode==="permission"||mode==="recording"||mode==="transcribing"}
      aria-label="Genie speech playback" onEnded={()=>transition("idle")} />
    <p className="voice-note">Audio is sent to Gemini for transcription. You review the draft before sending.</p>
    {status&&<p role="status">{status}</p>}
  </div>;
}
