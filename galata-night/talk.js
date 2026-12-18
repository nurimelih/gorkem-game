import * as T from 'three';
import { landscape } from './streets.js';

const lines = [
  ['Günaydın! Çay içer misin?', 'Olur, iki şekerli olsun.'],
  ['Vapur kaçta kalkıyor?', 'On dakikaya burada.'],
  ['Simit aldın mı?', 'Aldım, sıcacık!'],
  ['Sahile inelim mi?', 'Olur, biraz yürüyelim.'],
  ['Şu kediyi gördün mü?', 'Yine peşimize takıldı.'],
];
let next=2, pair, turn=0, phrase=0, speaking;
const bubble=document.createElement('div');
bubble.className='speech';
document.body.append(bubble);
const point=new T.Vector3();
const synth=globalThis.speechSynthesis;
function quiet() {
  if (speaking && synth?.speaking) synth.cancel();
  speaking=false;
  bubble.hidden=true;
}
quiet();
export function conversation(time, active, muted, people, camera, audio) {
  if (!active) { quiet(); pair=null;next=time+1.8;return; }
  if (muted && speaking) quiet();
  if (time>=next) {
    quiet();
    if (pair && turn===1) {pair=null;next=time+6;return;}
    if (!pair) {
      const nearby=people.filter(p=>{
        if (!p.g.visible || p.action!=='walk') return false;
        const loc=landscape(p.g.position.x,p.g.position.z);
        point.set(loc.x,loc.y+2.25,loc.z);
        if (point.distanceToSquared(camera.position)>625) return false;
        point.project(camera);
        return Math.abs(point.x)<.88 && Math.abs(point.y)<.8 && Math.abs(point.z)<1;
      });
      const a=nearby.find(p=>nearby.some(q=>q!==p && q.g.position.distanceToSquared(p.g.position)<14));
      if (!a) {next=time+.6;return;}
      const b=nearby.find(q=>q!==a && q.g.position.distanceToSquared(a.g.position)<14);
      pair=[a,b];turn=0;phrase=(phrase+1)%lines.length;
      a.chatUntil=b.chatUntil=time+4.6;
      const {x,z}=a.g.position;
      a.g.rotation.y=Math.atan2(x-b.g.position.x,z-b.g.position.z);
      b.g.rotation.y=a.g.rotation.y+Math.PI;
    } else turn=1;
    const text=lines[phrase][turn];
    bubble.textContent=text;
    next=time+2.3;
    if (!muted) {
      const voice=synth?.getVoices().find(v=>v.localService && v.lang.startsWith('tr'));
      if (voice) {
        const u=new SpeechSynthesisUtterance(text);
        u.voice=voice;u.lang='tr-TR';u.volume=.32;u.rate=1.08;u.pitch=turn ? .82 : 1.1;
        speaking=true; synth.speak(u);
      } else audio?.syllables(text,turn);
    }
  }
  if (!pair) return;
  const p=pair[turn], pos=p.g.position;
  const loc=landscape(pos.x,pos.z);
  point.set(loc.x,loc.y+pos.y+2.19,loc.z);
  if (!p.g.parent || p.action!=='walk' || camera.position.distanceToSquared(point)>625) {
    quiet();pair=null;next=time+3;return;
  }
  point.project(camera);
  bubble.hidden=Math.abs(point.x)>.97 || Math.abs(point.y)>.95 || Math.abs(point.z)>1;
  bubble.style.left=Math.max(92,Math.min(innerWidth-92,(point.x+1)*innerWidth/2))+'px';
  bubble.style.top=(1-point.y)*innerHeight/2+'px';
}
