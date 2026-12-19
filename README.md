# PixelTone

A retro ringtone composer inspired by a popular feature on retro Nokia phones. Place notes on the grid, adjust tempo and sound, and export your melody as WAV or MP3.

## Screenshots

### Composer overview

![PixelTone composer showing the note editor and export controls](screenshots/composer.png)

### Note grid

![A custom melody placed on the PixelTone note grid](screenshots/note-grid.png)

## Run locally

Open `index.html` in a modern browser. No server or installation is required. Keep the `vendor` folder alongside the HTML file for MP3 export.

Use Save project and Open project to keep and restore editable melodies.

### Audio editor

![PixelTone audio editor showing a waveform and clip selection](screenshots/audio-editor.png)

## Audio ringtone editor

1. Open **Audio editor** and choose a local audio file you have permission to use. MP3 and WAV are recommended.
2. Optionally paste a Spotify or YouTube link for reference. The link is saved in the browser when local storage is available. It does not download audio.
3. Drag the waveform handles or use **Start** and **End** to select up to 30 seconds.
4. Adjust **Fade in** and **Fade out** to soften the clip edges. Fades are shortened proportionally if they exceed the clip length.
5. Preview the clip, then export as WAV or 128 kbps MP3. Both exports are mono.

## Features and controls

### Melody settings

| Option | What it does |
| --- | --- |
| Ringtone name | Sets the name used for downloaded audio and project files. |
| Tempo (BPM) | Sets the speed in beats per minute, from 40 to 240. Higher values play faster. |
| Steps | Sets the number of positions in the melody to 8, 16, 24, or 32. Reducing the count removes notes beyond the new end. |
| Note length | Sets the duration of each step to a quarter, eighth, or sixteenth of a whole note. Shorter values make the sequence play faster at the same tempo. |
| Sound | Chooses Classic beep for a square wave, Soft chip for a triangle wave, or Pure tone for a sine wave. |

### Note editor and playback

- **Note grid:** Rows represent pitches from C4 to C6 and columns represent steps. Click a square to place a note. Click the same square again to remove it. Each step holds one note. Empty steps are rests.
- **Play:** Plays the melody and highlights the current step. Click Restart during playback to start again.
- **Stop:** Stops playback and clears the playback highlight.
- **Loop:** Toggles repeating playback.
- **Clear notes:** Removes all notes while keeping the current settings.
- **Load example:** Replaces the notes with a sample melody. Save your project first if you want to keep your current notes.

### Saving and exporting

- **Export WAV:** Downloads an uncompressed audio file. Use it on devices that support WAV ringtones.
- **Export MP3:** Downloads a 128 kbps mono MP3, suitable for devices that support MP3 ringtones.
- **Save project:** Downloads a JSON file containing the notes and settings so you can edit them later.
- **Open project:** Restores a previously saved PixelTone JSON project.

### Quick start

1. Choose a name, tempo, step count, note length, and sound.
2. Click squares in the grid to build a melody. Leave gaps for rests.
3. Press Play to listen and adjust the notes as needed.
4. Save the project for later editing and export your preferred audio format.

## Third-party software

MP3 encoding uses [@breezystack/lamejs](https://github.com/shijinyu/lamejs), distributed under LGPL-3.0. See `vendor/lamejs-LICENSE.txt` and the upstream repository for source.
