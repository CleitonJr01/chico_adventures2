"""Chico Origens • compositions in sixteenth notes. Run from the repository root."""
import json, random, subprocess, sys, wave
from pathlib import Path

here = Path(__file__).resolve().parent
studio = Path('.agents/skills/music-production/scripts/studio.py')
out = Path('src/assets/sound')
# Tempo, tonic, harmony, lead, comp, bass, answering instrument, melody cells.
# Intervals relative to tonic, a through g stand for 10 through 16.
songs = {
    'menu': (86,62,'m F C G m F D V','fm_epiano',24,33,11,
             '7..a.97.2...5... 3.....2.0....... ....57..c..a.7.. 9.......7.......'),
    'sinal': (112,62,'m G F C m G b V',11,4,34,27,
              '..7..ac...7.5... 9..7.....5.2.... 0..3.5..7.....a. 7....5.2........'),
    'chefes': (144,62,'m b m V F b G V','brass_stab',30,'reese_bass',61,
               '0..0..7.0..3.2.. 1...5..8..5..... 0..0..a.7..5..3. 4.......7..4....'),
    'sirene': (132,57,'m F D V m C b V',81,62,'synthwave_bass',29,
               'c...7..a..c..... 8..7..5...3..5.. 2..5..9...c..9.. b.....7...4.....'),
    'aurora': (99,60,'M e A G D G M V',56,4,33,12,
               '4..7.9..e....... c....b.9..7..... 9..c..e..c..9... 7...............'),
    'brisa': (118,65,'M D e A D G M G',12,26,36,4,
              '..9.7..4.2..4... 5..9..c......... b..7....4..2..4. 0......4..7.....'),
    'cais': (78,60,'A D M e A F D G',24,'lofi_keys',32,73,
             'c.....9..7..4... 5..4..2......... ..4.7..b..9..7.. 4.......2.......'),
    'lua': (94,59,'m C F G m D F V','pluck',88,'sub_bass',9,
            '3...2..0....7... a.....7..5..2... 3..7..a...c..a.. 9.......5.......'),
}
# Bass offset and close upper voicing
chords = dict(m=(0,3,7,10,14), F=(-4,0,3,7,10), C=(-2,2,5,9,12),
              G=(5,5,9,12,16), D=(2,5,9,12,16), V=(-5,2,7,11,17),
              b=(1,1,5,8,12), M=(0,4,7,11,14), e=(4,4,7,11,14), A=(-3,0,4,7,11))
jingles = dict(vitoria=[(0,0),(.5,7),(.75,9),(1,12),(1.75,14),(2,16)],
               queda=[(0,7),(.75,3),(1.25,2),(2,0)],
               segredo=[(0,2),(.25,7),(.5,10),(.75,14),(1.5,19)])
def compose(name):
    short = name in jingles
    boss = name in ('chefes','sirene')
    adaptive = boss or name == 'sinal'
    bpm,key,progression,voice,comp,bottom,reply,cells = songs.get(name,songs['menu'])
    bars = 2 if short else 48 if name=='sinal' else 32 if adaptive else 24
    rng = random.Random(name)
    tracks = []
    song = dict(schema='music-production/v1', title='Chico • '+name, version='1.0',
        clock=dict(bars=bars,meter=[4,4],tempo=[[0,108 if short else bpm]],tail_seconds=3),
        sections=[dict(id='s'+str(i),start_bar=i,bars=min(8,bars-i),intent=intent)
                  for i,intent in zip(range(0,bars,8),['Tema','Resposta','Ponte','Retorno','Respiro','Coda'])],
        style=dict(primary='game/battle' if boss else 'game/overworld' if adaptive else 'game/town'),
        association=json.loads((here/'association.json').read_text()),
        tracks=tracks, mix=dict(chain='bus',rules=2,target_lufs=-17),
        decisions=['Frase de rádio em ré, ataques sincopados, espaço para os golpes.'])
    def part(id,role,patch,level,pan=0,bus=None):
        drum = role=='drums'
        engine = 'drum_synth' if drum else 'synth' if isinstance(patch,str) else 'soundfont'
        mix=dict(level_dbfs=level,level_mode='active_rms',pan=pan,
                 highpass=32 if drum or role=='bass' else 72,lowpass=15000,
                 reverb_db=None if drum or role=='bass' else -16,
                 delay_db=-19 if role=='melody' else None,eq=[],automation=[])
        if bus: mix['bus']=bus
        t=dict(id=id,name=id,role=role,engine=engine,drums=drum,program=patch if engine=='soundfont' else 0,
               bank=0,range=[0,127],notes=[],performance=dict(notes={},cc=[]),mix=mix)
        if drum: t['kit']=dict(style='909' if boss or name=='brisa' else '808',decay=.78)
        if engine=='synth': t['synth']=dict(preset=patch)
        tracks.append(t)
        def note(beat,duration,pitch,vel=80,late=0):
            uid=id+'_'+str(len(t['notes']))
            t['notes'].append(dict(id=uid,on=beat,duration=round(min(duration,bars*4-beat),4),
                                   pitch=pitch,phrase='p'+str(int(beat//8)),articulation='normal'))
            t['performance']['notes'][uid]=dict(velocity=vel+rng.randint(-4,4),gate=.96,
                timing_ms=0 if beat==0 else late+rng.randint(-3,3))
        return note
    lead=part('radio','melody','fm_bell' if short else voice,-23)
    keys=part('harmonia','harmony',comp,-28,-.24)
    bass=part('baixo','bass',bottom,-22)
    drums=part('beat','drums',0,-21)
    if short:
        for beat,n in jingles[name]:
            lead(beat,1.7 if beat==jingles[name][-1][0] else .31,key+n,89)
        for beat,c in [(0,'C'),(2,'M' if name=='vitoria' else 'm')]:
            root,*tones=chords[c]
            for j,n in enumerate(tones): keys(beat+j*.025,1.65,key+n-12,74)
            bass(beat,1.6,key+root-24,91)
            drums(beat,.15,36 if name!='segredo' else 37,88)
        return song
    answer=part('eco','countermelody',reply,-27,.31)
    pad=part('horizonte','texture','warm_pad' if name in ('menu','sinal') else 50 if boss else 89,-32,.13)
    song['loop']=dict(start_bar=0)
    if adaptive:
        punch=part('ataque','rhythm',30 if boss else 'brass_stab',-23,.1,'rhythm')
        top=part('dobras','drums',0,-26,0,'rhythm')
        song['loop']['layers']=dict(base=[t['id'] for t in tracks[:-2]],energia=['ataque','dobras'])
    for bar in range(bars):
        sec,i=divmod(bar,8)
        t=4*bar
        harmony=progression.split()
        if sec in (2,4): harmony=harmony[4:]+harmony[:4]
        root,*tones=chords[harmony[i]]
        quiet=sec in (2,4) and i<4
        # Sixteenth grid with delayed offbeats, compact guitar/keyboard inversions.
        for pos in ([0] if quiet else [0,6,11] if i%2==0 else [2,7,12]):
            for j,n in enumerate(tones):
                keys(t+pos/4+j*.012,2.9 if quiet else .37 if pos else .82,key+n-12,
                     61+(pos==6)*13+j*2,6)
        if sec!=1 or i>=4:
            for k,n in enumerate(tones[1:]): pad(t+.025*k,3.82,key+n-12,61+i)
        low=key+root-24
        if low<33: low+=12
        groove=[(0,0),(3,12),(6,0),(8,0),(11,7),(14,12)] if boss else [(0,0),(6,7),(9,12),(12,0)]
        if name in ('menu','cais','lua') or quiet: groove=[(0,0),(7,7),(10,12)]
        for j,(pos,n) in enumerate(groove):
            end=groove[j+1][0] if j+1<len(groove) else 16
            bass(t+pos/4,(end-pos)*.21,low+n,97 if not pos else 77,3)
        cell=cells.split()[i%4]
        if sec in (2,4) or i in (5,7):
            cell=''.join('.' if k not in (0,3,6,10) else format(tones[(k//3+i+sec)%4]%12,'x') for k in range(16))
        points=[(j,int(v,16)) for j,v in enumerate(cell) if v!='.']
        if not (quiet and i%2==0):
            for j,(pos,n) in enumerate(points):
                end=points[j+1][0] if j+1<len(points) else 16
                if sec==3 and i%2: n=tones[(j+1)%4]
                if sec==5 and j==0: n=tones[-1]
                if any(abs(n-h) in (1,13) for h in tones):
                    n=min(tones+[tones[0]-12],key=lambda h:abs(h-n))
                note=answer if i in (5,7) or sec==4 or (sec==1 and i<4) else lead
                note(t+pos/4,min(1.55,(end-pos)*.22),key+n,88-5*(j%3),9 if pos%2 else 1)
        if i%2==0 and not quiet:
            for k in range(3): answer(t+3+k*.25,.19,key+tones[2-k]-12,64+k*5,12)
        if not quiet or i%2:
            kick=[0,4,8,12] if name in ('brisa','sirene') else [0,3,6,10,14] if boss else [0,6,10] if i%2==0 else [0,7,9,14]
            for pos in kick: drums(t+pos/4,.12,36,110 if pos==0 else 92)
            for pos in [4,12]: drums(t+pos/4,.12,37 if name in ('menu','cais') else 38,96,9)
            for pos in range(0,16,2):
                drums(t+pos/4,.1,46 if pos==14 and i%2 else 42,50 if pos%4==0 else 70,9)
            if i in (3,7):
                for j,p in enumerate([47,45,43]): drums(t+3.25+j/4,.1,p,65+j*11)
        if adaptive:
            for pos in ([0,3,6,11,14] if boss else [2,6,9,14]):
                for n in (0,7): punch(t+pos/4,.26,low+12+n,91 if pos==6 else 74)
            for pos in range(1,12 if i==7 else 16,4 if quiet else 2): top(t+pos/4,.1,70,63+pos,11)
            for pos in ([12] if i%3==0 else [4,12]): top(t+pos/4,.1,39,95,12)
    return song

def render(name,work):
    project=work/(name+'.json')
    project.write_text(json.dumps(compose(name),ensure_ascii=False))
    target=work/name
    def run(command,*args):
        subprocess.run([sys.executable,studio,command,project,*args],check=True)
    run('validate')
    run('review','--output',work/(name+'-review'))
    run('render','--config',Path.home()/'.music-skill/local-config.json','--output',target,'--jobs','3')
    publish(name,target)

def publish(name,target):
    folder=out/('radio' if name in ('aurora','brisa','cais','lua') else 'score')
    def encode(source,suffix=''):
        with wave.open(str(source),'rb') as audio:
            frames=audio.getnframes()
            rate=audio.getframerate()
        # The musical tails already wrap. Taper only 2 ms at the codec seam.
        fade=round(.002*rate)
        filters=f'afade=t=in:ns={fade},afade=t=out:ss={frames-fade}:ns={fade}'
        if name in jingles:
            # Trim empty bars after the final release.
            filters='areverse,silenceremove=start_periods=1:start_threshold=-68dB:start_silence=0.25,areverse'
        dest=folder/(name+suffix+'.ogg')
        tmp=dest.with_suffix('.tmp.ogg')
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',source,'-af',filters,
                        '-c:a','libvorbis','-q:a','6',tmp],check=True)
        tmp.replace(dest)
    if name in jingles:
        encode(target/'master.wav')
    else:
        from crate import record
        from grafite import arrangement
        if not (target.parent/'crate/stems/kit.wav').exists():
            record(target.parent)
        mix=arrangement(name,target.parent)
        encode(mix/'base.wav')
        if (mix/'energia.wav').exists():
            encode(mix/'energia.wav','-energia')

if __name__=='__main__':
    work=Path(sys.argv[1])
    work.mkdir(parents=True,exist_ok=True)
    for name in sys.argv[2:] or [*songs,*jingles]: render(name,work)
