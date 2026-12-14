"""Render the Chico Origens score. Run with Python 3 and FFmpeg."""

from array import array
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from functools import lru_cache
from math import cos, exp, pi, sin, sqrt, tanh
from os import environ
from pathlib import Path
from random import Random
from subprocess import run
from tempfile import TemporaryDirectory
import sys
import wave

RATE = 32000
TAU = 2 * pi
ROOT = Path(__file__).resolve().parents[1] / 'src/assets/sound/score'
COMPRESSOR = environ.get('CHICO_SC4_PLUGIN')


@dataclass(frozen=True)
class Song:
    name: str
    bpm: int
    swing: float
    chords: tuple
    verse: tuple
    bridge: tuple
    lead: str
    chords_voice: str
    bass: str
    groove: str


# Chords are bass note followed by upper voicing. Melody notes are (sixteenth, MIDI, length).
SONGS = (
    Song('menu', 98, .22,
         ((38, 53, 57, 60, 64), (43, 53, 57, 59, 64), (36, 52, 55, 59, 62), (33, 55, 58, 61, 65)),
         (((0, 69, 3), (5, 65, 2), (8, 64, 2.5), (12, 62, 3)),
          ((2, 67, 3), (7, 71, 2), (11, 69, 4)),
          ((0, 64, 2.5), (4, 67, 2), (8, 74, 3), (13, 71, 2)),
          ((1, 69, 3), (7, 73, 2), (10, 74, 2.5), (14, 67, 1.5))),
         (((0, 77, 3), (5, 76, 2.5), (9, 72, 3), (14, 69, 2)),
          ((2, 67, 4), (8, 71, 2), (12, 76, 3)),
          ((0, 79, 5), (8, 76, 2.5), (12, 74, 2.5)),
          ((3, 73, 3), (8, 69, 2), (12, 67, 3.5))),
         'keys', 'organ', 'round', 'swing'),
    Song('sinal', 126, .13,
         ((40, 55, 59, 62, 66), (36, 55, 59, 62, 64), (45, 55, 59, 60, 64), (35, 57, 60, 63, 66)),
         (((0, 76, 2), (3, 71, 1.5), (6, 69, 1.5), (8, 67, 3), (13, 64, 2)),
          ((2, 67, 2), (6, 71, 1.5), (9, 74, 1.5), (12, 76, 3)),
          ((0, 76, 2), (3, 72, 1.5), (6, 71, 2), (10, 67, 4)),
          ((0, 66, 2), (4, 69, 2), (7, 72, 2), (11, 75, 2), (14, 71, 2))),
         (((0, 71, 3), (4, 74, 1.5), (7, 76, 2.5), (12, 79, 3)),
          ((1, 76, 2), (4, 74, 3), (9, 71, 2), (14, 67, 2)),
          ((0, 69, 3), (5, 72, 2), (9, 76, 2.5), (13, 74, 2)),
          ((1, 75, 4), (8, 78, 2), (12, 75, 2), (15, 71, 1))),
         'brass', 'keys', 'pluck', 'funk'),
    Song('metro', 96, .15,
         ((36, 51, 55, 58, 62), (32, 48, 51, 55, 58), (41, 51, 55, 56, 60), (43, 53, 55, 59, 62)),
         (((0, 67, 4), (8, 63, 3), (13, 62, 2)),
          ((2, 60, 3), (8, 63, 1.5), (11, 67, 4)),
          ((0, 68, 4), (8, 65, 2.5), (13, 63, 2)),
          ((0, 62, 3), (6, 59, 2), (12, 62, 3))),
         (((1, 74, 3), (7, 70, 2), (12, 67, 3)),
          ((1, 72, 4), (8, 67, 2), (13, 63, 2.5)),
          ((0, 72, 3), (6, 68, 2.5), (12, 65, 2.5)),
          ((0, 67, 4), (8, 65, 2.5), (12, 62, 2), (15, 59, 1))),
         'glass', 'organ', 'round', 'dub'),
    Song('feira', 148, .115,
         ((45, 57, 61, 64, 68), (42, 57, 61, 64, 68), (38, 54, 57, 61, 64), (40, 56, 59, 62, 66)),
         (((0, 69, 2), (3, 73, 2), (6, 76, 2), (9, 78, 3), (14, 76, 2)),
          ((2, 73, 2), (5, 76, 1.75), (8, 81, 3), (13, 80, 2.5)),
          ((0, 78, 2), (3, 76, 2), (6, 73, 2), (9, 69, 3), (14, 71, 2)),
          ((0, 73, 2), (4, 74, 1.5), (7, 73, 2), (10, 71, 3), (15, 68, 1))),
         (((0, 81, 4), (7, 76, 2), (12, 73, 3)),
          ((0, 80, 2), (3, 78, 2), (6, 76, 2), (9, 73, 2), (13, 69, 2)),
          ((0, 71, 1.5), (3, 73, 1.5), (6, 76, 2), (9, 78, 4)),
          ((1, 76, 3), (6, 74, 2), (10, 71, 2), (14, 68, 1.5))),
         'pulse', 'pluck', 'pluck', 'breaks'),
    Song('praca', 116, .09,
         ((43, 55, 57, 58, 62), (39, 55, 58, 62, 65), (34, 53, 57, 60, 62), (41, 53, 57, 60, 65)),
         (((0, 74, 4), (6, 69, 3), (11, 70, 3)),
          ((0, 72, 3), (5, 74, 2), (9, 77, 4)),
          ((0, 77, 3), (5, 74, 3), (10, 72, 3)),
          ((0, 69, 4.5), (8, 67, 3), (13, 72, 2))),
         (((0, 79, 4), (6, 77, 3), (11, 74, 3)),
          ((0, 82, 5), (8, 79, 3), (13, 77, 2)),
          ((0, 81, 4), (6, 77, 3), (12, 74, 3)),
          ((0, 72, 4), (6, 69, 2), (10, 65, 5))),
         'keys', 'organ', 'round', 'drive'),
    Song('chefes', 150, .07,
         ((39, 51, 54, 58, 61), (40, 52, 55, 59, 62), (35, 51, 54, 59, 63), (34, 50, 53, 56, 59)),
         (((0, 63, 2), (3, 63, 1.5), (7, 66, 2), (11, 69, 1.5), (14, 66, 2)),
          ((0, 64, 3), (6, 67, 2), (10, 71, 1.5), (13, 74, 2.5)),
          ((0, 71, 3), (6, 66, 2), (9, 63, 2.5), (14, 66, 2)),
          ((0, 65, 3), (5, 64, 1.5), (8, 62, 3), (13, 58, 2))),
         (((0, 75, 5), (7, 73, 2), (12, 70, 3)),
          ((0, 76, 3), (5, 74, 3), (11, 71, 4)),
          ((0, 75, 4), (6, 71, 2), (10, 66, 2.5), (14, 63, 2)),
          ((0, 70, 3), (5, 68, 2), (9, 65, 2.5), (13, 62, 2))),
         'brass', 'organ', 'grit', 'heavy'),
    Song('rua', 132, .18,
         ((38, 53, 57, 60, 64), (41, 52, 55, 57, 60), (43, 53, 58, 62, 65), (33, 55, 58, 61, 65)),
         (((0, 74, 3), (4, 77, 1.8), (7, 79, 1), (10, 81, 4)),
          ((1, 77, 3), (7, 76, 2), (11, 72, 3)),
          ((0, 74, 2), (5, 77, 1.8), (9, 82, 4), (14, 81, 1.2)),
          ((2, 79, 2.3), (6, 76, 2), (10, 73, 4))),
         (((0, 69, 5), (8, 74, 2.7), (13, 76, 1.5)), ((2, 72, 3), (8, 77, 5)),
          ((0, 79, 3.5), (7, 77, 2.5), (12, 74, 3)), ((0, 73, 3), (6, 70, 3), (13, 67, 2))),
         'keys', 'organ', 'pluck', 'funk'),
    Song('subestacao', 110, .19,
         ((41, 56, 60, 63, 67), (37, 53, 56, 60, 63), (44, 55, 60, 63, 67), (36, 55, 58, 64, 68)),
         (((0, 72, 4), (5, 75, 2), (10, 79, 4)), ((2, 77, 2), (6, 75, 3), (12, 72, 2)),
          ((0, 67, 3), (5, 70, 2), (9, 72, 4), (14, 75, 1.3)), ((3, 76, 3), (8, 72, 2.5), (13, 68, 2))),
         (((0, 77, 5), (8, 80, 4)), ((1, 75, 3), (7, 72, 4), (13, 70, 2)),
          ((0, 79, 4), (6, 77, 3), (11, 75, 3)), ((2, 76, 2), (8, 70, 4), (14, 67, 2))),
         'glass', 'keys', 'round', 'dub'),
    Song('sirene', 142, .12,
         ((45, 57, 60, 64, 67), (41, 57, 60, 64, 69), (42, 57, 61, 64, 69), (40, 56, 59, 62, 65)),
         (((0, 69, 4), (5, 72, 1.7), (8, 76, 3), (13, 75, 2)), ((2, 77, 3), (8, 76, 2.5), (12, 72, 2.7)),
          ((0, 73, 3), (5, 76, 3), (10, 78, 3), (14, 76, 1.4)), ((2, 77, 2), (6, 74, 1.8), (9, 71, 2.8), (13, 68, 2))),
         (((0, 76, 4), (7, 79, 4), (13, 81, 2)), ((2, 84, 3), (7, 81, 2), (12, 77, 3)),
          ((0, 73, 4), (7, 78, 5), (14, 76, 1)), ((0, 74, 3), (6, 71, 3), (12, 68, 3))),
         'pulse', 'keys', 'grit', 'breaks'),
)

KICKS = {
    'swing': ((0, 6, 10), (0, 7, 11, 14)),
    'funk': ((0, 3, 8, 10), (0, 6, 9, 14)),
    'dub': ((0, 10), (0, 7, 14)),
    'breaks': ((0, 7, 10), (0, 5, 8, 10, 15)),
    'drive': ((0, 4, 8, 12), (0, 4, 8, 11, 12)),
    'heavy': ((0, 3, 6, 10, 14), (0, 4, 7, 11, 14)),
}
BASS = {
    'swing': ((0, 0, 4), (6, 0, 2), (10, 7, 2), (13, 12, 2.5)),
    'funk': ((0, 0, 2.5), (3, 12, 1.5), (6, 0, 1.5), (8, 0, 2), (11, 7, 1), (14, 12, 2)),
    'dub': ((0, 0, 6), (8, 0, 4), (14, 7, 1.5)),
    'breaks': ((0, 0, 4), (5, 12, 1.5), (8, 0, 3), (13, 7, 2)),
    'drive': ((0, 0, 3), (4, 0, 3), (8, 12, 2), (11, 7, 1), (12, 0, 3)),
    'heavy': ((0, 0, 2), (3, 12, 1.2), (6, 0, 1.6), (9, 0, 3), (13, 7, 1), (15, 12, 1)),
}
CHORDS = {
    'swing': ((0, 7), (9, 5)),
    'funk': ((2, 1.7), (6, 1.4), (9, 2.6), (14, 1.5)),
    'dub': ((2, 2.8), (10, 3.3)),
    'breaks': ((0, 3), (6, 1.8), (9, 2.5), (14, 1.5)),
    'drive': ((0, 6.5), (8, 7)),
    'heavy': ((0, 2.5), (7, 3), (13, 2)),
}


class Stereo:
    def __init__(self, seconds):
        count = round(seconds * RATE)
        self.left = array('f', [0]) * count
        self.right = array('f', [0]) * count

    def play(self, at, sample, level, pan=0):
        offset = round(at * RATE)
        l, r = self.left, self.right
        count = len(l)
        gain_left, gain_right = level * sqrt((1 - pan) / 2), level * sqrt((1 + pan) / 2)
        for index, value in enumerate(sample):
            frame = (offset + index) % count
            l[frame] += value * gain_left
            r[frame] += value * gain_right

    def note(self, at, instrument, midi, duration, level, pan=0):
        sample = pitched(instrument, midi, round(duration * RATE))
        self.play(at, sample, level, pan)
        return sample


@lru_cache(maxsize=360)
def pitched(instrument, midi, hold):
    frequency = TAU * 440 * 2 ** ((midi - 69) / 12)
    release = {'organ': .19, 'keys': .28, 'glass': .32}.get(instrument, .08)
    attack = {'organ': .064, 'brass': .028, 'round': .01}.get(instrument, .006)
    end = hold + round(release * RATE)
    sample = array('f')
    for index in range(end):
        t = index / RATE
        phase = frequency * t
        end_envelope = min(1, (end - index) / (release * RATE)) ** 2
        envelope = min(1, t / attack) * end_envelope
        if instrument == 'keys':
            tine = exp(-t * 12)
            wave_value = .72 * sin(phase + (.18 + .8 * tine) * sin(phase * 2))
            wave_value += .12 * sin(phase * 1.003) + .13 * tine * sin(phase * 5.003)
            envelope *= exp(-t * 2.25)
        elif instrument == 'organ':
            drift = .25 * sin(TAU * 2 * t)
            wave_value = .51 * sin(phase) + .29 * sin(phase * 1.004 + drift)
            wave_value += .15 * sin(phase * 2) + .06 * sin(phase * 3)
        elif instrument == 'glass':
            wave_value = .77 * sin(phase + .64 * exp(-t * 8) * sin(phase * 2.005))
            wave_value += .20 * exp(-t * 12) * sin(phase * 3.013)
            envelope *= exp(-t * 3.6)
        elif instrument == 'brass':
            phase += .32 * sin(TAU * 5 * t) * min(1, t * 4)
            color = .82 - .56 * exp(-t * 19)
            wave_value = .56 * sin(phase + color * sin(phase * 1.002))
            wave_value += .18 * sin(phase * .995) + .18 * sin(2 * phase + .3)
        elif instrument == 'pulse':
            phase += .24 * sin(TAU * 6 * t) * min(1, t * 4)
            wave_value = tanh(1.6 * (sin(phase) + .29 * sin(phase * 3) + .13 * sin(phase * 5))) * .83
            envelope *= .82 + .18 * exp(-t * 9)
        elif instrument == 'round':
            wave_value = .82 * sin(phase) + .16 * sin(2 * phase) + .08 * exp(-t * 7) * sin(phase * 3)
            envelope *= .76 + .24 * exp(-t * 6)
        elif instrument == 'grit':
            wave_value = tanh(1.9 * (.65 * sin(phase) + .29 * sin(2 * phase * .994) + .19 * sin(3 * phase)))
            envelope *= .62 + .38 * exp(-t * 8)
        else:  # filtered pluck, used for bass or short chord stabs
            grit = exp(-t * 16)
            wave_value = .73 * sin(phase) + (.20 + .20 * grit) * sin(phase * 2)
            wave_value += .24 * grit * sin(phase * 3) + .15 * grit * sin(phase * 5)
            envelope *= .51 + .49 * exp(-t * 6)
        sample.append(wave_value * envelope)
    return sample


@lru_cache(maxsize=24)
def drum(instrument, variation):
    random = Random(351007 + variation)
    duration = {'kick': .31, 'snare': .24, 'closed': .085, 'open': .39, 'rim': .15}[instrument]
    color = 0
    sample = array('f')
    for index in range(round(RATE * duration)):
        t = index / RATE
        noise = random.uniform(-1, 1)
        color += (noise - color) * .35
        high = noise - color
        if instrument == 'kick':
            phase = TAU * ((46 + variation) * t + 1.38 * (1 - exp(-52 * t)))
            waveform = .89 * sin(phase) * exp(-t * 13) + .18 * high * exp(-t * 190)
        elif instrument == 'snare':
            scatter = .25 * exp(-t * 110) + .21 * exp(-abs(t - .012) * 150)
            shell = sin(TAU * (174 + variation * 4) * t) + .20 * sin(TAU * 331 * t)
            waveform = (.29 * noise + .29 * high) * exp(-t * 19) + high * scatter
            waveform += .48 * shell * exp(-t * 41)
        elif instrument == 'rim':
            waveform = (.8 * sin(TAU * 1450 * t) + .22 * sin(TAU * 2490 * t)) * exp(-t * 48)
            waveform += .42 * high * exp(-t * 90)
        else:
            ring = .17 * sin(TAU * 5621 * t) + .13 * sin(TAU * 4147 * t) + .09 * sin(TAU * 7111 * t)
            waveform = (high + ring) * exp(-t * (18 if instrument == 'open' else 64))
        sample.append(waveform * min(1, t * 800, (duration - t) * 50))
    return sample


def arrange(song):
    step = 60 / song.bpm / 4
    # Abertura, tema, resposta, ponte, desmonte e reprise de oito compassos cada.
    sections = ('intro', 'theme', 'answer', 'bridge', 'break', 'return')
    track = Stereo(8 * len(sections) * 16 * step)
    energy = Stereo(8 * len(sections) * 16 * step)
    random = Random(song.bpm * 23)
    boss = song.name in ('chefes', 'sirene')
    for bar in range(8 * len(sections)):
        part, phrase_bar = divmod(bar, 8)
        section = sections[part]
        measure = phrase_bar % 4
        chord_order = (2, 1, 0, 3) if section == 'bridge' else (0, 1, 2, 3)
        root, *voicing = song.chords[chord_order[measure]]
        fill = phrase_bar == 7
        sparse = section == 'break'
        warmup = section == 'intro' and phrase_bar < 4 and not boss
        relaxed = section == 'bridge' or warmup
        groove = 'dub' if sparse else 'swing' if section == 'bridge' else song.groove

        def at(slot):
            late = song.swing if int(slot) % 2 else 0
            return (bar * 16 + slot + late) * step

        kicks = KICKS[groove][bar % 2] if not sparse else (0, 10 if measure % 2 else 12)
        for slot in kicks:
            track.play(at(slot), drum('kick', measure % 3), (.29 if slot == 0 else .23) * (.72 if relaxed else 1))
        backbeat = (8,) if relaxed or groove in ('dub', 'heavy') else (4, 12)
        for slot in backbeat:
            track.play(at(slot + .055), drum('snare', measure % 3), .19, -.045)
        for slot in ((2, 6, 10, 14) if relaxed or groove == 'dub' else range(0, 16, 2)):
            voice = 'open' if slot == 14 and (measure % 2 or groove == 'drive') else 'closed'
            track.play(at(slot), drum(voice, measure % 3), .035 + random.random() * .022,
                       -.22 if slot % 4 else .17)
        if fill:
            for slot in (11, 13, 15):
                track.play(at(slot), drum('rim', slot % 3), .052, .25)
        elif section in ('answer', 'return') and phrase_bar % 2:
            for slot in (3, 10, 15):
                track.play(at(slot + .06), drum('rim', slot % 3), .026, -.39)

        bass_line = BASS[groove] if not sparse else ((0, 0, 6), (11, 7, 2.8))
        for slot, interval, length in bass_line:
            note = root + interval
            if fill and slot >= 13:
                next_root = song.chords[chord_order[(measure + 1) % 4]][0]
                note = next_root - 1 if next_root >= root else next_root + 11
            elif phrase_bar >= 4 and slot == bass_line[-1][0] and interval:
                note = voicing[1] - 12
            track.note(at(slot), song.bass, note, length * step, .23 if interval == 0 else .15)
        accompaniment = ((0, 11),) if relaxed else ((5, 4),) if sparse else CHORDS[groove]
        for slot, length in accompaniment:
            for voice, midi in enumerate(voicing):
                pan = (-.54, .38, -.27, .53)[voice]
                timbre = 'organ' if relaxed else ('keys' if sparse else song.chords_voice)
                track.note(at(slot) + .009 * voice, timbre, midi, step * length, .055 if sparse else .07, pan)

        play_hook = not (warmup or (sparse and phrase_bar < 6))
        theme = song.bridge if section in ('answer', 'break') else song.verse
        if section == 'bridge':
            phrase = ((2, voicing[2] + 12, 4), (9, voicing[1] + 12, 4))
        else:
            phrase = theme[measure] if play_hook else ()
        for index, (slot, midi, length) in enumerate(phrase):
            if fill and section == 'return' and index == len(phrase) - 1:
                midi = song.chords[0][0] + 24
            elif phrase_bar >= 4 and section in ('theme', 'answer') and index == len(phrase) - 1:
                midi = voicing[(measure + 2) % 4] + 12
            time = at(slot) + random.uniform(.002, .014)
            pan = -.08 if index % 2 else .09
            timbre = 'glass' if section == 'bridge' else 'keys' if section == 'break' else song.lead
            voice = track.note(time, timbre, midi, step * length, .124 if relaxed else .18, pan)
            track.play(time + step * 3, voice, .037, .68)
            if song.groove == 'dub':
                track.play(time + step * 6, voice, .042, -.72)
                track.play(time + step * 9, voice, .027, .62)
        if section in ('answer', 'return') and phrase_bar % 2 == 0:
            for slot, degree in ((7, 1), (14, 2)):
                track.note(at(slot), 'keys', voicing[degree] + 12, step * 1.65, .075, -.42)

        if song.name == 'menu' or warmup:
            continue
        # Short offbeats and echoes become audible during parkour and combat.
        for slot in ((3, 11) if relaxed or sparse else (1, 3, 7, 9, 11, 15)):
            energy.play(at(slot), drum('closed', slot % 3), .037 if slot % 4 == 3 else .025,
                        -.58 if slot % 4 == 1 else .5)
        for slot in ((4, 12) if groove == 'dub' else ((7, 15) if fill else (7, 11))):
            energy.play(at(slot), drum('snare' if fill else 'rim', slot % 3), .079, .38)
        for slot, tone in (((6, 0),) if relaxed or sparse else ((2, 0), (11, 2))):
            voice = energy.note(at(slot), 'glass' if groove != 'breaks' else 'keys', voicing[tone] + 12,
                                step * 1.2, .066, -.32 if tone % 2 else .44)
            energy.play(at(slot) + 3 * step, voice, .024, -.52)
        if not relaxed and not sparse and groove != 'drive':
            extra = 12 if groove in ('dub', 'heavy') else 5
            if extra not in KICKS[groove][bar % 2]:
                energy.play(at(extra), drum('kick', 2), .16)
    return track, energy


def save(buffer, name, gain, master=False):
    pcm = array('h')
    for left, right in zip(buffer.left, buffer.right):
        pcm.append(round(32767 * left * gain))
        pcm.append(round(32767 * right * gain))
    if sys.byteorder == 'big':
        pcm.byteswap()
    with TemporaryDirectory() as temp:
        raw = Path(temp) / 'music.wav'
        with wave.open(str(raw), 'wb') as stream:
            stream.setnchannels(2)
            stream.setsampwidth(2)
            stream.setframerate(RATE)
            stream.writeframes(pcm.tobytes())
        filters = ['highpass=f=28']
        if master and COMPRESSOR:
            filters.append(f'ladspa=f={COMPRESSOR}:p=sc4:c=0.55|23|175|-16|1.85|3.5|0')
        run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(raw), '-af', ','.join(filters),
             '-c:a', 'libvorbis', '-q:a', '4', str(ROOT / f'{name}.ogg')], check=True)


def render_song(song):
    score, energy = arrange(song)
    peak = max(max(abs(a), abs(a + b * .88)) for base, layer in
               ((score.left, energy.left), (score.right, energy.right)) for a, b in zip(base, layer))
    power = sum(left * left + right * right for left, right in zip(score.left, score.right))
    rms = sqrt(power / (2 * len(score.left)))
    gain = min(.145 / rms, .73 / peak)
    save(score, song.name, gain, master=True)
    if song.name != 'menu':
        save(energy, song.name + '-energia', gain)
    print(f'{song.name} · {song.bpm} BPM · {len(score.left) / RATE:.2f} s', flush=True)


def render_cue(name, notes, chord):
    cue = Stereo(2.8)
    for index, midi in enumerate(notes):
        voice = cue.note(.038 + .15 * index, 'keys', midi, .22 if index < len(notes) - 1 else .58, .32)
        cue.play(.19 + .15 * index, voice, .073, -.46 if index % 2 else .54)
    for midi in chord:
        cue.note(.60, 'organ', midi, 1.1, .096, -.22 if midi % 2 else .22)
    save(cue, name, 1)


if __name__ == '__main__':
    ROOT.mkdir(parents=True, exist_ok=True)
    selected = set(sys.argv[1:])
    with ProcessPoolExecutor(max_workers=3) as pool:
        list(pool.map(render_song, (song for song in SONGS if not selected or song.name in selected)))
    if not selected:
        render_cue('vitoria', (69, 72, 76, 77, 81), (53, 57, 60, 64))
        render_cue('queda', (69, 65, 64, 61, 57), (45, 49, 55, 58))
        render_cue('segredo', (69, 74, 81, 76), (50, 57, 64, 65))
