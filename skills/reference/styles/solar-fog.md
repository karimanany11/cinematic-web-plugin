# Solar Fog

Quiet dusk, low mist, and warm light in the windows. The building does the talking; the words sit up in the sky. Visitors can turn morning into night. Good for homes, energy, hotels, cabins, property and architecture.

**Photos.** Best: a building from the front or a slight angle, with sky above it, taken by day, at dawn or at dusk. The first photo needs empty sky in its top third; if none has it, use `place: "left"` for that shot.

**Start from these values** and adjust to the photos:
```json
{
  "fonts": { "display": { "family": "Instrument Sans", "weight": 500, "size": 0.72, "track": -0.035 }, "text": { "family": "Instrument Sans" } },
  "colors": { "ground": "#10161f", "ink": "#eef0ec", "accent": "#f3cf96" },
  "look": { "fog": 0.38, "light": 0.8, "weather": "none", "motion": "calm", "grade": "film", "glow": 0.6, "focus": 0.35 },
  "switch": { "day": "Morning", "night": "Night", "start": "night" }
}
```

**Shots.** Three to five.
1. The whole building. `place: "top"`, `move: "in"`, `out: "fog"`. One plain promise in two short lines; a `sub` of one sentence only if it adds a fact.
2. Nearer: the door, a lit window or a terrace, `out: "through"` if there is a real opening, otherwise `fog`.
3. Inside, or a detail that proves the promise. `space: "room"`.
4. The building again or the view, `move: "out"`, and the action.

**Words.** Sentence case, calm, concrete. If the brief has a real figure, lead with it; never make one up.

**The switch.** `start: "night"` for the mood. If every photo was taken at night, leave `switch` out and set `light` to 0: a night photo cannot become morning. Name the two sides after something the visitor cares about when the brief allows it ("Summer / Winter" only if the photos show it).

**Check.** Lit windows stay warm at night and the building is still readable; the mist stays low and does not cover the door; the headline is clear of the roof on a desktop and a phone; the switch covers nothing important.
