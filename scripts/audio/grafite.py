"""Rádio Cacau • sampler arrangement. Inputs are our own music-production parts."""
import json
import sys
import wave
from pathlib import Path
import numpy as np
from crate import slots

sys.path.insert(0, str(Path('.agents/skills/music-production/scripts').resolve()))
from musiclib import drums, measure, wavfile

RATE = 48000
# Varispeed (semitones), swing in ms, drum pattern, bass phrase in sixteenths.
grooves = {
    'menu': (3, 19, [0, 3, 7, 10], '0..c..7.0..a.c.7'),
    'sinal': (0, 13, [0, 3, 6, 10, 14], '0..0..c.7.0..7c.'),
    'chefes': (0, 4, [0, 3, 6, 8, 11, 14], '0.0..70.c..00.7.'),
    'sirene': (0, 7, [0, 4, 8, 11, 12], '..c.0.7..c.00.7.'),
    'aurora': (1, 17, [0, 6, 9, 11], '0.7..c.0..7..ac.'),
    'brisa': (1, 10, [0, 4, 7, 8, 12], '0..7.c..0.7..c..'),
    'cais': (2, 23, [0, 3, 9, 10], '0....7.c..0..a..'),
    'lua': (2, 14, [0, 6, 8, 10, 15], '0..c..0...a.7..c'),
}
# Short brass hooks, answered by the guitar. Pitches select chord voices.
riffs = {
    'menu': [(0,1),(3,2),(6,1),(11,0)],
    'sinal': [(0,2),(2,2),(6,1),(9,0),(14,1)],
    'chefes': [(0,0),(3,0),(6,2),(8,1),(11,0)],
    'sirene': [(2,2),(5,1),(10,2),(14,1)],
    'aurora': [(0,0),(5,1),(7,2),(11,3)],
    'brisa': [(3,1),(6,2),(10,3),(13,2)],
    'cais': [(0,1),(7,0),(10,2)],
    'lua': [(2,2),(4,1),(8,0),(15,1)],
}

def unit(x):
    return x / max(.0001, np.abs(x).max())

def taper(x, release=.009):
    x=x.copy()
    a=min(len(x),72)
    b=min(len(x),round(RATE*release))
    x[:a]*=np.linspace(0,1,a)
    x[-b:]*=np.linspace(1,0,b)
    return x

def write(path,x):
    with wave.open(str(path),'wb') as f:
        f.setparams((2,3,RATE,0,'NONE','NONE'))
        pcm=np.rint(np.clip(x,-1,1)*8388607).astype('<i4')
        f.writeframes(pcm.view('u1').reshape(-1,4)[:,:3].tobytes())

def arrangement(name,work):
    from score import songs, chords
    bpm,key,progression,*_=songs[name]
    shift,swing,kicks,phrase=grooves[name]
    speed=2**(shift/12)
    key+=shift
    source=work/name
    bars=json.loads((source/'loop.json').read_text())['end_bar']
    size=round(RATE*bars*240/(bpm*speed))
    tick=size/(bars*16)
    rng=np.random.default_rng(504+list(grooves).index(name))
    adaptive=name in ('sinal','chefes','sirene')
    aggressive=name in ('chefes','sirene')
    beats=np.zeros((size,2),np.float32)
    music=np.zeros_like(beats)
    drive=np.zeros_like(beats)
    samples={}
    for patch,(_,pitches) in slots.items():
        take=wavfile.read(work/'crate/stems'/(patch+'.wav'))[0].mean(axis=1)
        for i,p in enumerate(pitches):
            cut=take[i*RATE:i*RATE+int(.88*RATE)]
            samples[patch,p]=unit(cut)

    def sample(patch,pitch,length):
        root=min(slots[patch][1],key=lambda k:abs(k-pitch))
        raw=samples[patch,root]
        at=np.arange(round(length*tick))*2**((pitch-root)/12)
        return np.interp(at,np.arange(len(raw)),raw,right=0)

    def put(bus,pos,x,gain,pan=0,late=0):
        start=round(pos*tick+late*RATE/1000)%size
        audio=taper(x)[:,None]*np.array([1-pan,1+pan])*gain
        n=min(size-start,len(x))
        bus[start:start+n]+=audio[:n]
        if n<len(x): bus[:len(x)-n]+=audio[n:]

    # Keep fragments of the game's hooks as the middle eight and call-and-response.
    for patch,level in [('radio',.55),('eco',.55),('harmonia',.35),('horizonte',.18)]:
        raw=wavfile.read(source/'stems'/(patch+'.wav'))[0]
        for bar in range(bars):
            first,end=round(bar*16*tick),round((bar+1)*16*tick)
            pos=np.arange(first,end)*speed
            part=np.column_stack([np.interp(pos,np.arange(len(raw)),ch) for ch in raw.T])
            gain=level if bar%8 in (1,3,5,7) or bar//8==2 else level*.23
            for c in range(2):music[first:end,c]+=gain*taper(part[:,c],.014)

    kit={p:samples['kit',p] for p in slots['kit'][1]}
    for p in [36,38,39,42,46,70]:
        y=unit(drums.hit(drums.KEYS[p],p,1.,name+str(p),'909' if aggressive else '808',decay=.75))
        take=kit.get(p)
        kit[p]=y if take is None else unit(np.pad(take,(0,max(0,len(y)-len(take))))[:len(y)] + y*(1.1 if p==36 else .54))

    # A DJ drags the same orchestra hit forward and backward with a fader cut.
    record=samples['shout',60]
    def scratch(at,length,pan):
        t=np.linspace(0,1,round(tick*length))
        needle=.014+.105*(1-np.cos(t*np.pi*2))*.5
        x=np.interp(needle*RATE,np.arange(len(record)),record)
        gate=np.minimum(1,25*np.abs(np.sin(2*np.pi*t))) * (np.abs(t-.5)>.035)
        put(music,at,unit(x*gate),.105,pan)

    for bar in range(bars):
        t=bar*16
        section,i=divmod(bar,8)
        drop=section in (2,4) and i<2
        chord=progression.split()[(i+(4 if section in (2,4) else 0))%8]
        root,*voices=chords[chord]
        low=key+root-24
        if low<32:low+=12
        pattern=list(kicks)
        if i%2:pattern=sorted(set([0,7,10,13]+([3,8] if aggressive else [])))
        if i==7:pattern=[0,6,8]
        if drop:pattern=[0,10] if i else []
        for pos in pattern:
            put(beats,t+pos,kit[36],.48 if pos==0 else .39,late=swing*(pos%2)*.55)
        for pos in ([12] if drop else [4,12]):
            put(beats,t+pos,kit[38],.34,late=6)
            put(beats,t+pos,kit[39],.145,-.17,late=16)
            put(drive,t+pos,kit[40],.23,.2,late=9)
        for pos in ([3,9,11,14,15] if i in (3,7) else [7,10] if i%2 else [3,11,15]):
            put(beats,t+pos,kit[40],.075 if pos!=15 else .11,-.08,swing*(pos%2))
        for pos in range(16):
            off=pos%2
            if not off or (i+pos)%5==0:
                hat=46 if pos==14 and i%2 else 42
                put(beats,t+pos,kit[hat],(.075 if pos%4==2 else .043)*rng.uniform(.8,1.16),
                    -.23,swing*off+rng.uniform(0,3))
            if off:put(drive,t+pos,kit[70],.074,.33,swing)
        if not drop:
            line=phrase if i%2==0 else '0..7.c.0..0..c7.'
            notes=[(pos,int(n,16)) for pos,n in enumerate(line) if n!='.']
            for j,(pos,n) in enumerate(notes):
                stop=notes[j+1][0] if j+1<len(notes) else 16
                if i==7 and pos>=12:continue
                length=min(3.5,(stop-pos)*(.9 if pos==0 else .69))
                pitch=low+n
                if n==10 and chord in ('M','F','G'):pitch+=1
                x=sample('slap',pitch,length)
                seconds=np.arange(len(x))/RATE
                sub=np.sin(2*np.pi*440*2**((pitch-69)/12)*seconds)*np.exp(-4*seconds)
                put(music,t+pos,np.tanh(x*1.9)*.175+sub*.113,1,late=swing*(pos%2)*.55)
        if i%2==0 and not drop:
            for pos,j in riffs[name]:
                length=1.85 if pos==6 else .94
                for k,g in [(0,.128),(-12,.076)]:
                    cut=sample('section',key+voices[j]+k,length)
                    put(music,t+pos,cut,g,.18 if k else -.2,swing*(pos%2))
                    put(music,t+pos+3,cut,g*.18,.48,9)
        if not drop:
            for pos in ([2,5,10,13] if i%2 else [3,7,10,15]):
                for j,n in enumerate(voices[:3]):
                    x=sample('chank',key+n-12,.63 if pos%2 else 1.12)
                    put(music,t+pos,x,.068,.36*(-1)**i,swing*(pos%2)+j*6)
        if i%4==3:
            scratch(t+12,1.94,-.35)
            scratch(t+14,1.16,.32)
            if i==7:scratch(t+15,.85,-.08)
        if i in (0,4):
            put(music,t,sample('shout',key,2.3),.095)
            # Aerosol hiss with a short rattle ahead of the downbeat.
            noise=rng.normal(size=round(tick*2.8))
            air=np.diff(np.convolve(noise,np.ones(5)/5,mode='same'))
            put(music,t-2.8,unit(air)*np.linspace(.05,1,len(air)),.077,-.32)
            for j in (0,.37,1.05):put(music,t-3.6+j,kit[54][:3200],.077,.42)
        if adaptive:
            for pos in ([0,3,6,10,14] if aggressive else [2,6,9,14]):
                put(drive,t+pos,sample('section',low+24,1.15),.116,-.17)
                put(drive,t+pos,sample('chank',low+31,.69),.142,.24)
            for pos in (6,14):put(drive,t+pos,kit[46],.12,.2)

    # Parallel drum saturation and a stereo slapback on the chops.
    beats=.57*beats+.21*np.tanh(3.8*beats)
    music+=np.roll(music[:,::-1],round(3*tick),axis=0)*.12
    base=np.tanh(1.5*(beats+music))
    def master(x,target):
        gain=10**((target-measure.integrated(x))/20)
        return x*min(gain,.77/np.max(np.abs(x)))
    base=master(base,-17.6)
    folder=work/'grafite'/name
    folder.mkdir(parents=True,exist_ok=True)
    write(folder/'base.wav',base)
    if adaptive:
        drive=master(np.tanh(drive*2),-22.8)
        write(folder/'energia.wav',drive)
    full=base+drive*.8 if adaptive else base
    write(folder/'preview.wav',full)
    print(name, round(bpm*speed,1), round(measure.integrated(full),2),
          round(20*np.log10(abs(full).max()),2),flush=True)
    return folder

if __name__=='__main__':
    from score import publish
    work=Path(sys.argv[1])
    for name in sys.argv[2:] or grooves:
        publish(name,work/name)
