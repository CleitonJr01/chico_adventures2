import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const root = new URL('../src/assets/sound/', import.meta.url);
function stream(path) {
  const data = readFileSync(new URL(path + '.ogg', root));
  const header = data.indexOf(Buffer.from('\x01vorbis'));
  assert.ok(header > 0, path);
  const rate = data.readUInt32LE(header + 12);
  const channels = data[header + 11];
  const last = data.lastIndexOf('OggS');
  assert.ok(last > header, path);
  const frames = Number(data.readBigUInt64LE(last + 6));
  assert.ok(frames > 0 && rate === 48000, path);
  return { frames, channels };
}

test('music layers repeat at the same sample and stay on the bar grid', () => {
  for (const [name, bpm, bars] of [['sinal',112,48], ['chefes',144,32], ['sirene',132,32]]) {
    const base = stream('score/' + name);
    assert.equal(base.channels, 2);
    assert.deepEqual(stream('score/' + name + '-energia'), base);
    assert.ok(Math.abs(base.frames - 48000 * bars * 240 / bpm) < 16, name);
  }
  for (const name of ['menu','vitoria','queda','segredo']) assert.equal(stream('score/' + name).channels, 2);
  for (const name of ['aurora','brisa','cais','lua']) assert.equal(stream('radio/' + name).channels, 2);
});

test('ChicoNerd includes all six full-length stereo tracks', () => {
  const durations = [184.992, 131.28, 51.264, 188.779, 104.064, 159.381];
  durations.forEach((seconds, i) => {
    const track = stream(`chiconerd/faixa-0${i + 1}`);
    assert.equal(track.channels, 2);
    assert.ok(Math.abs(track.frames / 48000 - seconds) < .1);
  });
});

test('every effect fits its slot in the bank and repeated actions have variants', () => {
  const bank = stream('effects');
  assert.equal(bank.channels, 1);
  const index = JSON.parse(readFileSync(new URL('effects.json', root)));
  let end = 0;
  for (const [name, clips] of Object.entries(index)) {
    assert.ok(clips.length, name);
    for (const [start, length] of clips) {
      assert.ok(start >= end && length > 0 && start + length <= bank.frames, name);
      end = start + length;
    }
  }
  for (const id of ['metal','step','hit','heavy','swing','wall_run','land']) assert.ok(index[id].length >= 3);
  for (const id of ['motor','wind']) assert.equal(stream(id).channels, 1);
});

test('radio excludes both score and stingers, never mutes effects, and stays silent on pause', async (t) => {
  const { createServer } = await import('vite');
  const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null } });
  t.after(() => vite.close());
  const { createAudio } = await vite.ssrLoadModule('/src/game/audio.js');
  const started = [];
  const radio = {};
  const node = () => ({
    connect(next) { this.next = next; return next; },
    gain: {
      value: 1, cancelScheduledValues() {},
      setValueAtTime(v) { this.value = v; },
      setTargetAtTime(v) { this.value = v; },
      linearRampToValueAtTime(v) { this.value = v; },
    },
    playbackRate: {}, start() { started.push(this); },
  });
  class Context {
    currentTime = 0;
    state = 'running';
    destination = {};
    createBufferSource = node;
    createGain = node;
    createDynamicsCompressor() { return { ...node(), threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} }; }
    createMediaElementSource() { return Object.assign(radio, node()); }
    decodeAudioData(buffer) { return buffer; }
  }
  const original = globalThis.window;
  globalThis.window = { AudioContext: Context, addEventListener() {} };
  t.after(() => {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  });
  t.mock.method(globalThis, 'fetch', async url => ({
    ok: true, arrayBuffer: async () => ({ url, duration: 30 }),
  }));
  const flush = () => new Promise(resolve => setImmediate(resolve));
  const game = createAudio();
  game.ensure();
  game.cue('win');
  await flush();
  const source = name => started.find(s => s.buffer.url.includes(name));
  const audible = source => {
    for (let n = source; n; n = n.next) if (n.gain?.value === 0) return false;
    return true;
  };
  const menu = source('menu.ogg');
  const cue = source('vitoria.ogg');
  assert.ok(menu && cue && audible(menu) && audible(cue));
  game.connectRadio({});
  game.radioPlaying(true);
  game.play('jump');
  game.cue('loss');
  await flush();
  assert.ok(audible(radio) && !audible(menu) && !audible(cue));
  assert.ok(source('effects.ogg') && audible(source('effects.ogg')));
  assert.equal(source('queda.ogg'), undefined);
  game.focusMusic(false);
  assert.ok(audible(radio) && !audible(menu));
  game.focusMusic(true);
  assert.ok(audible(radio) && !audible(menu));
  game.radioPlaying(false, true);
  assert.ok(!audible(radio) && !audible(menu) && !audible(cue));
  game.focusMusic(false);
  game.radioPlaying(true);
  assert.ok(audible(radio) && !audible(menu));
  game.radioPlaying(false, true);
  game.setMus(.9);
  assert.ok(!audible(radio) && !audible(menu));
  game.focusMusic(true);
  game.mode('menu');
  game.play('dash');
  game.cue('secret');
  await flush();
  assert.ok(!audible(radio) && !audible(menu) && !audible(cue));
  assert.equal(source('segredo.ogg'), undefined);
  assert.ok(audible(started.at(-1)) && started.at(-1).buffer.url.includes('effects.ogg'));
  game.radioPlaying(true);
  assert.ok(audible(radio) && !audible(menu));
  game.radioPlaying(false);
  assert.ok(!audible(radio) && audible(menu));
  game.focusMusic(false);
  assert.ok(!audible(menu) && !audible(cue));
});

test('transportes têm faixas próprias, com margens para repetição e freio separado',()=>{
  assert.deepEqual(stream('cart'),{frames:144000,channels:1});
  const {frames,channels}=stream('vehicles');
  assert.equal(channels,1);
  const clips=JSON.parse(readFileSync(new URL('vehicles.json',root)));
  assert.deepEqual(Object.keys(clips).sort(),['bike','boat','brake','bus','cart','metro','moto','patins','skate','truck']);
  let end=0;
  for(const [start,length] of Object.values(clips)){
    assert.ok(start>=end+2400);
    assert.equal(length,144000);
    end=start+length+2400;
  }
  assert.equal(end,frames);
});

test('rodinhas acompanham a velocidade e silenciam ao parar ou desmontar',async t=>{
  const {createServer}=await import('vite');
  const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null}});
  t.after(()=>vite.close());
  const {createSoundEffects}=await vite.ssrLoadModule('/src/game/sound-effects.js');
  const tracks=[];
  const param=()=>({value:0,setTargetAtTime(v){this.value=v;}});
  const node=()=>({connect(next){this.next=next;return next;},gain:param(),playbackRate:param(),
    start(){if(this.loopEnd)tracks.push(this);},stop(){this.stopped=true;}});
  t.mock.method(globalThis,'fetch',async url=>({ok:true,arrayBuffer:async()=>({url,duration:3})}));
  const fx=createSoundEffects({currentTime:0,createBufferSource:node,createGain:node,decodeAudioData:b=>b},{});
  await new Promise(resolve=>setImmediate(resolve));
  for(const kind of ['Patins','Bicicleta','Skate','Carrinho']){
    const n=tracks.length;
    fx.engine(0,kind);assert.equal(tracks.length,n);
    fx.engine(3,kind);
    const voice=tracks.at(-1),pitch=voice.playbackRate.value;
    assert.ok(voice.buffer.url.includes(kind==='Carrinho'?'cart.ogg':'vehicles.ogg'));
    fx.engine(8,kind);assert.equal(tracks.length,n+1);
    assert.ok(voice.playbackRate.value>pitch);
    fx.engine(6,kind,true);assert.equal(tracks.length,n+2);
    fx.engine(0,kind);assert.ok(voice.stopped&&tracks.at(-1).stopped);
  }
  fx.engine(0,'Moto');assert.ok(tracks.at(-1).next.gain.value>0);
  fx.engine(-1);assert.ok(tracks.every(s=>s.stopped));
});
