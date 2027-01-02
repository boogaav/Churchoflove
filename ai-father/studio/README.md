# Reel studio

Turns a script into a 9:16 video of Father Gabriel, rendered inside the real chapel scene. The app itself is not changed.

| File | Job |
|---|---|
| `puppet.js` | Close-up Gabriel: proper hands and sleeves, blinking, talking mouth, brows. Uses the app's own materials |
| `render.cjs` | Plays a reel file frame by frame, adds word-by-word captions and the "AI character" tag, writes an MP4 |
| `reels/*.json` | One file per reel: lines, pauses, camera shots, gestures |

## Render

It needs Node with Playwright, ffmpeg, the Inter font, and a copy of the app that has the realism layer (branch `claude/clever-cerf-eaec0m`). Run from the repository root:

```bash
git archive origin/claude/clever-cerf-eaec0m church-of-love/dist | tar -x -C /tmp
```

```bash
node ai-father/studio/render.cjs --app /tmp/church-of-love/dist --reel ai-father/studio/reels/05-im-not-real.json --out reel.mp4
```

Check poses first with `--stills 1.4,9.7 --out some-folder`.

## Add a voice

Pass `--audio voice.wav`. The mouth then follows the loudness of the recording. Without audio it follows the syllables of the script.

Captions use the `dur` of each line, spread over its words. After recording, set each line's `at` (start, in seconds) and `dur` to match the audio.

## Rules the studio enforces

- The "AI character" tag is on every frame.
- The MP4 metadata says the video is AI-generated. Still switch on the platform's AI label when posting.
