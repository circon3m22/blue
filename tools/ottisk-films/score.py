"""Original score and Foley for both cuts. Run with Python 3 and NumPy."""
import sys
import wave
from pathlib import Path
import numpy as np

SR = 48000
TAU = np.pi * 2
LENGTH = 40 * SR
sine, exp = np.sin, np.exp


def time(seconds):
    return np.arange(round(seconds * SR)) / SR


def gate(t, attack, release):
    return np.clip(np.minimum(t / attack, (t[-1] - t) / release), 0, 1)


def pitch(note):
    return 440 * 2 ** ((note - 69) / 12)


def place(at, signal, volume, pan=0, wet=.16):
    offset = round(at * SR)
    if offset >= LENGTH:
        return
    signal = signal[max(0, -offset):][:LENGTH - max(0, offset)]
    offset = max(0, offset)
    stop = offset + len(signal)
    mix[offset:stop, 0] += signal * (volume * (1 - pan) ** .5)
    mix[offset:stop, 1] += signal * (volume * (1 + pan) ** .5)
    room[offset:stop] += signal * (volume * wet)


def noise(t, width):
    # A running sum gives the friction layers different spectral envelopes.
    raw = rng.standard_normal(len(t) + width)
    s = np.cumsum(raw)
    return (s[width:] - s[:-width]) / np.sqrt(width)


def note(at, midi, level, pan=0, mallet=False, duration=2.2):
    if not midi:
        return
    t = time(duration)
    freq = pitch(midi)
    p = TAU * freq * t
    ratios = (1, 2.003, 4.12, 9.16, 11.6) if mallet else (1, 2.001, 3.005, 4.017, 5.031)
    weights = (1, .085, .18, .066, .028) if mallet else (1, .34, .18, .091, .037)
    signal = np.zeros_like(t)
    for i, (q, weight) in enumerate(zip(ratios, weights)):
        if q * freq > 16400:
            continue
        decay = ((1.85 if mallet else 2.6) + i * (1.7 if mallet else 3.2))
        signal += sine(p * q + .25 * i) * weight * exp(-decay * t)
    signal += .21 * sine(p * 1.0027) * exp(-2.2 * t)
    signal += .14 * noise(t, 6) * exp(-105 * t)
    place(at, signal * gate(t, .003, .26), level, pan, .43)


def strings(at, chord, length, level):
    t = time(length)
    for i, midi in enumerate(chord):
        f = pitch(midi)
        p = TAU * f * t
        for sign in (-1, 1):
            drift = .12 * sine(TAU * t * (4.72 + .23 * i) + sign) + .21 * sine(3.2 * t + i)
            a = p * (1 + sign * .0024) + drift + .3 * sign
            s = (sine(a) + .39 * sine(2 * a + .1) + .21 * sine(3 * a) + .093 * sine(4 * a + .35))
            place(at + i * .013, s * gate(t, .58, .86) * (.93 + .07 * sine(t * 5 + i)),
                  level, sign * .58, .27)


def hiss(at, seconds, volume, width=8, pan=0, attack=.018, decay=.1, rate=0):
    t = time(seconds)
    n = noise(t, width) - .38 * noise(t, width * 4)
    if rate:
        n *= .77 + .23 * sine(TAU * rate * t + .7 * sine(t * 19))
    place(at, n * gate(t, attack, decay), volume, pan, .1)


def bend(at, start, end, seconds, volume, pan=0, decay=2.5):
    t = time(seconds)
    freq = start + (end - start) * (1 - exp(-t / seconds * 4))
    a = TAU * np.cumsum(freq) / SR
    s = (sine(a) + .21 * sine(2.008 * a) + .08 * sine(3.04 * a))
    place(at, s * exp(-decay * t / seconds) * gate(t, .004, .023), volume, pan, .25)


def knock(at, volume=.12, pan=0, f=300):
    hiss(at, .034, volume * .41, 5, pan, .001, .03)
    bend(at, f * 1.3, f * .76, .12, volume, pan, 6)
    bend(at + .003, f * 3.52, f * 3.4, .078, volume * .32, pan, 5)
    bend(at + .013, f * .63, f * .43, .21, volume * .76, pan, 6)


def drop(at, f, volume, pan=0):
    bend(at, f, f * 2.08, .123, volume, pan, 4)
    bend(at + .015, f * .68, f * .32, .25, volume * .5, pan, 5)
    hiss(at, .09, .12 * volume, 10, pan, .002, .085)


def motor(at, length, speed, volume, pan=0):
    t = time(length)
    u = t / length
    v = np.clip(np.minimum(u * 7, (1 - u) * 9), 0, 1)
    freq = speed * (.49 + .51 * v + .011 * sine(34 * t) + .009 * sine(8 * t))
    a = TAU * np.cumsum(freq) / SR
    whir = sine(a) + .39 * sine(a * 2) + .25 * sine(a * 4) + .16 * sine(a * 8)
    whir += noise(t, 25) * (.35 + .13 * sine(a * .21)) + .07 * noise(t, 3)
    place(at, whir * gate(t, .08, .11), volume, pan)
    i = 0
    tap = .03
    while tap < length - .04:
        knock(at + tap, volume * rng.uniform(.26, .59), pan + .18 * (-1) ** i,
              510 if i % 4 == 0 else 346)
        tap += rng.uniform(.062, .068) / (.52 + .48 * v[int(tap * SR)])
        i += 1


def paper(at, length, volume, pan):
    hiss(at, length, volume, 18, pan, .041, length * .35, 18)
    hiss(at, length * .78, volume * .46, 3, pan, .12, length * .31)
    for i in range(5):
        hiss(at + i * .022, .051, volume * .85, 7 + i, pan, .002, .045)
    knock(at + length * .76, volume * 1.3, pan, 163)


def score(ending):
    # Two-second bars. A music-box phrase breaks apart at the jam,
    # returning over the paper house in a higher, more open voicing.
    chords = [
        (38, 57, 61, 64, 66), (33, 56, 59, 61, 64), (35, 54, 57, 62, 66),
        (31, 54, 57, 59, 62), (38, 54, 57, 61, 64), (33, 52, 57, 59, 61),
        (35, 54, 57, 62, 66), (31, 50, 54, 57, 59), (28, 52, 55, 59, 62),
        (33, 52, 55, 59, 61), (35, 54, 57, 62, 66), (31, 54, 57, 59, 62),
        (38, 54, 57, 61, 64), (30, 52, 57, 61, 66), (31, 54, 57, 59, 62),
        (33, 52, 57, 59, 64), (35, 54, 57, 62, 66), (31, 50, 54, 59, 62),
        (33, 52, 55, 59, 61), (38, 54, 57, 61, 64)
    ]
    if not ending:
        chords[6:11] = [(28, 52, 55, 59, 62), (30, 54, 57, 60, 63),
                        (30, 54, 57, 60, 63), (29, 53, 56, 59, 62), (28, 52, 55, 59, 62)]
    for i, (bass, *keys) in enumerate(chords):
        at = .18 + 2 * i
        amp = 1 if ending or i < 6 or i > 14 else (.24 if 8 <= i <= 11 else .57)
        if i not in (9, 10, 11) or ending:
            strings(at - .29, keys[:3], 2.78, amp * (.0095 if ending else .0074))
        note(at, bass, .1 * amp, -.08, duration=1.84)
        if i != 19:
            note(at + 1.024, bass + (12 if i % 2 else 7), .046 * amp, .1, duration=.9)
        for j, k in enumerate((0, 1, 3, 2, 1, 2)):
            if (not ending and 8 <= i <= 11) or (i == 19 and j > 3):
                continue
            note(at + j / 3 + rng.uniform(-.009, .009), keys[k],
                 amp * (.026 + .018 * (j == 0)), -.33 + k * .18, duration=1.36)
    opening = [(0.51, 69), (1.17, 74), (1.52, 76), (2.18, 73), (3.15, 69),
               (4.18, 71), (4.83, 74), (5.16, 78), (6.2, 79), (6.87, 78), (7.19, 74),
               (8.18, 69), (9.18, 66), (9.53, 69), (10.18, 71), (11.18, 73)]
    closing = [(12.18, 74), (12.85, 78), (13.19, 81), (14.2, 83), (15.16, 79),
               (16.18, 76), (17.18, 71), (18.16, 73), (18.84, 76), (19.15, 81),
               (20.17, 78), (21.16, 74), (21.82, 71), (22.17, 79), (23.17, 78),
               (23.49, 74), (24.18, 69), (24.85, 74), (25.17, 76), (26.18, 73),
               (26.82, 69), (27.17, 66), (28.18, 67), (28.86, 71), (29.19, 74),
               (30.18, 76), (31.16, 73), (31.6, 69)]
    if not ending:
        closing = [(12.17, 71), (12.83, 70), (13.17, 67), (13.5, 65), (14.16, 63),
                   (14.54, 66), (15.17, 72), (16.16, 75), (20.88, 83), (22.18, 79),
                   (24.19, 78), (25.18, 74), (26.19, 73), (28.17, 71), (29.51, 67),
                   (30.18, 69), (31.19, 73)]
    tail = [(32.18, 74), (32.84, 78), (33.16, 81), (34.17, 83), (34.85, 79),
            (35.18, 78), (36.18, 76), (37.17, 73), (37.83, 69), (38.18, 74)]
    for i, (at, m) in enumerate(opening + closing + tail):
        note(at, m, .061 if m < 79 else .048, .17 + .14 * sine(i), True)
    if ending:
        for i, m in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86)):
            note(37.88 + i * .098, m, .047, -.61 + .14 * i, True)
    else:
        note(38.56, 81, .033, -.27, True)


def prologue():
    # Power relay and paper feed.
    knock(3.27, .16, .29, 240)
    knock(3.385, .1, .32, 436)
    bend(3.53, 880, 883, .12, .029, .21)
    bend(3.64, 1320, 1324, .23, .026, .17)
    paper(3.77, 1.17, .024, -.28)
    motor(4.16, 3.89, 87, .049)
    # Pan with the printhead on the return passes.
    for j in range(6):
        at = 7.47 + j * .888
        sign = (-1) ** j
        knock(at, .071, .54 * sign, 322)
        t = time(.86)
        velocity = sine(np.pi * t / .86)
        phase = TAU * np.cumsum(114 + 202 * velocity + 4 * sine(t * 33)) / SR
        hum = .032 * sine(phase) + .011 * sine(phase * 3.01) + .011 * noise(t, 16)
        for side in (-1, 1):
            place(at, hum * velocity * (.75 + side * sign * .34 * np.cos(t * 3.55)), 1, side * .74)
        for k in range(7):
            drop(at + .05 + k * .112, rng.uniform(720, 1270), .017, sign * (.48 - k * .15))
    # Clutch sticks. The drive chatters briefly and fails.
    motor(12.33, 2.53, 119, .034, -.13)
    for i in range(13):
        knock(12.35 + i * .165 - .003 * i * i, .043 + .0035 * i, .3, 596 + 28 * i)
    knock(14.79, .205, .2, 151)
    bend(14.82, 2320, 482, .55, .082, -.39, 3.8)
    hiss(14.815, .4, .073, 3, .18, .002, .39)
    for i in range(6):
        knock(15.27 + .34 * (1 - .66 ** i), .098 * .68 ** i, .35, 1285)
    for at in (16.34, 16.91, 17.48):
        bend(at, 560, 525, .235, .043, -.15)
        knock(at + .026, .072, -.22, 234)
    for j, at in enumerate((17.92, 18.39, 18.67, 18.91)):
        hiss(at, .417, .061, 17, .29 * (-1) ** j, .014, .39)
        bend(at, 185, 39, .29, .137)
        for k in range(16):
            drop(at + rng.uniform(.075, .79), rng.uniform(315, 1350),
                 rng.uniform(.013, .054), rng.uniform(-.86, .86))
    hiss(20.13, 2.92, .018, 136, -.16, 1.9, .93)
    drop(21.33, 780, .058)
    bend(21.49, 792, 99, 1.51, .036, .01, 1.3)
    # Slow-motion crown, return to normal speed with the rollers.
    bend(23.01, 142, 41, .67, .238, 0, 5)
    drop(23.025, 252, .177)
    hiss(23.03, .86, .078, 12, -.15, .043, .79)
    for i in range(32):
        drop(23.17 + rng.uniform(.04, 1.04), rng.uniform(365, 1630),
             rng.uniform(.013, .048), rng.uniform(-.91, .91))
    knock(25.71, .12, -.26, 236)
    motor(25.76, 3.288, 74, .042)
    paper(26.04, 2.9, .029, .2)
    for j in range(10):
        drop(29.46 + .234 * j, 736 - 44 * j, .039 + j * .004, (-1) ** j * .37)
    drop(32.39, 883, .081, -.13)
    drop(32.53, 1130, .068, .14)
    bend(33.48, 406, 746, .25, .055, .15)
    for j, (a, b) in enumerate(((35.28, 36.27), (36.69, 37.42), (37.75, 39.05))):
        bend(a, 269, 621 + j * 69, .203, .068)
        drop(b, 254 + j * 50, .125, -.2 + .2 * j)


def finale():
    for i in range(9):
        drop(.43 + i * .32, rng.uniform(362, 953), .038, -.54 + .12 * i)
    bend(3.71, 281, 701, .29, .07)
    hiss(4.03, .48, .016, 32, .33, .22, .22)
    drop(4.58, 244, .15, .32)
    knock(4.61, .167, .27, 247)
    for j, midi in enumerate((71, 74, 78, 83)):
        note(4.73 + j * .113, midi, .057, .32 - .19 * j, True)
    motor(5.58, 3.17, 87, .047)
    paper(8.13, 3.59, .018, -.23)
    for i in range(15):
        drop(8.44 + i * .211, 368 + 123 * (i % 5), .041, .46 - i * .06)
    motor(11.57, 4.19, 74, .035)
    paper(11.93, 3.98, .032, .15)
    bend(16.21, 587, 971, .32, .048, .09)
    hiss(16.44, .9, .019, 67, .34, .47, .24)
    for j in range(7):
        a = 17.35 + j * .654
        pan = .27 * sine(2.3 * j)
        knock(a, .058, pan, 477)
        hiss(a + .019, .548, .027, 4, pan, .025, .09, 29)
        hiss(a + .042, .527, .019, 21, pan, .045, .081, 15)
    for j, at in enumerate((21.96, 22.56, 23.17, 23.76, 24.03)):
        paper(at, .666, .033, (-1) ** j * .31)
        knock(at + .46, .06, -.15, 172)
    for i in range(14):
        drop(23.19 + .171 * i, 594 + 51 * i, .036, (-1) ** i * .66)
    for j, at in enumerate((24.97, 25.52)):
        note(at, (86, 90)[j], .061, -.25 + .5 * j, True)
        knock(at, .046, .1, 650)
    knock(26.17, .069, .13)
    bend(26.22, 265, 341, .65, .025, -.2, 1.1)
    for j in range(4):
        a = 26.74 + j * .856
        pan = (.44, -.45, .29, -.23)[j]
        bend(a, 406 + j * 58, 966 + j * 72, .161, .048, pan)
        drop(a + .52, 527 + 52 * j, .065, pan * .4)
    for j in range(3):
        at = 31.08 + j * .881
        bend(at, 249, 550 + j * 40, .19, .053, .21)
        drop(at + .639, 318, .077)
    bend(34.15, 364, 231, .57, .025, -.13, 1.1)
    knock(34.76, .1, -.12, 144)
    drop(34.99, 641, .066)
    for j in range(4):
        drop(35.62 + j * .125, 919 + j * 123, .042, -.35 + j * .22)
    hiss(36.75, 3.21, .009, 167, .32, .9, 1.42)


def render(out, ending):
    global mix, room, rng
    mix = np.zeros((LENGTH, 2))
    room = np.zeros(LENGTH)
    rng = np.random.default_rng(5680 + int(ending))
    hiss(0, 40, .0038, 131, -.27, .66, 1.3)
    hiss(0, 40, .003, 76, .33, .83, 1.3)
    score(ending)
    (finale if ending else prologue)()
    # Diffuse, decorrelated room reflections with a short pre-delay.
    t = time(1.38)
    spec = np.fft.rfft(room, 2**21)
    for ch in range(2):
        impulse = noise(t, 7) * exp(-4.9 * t) * gate(t, .057, .21)
        impulse[:880] = 0
        impulse *= .24 / np.linalg.norm(impulse)
        for j, offset in enumerate((.029, .047, .089, .139, .211)):
            impulse[round(SR * (offset + ch * .005))] += .23 / (1 + .6 * j)
        mix[:, ch] += np.fft.irfft(spec * np.fft.rfft(impulse, 2**21))[:LENGTH]
    mix *= gate(time(40), .42, 1.09)[:, None]
    mix = np.tanh(mix * 2.07) * .917
    with wave.open(str(out), 'wb') as f:
        f.setparams((2, 2, SR, 0, 'NONE', 'PCM'))
        f.writeframes((mix * 32767).astype('<i2').tobytes())
    print(out, 'RMS', 20 * np.log10(np.mean(mix ** 2) ** .5), 'peak', abs(mix).max())


if __name__ == '__main__':
    folder = Path(sys.argv[1] if len(sys.argv) > 1 else '.')
    folder.mkdir(exist_ok=True, parents=True)
    render(folder / 'intro.wav', False)
    render(folder / 'ending.wav', True)
