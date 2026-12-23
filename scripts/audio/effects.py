"""Render the sound-effects project and pack the mono cues into a single bank."""
import json, sys, subprocess, wave
from pathlib import Path
sounds=[]
def custom(id,trim,layers,variants=4,category='foley'):
    sounds.append(dict(id=id,category=category,trim_db=trim,layers=layers,variants=variants,
                       vary=dict(pitch_cents=72,time_pct=6,cutoff_cents=160)))

def air(f,end,d,db=0,start=0,attack=.002):
    return dict(source=dict(type='noise',color='pink'),start=start,length=d,gain_db=db,
                filter=dict(type='bandpass',cutoff=[[0,f],[d,end]],q=1.1),
                env=dict(attack=attack,decay=d-attack))

def tone(f,end,d,db=0,start=0):
    return dict(source=dict(type='fm',ratio=1.5,index=[[0,1.8],[d*.38,.18]]),
                pitch=[[0,f],[d,end]],length=d,start=start,gain_db=db,
                env=dict(attack=.002,decay=d-.002))

def contact(f,d,db=0,material='rubber',start=0):
    return dict(source=dict(type='modal',material=material,hardness=.68,detune_cents=14),
                pitch=f,length=d,gain_db=db,start=start)

# Short dry attacks for repeated moves. The rattle, air jet and record drag
# recur at different speeds, leaving the low end to kicks and heavy hits.
def can(start=0, db=-8, count=3):
    return [contact(f,.037,db-i,'steel',start+delay)
            for i,(f,delay) in enumerate([(1160,0),(1730,.021),(870,.054),(1450,.078)][:count])]

def spray(d, start=0, db=0):
    return dict(source=dict(type='noise',color='white'),length=d,start=start,gain_db=db,
                filter=dict(type='bandpass',cutoff=[[0,1700],[d*.22,5400],[d,2400]],q=.83),
                env=[[0,0],[.004,.75],[d*.22,1],[d*.64,.43],[d,0]])

def scratch(f,d,start=0,db=-6):
    return dict(source=dict(type='fm',ratio=2.25,index=[[0,2.8],[d*.6,.7],[d,1.4]]),
                pitch=[[0,f*.46],[d*.27,f],[d*.54,f*.28],[d*.79,f*.83],[d,f*.35]],
                start=start,length=d,gain_db=db,drive=.24,
                env=[[0,0],[.004,1],[d*.46,.3],[d*.52,0],[d*.59,.72],[d,0]])

def kick(f,d,db=0,start=0):
    return dict(source=dict(type='osc',wave='sine'),length=d,start=start,gain_db=db,drive=.42,
                pitch=[[0,3.4*f],[.016,f*1.32],[d*.53,f],[d,f*.79]],
                env=[[0,0],[.002,1],[.032,.74],[d*.56,.25],[d,0]])

def clap(start=0,db=3):
    return [air(2350,740,d,db-i,start+t) for i,(t,d) in
            enumerate([(0,.026),(.009,.024),(.018,.035),(.028,.132)])]

def sole(f=168):
    return [contact(f,.074,-4),air(1120,260,.087,11,.004),
            air(4200,1240,.052,6,.032),kick(95,.092,-7)]

custom('step',-12,sole()+[air(590,1130,.046,3,.049)],6)
custom('metal',-12,sole(210)+[contact(423,.14,-7,'steel'),contact(960,.073,-12,'steel',.024)],6)
custom('wall_run',-10,sole(248)+[spray(.064,.018,-6)],5)
custom('wall_grab',-7,[contact(210,.105,-3,'wood'),air(3200,440,.136,10),*can(.027,-11,2)])
custom('land',-3,[kick(76,.235),*sole(),air(2200,300,.208,9,.018),*can(.052,-9)],5)
custom('mantle',-7,[*sole(200),air(640,2310,.165,9,.036),*can(.096,-11),kick(90,.11,-5,.21)])
custom('jump',-6,[*sole(),*can(.008,-7,2),spray(.15,.022,-3),air(320,1800,.154,12,.01,.043)],5)
custom('djump',-4,[*can(),spray(.208,.02,-3),scratch(540,.18,.015,-10),air(620,3200,.2,13,.02,.044)])
custom('wall_jump',-5,[contact(222,.078,-2,'wood'),kick(104,.126),*can(.008),spray(.18,.031,-3),
                       air(230,1780,.178,14,.018,.04)])
custom('rail',-13,[contact(686,.079,-9,'steel'),air(3620,1510,.124,9),
                  dict(air(1220,960,.12,9),tremolo=dict(rate_hz=49,depth=.68))],5)
custom('slide',-9,[air(986,280,.47,12),spray(.38,.024,-6),*can(.108,-9,4),
                   dict(air(2100,810,.42,9),tremolo=dict(rate_hz=31,depth=.64))])
custom('roll',-7,[kick(95,.115),air(1100,310,.29,13),*can(.058,-9),kick(72,.123,-4,.132)])
custom('dash',-4,[*can(0,-5,2),air(210,2600,.246,14,0,.05),spray(.235,.016,-3),scratch(320,.167,.018,-9)])
custom('dodge',-6,[air(1650,290,.155,12,0,.032),scratch(226,.114,.008,-11),spray(.097,.034,-8)])
custom('pdodge',-2,[scratch(688,.255,0,-5),*can(.018),air(820,4300,.238,11),tone(880,880,.2,-11,.093)])

for id,f,end,d,trim in [('swing',740,2350,.14,-6),('launch',380,3100,.24,-4),
                        ('spin',2140,390,.32,-5),('slam',1650,130,.3,-3),('lunge',340,1290,.28,-5)]:
    layers=[air(f,end,d,14,0,d*.22),air(f*.52,end*.6,d*.83,12,.012,d*.18),
            spray(d*.55,.026,-7),tone(f*.18,max(32,end*.14),d,-11)]
    if id=='spin': layers.extend([scratch(410,.19,.09,-9),spray(.105,.179,-5)])
    if id=='slam': layers.append(kick(61,.19,-4,.081))
    custom(id,trim,layers,5,'impact')

for id,f,d,trim in [('hit',99,.164,0),('heavy',64,.31,2),('kill',75,.28,0),('finish',54,.418,1)]:
    layers=[kick(f,d),contact(f*2.1,.096,-3,'wood'),*clap(0,9),air(590,120,d,12,.006),
            spray(.054,.008,-5),tone(358,107,.078,-6)]
    if id!='hit': layers.extend([*clap(.048,6),contact(164,.12,-6,'steel',.023),air(1800,220,.24,11,.035)])
    if id in ('kill','finish'): layers.append(scratch(365,.24,.094,-6))
    if id=='finish': layers.extend([*can(.235,-7,4),spray(.35,.206,-4),tone(440,220,.28,-10,.18)])
    custom(id,trim,layers,6,'impact')

custom('block',-4,[contact(320,.118,-4,'steel'),kick(137,.109),*clap(.004,8),*can(.018,-10,2)])
custom('parry',0,[contact(588,.319,-6,'steel'),kick(113,.14),*clap(0,8),scratch(760,.141,.019,-8),
                  tone(1174,1174,.19,-10,.045)])
custom('counter',-2,[*clap(0,9),kick(94,.158),scratch(500,.153,.014,-6),spray(.165,.035,-5)])
custom('break_guard',0,[kick(76,.223),*clap(0,10),air(3120,260,.27,11)]+
       [contact(570+i*330,.132,-8,'glass',i*.022) for i in range(5)])
custom('shock',0,[kick(51,.49),*clap(.009,10),air(2170,82,.62,15),air(520,100,.41,12,.06),*can(.086,-9,4)])
custom('hurt',-2,[kick(86,.23),air(1120,240,.227,11),tone(214,65,.185,-5),*clap(0,6)])
custom('charge',-6,[*can(0,-6,4),spray(.313,.064,-4),air(230,2110,.394,14,0,.295),tone(73,293,.35,-9)])

# Small dry tags for the phone, navigation and scoring.
for id,notes,trim in [('nav',[587],-10),('ok',[440,660],-7),('back',[587,392],-7),
                      ('vol',[494],-7),('lock',[660,880],-7),('unlock',[740,494],-8),
                      ('warn',[932,1174],-3),('alarm',[440,311,440],-4),
                      ('start',[294,440,587,880],-5),('ready',[440,587,660],-5),
                      ('checkpoint',[587,880,1174],-4),('rank',[440,660,880],-6),
                      ('respawn',[587,440,294],-5)]:
    gap=.108 if id=='alarm' else .059
    layers=[contact(975,.043,-8,'wood'),spray(.044,0,-10)]
    layers.extend(tone(n,n,.09 if len(notes)==1 else .168,-6,i*gap) for i,n in enumerate(notes))
    if len(notes)>2: layers.extend([*can(.024,-13),spray(.142,.083,-9)])
    custom(id,trim,layers,1,'ui')
    sounds[-1].update(style=False,vary={})
custom('crash',0,[kick(56,.43),air(2710,112,.52,15),contact(178,.39,-2,'steel')]+
       [contact(750+i*340,.18,-7,'glass',i*.035) for i in range(7)])
custom('splash',-4,[dict(source=dict(type='drops',rate=11200,r_max_mm=6,size_slope=2),
        length=.73,env=dict(attack=.025,decay=.705)),air(450,2800,.37,4),tone(100,46,.18,-10)])
custom('street_traffic',-16,[air(512,126,1.6,10,0,.56),tone(95,63,1.5,-9,.13)])
sounds.append(dict(id='street_talk',category='voice',trim_db=-19,variants=3,
    layers=[dict(source=dict(type='babble',voice='street',text='e ai'),filter=dict(type='lowpass',cutoff=1050))]))
def loop(id,seconds,trim,layers,channels=1):
    sounds.append(dict(id=id,category='ambience',use='loop',loop=dict(seconds=seconds),
        trim_db=trim,variants=1,channels=channels,style=False,layers=layers))
loop('motor',3,-9,[dict(source=dict(type='fm',ratio=2,index=1.3),length=3,pitch=f,gain_db=g,
    tremolo=dict(rate_hz=31,depth=.29)) for f,g in [(46,0),(92,-5),(138.33,-11)]]+
    [dict(source=dict(type='noise',color='brown'),length=3,filter=dict(type='bandpass',cutoff=320))])
loop('wind',6,-11,[dict(source=dict(type='wind',band_hz=460,turbulence=.077,gust_hz=.55),length=6)])

project=dict(schema='sound-effects/1',title='Chico • Grafite',sounds=sounds,
    level=dict(mode='match',target_lufs=-18,ceiling_dbtp=-2,limit_db=5),
    voices=dict(street=dict(kind='human',pitch=152,rate=8)),
    style=dict(space=dict(size=.65,decay=.25,mix=.044),tilt_db=-1.5),
    flows=[dict(name='Telhados',sounds=['step','jump','wall_run','wall_jump','rail','dash','land'],gap=.05),
           dict(name='Confronto',sounds=['warn','parry','swing','hit','spin','heavy','finish'],gap=-.06)])
work=Path(sys.argv[1])
work.mkdir(parents=True,exist_ok=True)
path=work/'effects.json'
path.write_text(json.dumps(project,indent=2))
tool=[sys.executable,'.agents/skills/sound-effects/scripts/sfx.py']
subprocess.run(tool+['validate',path],check=True)
subprocess.run(tool+['render',path,'--output',work/'bank'],check=True)

def pack(bank,output):
    index={}
    offset=0
    def encode(source,name):
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',source,'-c:a','libvorbis',
                        '-q:a','6',output/(name+'.ogg')],check=True)
    with wave.open(str(work/'effects.wav'),'wb') as dest:
        dest.setparams((1,3,48000,0,'NONE','NONE'))
        for file in sorted(bank.glob('*.wav')):
            name=file.stem.rsplit('_',1)[0]
            if name in ('motor','wind'):
                encode(file,name)
                continue
            with wave.open(str(file),'rb') as src:
                assert src.getparams()[:3]==(1,3,48000)
                frames=src.getnframes()
                index.setdefault(name,[]).append([offset,frames])
                dest.writeframes(src.readframes(frames))
                dest.writeframes(bytes(2400*3))
                offset+=frames+2400
    encode(work/'effects.wav','effects')
    (output/'effects.json').write_text(json.dumps(index,indent=2)+'\n')

pack(work/'bank/master',Path('src/assets/sound'))
