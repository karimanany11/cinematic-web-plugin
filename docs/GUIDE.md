# Set up and use

## 1. Install it (once)

You need [Node](https://nodejs.org) 22.12 or newer and a browser with WebGL 2.

### Claude desktop app
1. Download [cinematic-web-plugin.zip](https://github.com/karimanany11/cinematic-web-plugin/releases/latest/download/cinematic-web-plugin.zip). Do not unzip it.
2. Open **Plugins** in the sidebar. If you see **Customize** instead, open that, then **Plugins**.
3. Click **Add**, then **Upload plugin**, and choose the zip.
4. Start a new session so the plugin loads.

### Claude Code
Type these one at a time:
```
/plugin marketplace add karimanany11/cinematic-web-plugin
```
```
/plugin install cinematic-web-plugin@cinematic-web
```
Then start a new session.

## 2. Make a website

1. In the desktop app, open the **Code** tab and start a **local** session. The 3D dashboard runs on your computer, so a cloud session is not suitable.
2. Type `/cinematic` and pick **cinematic-web** from the list. The full command is:
   ```
   /cinematic-web-plugin:cinematic-web
   ```
3. On the same line, add your description and the folder with your photos:
   ```
   /cinematic-web-plugin:cinematic-web Website for my café. Warm and calm, and visitors should book a table. Photos: D:\cafe-photos
   ```

You can also leave the command out and write "Make a cinematic website for my café", with your description and photo folder.

### Start from a reference look
Type `/reference`, then the name of the look, your description and your photos:
```
/cinematic-web-plugin:reference Solar Fog. Website for my mountain cabins, visitors should book a stay. Photos: D:\cabin-photos
```
| Look | What you get | Best photos |
|---|---|---|
| **Solar Fog** | A building at dusk, low mist, glowing windows, the headline in the sky, and a Morning/Night switch | A building with sky above it, taken by day or at dusk |

The looks are this plugin's own, inspired by designs you may know.

### Photos
- Three to seven large, sharp photos work best.
- Give a folder or files. Pictures pasted into the chat may not reach the plugin as files.
- Your originals are not changed. Location data is removed from the copies.

## 3. Watch the stages

A 3D cinema opens in your browser. Click a stage, use the arrow keys, or press 1 to 5.

| Stage | On the screen |
|---|---|
| Brief | Your description and photos |
| Direction | The type and colours |
| Storyboard | Every shot, with its line and the way into the next one |
| Build | The film, playing |
| Check | The film on a desktop and a phone |

To change something, tell Claude in the chat: "make it darker", "change the first title", "swap shots 2 and 3".

## 4. Your website

You get one HTML file with everything inside. It opens with a double-click. The same site is in the project's `site` folder as separate files, and any web host can serve it.

## Update

- **Claude Code:** `/plugin marketplace update cinematic-web`, then `/plugin update cinematic-web-plugin@cinematic-web`, and start a new session.
- **Claude app:** download the zip again and upload it. The link above always gives the newest version.
- **An older project:** ask Claude to upgrade it to the new film engine.

## If something goes wrong

| What you see | What to do |
|---|---|
| `/cinematic` shows nothing | Start a new session, and check that the plugin is turned on under **Plugins** |
| A message about Node | Install Node 22.12 or newer, then start a new session |
| The dashboard does not open | Ask Claude to open it again, and check that the session is local |
| Something else | [Open an issue](https://github.com/karimanany11/cinematic-web-plugin/issues) with the message you got |
