import street from './audio/street.mp3';
import crowd from './audio/crowd.mp3';
import birds from './audio/birds.mp3';
import harbor from './audio/harbor.mp3';

// Decode embedded recordings once, without making network requests.
async function loop(ctx, data, gain) {
  const binary=atob(data.slice(data.indexOf(',')+1));
  const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
  const source=ctx.createBufferSource();
  source.buffer=await ctx.decodeAudioData(bytes.buffer);
  source.loop=true;
  source.connect(gain);
  source.start(0,Math.random()*source.buffer.duration);
}

export function ambience(ctx, output) {
  const bed=ctx.createGain();
  bed.gain.value=0;
  bed.connect(output);
  const tracks={};
  for (const [key,data] of Object.entries({street,crowd,birds,harbor})) {
    const gain=ctx.createGain();
    gain.gain.value=0;
    gain.connect(bed);
    tracks[key]=gain.gain;
    loop(ctx,data,gain).catch(error=>console.warn('Ortam sesi yüklenemedi',key,error));
  }
  function note(from,to,duration,volume,delay=0,type='sine') {
    const o=ctx.createOscillator(), a=ctx.createGain(), t=ctx.currentTime+delay;
    o.type=type;
    o.frequency.setValueAtTime(from,t);
    o.frequency.exponentialRampToValueAtTime(to,t+duration);
    a.gain.setValueAtTime(.0001,t);
    a.gain.exponentialRampToValueAtTime(volume,t+Math.min(.035,duration*.2));
    a.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(a).connect(bed); o.start(t);o.stop(t+duration);
  }
  let nextEffect=0;
  function effect(sound) {
    if (ctx.currentTime<nextEffect) return;
    nextEffect=ctx.currentTime+.42;
    switch(sound) {
      case 'kedi': note(550,860,.2,.065,0,'triangle');note(860,390,.5,.06,.15,'triangle');break;
      case 'köpek': for (const d of [0,.24]) note(295,86,.19,.079,d,'sawtooth');break;
      case 'horn': for (const f of [349,440]) note(f,f*.98,.47,.055,0,'triangle');break;
      case 'door': note(134,43,.21,.13);note(670,240,.07,.035,.04);break;
    }
  }
  let step=0;
  return {
    effect,
    mix(active,levels,walking) {
      const t=ctx.currentTime;
      bed.gain.setTargetAtTime(active?1:0,t,.12);
      if (!active) return;
      for (const [key,level] of Object.entries(levels)) {
        tracks[key].setTargetAtTime(level,t,.85);
      }
      if (walking && t>step) {note(119,58,.12,.05); step=t+.31;}
    },
    syllables(text,reply) {
      for (let i=0;i<Math.min(13,text.length/2);i++) {
        const base=(reply?142:210)*(1+.16*Math.sin(i*1.7));
        note(base,base*.86,.17,.034,i*.135,'triangle');
        note(base*3,base*2.6,.125,.012,i*.135);
      }
    },
  };
}
