"""Record our own sampler one-shots with the music-production SoundFont."""
import json
import subprocess
import sys
from pathlib import Path

# MS Basic GM program, MIDI pitches. One second per slot at 120 BPM.
slots = {
    'section': (61, [50, 55, 60, 65, 70, 75, 80, 85]),
    'chank': (28, [48, 53, 58, 63, 68, 73, 78, 83]),
    'slap': (36, [29, 33, 37, 41, 45, 49, 53, 57]),
    'kit': (0, [36, 38, 40, 42, 46, 49, 54, 37]),
    'shout': (55, [48, 52, 56, 60, 64, 68, 72, 76]),
}

def record(work):
    from score import compose, studio
    work.mkdir(parents=True,exist_ok=True)
    song=compose('segredo')
    song.update(title='Rádio Cacau • cortes',clock=dict(bars=4,meter=[4,4],tempo=[[0,120]],tail_seconds=2),
                sections=[dict(id='cuts',start_bar=0,bars=4,intent='Banco de ataques')])
    template=song['tracks'][1]
    song['tracks']=[]
    for name,(program,pitches) in slots.items():
        track=dict(template,id=name,name=name,program=program,notes=[],drums=name=='kit',
                   role={'slap':'bass','kit':'drums'}.get(name,'accent'),
                   performance=dict(notes={},cc=[]),mix=dict(template['mix'],pan=0,highpass=30,reverb_db=None))
        for i,n in enumerate(pitches):
            uid=f'{name}_{i}'
            track['notes'].append(dict(id=uid,on=i*2,duration=.22 if name=='kit' else 1.25,
                                       pitch=n,phrase='take',articulation='normal'))
            track['performance']['notes'][uid]=dict(velocity=112,gate=1,timing_ms=0)
        song['tracks'].append(track)
    path=work/'crate.json'
    path.write_text(json.dumps(song))
    subprocess.run([sys.executable,studio,'render',path,'--config',Path.home()/'.music-skill/local-config.json',
                    '--output',work/'crate','--draft','--jobs','3'],check=True)

if __name__=='__main__':
    record(Path(sys.argv[1]))
