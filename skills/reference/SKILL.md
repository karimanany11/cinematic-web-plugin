---
name: reference
description: Make a cinematic website in a named reference look, such as Solar Fog (a house at dusk, mist, glowing windows, a Morning/Night switch). Use when the user names one of these looks, asks for a website "like Solar Fog", or asks which reference looks there are.
argument-hint: "[look] [description] [photo folder]"
---

# Reference looks

The user names a look, and gives a description and photos: $ARGUMENTS

1. Match the name to a file in `styles/`, ignoring case, spaces and small spelling mistakes. No name given: list the looks with one line each and ask which. A name that is not here: say so, offer the nearest one, and do not pretend to know the design.

| Look | File | In one line |
|---|---|---|
| Solar Fog | `styles/solar-fog.md` | A house at dusk, low mist, lit windows, headline in the sky, Morning/Night switch |

2. Read that file, then follow `../cinematic-web/SKILL.md` from the start, all five stages. The look sets the type, colours, light, layout and pacing; the user's photos and facts set everything else.
3. These looks are this plugin's own, inspired by designs the user may know. Never copy the original's words, brand, pictures or code, and never say the site is that design.
