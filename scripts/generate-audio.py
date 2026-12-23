import os
import wave
import numpy as np

SR = 44100
DUR = 10.0
N = int(SR * DUR)
t = np.linspace(0, DUR, N, endpoint=False)

rng = np.random.default_rng(777)

# 1. Deep atmospheric noir sub-drone (C1 + G1 detuned)
drone_l = (
    0.22 * np.sin(2 * np.pi * 32.7 * t)
    + 0.14 * np.sin(2 * np.pi * 49.0 * t + 0.3)
    + 0.08 * np.sin(2 * np.pi * 65.41 * t * (1 + 0.002 * np.sin(2 * np.pi * 0.25 * t)))
)
drone_r = (
    0.22 * np.sin(2 * np.pi * 32.9 * t + 0.15)
    + 0.14 * np.sin(2 * np.pi * 48.8 * t)
    + 0.08 * np.sin(2 * np.pi * 65.65 * t * (1 - 0.002 * np.sin(2 * np.pi * 0.23 * t)))
)

# Subtle dark air ambience (low-passed noise)
noise = rng.normal(0, 1, N)
air = np.convolve(noise, np.ones(120) / 120.0, mode="same") * 0.09
drone_l += air
drone_r += np.roll(air, 40)

# 2. Distant fluorescent light snap-on & flicker hum at 2.0s (frame 60)
def add_light_snap(arr, start_s=2.0):
    i0 = int(start_s * SR)
    click_len = int(0.06 * SR)
    if i0 + click_len < N:
        ct = np.linspace(0, 0.06, click_len)
        click = np.exp(-ct * 110) * np.sin(2 * np.pi * 1950 * ct) * 0.42
        arr[i0:i0 + click_len] += click
    ht = np.maximum(0, t - start_s)
    env = np.where(t >= start_s, np.minimum(1.0, ht / 0.6) * 0.055, 0.0)
    arr += env * np.sin(2 * np.pi * 120 * t)

add_light_snap(drone_l, 2.0)
add_light_snap(drone_r, 2.0)

# 3. Synchronized wet-concrete footsteps from 3.1s to 7.3s
for step_t in np.arange(3.25, 7.25, 0.44):
    i0 = int(step_t * SR)
    slen = int(0.16 * SR)
    if i0 + slen < N:
        st = np.linspace(0, 0.16, slen)
        thump = np.exp(-st * 34) * np.sin(2 * np.pi * (82 + rng.uniform(-6, 6)) * st) * 0.24
        splash = np.exp(-st * 26) * rng.normal(0, 0.08, slen)
        splash = np.convolve(splash, np.ones(14) / 14.0, mode="same")
        pan = 0.55 if (int(step_t * 2) % 2 == 0) else 0.45
        drone_l[i0:i0 + slen] += (thump + splash) * (1.0 - pan * 0.3)
        drone_r[i0:i0 + slen] += (thump + splash) * (0.7 + pan * 0.3)

# 4. Colossal megastructure low brass / braam swell (4.8s -> 8.2s)
braam_env = np.exp(-((t - 6.7) / 1.45) ** 2) * np.where(t >= 4.5, 1.0, 0.0)
braam = (
    np.sin(2 * np.pi * 55.0 * t)
    + 0.55 * np.sin(2 * np.pi * 110.0 * t)
    + 0.25 * np.sin(2 * np.pi * 164.8 * t)
) * braam_env * 0.16
drone_l += braam
drone_r += braam

# 5. Chilling psychological sting at 7.9s (frame 237 — OBSERVER_02 appears!)
sting_i0 = int(7.9 * SR)
sting_len = int(1.6 * SR)
if sting_i0 + sting_len <= N:
    st = np.linspace(0, 1.6, sting_len)
    env = np.exp(-st * 2.1) * np.minimum(1.0, st / 0.025)
    sub = np.exp(-st * 4.5) * np.sin(2 * np.pi * 42 * st) * 0.45
    high = (np.sin(2 * np.pi * 622.25 * st) + 0.7 * np.sin(2 * np.pi * 659.25 * st)) * 0.14 * env
    drone_l[sting_i0:sting_i0 + sting_len] += sub + high
    drone_r[sting_i0:sting_i0 + sting_len] += sub + high * 0.92

# 6. Clean cinematic fade on hard cut to black (9.27s -> 10.0s)
cut_fade = np.where(t > 9.3, np.exp(-(t - 9.3) * 4.8), 1.0)
master_l = np.clip(drone_l * cut_fade * 0.85, -0.98, 0.98)
master_r = np.clip(drone_r * cut_fade * 0.85, -0.98, 0.98)

stereo = np.stack([master_l, master_r], axis=-1)
pcm = (stereo * 32767.0).astype(np.int16)

out_wav = "public/audio/the_last_room.wav"
os.makedirs(os.path.dirname(out_wav), exist_ok=True)
with wave.open(out_wav, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    wf.writeframes(pcm.tobytes())

print(f"Generated {out_wav} ({DUR}s, {SR}Hz stereo)")
