# AI Father

Workspace for turning **Father Gabriel**, the AI guide already inside Church of Love, into an AI influencer who brings people to the chapel.

This branch starts from `main`. It adds only this folder and does not change the app.

```mermaid
flowchart LR
  subgraph brain [1. Character]
    P[Persona and rules]
  end
  subgraph studio [2. Studio]
    T[Topic] --> S[Script] --> R{Catholic reviewer}
    R -- fix --> S
    R -- approved --> V[Voice] --> D[3D render in the chapel] --> C[Captions and AI label]
  end
  subgraph reach [3. Distribution]
    IG[Instagram] & TT[TikTok] & YT[YouTube Shorts]
  end
  subgraph home [4. Church of Love]
    L[Light a candle] --> G[Talk to Father Gabriel] --> B[Come back tomorrow]
  end
  P --> T
  C --> IG & TT & YT --> L
  B -- what people struggle with, in aggregate --> T
```

| File | What it holds |
|---|---|
| [PERSONA.md](PERSONA.md) | Who he is, how he speaks, what he never does |
| [REFERENCE.md](REFERENCE.md) | The AI monk with 2.5M+ followers: what to copy, what to avoid |
| [SCRIPTS.md](SCRIPTS.md) | The reel format and the first 10 scripts |
| [plan.html](plan.html) | Visual plan with a growth calculator |
| [studio/](studio/README.md) | Renders a script into a vertical video |
| `assets/` | Portraits and finished reels |

## Decisions so far

1. **Father Gabriel is the influencer** (confirmed 2 January 2027). The reel and the product share one face, so a follower already knows who is waiting in the chapel.
2. **Stay animated, never photorealistic.** It is harder to mistake for a real priest, and nobody else can render your chapel.
3. **Say "AI" everywhere.** Bio, first pinned post and the platform label on every post.
4. **A person approves every script** before it is published.

## Before the first post

- [x] Redesign his hands and sleeves for close-ups, and add mouth and blink movement
- [x] First reel rendered, without sound: [assets/reel-05-silent.mp4](assets/reel-05-silent.mp4)
- [ ] Pick the voice. The app's live mode already uses ElevenLabs
- [ ] Find a Catholic reviewer (priest, deacon or catechist)
- [ ] In the app, the confession room header says "Father Gabriel – AI priest" while another screen says "not an ordained priest". Change the header to "AI guide"
- [ ] Reserve the handles

## 30-day test

Thirty reels, three hook types, ten of each. These thresholds are our own starting guesses, not industry benchmarks.

| Signal | Continue | Stop or change |
|---|---|---|
| Median views per reel, last 10 | over 5,000 | under 1,000 |
| Share rate | over 1% of views | under 0.3% |
| Chapel visits per 1,000 views | over 3 | under 1 |
| Comments mistaking him for a real priest | near zero | over 2%: make the AI wording louder |
