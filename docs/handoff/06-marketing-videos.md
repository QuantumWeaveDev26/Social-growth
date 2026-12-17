# Marketing videos (`/marketing-videos`)

A separate Remotion 4 project (React 18, `@fontsource/plus-jakarta-sans`, Instrument Serif, Caveat) with every ad video
made for BrandMint AI / **Quantum Weave AI** in Dec 2026. It is not used by the app. Output MP4s are not in git
(`out/` ignored); WAV files and one third-party source clip were left out to keep the repo small.

## Run
```bash
cd marketing-videos
npm install
npx remotion studio                      # preview everything
npx remotion render <CompositionId> out/<name>.mp4 --crf 18
```
On the owner's laptop use the defaults; in a 2-core cloud box add `--concurrency=2`.

## Compositions (newest/most relevant first)
| Id | File | What it is | Status |
|---|---|---|---|
| `Sport-{boxcricket,pickleball,football,badminton,tennis}-916` / `-45` | `src/SportAd.tsx`, `sportsConfig.ts`, `Gear.tsx`, `Courts.tsx` | 32 s Quantum Weave AI ad per sport: court + animated gear (balls, rackets, bat, stumps; football = ball only), 6 steps, before/after, CTA. Audio `public/sport_<k>_mix.mp3` | **Final.** All 9:16 delivered; 4:5 delivered for box cricket + football; pickleball/badminton/tennis 4:5 still to render |
| `Outreach916` / `45` | `src/Outreach.tsx` | 25 s explainer: dashboard connecting CRM/inbox/calls/WhatsApp, lead matching, AI agents, close, CTA | Delivered |
| `QWRebrand` | `src/QWRebrand.tsx` | Solution Wagon "3 things matter" video with the logo erased and Quantum Weave AI wordmark + Follow/DM outro | Delivered. Needs `public/sw_clean.mp4` (not in git; owner has the source) |
| `BlrAuto` | `src/BlrAuto.tsx` | 18 s illustrated Bengaluru auto driving past QW service shops, honk, Follow/DM card. Music `public/blr_auto_music.mp3` | Delivered |
| `ScreenShot` | `src/ScreenShot.tsx` | 10 s "phone-filmed laptop" B-roll of a QW dashboard, no overlay text. Music `public/screen_lofi.mp3` | Delivered |
| `Sports916` / `45` | `src/Sports.tsx` | Earlier generic sports-academy ad (all courts) | Superseded by `Sport-*` |
| `Pin-*` | `src/SportPin.tsx` | Cream "Pinterest" style version | Rejected by owner ("boring") |
| `EnquiriesAd*`, `Enquiries15s*`, `Pendulum*` | `src/Ad.tsx`, `Ad15.tsx`, `Pendulum.tsx` | BrandMint-branded ads (Stop losing enquiries; "Done." pendulum) | Delivered (BrandMint branding) |
| `HeroCine*` | `src/HeroCine.tsx` | Text-free hero loop for brandmintai.io | Older |
| — | `src/Players.tsx` | Stick-figure players | Rejected (owner wanted gear, no stick men) |

## Voice and music
- **VO**: ElevenLabs `eleven_v4`, voice `EXAVITQu4vr4xnSDxMaL`, via the n8n gateway (`POST …/webhook/asset-api`,
  `{type:"tts", text, voice_id, model_id}` → `{b64, alignment}`, header `x-qw-key`). The gateway key is not in this
  repo. During the session a temporary token-path n8n webhook using the stored ElevenLabs credential was used, then archived.
- `sport_vo_mix.py`: one TTS call per sport (`sport_vo_lines.json`, generated from `src/sportsConfig.ts`), slices lines
  by alignment, fits each into its scene slot (atempo ≤ 1.4), mixes with the score, writes `public/sport_<k>_mix.mp3`.
  The closing "Book a demo today!" line is recorded separately (`public/vo_cta.wav`) so the last word isn't clipped.
- Music is original, synthesised in numpy (`music*.py`): no licensing issues.

## Feedback the owner gave (apply to future videos)
- One video first, then the rest. Check every frame (both rackets on opposite sides of the net, gear inside the court).
- Audience must be named per sport; **no "parents"** wording (players instead); **no "night"** references for box cricket.
- Football: only ball + court. Real equipment over stick figures. Bold, eye-catching first second.
- Brand: Quantum Weave AI (logo `public/qw-logo.png`); never "BrandMint AI" text on QW videos. CTA "Follow us & DM to know more".

## Pending video request (not started)
Kannada version of the "AE_2D" tea-shop animation (Pinterest pin 656329345730507060): keep the original frames, replace
the Malayalam sign with "ಕಾಫಿ – ಟೀ", the soap poster with a Quantum Weave AI poster, and the ending with a Kannada QW ad
(ನಿಮ್ಮ ಬ್ಯುಸಿನೆಸ್‌ಗೆ ಹೊಸ ಗ್ರಾಹಕರು ಬೇಕಾ? · ಮೆಟಾ ಆ್ಯಡ್ಸ್ · ಲೀಡ್ ಜನರೇಷನ್ · AI ಆಟೋಮೇಷನ್ · ವಾಟ್ಸಾಪ್ ಮಾರ್ಕೆಟಿಂಗ್ · ಫಾಲೋ ಮಾಡಿ · DM
ಮಾಡಿ – ಇನ್ನಷ್ಟು ತಿಳಿಯಿರಿ). Waiting for the owner to attach `teashop-720w.mp4` and `teashop-audio.m4a` (downloaded to his
PC). Have a Kannada speaker check the wording.
