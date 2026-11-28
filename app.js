(() => {
  const config = window.CLOUDTUNE_CONFIG || {};
  let tracks = Array.isArray(window.MUSIC_LIBRARY) ? [...window.MUSIC_LIBRARY] : [];

  const audio = document.getElementById('audio');
  const grid = document.getElementById('trackGrid');
  const list = document.getElementById('trackList');
  const search = document.getElementById('searchInput');
  const progress = document.getElementById('progress');

  let currentIndex = -1;
  let playing = false;
  let shuffle = false;
  let repeat = 0;
  let favorites = new Set();
  let filtered = tracks;
  let favoritesView = false;

  const $ = id => document.getElementById(id);

  const escapeHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[c]));

  const coverStyle = (track, i) =>
    track.cover
      ? `background-image:url('${String(track.cover).replace(/'/g,"\\'")}');background-size:cover;background-position:center`
      : `background:linear-gradient(135deg, ${['#2a6b65,#4a3e77','#7b4e38,#d58c57','#3e506f,#7b8da9','#60455f,#d47e98','#3e6250,#91b07c','#565f81,#b8a1df'][i%6]})`;

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), 3500);
  }

  function durationText(t) {
    return t.duration || '—';
  }

  function trackHasSource(t) {
    return !!(t.driveId || t.audioUrl);
  }

  function sourceUrl(t) {
    return t.audioUrl || (t.driveId
      ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(t.driveId)}?alt=media&key=${encodeURIComponent(config.googleApiKey)}`
      : '');
  }

  function trackCard(t, i) {
    return `<article class="track-card ${currentIndex===i?'is-current':''}" data-index="${i}">
      <div class="cover ${t.cover?'has-image':''}" style="${coverStyle(t,i)}">
        <span class="cover-glyph">♫</span>
        <button class="card-play" data-play="${i}" aria-label="Play">▶</button>
      </div>
      <div class="card-title">${escapeHtml(t.title||'Untitled')}</div>
      <div class="card-subtitle">${escapeHtml(t.artist||'Unknown artist')}</div>
    </article>`;
  }

  function row(t, i) {
    return `<div class="track-row ${currentIndex===i?'is-current':''}" data-index="${i}">
      <span class="row-num">${currentIndex===i&&playing?'<span class="tiny-eq">▮▮▮</span>':i+1}</span>
      <div class="row-track">
        <div class="row-cover" style="${coverStyle(t,i)}"><span>♫</span></div>
        <div class="row-meta">
          <b>${escapeHtml(t.title||'Untitled')}</b>
          <small>${escapeHtml(t.artist||'Unknown artist')}</small>
        </div>
      </div>
      <span class="row-album">${escapeHtml(t.album||'—')}</span>
      <span class="row-duration">${escapeHtml(durationText(t))}</span>
      <button class="row-heart ${favorites.has(i)?'liked':''}" data-fav="${i}" title="Favorite">${favorites.has(i)?'♥':'♡'}</button>
    </div>`;
  }

  function render() {
    const q = search.value.trim().toLowerCase();

    filtered = tracks.filter((t, i) => {
      if (favoritesView && !favorites.has(i)) return false;

      return !q || [t.title, t.artist, t.album]
        .some(x => String(x || '').toLowerCase().includes(q));
    });

    grid.innerHTML = filtered.slice(0,6)
      .map(t => trackCard(t,tracks.indexOf(t))).join('');

    list.innerHTML = filtered
      .map(t => row(t,tracks.indexOf(t))).join('');

    $('songCount').textContent = tracks.length;

    const hasSongs = tracks.length > 0;

    $('emptyLibrary').style.display = hasSongs ? 'none' : 'block';
    $('hero').style.display = hasSongs ? '' : 'none';

    document.querySelector('.section-head:nth-of-type(1)').style.display = hasSongs ? '' : 'none';
    document.querySelector('.library-section').style.display = hasSongs ? '' : 'none';
    grid.style.display = hasSongs ? '' : 'none';

    if (favoritesView && !favorites.size) {
      $('emptyLibrary').style.display = 'block';
    }
  }

  function updatePlayState() {
    playing = !audio.paused && !audio.ended;
    $('playBtn').textContent = playing ? 'Ⅱ' : '▶';
    $('playBtn').title = playing ? 'Pause' : 'Play';
    render();
  }

  function setCurrent(i, autoplay = true) {
    if (!tracks.length) return;

    i = (i + tracks.length) % tracks.length;
    const t = tracks[i];

    if (!trackHasSource(t)) {
      toast('No playable audio source for this song.');
      currentIndex = i;
      render();
      return;
    }

    currentIndex = i;
    audio.src = sourceUrl(t);

    $('nowTitle').textContent = t.title || 'Untitled';
    $('nowArtist').textContent = t.artist || 'Unknown artist';
    $('miniCover').style = coverStyle(t,i);
    $('miniCover').innerHTML = t.cover ? '' : '<span>♪</span>';

    updateFavorite();
    render();

    if (autoplay) {
      audio.play()
        .then(updatePlayState)
        .catch(() => toast('Playback failed. Check Drive sharing or file access.'));
    }
  }

  function updateFavorite() {
    const isFav = favorites.has(currentIndex);
    $('favoriteBtn').textContent = isFav ? '♥' : '♡';
    $('favoriteBtn').classList.toggle('liked', isFav);
  }

  function playPause() {
    if (currentIndex < 0) {
      const first = tracks.findIndex(trackHasSource);
      if (first < 0) {
        toast('No playable songs found.');
        return;
      }
      setCurrent(first);
      return;
    }

    if (audio.paused) {
      audio.play().catch(() => toast('Could not play this file. Check Drive permissions.'));
    } else {
      audio.pause();
    }
  }

  function next() {
    if (!tracks.length) return;

    let idx;

    if (shuffle) {
      idx = Math.floor(Math.random() * tracks.length);
      if (tracks.length > 1 && idx === currentIndex) idx = (idx + 1) % tracks.length;
    } else {
      idx = currentIndex < 0 ? 0 : currentIndex + 1;
    }

    if (idx >= tracks.length) {
      if (repeat === 2) idx = 0;
      else {
        audio.pause();
        audio.currentTime = 0;
        return;
      }
    }

    setCurrent(idx);
  }

  function prev() {
    if (!tracks.length) return;
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    setCurrent(currentIndex <= 0 ? tracks.length - 1 : currentIndex - 1);
  }

  function toggleShuffle() {
    shuffle = !shuffle;
    $('shuffleBtn').classList.toggle('selected',shuffle);
    $('shuffleAllBtn').classList.toggle('selected',shuffle);
    toast(shuffle ? 'Shuffle enabled' : 'Shuffle disabled');
  }

  function toggleRepeat() {
    repeat = (repeat + 1) % 3;
    audio.loop = repeat === 1;
    $('repeatBtn').classList.toggle('selected',repeat !== 0);
    $('repeatBtn').textContent = repeat === 2 ? '↻¹' : '↻';
    toast(repeat === 0 ? 'Repeat off' : repeat === 1 ? 'Repeat song' : 'Repeat playlist');
  }

  function fmt(sec) {
    if (!Number.isFinite(sec)) return '0:00';
    return `${Math.floor(sec/60)}:${String(Math.floor(sec%60)).padStart(2,'0')}`;
  }

  // ============================
  // GOOGLE DRIVE AUTO SCAN
  // ============================

  function titleFromFilename(filename) {
    return filename.replace(/\.[^.]+$/, '').replace(/[_]/g, ' ').trim();
  }

  function isAudioFile(file) {
    const audioMime = (file.mimeType || '').startsWith('audio/');
    const extension = /\.(mp3|m4a|aac|wav|ogg|flac|opus|wma|mp4)$/i.test(file.name || '');
    return audioMime || extension;
  }

  async function scanDriveFolder() {
    const folderId = config.driveFolderId;
    const apiKey = config.googleApiKey;

    if (!folderId || !apiKey) {
      toast('Google Drive configuration missing in playlist.js');
      return;
    }

    const refreshBtn = $('driveRefreshBtn');
    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = 'Loading…';
    }

    toast('Scanning Google Drive music folder…');

    try {
      let allFiles = [];
      let pageToken = '';

      do {
        const params = new URLSearchParams({
          q: `'${folderId}' in parents and trashed=false`,
          fields: 'nextPageToken,files(id,name,mimeType)',
          pageSize: '100',
          orderBy: 'name',
          key: apiKey
        });

        if (pageToken) params.set('pageToken', pageToken);

        const url = `https://www.googleapis.com/drive/v3/files?${params.toString()}`;
        const response = await fetch(url);

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Drive API error ${response.status}: ${errorText}`);
        }

        const data = await response.json();
        allFiles = allFiles.concat(data.files || []);
        pageToken = data.nextPageToken || '';
      } while (pageToken);

      const audioFiles = allFiles.filter(isAudioFile);

      const scannedTracks = audioFiles.map(file => ({
        title: titleFromFilename(file.name),
        artist: 'Unknown artist',
        album: '',
        cover: '',
        driveId: file.id,
        duration: ''
      }));

      // Preserve the manually-created tracks as well
      tracks = [...scannedTracks, ...(window.MUSIC_LIBRARY || [])];

      favorites.clear();
      favoritesView = false;

      render();

      if (tracks.length) {
        toast(`Found ${scannedTracks.length} songs in Google Drive`);
      } else {
        toast('No audio files found in this folder.');
      }

    } catch (error) {
      console.error('CloudTune Drive scan error:', error);
      toast('Drive scan failed. Check API key, sharing, and API settings.');
    } finally {
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.textContent = '↻ Refresh';
      }
    }
  }

  // Add refresh button to the existing top bar
  const driveStatus = document.querySelector('.drive-status');

  if (driveStatus && ! $('driveRefreshBtn')) {
    const refresh = document.createElement('button');
    refresh.id = 'driveRefreshBtn';
    refresh.type = 'button';
    refresh.textContent = '↻ Refresh';
    refresh.style.cssText = 'margin-left:10px;background:transparent;border:1px solid #333;color:inherit;padding:6px 10px;border-radius:8px;cursor:pointer;';
    refresh.addEventListener('click', scanDriveFolder);
    driveStatus.parentNode.insertBefore(refresh, driveStatus.nextSibling);
  }

  // ============================
  // PLAYER EVENT LISTENERS
  // ============================

  $('playBtn').addEventListener('click',playPause);
  $('nextBtn').addEventListener('click',next);
  $('prevBtn').addEventListener('click',prev);
  $('shuffleBtn').addEventListener('click',toggleShuffle);
  $('shuffleAllBtn').addEventListener('click',toggleShuffle);
  $('repeatBtn').addEventListener('click',toggleRepeat);

  grid.addEventListener('click',e => {
    const b = e.target.closest('[data-play]');
    if (b) {
      setCurrent(Number(b.dataset.play));
      return;
    }

    const card = e.target.closest('[data-index]');
    if (card) setCurrent(Number(card.dataset.index));
  });

  list.addEventListener('click',e => {
    const fav = e.target.closest('[data-fav]');

    if (fav) {
      const i = Number(fav.dataset.fav);
      favorites.has(i) ? favorites.delete(i) : favorites.add(i);
      updateFavorite();
      render();
      return;
    }

    const r = e.target.closest('[data-index]');
    if (r) setCurrent(Number(r.dataset.index));
  });

  $('favoriteBtn').addEventListener('click',() => {
    if (currentIndex < 0) return;
    favorites.has(currentIndex) ? favorites.delete(currentIndex) : favorites.add(currentIndex);
    updateFavorite();
    render();
  });

  search.addEventListener('input',render);

  $('viewAllBtn').addEventListener('click',() =>
    document.getElementById('librarySection').scrollIntoView({behavior:'smooth'})
  );

  $('playAllBtn').addEventListener('click',() => {
    const first = tracks.findIndex(trackHasSource);
    if (first >= 0) setCurrent(first);
    else toast('No songs loaded yet.');
  });

  $('queueBtn').addEventListener('click',() =>
    document.getElementById('librarySection').scrollIntoView({behavior:'smooth'})
  );

  $('howToBtn').addEventListener('click',() => $('helpDialog').showModal());
  $('closeDialog').addEventListener('click',() => $('helpDialog').close());

  $('volume').addEventListener('input',e => audio.volume = Number(e.target.value)/100);
  audio.volume = .75;

  progress.addEventListener('input',() => {
    if (audio.duration) audio.currentTime = (Number(progress.value)/1000)*audio.duration;
  });

  audio.addEventListener('timeupdate',() => {
    if (!progress.matches(':active') && audio.duration)
      progress.value = Math.round(audio.currentTime/audio.duration*1000);
    $('currentTime').textContent = fmt(audio.currentTime);
  });

  audio.addEventListener('loadedmetadata',() => {
    $('duration').textContent = fmt(audio.duration);
  });

  audio.addEventListener('ended',() => {
    if (repeat === 1) return;
    if (repeat === 2 || shuffle || currentIndex < tracks.length-1) next();
    else updatePlayState();
  });

  audio.addEventListener('play',updatePlayState);
  audio.addEventListener('pause',updatePlayState);
  audio.addEventListener('error',() => toast('This Drive file could not be streamed. Check sharing settings.'));

  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click',() => {
      document.querySelectorAll('.nav-item').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');

      favoritesView = btn.dataset.view === 'favorites';
      render();
    });
  });

  document.addEventListener('keydown',e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      search.focus();
    }

    if (e.target.matches('input')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      playPause();
    }
    if (e.code === 'ArrowRight' && e.altKey) next();
    if (e.code === 'ArrowLeft' && e.altKey) prev();
  });

  render();

  // Automatically scan Drive when CloudTune opens
  if (config.autoScan) {
    scanDriveFolder();
  }
})();
