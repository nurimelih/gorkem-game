"""Render the short Web Audio-style cues to platform-neutral PCM files."""
import wave, math, random, pathlib, struct
random.seed(32)
sounds={
 'horn':[(0,.46,f,.98*f,.044) for f in (349,440)],
 'door':[(0,.22,134,43,.10),(.04,.08,670,240,.024)],
 'brake':[(0,.32,0,0,.027)],
 'step':[(0,.12,119,58,.04)],
 'cat':[(0,.2,550,860,.045),(.15,.5,860,390,.05)],
 'dog':[(t,.19,295,86,.072) for t in (0,.24)],
 'snap':[(i*.068,.55,f,f,.053) for i,f in enumerate((523,659,784))],
 'finish':[(i*.068,.58,f,f,.058) for i,f in enumerate((392,523,659,784,988))],
}
for name,hz in [('speech',210),('speech2',142)]:
 sounds[name]=[(i*.135,.17,hz*(1+.16*math.sin(i*1.7)),hz*.85,.027) for i in range(10)]
for name,notes in sounds.items():
 rate=24000
 samples=[0.0]*(int(rate*max(t+d for t,d,*_ in notes))+1)
 for start,d,a,b,v in notes:
  phase=0
  for i in range(int(d*rate)):
   x=i/(d*rate)
   phase+=math.tau*(a+(b-a)*x)/rate
   y=math.sin(phase)+.22*math.sin(phase*3) if a else random.uniform(-1,1)
   samples[int(start*rate)+i]+=y*min(1,15*x)*(1-x)**2*v
 with wave.open(str(pathlib.Path(__file__).resolve().parents[1]/'galata-godot/assets/audio'/(name+'.wav')),'wb') as f:
  f.setparams((1,2,rate,0,'NONE','NONE'))
  f.writeframes(b''.join(struct.pack('<h',round(s*32767)) for s in samples))
