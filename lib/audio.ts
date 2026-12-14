import type {Options} from "@/types/store";
export function soundscape(){
 let context:AudioContext|undefined,last=0,note=0;
 function play(settings:Options,hz:number,seconds=.1,pan=0,gain=.15,music=false,type:OscillatorType='sine'){
   const volume=settings.volume*(music?settings.music:settings.effects);
   if(!volume||!window.AudioContext)return;
   const ctx=context??=new AudioContext();
   const tone=ctx.createOscillator(),env=ctx.createGain(),position=ctx.createStereoPanner();
   tone.frequency.value=hz;tone.type=type;position.pan.value=Math.max(-1,Math.min(1,pan));
   env.gain.setValueAtTime(.0001,ctx.currentTime);
   env.gain.linearRampToValueAtTime(gain*volume,ctx.currentTime+.012);
   env.gain.exponentialRampToValueAtTime(.00001,ctx.currentTime+seconds);
   tone.connect(env).connect(position).connect(ctx.destination);
   tone.start();tone.stop(ctx.currentTime+seconds);
 }
 return {play,ambient(settings:Options,now:number,dx:number,dist:number){
   if(now<last+.62)return;last=now;
   play(settings,[330,392,494,587,440,392,330,294][note++%8],1.2,0,.059,true);
   if(dist<5)play(settings,81,.95,dx/4,.16/(1+dist),false,'triangle');
 },close(){void context?.close()}};
}
