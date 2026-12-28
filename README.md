# Cinematic Web Plugin

By **Karim Anany**. A Claude plugin with one job: you describe a website and add your photos, and it makes a cinematic one. Scrolling plays the site like a film: the camera moves into your pictures, through doors, fog and light, with the words arriving on cue. No video needed.

![The stages dashboard: a small 3D cinema with the film on its screen](docs/dashboard.jpg)

## Install
**Claude app:** download [cinematic-web-plugin.zip](https://github.com/karimanany11/cinematic-web-plugin/releases/latest/download/cinematic-web-plugin.zip) and upload it as a plugin.

**Claude Code:**
```
/plugin marketplace add karimanany11/cinematic-web-plugin
/plugin install cinematic-web-plugin@cinematic-web
```

Start a new session afterwards. **[Step-by-step guide, with updates and help](https://github.com/karimanany11/cinematic-web-plugin/blob/main/docs/GUIDE.md)**

## Use
In a local session, type `/cinematic`, pick **cinematic-web**, and add your description and photo folder:
```
/cinematic-web-plugin:cinematic-web Website for my café. Warm and calm, and visitors should book a table. Photos: D:\cafe-photos
```
Or say it in your own words: "Make a cinematic website for my bakery", with a description and your photos (files or a folder).

**Reference looks.** Start from a named look with `/reference`:
```
/cinematic-web-plugin:reference Solar Fog. Website for my mountain cabins, visitors should book a stay. Photos: D:\cabin-photos
```
Solar Fog: a building at dusk, low mist, glowing windows, the headline in the sky and a Morning/Night switch. It is this plugin's own look, inspired by a [MotionSites design](https://motionsites.ai/design/lumen-roof-hero).

A 3D cinema opens in your browser and shows the five stages. Click a gate to see what came out of it.

| Stage | On the screen |
|---|---|
| Brief | Your description and photos |
| Direction | The type and colours |
| Storyboard | Every shot, with its line and the way into the next one |
| Build | The film, playing |
| Check | The film on a desktop and a phone |

You get one HTML file with everything inside, which opens with a double-click, and the same site as separate files. Ask Claude for changes in the chat.

The dashboard runs on your computer only and cannot change anything. Location data is removed from the copies of your photos.

## Update
- **Claude Code:** `/plugin marketplace update cinematic-web`, then `/plugin update cinematic-web-plugin@cinematic-web`, and start a new session
- **Claude app:** download the zip again; the link above always gives the newest version.
- **An older project:** ask Claude to upgrade it to the new film engine.

To publish a new version: change `version` in `.claude-plugin/plugin.json`, add it to `CHANGELOG.md`, and push to `main`. GitHub tests it and makes the release.

## Needs
Node 22.12 or newer, and a browser with WebGL 2.

## Credits
`skills/cinematic-web/library` contains the MIT-licensed parts of the [MotionSites](https://motionsites.ai) skills, copyright MotionSites, with their [licence](skills/cinematic-web/library/LICENSE). Each `SKILL.md` is renamed `GUIDE.md`, and MotionSites' example prompts and media shelf are left out. The photos in the screenshot come from MotionSites' [alpine-tower-ride](https://github.com/Motionsites-AI/alpine-tower-ride) (MIT). three.js is MIT licensed (`dashboard/public/vendor/LICENSE`).
