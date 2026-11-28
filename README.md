# CloudTune
Personal music player frontend for GitHub Pages. Audio stays on Google Drive (or can use direct audio URLs).

## Add music
1. In Drive, open song sharing and set **Anyone with the link → Viewer**.
2. Copy the file ID from a link such as `https://drive.google.com/file/d/FILE_ID/view`.
3. Open `playlist.js`, add an object to `window.MUSIC_LIBRARY`:
```js
{
  title: "Song title",
  artist: "Artist",
  album: "Album",
  cover: "https://public-image-url/cover.jpg",
  driveId: "FILE_ID",
  duration: "3:45"
}
```
For direct audio hosting instead of Drive, use `audioUrl: "https://.../song.mp3"` and omit `driveId`.

## Publish on GitHub Pages
1. Create a new GitHub repository.
2. Upload `index.html`, `style.css`, `app.js`, and `playlist.js` to the repository root.
3. In repository **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. Wait for GitHub Pages to publish and open the generated URL.

## Notes
- Drive files need link sharing enabled; access can be restricted by Google or streaming may fail for some files.
- This is a client-side player: songs are not uploaded to GitHub.
- Favorites and queue are currently session-only; the player does not store account credentials or use a backend.
