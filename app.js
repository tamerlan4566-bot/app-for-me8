(() => {
  'use strict';

  const DB_NAME = 'mono_lrc_db';
  const DB_VERSION = 1;
  const STORE_NAME = 'tracks';

  const appEl = document.getElementById('app');
  const trackTitleEl = document.getElementById('trackTitle');
  const trackArtistEl = document.getElementById('trackArtist');
  const tplButtons = document.querySelectorAll('.tpl-btn');
  const vhsTimecodeEl = document.getElementById('vhsTimecode');
  const posterCounterEl = document.getElementById('posterCounter');
  const lyricsViewportEl = document.getElementById('lyricsViewport');
  const albumViewEl = document.getElementById('albumView');
  const albumTrackTitleEl = document.getElementById('albumTrackTitle');
  const albumTrackArtistEl = document.getElementById('albumTrackArtist');
  const albumLyricsListEl = document.getElementById('albumLyricsList');
  const albumSyncButton = document.getElementById('albumSyncButton');
  const albumCoverImgEl = document.getElementById('albumCoverImg');
  const albumCoverPlaceholderEl = document.getElementById('albumCoverPlaceholder');
  const albumCoverButton = document.getElementById('albumCoverButton');
  const albumCoverInput = document.getElementById('albumCoverInput');
  const albumCurrentTimeEl = document.getElementById('albumCurrentTime');
  const albumDurationEl = document.getElementById('albumDuration');
  const albumProgressFillEl = document.getElementById('albumProgressFill');
  const linePrevEl = document.getElementById('linePrev');
  const lineActiveEl = document.getElementById('lineActive');
  const lineNextEl = document.getElementById('lineNext');
  const emptyStateEl = document.getElementById('emptyState');
  const emptyAddLyricsBtn = document.getElementById('emptyAddLyricsBtn');
  const emptyHintEl = document.getElementById('emptyHint');
  const visBars = document.querySelectorAll('#visualizer .vis-bar');

  const scrubberEl = document.getElementById('scrubber');
  const timeCurrentEl = document.getElementById('timeCurrent');
  const timeDurationEl = document.getElementById('timeDuration');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const playIcon = document.getElementById('playIcon');
  const pauseIcon = document.getElementById('pauseIcon');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const repeatBtn = document.getElementById('repeatBtn');

  const openQueueBtn = document.getElementById('openQueueBtn');
  const openLibraryBtn = document.getElementById('openLibraryBtn');
  const openEditorBtn = document.getElementById('openEditorBtn');
  const playlistModal = document.getElementById('playlistModal');
  const editorModal = document.getElementById('editorModal');
  const audioFileInput = document.getElementById('audioFileInput');
  const playlistListEl = document.getElementById('playlistList');
  const playlistBodyEl = playlistListEl.closest('.sheet__body');
  const playlistSearchInput = document.getElementById('playlistSearchInput');
  const playlistCountEl = document.getElementById('playlistCount');
  const favoritesCountEl = document.getElementById('favoritesCount');
  const queueCountEl = document.getElementById('queueCount');
  const libraryTabs = document.querySelectorAll('[data-library-mode]');
  let playlistCoverUrls = [];

  const tabStep1 = document.getElementById('tabStep1');
  const tabStep2 = document.getElementById('tabStep2');
  const studioStep1 = document.getElementById('studioStep1');
  const studioStep2 = document.getElementById('studioStep2');

  const offsetSlider = document.getElementById('offsetSlider');
  const offsetValueEl = document.getElementById('offsetValue');
  const insertTimeBtn = document.getElementById('insertTimeBtn');
  const lyricsInput = document.getElementById('lyricsInput');
  const applyLrcBtn = document.getElementById('applyLrcBtn');
  const findSyncedLyricsBtn = document.getElementById('findSyncedLyricsBtn');
  const lyricsSearchStatusEl = document.getElementById('lyricsSearchStatus');
  const songCatalogSelectEl = document.getElementById('songCatalogSelect');
  const timingDiagnosticsEl = document.getElementById('timingDiagnostics');
  const autoTimingBtn = document.getElementById('autoTimingBtn');
  const goToTapBtn = document.getElementById('goToTapBtn');
  const exportLrcBtn = document.getElementById('exportLrcBtn');

  const shiftMinusBtn = document.getElementById('shiftMinusBtn');
  const shiftPlusBtn = document.getElementById('shiftPlusBtn');
  const studioProgressEl = document.getElementById('studioProgress');
  const studioLinesListEl = document.getElementById('studioLinesList');
  const stampLineBtn = document.getElementById('stampLineBtn');
  const saveStudioBtn = document.getElementById('saveStudioBtn');
  const openStatsBtn = document.getElementById('openStatsBtn');
  const templateModeBtn = document.getElementById('templateModeBtn');
  const templateModeLabel = document.getElementById('templateModeLabel');
  const statsModal = document.getElementById('statsModal');
  const offlineMenu = document.getElementById('offlineMenu');
  const connectionStatusEl = document.getElementById('connectionStatus');
  const offlineMenuTrigger = document.getElementById('offlineMenuTrigger');
  const statsSummaryEl = document.getElementById('statsSummary');
  const statsListEl = document.getElementById('statsList');

  const audio = new Audio();
  audio.preload = 'metadata';

  let db = null;
  let tracks = [];
  let currentTrackIndex = -1;
  let currentObjectUrl = null;
  let currentCoverObjectUrl = null;
  let activeLyricIndex = -1;
  let listenSession = { id: null, seconds: 0, since: null, counted: false };
  let albumFollowPlayback = true;
  let libraryMode = 'all';
  let favorites = new Set();
  let queueIds = [];
  let isScrubbing = false;
  let centerTapCount = 0;
  let centerTapTimer = null;

  let audioCtx = null;
  let analyser = null;
  let freqData = null;
  let sourceConnected = false;

  let studioLines = [];
  let studioCursor = 0;

  let SONG_CATALOG = [];

  try { favorites = new Set(JSON.parse(localStorage.getItem('mono-favorites-v1') || '[]')); } catch {}
  try { queueIds = JSON.parse(localStorage.getItem('mono-queue-v1') || '[]').slice(0, 10); } catch {}
  try { audio.loop = localStorage.getItem('mono-repeat-one-v1') === 'true'; } catch {}

  function saveLibraryState() {
    try {
      localStorage.setItem('mono-favorites-v1', JSON.stringify([...favorites]));
      localStorage.setItem('mono-queue-v1', JSON.stringify(queueIds.slice(0, 10)));
    } catch {}
  }

  async function loadSongCatalog() {
    try {
      const response = await fetch('./song-catalog.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const catalog = await response.json();
      if (!Array.isArray(catalog.tracks)) throw new Error('Invalid song catalog');
      SONG_CATALOG = catalog.tracks.filter((track) => track && typeof track.artist === 'string' && typeof track.title === 'string');

      const groups = new Map();
      SONG_CATALOG.forEach((track, index) => {
        let group = groups.get(track.artist);
        if (!group) {
          group = document.createElement('optgroup');
          group.label = track.artist;
          groups.set(track.artist, group);
          songCatalogSelectEl.appendChild(group);
        }
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = track.syncedLyricsFound
          ? `${track.title} · LRC находили ранее`
          : `${track.title} · LRC пока не находили`;
        group.appendChild(option);
      });
    } catch (error) {
      SONG_CATALOG = [];
      lyricsSearchStatusEl.hidden = false;
      lyricsSearchStatusEl.textContent = 'Каталог песен пока недоступен. Проверьте подключение или обновите приложение онлайн.';
      lyricsSearchStatusEl.dataset.status = 'error';
    }
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const database = e.target.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = (e) => resolve(e.target.result);
      req.onerror = (e) => reject(e.target.error);
    });
  }

  function getAllTracks() {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = req.result || [];
        list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  }

  function putTrack(track) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).put(track);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  function deleteTrackById(id) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  function initWebAudio() {
    if (sourceConnected) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioCtx = new AudioContextClass();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.78;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    const source = audioCtx.createMediaElementSource(audio);
    source.connect(analyser);
    analyser.connect(audioCtx.destination);
    sourceConnected = true;
  }

  function formatTimeShort(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function formatLrcTime(sec) {
    const centiseconds = Math.max(0, Math.round((Number.isFinite(sec) ? sec : 0) * 100));
    const m = Math.floor(centiseconds / 6000);
    const s = Math.floor((centiseconds % 6000) / 100);
    const cs = centiseconds % 100;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  }

  function parseTimeToken(token) {
    const clean = token.trim().replace(/^\[|\]$/g, '');
    const mmss = clean.match(/^(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?$/);
    if (mmss) {
      const min = parseInt(mmss[1], 10);
      const sec = parseInt(mmss[2], 10);
      if (sec >= 60) return null;
      const fracRaw = mmss[3] || '0';
      const frac = parseInt(fracRaw, 10) / Math.pow(10, fracRaw.length);
      return min * 60 + sec + frac;
    }
    const secOnly = clean.match(/^(\d{1,4})(?:\.(\d{1,3}))?$/);
    if (secOnly) {
      const sec = parseInt(secOnly[1], 10);
      const fracRaw = secOnly[2] || '0';
      const frac = parseInt(fracRaw, 10) / Math.pow(10, fracRaw.length);
      return sec + frac;
    }
    return null;
  }

  function parseLineWithTimes(rawLine) {
    const trimmed = rawLine.trim();
    if (!trimmed) return null;
    if (/^\[(ti|ar|al|au|by|length|offset|re|ve):.*\]$/i.test(trimmed)) {
      return null;
    }

    const timePat = '(?:\\[\\d{1,3}:\\d{2}(?:\\.\\d{1,3})?\\]|\\d{1,3}:\\d{2}(?:\\.\\d{1,3})?|\\d{1,4}(?:\\.\\d{1,3})?)';
    const rangeRe = new RegExp(`^(${timePat})\\s*-\\s*(${timePat})\\s+(.+)$`);
    const rangeMatch = trimmed.match(rangeRe);
    if (rangeMatch) {
      const start = parseTimeToken(rangeMatch[1]);
      const end = parseTimeToken(rangeMatch[2]);
      if (start !== null && end !== null) {
        return { time: start, end: Math.max(start, end), text: rangeMatch[3].trim() };
      }
    }

    const singleRe = new RegExp(`^(${timePat})(?:\\s+(.*))?$`);
    const singleMatch = trimmed.match(singleRe);
    if (singleMatch) {
      const start = parseTimeToken(singleMatch[1]);
      if (start !== null) {
        return { time: start, end: null, text: (singleMatch[2] || '').trim() };
      }
    }

    const lrcMatches = [...trimmed.matchAll(/\[(\d{1,3}:\d{2}(?:[.:]\d{1,3})?)\]/g)];
    if (lrcMatches.length) {
      const text = trimmed.replace(/\[(\d{1,3}:\d{2}(?:[.:]\d{1,3})?)\]/g, '').trim();
      return lrcMatches.map((match) => ({ time: parseTimeToken(match[1]), end: null, text }));
    }

    return { time: null, end: null, text: trimmed };
  }

  function parseLineWithTime(rawLine) {
    const parsed = parseLineWithTimes(rawLine);
    return Array.isArray(parsed) ? parsed[0] : parsed;
  }

  function parsePlainLine(rawLine) {
    const parsed = parseLineWithTimes(rawLine);
    return Array.isArray(parsed) ? parsed.map((item) => ({ ...item })) : parsed;
  }

  function parseSmartLyrics(raw, duration) {
    const offsetMatch = raw.match(/^\s*\[offset:\s*([+-]?\d+)\s*\]\s*$/im);
    const lrcOffsetSeconds = offsetMatch ? Number(offsetMatch[1]) / 1000 : 0;
    const entries = raw
      .split(/\r?\n/)
      .flatMap((line, sourceIndex) => {
        const parsed = parseLineWithTimes(line);
        const items = parsed ? (Array.isArray(parsed) ? parsed : [parsed]) : [];
        return items.map((item) => ({ ...item, sourceIndex }));
      })
      .filter((item) => item && (item.text.length > 0 || Number.isFinite(item.time)));

    if (!entries.length) return [];

    if (!entries.some((entry) => Number.isFinite(entry.time))) return [];
    const timedAnchors = entries.filter((entry) => Number.isFinite(entry.time));

    const normalized = entries.map((e) => {
      if (!Number.isFinite(e.time)) {
        const nearestAnchor = timedAnchors.reduce((best, anchor) => {
            const distance = Math.abs(anchor.sourceIndex - e.sourceIndex);
            return !best || distance < best.distance ? { time: anchor.time, distance } : best;
          }, null);
        return {
          time: null,
          sortTime: nearestAnchor ? Math.max(0, Math.round((nearestAnchor.time + lrcOffsetSeconds) * 100) / 100) : null,
          text: e.text
        };
      }
      let time = Math.max(0, Math.round((e.time + lrcOffsetSeconds) * 100) / 100);
      let end = e.end !== null ? Math.max(time, Math.round((e.end + lrcOffsetSeconds) * 100) / 100) : null;
      return end !== null ? { time, end, text: e.text } : { time, text: e.text };
    });

    normalized.forEach((entry, index) => {
      Object.defineProperty(entry, '_sourceOrder', { value: index, enumerable: false });
    });

    normalized.sort((a, b) => {
      const timeOrder = (a.time ?? a.sortTime ?? Infinity) - (b.time ?? b.sortTime ?? Infinity);
      return timeOrder || a._sourceOrder - b._sourceOrder;
    });
    return normalized;
  }

  function inspectLyrics(raw, duration) {
    const issues = [];
    const offsetMatch = raw.match(/^\s*\[offset:\s*([+-]?\d+)\s*\]\s*$/im);
    const lrcOffsetSeconds = offsetMatch ? Number(offsetMatch[1]) / 1000 : 0;
    const sourceLines = raw.split(/\r?\n/).map((line, index) => ({ line, index: index + 1 }));
    const entries = sourceLines.flatMap(({ line, index }) => {
      const parsed = parseLineWithTimes(line);
      const items = parsed ? (Array.isArray(parsed) ? parsed : [parsed]) : [];
      return items.map((item) => ({ ...item, sourceLine: index }));
    }).filter((item) => item.text.length > 0 || Number.isFinite(item.time));

    const outOfRange = entries.filter((entry) => Number.isFinite(duration) && duration > 0 && (
      (Number.isFinite(entry.time) && entry.time + lrcOffsetSeconds > duration) ||
      (Number.isFinite(entry.end) && entry.end + lrcOffsetSeconds > duration)
    ));
    if (outOfRange.length) issues.push(`${outOfRange.length} метк. позже конца аудио`);

    const unmarked = entries.filter((entry) => entry.text.length > 0 && !Number.isFinite(entry.time));
    if (unmarked.length) issues.push(`${unmarked.length} строк без собственной метки`);

    let previous = null;
    let backwards = 0;
    entries.forEach((entry) => {
      if (!Number.isFinite(entry.time)) return;
      const effectiveTime = Math.max(0, entry.time + lrcOffsetSeconds);
      if (previous !== null && effectiveTime < previous) backwards += 1;
      previous = effectiveTime;
    });
    if (backwards) issues.push(`${backwards} переход(а) с убывающим временем`);

    const duplicateTimes = new Map();
    entries.forEach((entry) => {
      if (!Number.isFinite(entry.time) || !entry.text) return;
      const key = Math.round(Math.max(0, entry.time + lrcOffsetSeconds) * 100);
      duplicateTimes.set(key, (duplicateTimes.get(key) || 0) + 1);
    });
    const duplicateCount = [...duplicateTimes.values()].filter((count) => count > 1).length;
    if (duplicateCount) issues.push(`${duplicateCount} таймкод(а) повторяются`);

    return { entries, issues, outOfRange };
  }

  function showTimingDiagnostics(issues, status) {
    if (!timingDiagnosticsEl) return;
    timingDiagnosticsEl.hidden = false;
    timingDiagnosticsEl.dataset.status = status;
    timingDiagnosticsEl.textContent = status === 'error'
      ? `Не удалось применить текст: ${issues.join('; ')}.`
      : issues.length
        ? `Проверка: ${issues.join('; ')}. Проверьте эти строки в редакторе.`
        : 'Проверка пройдена: временные метки идут по порядку и находятся в пределах трека.';
  }

  async function findSyncedLyricsForCurrentTrack() {
    const track = currentTrack();
    if (!track) return;
    const catalogIndex = songCatalogSelectEl.value === '' ? -1 : Number(songCatalogSelectEl.value);
    const catalogEntry = SONG_CATALOG[catalogIndex];
    const lookup = catalogEntry
      ? { artist: catalogEntry.artist, title: catalogEntry.title }
      : { artist: track.artist === 'Local Audio' ? '' : track.artist, title: track.title };
    delete lyricsInput.dataset.matchTitle;
    delete lyricsInput.dataset.matchArtist;
    const status = (message, isError = false) => {
      lyricsSearchStatusEl.hidden = false;
      lyricsSearchStatusEl.textContent = message;
      lyricsSearchStatusEl.dataset.status = isError ? 'error' : 'ok';
    };
    const versionMarker = /\b(remix|live|acoustic|radio\s*edit|extended|sped\s*up|slowed|instrumental|demo|cover|remaster(?:ed)?|edit)\b/i;
    const sourceHasVersionMarker = versionMarker.test(track.title || '');
    const selectedHasVersionMarker = versionMarker.test(lookup.title || '');
    if (catalogEntry && sourceHasVersionMarker && !selectedHasVersionMarker) {
      status(`В имени аудио указан вариант «${track.title}», а в каталоге выбрана песня «${lookup.title}». Чтобы не применить таймлайн другой версии, поиск остановлен.`, true);
      return;
    }
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : Number(track.duration) || 0;

    if (catalogEntry && typeof catalogEntry.lrcFile === 'string') {
      try {
        const repositoryResponse = await fetch(catalogEntry.lrcFile, { cache: 'no-cache' });
        if (repositoryResponse.ok) {
          const repositoryLrc = await repositoryResponse.text();
          const repositoryParsed = parseSmartLyrics(repositoryLrc, duration);
          if (!repositoryParsed.some((line) => Number.isFinite(line.time))) {
            status('Файл LRC в репозитории найден, но в нём нет пригодных временных меток. Исправьте файл и попробуйте снова.', true);
            return;
          }
          const repositoryDiagnostics = inspectLyrics(repositoryLrc, duration);
          if (repositoryDiagnostics.outOfRange.length) {
            status('Файл LRC из репозитория содержит метки за пределами длительности этой записи и не загружен.', true);
            return;
          }
          lyricsInput.value = repositoryLrc;
          lyricsInput.dataset.matchTitle = lookup.title;
          lyricsInput.dataset.matchArtist = lookup.artist || '';
          showTimingDiagnostics(repositoryDiagnostics.issues, repositoryDiagnostics.issues.length ? 'warning' : 'ok');
          status(`Таймлайн загружен из репозитория (${catalogEntry.lrcFile}). Проверьте его и нажмите «Проверить и применить LRC».`);
          return;
        }
      } catch (error) {
        // The Service Worker may have no cached repository LRC yet; use the online provider below.
      }
    }

    if (!navigator.onLine) {
      status('Файл LRC для этой песни пока не найден в офлайн-кэше. Подключитесь к интернету или добавьте .lrc в репозиторий.', true);
      return;
    }

    const query = new URLSearchParams({ q: `${lookup.artist || ''} ${lookup.title || ''}`.trim() });
    findSyncedLyricsBtn.disabled = true;
    status(`Ищу совпадение: ${lookup.artist || 'исполнитель не указан'} — ${lookup.title}…`);
    let retryWaitActive = false;
    try {
      const headers = { Accept: 'application/json', 'Lrclib-Client': 'MONO-LRC-PWA/1.0' };
      const requestJson = async (url) => {
        const response = await fetch(url, { headers });
        if (response.status === 429 || response.status === 503) {
          const retryHeader = response.headers.get('Retry-After');
          let retrySeconds = Number(retryHeader);
          if (!Number.isFinite(retrySeconds) && retryHeader) {
            retrySeconds = Math.ceil((Date.parse(retryHeader) - Date.now()) / 1000);
          }
          if (!Number.isFinite(retrySeconds) || retrySeconds < 1) retrySeconds = 1;
          retryWaitActive = true;
          findSyncedLyricsBtn.disabled = true;
          status(`LRCLIB просит подождать ${retrySeconds} с перед новым запросом.`, true);
          window.setTimeout(() => {
            retryWaitActive = false;
            findSyncedLyricsBtn.disabled = false;
          }, retrySeconds * 1000);
          return null;
        }
        if (response.status === 404) return null;
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      };
      const normalizedTitle = (value) => String(value || '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
      const title = normalizedTitle(lookup.title);
      const artist = normalizedTitle(lookup.artist);
      let exactMatch = null;
      if (duration > 0 && lookup.artist) {
        const exactQuery = new URLSearchParams({
          artist_name: lookup.artist,
          track_name: lookup.title,
          duration: String(Math.round(duration))
        });
        exactMatch = await requestJson(`https://lrclib.net/api/get?${exactQuery.toString()}`);
        if (retryWaitActive) return;
        if (exactMatch && (!exactMatch.syncedLyrics || Math.abs(Number(exactMatch.duration) - duration) > 2)) exactMatch = null;
        if (exactMatch) {
          const exactTitle = normalizedTitle(exactMatch.trackName);
          const exactArtist = normalizedTitle(exactMatch.artistName);
          const titleHasArtistPrefix = artist && exactTitle.startsWith(`${artist} `);
          const titleMatches = exactTitle === title || (titleHasArtistPrefix && exactTitle.slice(artist.length).trim() === title);
          const artistMatches = exactArtist === artist || exactArtist.includes(artist) || artist.includes(exactArtist);
          if (!titleMatches || !artistMatches) exactMatch = null;
        }
      }

      let results = [];
      if (!exactMatch) {
        results = await requestJson(`https://lrclib.net/api/v2/search?${query.toString()}`);
        if (!results) return;
      }
      const titleArtistMatches = (Array.isArray(results) ? results : []).filter((item) => {
        if (!item.hasSyncedLyrics) return false;
        const resultTitle = normalizedTitle(item.trackName);
        const resultArtist = normalizedTitle(item.artistName);
        const titleWithoutArtist = artist && resultTitle.startsWith(`${artist} `)
          ? resultTitle.slice(artist.length).trim()
          : resultTitle;
        const sameTitle = resultTitle === title || titleWithoutArtist === title;
        const sameArtist = !artist || resultArtist === artist || resultArtist.includes(artist) || artist.includes(resultArtist);
        return sameTitle && sameArtist;
      });
      const candidates = titleArtistMatches.filter((item) => {
        const hasCandidateDuration = Number.isFinite(Number(item.duration)) && Number(item.duration) > 0;
        const durationMatch = !duration || (hasCandidateDuration && Math.abs(Number(item.duration) - duration) <= 3);
        return durationMatch;
      }).sort((a, b) => Math.abs((Number(a.duration) || duration) - duration) - Math.abs((Number(b.duration) || duration) - duration));
      if (!exactMatch && !candidates.length) {
        const nearest = titleArtistMatches
          .filter((item) => Number.isFinite(Number(item.duration)))
          .sort((a, b) => Math.abs(Number(a.duration) - duration) - Math.abs(Number(b.duration) - duration))[0];
        if (nearest && duration > 0) {
          const delta = Math.abs(Number(nearest.duration) - duration);
          status(`LRC найден для другой версии: ${nearest.artistName} — ${nearest.trackName}, каталог ${Number(nearest.duration).toFixed(1)} с, ваш файл ${duration.toFixed(1)} с (разница ${delta.toFixed(1)} с). Таймлайн не загружен, чтобы не сбить синхронизацию.`, true);
          return;
        }
        status('Точного совпадения с готовым таймлайном не найдено. Можно вставить собственный .lrc или использовать ручную отбивку.', true);
        return;
      }
      if (!exactMatch && !duration && candidates.length > 1) {
        status(`Найдено несколько версий (${candidates.length}), но длительность аудио пока не определена. Дождитесь загрузки аудио и повторите поиск, чтобы выбрать точный таймлайн.`, true);
        return;
      }
      const match = exactMatch || await requestJson(`https://lrclib.net/api/get/${encodeURIComponent(candidates[0].id)}`);
      if (!match) return;
      if (!match.syncedLyrics) {
        status('У выбранной записи нет синхронизированного текста. Попробуйте другой вариант или ручную отбивку.', true);
        return;
      }
      const parsed = parseSmartLyrics(match.syncedLyrics, duration);
      if (!parsed.some((line) => Number.isFinite(line.time))) {
        status('Источник вернул данные без пригодных временных меток. Попробуйте другой вариант .lrc.', true);
        return;
      }
      const diagnostics = inspectLyrics(match.syncedLyrics, duration);
      if (diagnostics.outOfRange.length) {
        status('Найденный файл содержит метки за пределами длительности этой аудиозаписи; он не применён.', true);
        return;
      }
      lyricsInput.value = match.syncedLyrics;
      lyricsInput.dataset.matchTitle = lookup.title;
      lyricsInput.dataset.matchArtist = lookup.artist || '';
      showTimingDiagnostics(diagnostics.issues, diagnostics.issues.length ? 'warning' : 'ok');
      const durationNote = duration > 0 && Number.isFinite(Number(match.duration))
        ? ` · ${Number(match.duration).toFixed(1)} с, отличие ${Math.abs(Number(match.duration) - duration).toFixed(1)} с`
        : '';
      status(`Найдено: ${match.artistName} — ${match.trackName}${durationNote}. Проверьте строки ниже и нажмите «Проверить и применить LRC», чтобы сохранить таймлайн офлайн.`);
    } catch (error) {
      status('Не удалось выполнить поиск. Проверьте подключение и повторите попытку.', true);
    } finally {
      if (!retryWaitActive) findSyncedLyricsBtn.disabled = false;
    }
  }

  function parseLRC(raw) {
    return parseSmartLyrics(raw, 0);
  }

  function stripLrcTags(raw) {
    return raw.split(/\r?\n/).flatMap((line) => {
      const parsed = parsePlainLine(line);
      if (!parsed) return [];
      const items = Array.isArray(parsed) ? parsed : [parsed];
      return items.filter((item) => item.text.length > 0).map((item) => item.text);
    });
  }

  function parseStudioLines(raw) {
    return raw
      .split(/\r?\n/)
      .flatMap((line) => {
        const parsed = parseLineWithTimes(line);
        return parsed ? (Array.isArray(parsed) ? parsed : [parsed]) : [];
      })
      .filter((item) => item && (item.text.length > 0 || item.time !== null));
  }

  function autoTiming(raw, duration) {
    const lines = stripLrcTags(raw);
    if (!lines.length) return [];
    const naturalSpan = lines.length * 3.8;
    const totalDur = Number.isFinite(duration) && duration > 1
      ? Math.min(duration, naturalSpan)
      : naturalSpan;
    const totalChars = lines.reduce((sum, l) => sum + Math.max(1, l.length), 0);
    let cursor = 0;
    return lines.map((text) => {
      const entry = { time: Number(cursor.toFixed(2)), text };
      cursor += (Math.max(1, text.length) / totalChars) * totalDur;
      return entry;
    });
  }

  function formatLRC(lyrics) {
    return (lyrics || [])
      .map((item) => {
        if (!Number.isFinite(item.time)) return item.text || '';
        if (Number.isFinite(item.end) && item.end > item.time) {
          return `[${formatLrcTime(item.time)}] - [${formatLrcTime(item.end)}] ${item.text}`;
        }
        return item.text ? `[${formatLrcTime(item.time)}] ${item.text}` : `[${formatLrcTime(item.time)}]`;
      })
      .join('\n');
  }

  function normalizeStoredLyrics(lyrics) {
    return (Array.isArray(lyrics) ? lyrics : [])
      .filter((item) => item && typeof item.text === 'string')
      .map((item) => {
      const normalized = { text: item.text };
        if (Number.isFinite(item.time)) normalized.time = Math.max(0, Math.round(item.time * 100) / 100);
        if (Number.isFinite(item.sortTime)) normalized.sortTime = Math.max(0, Math.round(item.sortTime * 100) / 100);
        if (Number.isFinite(item.end) && Number.isFinite(normalized.time)) {
          normalized.end = Math.max(normalized.time, Math.round(item.end * 100) / 100);
        }
        if (item.needsTiming === true) normalized.needsTiming = true;
        return normalized;
      })
      .sort((a, b) => (a.time ?? a.sortTime ?? Infinity) - (b.time ?? b.sortTime ?? Infinity));
  }

  function currentTrack() {
    return currentTrackIndex >= 0 && currentTrackIndex < tracks.length
      ? tracks[currentTrackIndex]
      : null;
  }

  function setTemplate(tpl) {
    const num = Number(tpl);
    const valid = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].includes(num) ? num : 1;
    appEl.dataset.template = String(valid);
    tplButtons.forEach((btn) => {
      const isActive = Number(btn.dataset.tpl) === valid;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
    const track = currentTrack();
    if (track && track.template !== valid) {
      track.template = valid;
      putTrack(track).catch(() => {});
    }
    if (track) renderLyrics(activeLyricIndex, track.lyrics || []);
  }

  function updatePlayIcons() {
    const paused = audio.paused;
    playIcon.hidden = !paused;
    pauseIcon.hidden = paused;
    playPauseBtn.setAttribute('aria-label', paused ? 'Воспроизвести' : 'Пауза');
    playPauseBtn.title = paused ? 'Воспроизвести' : 'Пауза';
    playPauseBtn.classList.toggle('is-playing', !paused);
    repeatBtn.classList.toggle('is-active', audio.loop);
    repeatBtn.setAttribute('aria-pressed', String(audio.loop));
    repeatBtn.setAttribute('aria-label', audio.loop ? 'Выключить повтор песни' : 'Повторить песню');
  }

  function updateMediaSession(track) {
    if (!('mediaSession' in navigator) || !track) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist || 'Unknown Artist'
    });
    navigator.mediaSession.setActionHandler('play', () => togglePlay(true));
    navigator.mediaSession.setActionHandler('pause', () => togglePlay(false));
    navigator.mediaSession.setActionHandler('previoustrack', () => switchTrack(-1));
    navigator.mediaSession.setActionHandler('nexttrack', () => switchTrack(1));
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (Number.isFinite(details.seekTime)) {
        audio.currentTime = details.seekTime;
      }
    });
  }

  function renderPlaylist() {
    const savedScrollTop = playlistBodyEl.scrollTop;
    playlistCoverUrls.forEach((url) => URL.revokeObjectURL(url));
    playlistCoverUrls = [];
    playlistListEl.innerHTML = '';
    const query = playlistSearchInput.value.trim().toLocaleLowerCase();
    favorites = new Set([...favorites].filter((id) => tracks.some((track) => track.id === id)));
    queueIds = queueIds.filter((id) => tracks.some((track) => track.id === id)).slice(0, 10);
    saveLibraryState();
    favoritesCountEl.textContent = String(favorites.size);
    queueCountEl.textContent = `${queueIds.length}/10`;
    libraryTabs.forEach((tab) => {
      const active = tab.dataset.libraryMode === libraryMode;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-pressed', String(active));
    });
    if (libraryMode === 'queue') {
      playlistCountEl.textContent = 'Порядок воспроизведения · максимум 10 песен';
      renderQueue();
      playlistBodyEl.scrollTop = savedScrollTop;
      return;
    }
    const visibleTracks = tracks.map((track, index) => ({ track, index })).filter(({ track }) =>
      (libraryMode !== 'favorites' || favorites.has(track.id)) &&
      `${track.title || ''} ${track.artist || ''}`.toLocaleLowerCase().includes(query)
    );
    playlistCountEl.textContent = libraryMode === 'favorites'
      ? `Избранное: ${visibleTracks.length}`
      : (query ? `Найдено ${visibleTracks.length} из ${tracks.length}` : `Треков в библиотеке: ${tracks.length}`);
    if (!tracks.length) {
      const empty = document.createElement('li');
      empty.className = 'playlist-item';
      empty.textContent = 'Плейлист пуст';
      playlistListEl.appendChild(empty);
      playlistBodyEl.scrollTop = savedScrollTop;
      return;
    }
    if (!visibleTracks.length) {
      const empty = document.createElement('li');
      empty.className = 'library-no-results';
      empty.textContent = 'Ничего не найдено';
      playlistListEl.appendChild(empty);
      playlistBodyEl.scrollTop = savedScrollTop;
      return;
    }

    visibleTracks.forEach(({ track, index: idx }) => {
      const li = document.createElement('li');
      li.className = 'playlist-item' + (idx === currentTrackIndex ? ' is-current' : '');

      const cover = document.createElement('span');
      cover.className = 'playlist-item__cover';
      if (track.coverBlob instanceof Blob) {
        const image = document.createElement('img');
        const url = URL.createObjectURL(track.coverBlob);
        playlistCoverUrls.push(url);
        image.src = url;
        image.alt = '';
        cover.appendChild(image);
      } else {
        cover.textContent = '♫';
      }

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'playlist-item__select';
    selectBtn.setAttribute('aria-label', `Воспроизвести: ${track.title} — ${track.artist || 'Local Audio'}`);
      const details = document.createElement('span');
      details.className = 'playlist-item__details';
      const title = document.createElement('span');
      title.className = 'playlist-item__title';
      title.textContent = track.title;
      const artist = document.createElement('span');
      artist.className = 'playlist-item__sub';
      artist.textContent = `${track.artist || 'Local Audio'} · ${formatTimeShort(track.duration)}`;
      const hasTimedLyrics = (track.lyrics || []).some((line) => Number.isFinite(line.time) && line.text);
      const badge = document.createElement('span');
      badge.className = `playlist-item__lyrics ${hasTimedLyrics ? 'has-lyrics' : ''}`;
      badge.textContent = hasTimedLyrics ? 'ТЕКСТ ЕСТЬ' : 'НЕТ ТЕКСТА';
      details.append(title, artist, badge);
      selectBtn.appendChild(details);
      selectBtn.addEventListener('click', () => {
        playlistModal.hidden = true;
        loadTrack(idx, true);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'playlist-item__del';
      delBtn.setAttribute('aria-label', 'Удалить трек');
      delBtn.textContent = '×';
      delBtn.addEventListener('click', async () => {
        await deleteTrackById(track.id);
        favorites.delete(track.id);
        queueIds = queueIds.filter((id) => id !== track.id);
        saveLibraryState();
        const wasCurrent = idx === currentTrackIndex;
        tracks.splice(idx, 1);
        if (!tracks.length) {
          currentTrackIndex = -1;
          audio.pause();
          audio.removeAttribute('src');
          if (currentObjectUrl) {
            URL.revokeObjectURL(currentObjectUrl);
            currentObjectUrl = null;
          }
          showAlbumCover(null);
          updateAlbumProgress(0, 0);
          trackTitleEl.textContent = 'НЕТ ТРЕКА';
          trackArtistEl.textContent = 'Загрузите аудио в плейлисте';
          renderLyrics(-1, []);
          updatePlayIcons();
        } else if (wasCurrent) {
          loadTrack(Math.min(idx, tracks.length - 1), false);
        } else if (idx < currentTrackIndex) {
          currentTrackIndex -= 1;
        }
        renderPlaylist();
      });

      const favoriteBtn = document.createElement('button');
      favoriteBtn.type = 'button';
      favoriteBtn.className = `library-action favorite-action${favorites.has(track.id) ? ' is-active' : ''}`;
      favoriteBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h10A1.5 1.5 0 0 1 18.5 5v16L12 16.7 5.5 21V5A1.5 1.5 0 0 1 7 3.5Z"/></svg>';
      favoriteBtn.title = favorites.has(track.id) ? 'Убрать из сохранённых' : 'Сохранить песню';
      favoriteBtn.setAttribute('aria-label', favoriteBtn.title);
      favoriteBtn.setAttribute('aria-pressed', String(favorites.has(track.id)));
      favoriteBtn.addEventListener('click', () => {
        if (favorites.has(track.id)) favorites.delete(track.id); else favorites.add(track.id);
        saveLibraryState();
        renderPlaylist();
      });

      const queueBtn = document.createElement('button');
      queueBtn.type = 'button';
      queueBtn.className = 'library-action queue-action';
      queueBtn.textContent = queueIds.includes(track.id) ? '✓' : '+';
      queueBtn.title = queueIds.includes(track.id) ? 'Уже в очереди' : 'Добавить в очередь';
      queueBtn.setAttribute('aria-label', queueBtn.title);
      queueBtn.disabled = queueIds.includes(track.id);
      queueBtn.addEventListener('click', () => addToQueue(track.id));

      li.append(cover, selectBtn);
      li.append(favoriteBtn, queueBtn, delBtn);
      playlistListEl.appendChild(li);
    });
    playlistBodyEl.scrollTop = savedScrollTop;
  }

  function addToQueue(trackId) {
    if (queueIds.includes(trackId)) return;
    if (queueIds.length >= 10) {
      playlistCountEl.textContent = 'Очередь уже заполнена (10 из 10)';
      return;
    }
    queueIds.push(trackId);
    saveLibraryState();
    renderPlaylist();
  }

  function renderQueue() {
    playlistListEl.innerHTML = '';
    if (!queueIds.length) {
      const empty = document.createElement('li');
      empty.className = 'library-no-results';
      empty.textContent = 'Очередь пуста — добавь песни кнопкой +';
      playlistListEl.appendChild(empty);
      return;
    }
    queueIds.forEach((id, position) => {
      const trackIndex = tracks.findIndex((track) => track.id === id);
      const track = tracks[trackIndex];
      if (!track) return;
      const row = document.createElement('li');
      row.className = `queue-row${trackIndex === currentTrackIndex ? ' is-current' : ''}`;
      const number = document.createElement('span');
      number.className = 'queue-row__number';
      number.textContent = String(position + 1).padStart(2, '0');
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'queue-row__play';
      play.innerHTML = '<span class="queue-row__title"></span><span class="queue-row__artist"></span>';
      play.querySelector('.queue-row__title').textContent = track.title;
      play.querySelector('.queue-row__artist').textContent = track.artist || 'Local Audio';
      play.addEventListener('click', () => { loadTrack(trackIndex, true); playlistModal.hidden = true; });
      const move = (delta, label, icon) => {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'queue-row__move'; button.textContent = icon; button.title = label; button.setAttribute('aria-label', label);
        button.disabled = position + delta < 0 || position + delta >= queueIds.length;
        button.addEventListener('click', () => {
          const target = position + delta; [queueIds[position], queueIds[target]] = [queueIds[target], queueIds[position]];
          saveLibraryState(); renderPlaylist();
        });
        return button;
      };
      const remove = document.createElement('button');
      remove.type = 'button'; remove.className = 'queue-row__remove'; remove.textContent = '×'; remove.title = 'Убрать из очереди'; remove.setAttribute('aria-label', remove.title);
      remove.addEventListener('click', () => { queueIds.splice(position, 1); saveLibraryState(); renderPlaylist(); });
      row.append(number, play, move(-1, 'Выше', '↑'), move(1, 'Ниже', '↓'), remove);
      playlistListEl.appendChild(row);
    });
  }

  function renderStats() {
    const total = tracks.reduce((sum, track) => sum + (Number(track.playCount) || 0), 0);
    statsSummaryEl.textContent = `Всего прослушиваний: ${total}`;
    statsListEl.replaceChildren();
    [...tracks].sort((a, b) => (b.playCount || 0) - (a.playCount || 0)).forEach((track) => {
      const row = document.createElement('li');
      row.textContent = `${track.artist || 'Local Audio'} — ${track.title}: ${track.playCount || 0}`;
      statsListEl.appendChild(row);
    });
  }

  function renderLyrics(idx, lyrics) {
    const track = currentTrack();
    const hasLyrics = Boolean(lyrics && lyrics.length);

    if (appEl.dataset.template === '7') {
      lyricsViewportEl.hidden = true;
      albumViewEl.hidden = !hasLyrics;
      if (!hasLyrics) {
        emptyStateEl.hidden = false;
        emptyAddLyricsBtn.textContent = track ? '+ ДОБАВИТЬ ТЕКСТ' : '+ ЗАГРУЗИТЬ ТРЕК';
        emptyHintEl.textContent = track
          ? 'Добавьте синхронизированный .lrc, чтобы показать список строк'
          : 'Добавьте аудио, затем укажите текст и обложку';
        posterCounterEl.textContent = '00 / 00';
        return;
      }

      emptyStateEl.hidden = true;
      albumViewEl.hidden = false;
      renderAlbumLyrics(idx, lyrics);
      return;
    }

    albumViewEl.hidden = true;
    lyricsViewportEl.hidden = false;

    if (!hasLyrics) {
      lyricsViewportEl.hidden = true;
      emptyStateEl.hidden = false;
      emptyAddLyricsBtn.textContent = track ? '+ ДОБАВИТЬ ТЕКСТ' : '+ ЗАГРУЗИТЬ ТРЕК';
      emptyHintEl.textContent = track
        ? 'Вставьте .lrc или отбейте ритм вручную'
        : 'Добавьте MP3, WAV, OGG или M4A из памяти';
      posterCounterEl.textContent = '00 / 00';
      return;
    }

    emptyStateEl.hidden = true;
    lyricsViewportEl.hidden = false;

    const totalStr = String(lyrics.length).padStart(2, '0');
    const curStr = idx >= 0 ? String(idx + 1).padStart(2, '0') : '00';
    posterCounterEl.textContent = `${curStr} / ${totalStr}`;

    const isBreak = idx >= 0 && !lyrics[idx].text;
    const prevText = idx > 0 ? lyrics[idx - 1].text : '';
    const activeText = idx >= 0 ? (lyrics[idx].text || '•••') : '•••';
    let prevTimed = idx - 1;
    while (prevTimed >= 0 && (!Number.isFinite(lyrics[prevTimed].time) || lyrics[prevTimed].needsTiming)) prevTimed -= 1;
    let nextTimed = idx + 1;
    while (nextTimed < lyrics.length && (!Number.isFinite(lyrics[nextTimed].time) || lyrics[nextTimed].needsTiming)) nextTimed += 1;
    const nextText = nextTimed < lyrics.length ? (lyrics[nextTimed].text || '•••') : '';

    linePrevEl.textContent = isBreak ? '' : (prevTimed >= 0 ? (lyrics[prevTimed].text || '•••') : prevText);
    lineActiveEl.textContent = activeText;
    lineNextEl.textContent = nextText;

    lineActiveEl.classList.remove('is-line-enter');
    void lineActiveEl.offsetWidth;
    lineActiveEl.classList.add('is-line-enter');
  }

  function renderAlbumLyrics(idx, lyrics) {
    const savedScrollTop = albumLyricsListEl.scrollTop;
    albumTrackTitleEl.textContent = currentTrack()?.title || 'Без названия';
    albumTrackArtistEl.textContent = currentTrack()?.artist || 'Local Audio';
    albumLyricsListEl.innerHTML = '';

    const topSpacer = document.createElement('li');
    topSpacer.className = 'album-list-spacer';
    topSpacer.setAttribute('aria-hidden', 'true');
    albumLyricsListEl.appendChild(topSpacer);

    lyrics.forEach((item, lineIndex) => {
      if (!item.text && !Number.isFinite(item.time)) return;
      const li = document.createElement('li');
      li.className = 'album-line';
      if (lineIndex === idx) li.classList.add('is-active');
      if (item.needsTiming) li.classList.add('needs-timing');
      li.textContent = item.text || '•••';
      li.dataset.lineIndex = String(lineIndex);
      albumLyricsListEl.appendChild(li);
    });

    const bottomSpacer = document.createElement('li');
    bottomSpacer.className = 'album-list-spacer';
    bottomSpacer.setAttribute('aria-hidden', 'true');
    albumLyricsListEl.appendChild(bottomSpacer);

    const lyricRows = albumLyricsListEl.querySelectorAll('.album-line');
    const firstLine = lyricRows[0];
    const lastLine = lyricRows[lyricRows.length - 1];
    const halfGap = 6;
    if (firstLine && albumLyricsListEl.clientHeight) {
      topSpacer.style.height = `${Math.max(0, (albumLyricsListEl.clientHeight - firstLine.offsetHeight) / 2 - halfGap)}px`;
      bottomSpacer.style.height = `${Math.max(0, (albumLyricsListEl.clientHeight - lastLine.offsetHeight) / 2 - halfGap)}px`;
    }

    const activeLine = albumLyricsListEl.querySelector('.album-line.is-active');
    if (!activeLine) {
      // Keep the first lyric visible and centered before the first timestamp.
      albumLyricsListEl.scrollTop = albumFollowPlayback ? 0 : savedScrollTop;
      return;
    }

    // Follow audio time immediately; the spacers allow even the first and last lines
    // to sit in the same center position as lines in the middle of the song.
    if (!albumFollowPlayback) {
      albumLyricsListEl.scrollTop = savedScrollTop;
      return;
    }
    const listRect = albumLyricsListEl.getBoundingClientRect();
    const lineRect = activeLine.getBoundingClientRect();
    const centeredTop = albumLyricsListEl.scrollTop + lineRect.top - listRect.top
      - (albumLyricsListEl.clientHeight - activeLine.offsetHeight) / 2;
    albumLyricsListEl.scrollTop = Math.max(0, Math.min(centeredTop, albumLyricsListEl.scrollHeight - albumLyricsListEl.clientHeight));
  }

  function showAlbumCover(track) {
    if (currentCoverObjectUrl) {
      URL.revokeObjectURL(currentCoverObjectUrl);
      currentCoverObjectUrl = null;
    }
    if (track && track.coverBlob instanceof Blob) {
      currentCoverObjectUrl = URL.createObjectURL(track.coverBlob);
      albumCoverImgEl.src = currentCoverObjectUrl;
      albumCoverImgEl.hidden = false;
      albumCoverPlaceholderEl.hidden = true;
      albumCoverButton.textContent = 'Заменить обложку';
    } else {
      albumCoverImgEl.removeAttribute('src');
      albumCoverImgEl.hidden = true;
      albumCoverPlaceholderEl.hidden = false;
      albumCoverButton.textContent = 'Добавить обложку';
    }
  }

  function updateAlbumProgress(current, duration) {
    if (albumCurrentTimeEl) albumCurrentTimeEl.textContent = formatTimeShort(current);
    if (albumDurationEl) albumDurationEl.textContent = formatTimeShort(duration);
    if (albumProgressFillEl) {
      const progress = duration > 0 ? Math.min(100, Math.max(0, (current / duration) * 100)) : 0;
      albumProgressFillEl.style.width = `${progress.toFixed(2)}%`;
    }
  }

  function loadTrack(idx, autoplay = false) {
    if (idx < 0 || idx >= tracks.length) return;
    currentTrackIndex = idx;
    const track = tracks[idx];
    albumFollowPlayback = true;
    listenSession = { id: track.id, seconds: 0, since: null, counted: false };

    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
    }
    currentObjectUrl = URL.createObjectURL(track.blob);
    audio.src = currentObjectUrl;

    trackTitleEl.textContent = track.title;
    trackArtistEl.textContent = track.artist || 'Local Audio';
    albumTrackTitleEl.textContent = track.title;
    albumTrackArtistEl.textContent = track.artist || 'Local Audio';
    showAlbumCover(track);
    updateAlbumProgress(0, track.duration || 0);
    setTemplate(track.template || 1);

    track.lyrics = normalizeStoredLyrics(track.lyrics);
    const offset = Number(track.offset) || 0;
    offsetSlider.value = String(offset);
    offsetValueEl.textContent = `${offset >= 0 ? '+' : ''}${offset.toFixed(1)}s`;
    lyricsInput.value = formatLRC(track.lyrics);
    delete lyricsInput.dataset.matchTitle;
    delete lyricsInput.dataset.matchArtist;
    songCatalogSelectEl.value = '';
    lyricsSearchStatusEl.hidden = true;
    if (timingDiagnosticsEl) timingDiagnosticsEl.hidden = true;

    activeLyricIndex = -2;
    renderLyrics(-1, track.lyrics);
    renderPlaylist();
    updateMediaSession(track);

    if (autoplay) {
      togglePlay(true);
    } else {
      updatePlayIcons();
    }
  }

  async function togglePlay(forceState) {
    const track = currentTrack();
    if (!track) {
      playlistModal.hidden = false;
      return;
    }

    initWebAudio();
    if (audioCtx && audioCtx.state === 'suspended') {
      await audioCtx.resume().catch(() => {});
    }

    const shouldPlay = typeof forceState === 'boolean' ? forceState : audio.paused;
    if (shouldPlay) {
      try {
        await audio.play();
      } catch (error) {
        console.warn('Не удалось начать воспроизведение:', error);
        playlistModal.hidden = false;
        playlistCountEl.textContent = 'Браузер не запустил песню. Нажмите на неё ещё раз.';
        renderPlaylist();
      }
    } else {
      audio.pause();
    }
    updatePlayIcons();
  }

  function switchTrack(delta) {
    if (!tracks.length) return;
    const current = currentTrack();
    const queuedPosition = current ? queueIds.indexOf(current.id) : -1;
    if (queueIds.length && queuedPosition >= 0) {
      const nextPosition = (queuedPosition + delta + queueIds.length) % queueIds.length;
      const queuedIndex = tracks.findIndex((track) => track.id === queueIds[nextPosition]);
      if (queuedIndex >= 0) { loadTrack(queuedIndex, !audio.paused); return; }
    }
    if (queueIds.length && queuedPosition < 0 && delta > 0) {
      const firstQueuedIndex = tracks.findIndex((track) => track.id === queueIds[0]);
      if (firstQueuedIndex >= 0) { loadTrack(firstQueuedIndex, !audio.paused); return; }
    }
    const nextIdx = (currentTrackIndex + delta + tracks.length) % tracks.length;
    loadTrack(nextIdx, !audio.paused);
  }

  function findLyricIndex(lyrics, time) {
    if (!lyrics || !lyrics.length || !Number.isFinite(time)) {
      return -1;
    }
    let found = -1;
    for (let i = 0; i < lyrics.length; i += 1) {
      if (!Number.isFinite(lyrics[i].time) || lyrics[i].needsTiming) continue;
      if (lyrics[i].time <= time && (found < 0 || lyrics[i].time >= lyrics[found].time)) found = i;
    }
    if (found >= 0 && Number.isFinite(lyrics[found].end) && time > lyrics[found].end) {
      return -1;
    }
    return found;
  }

  function updateKaraokeProgress(lyrics, idx, effectiveTime, duration) {
    if (appEl.dataset.template !== '2' || !lyrics.length || idx < 0 || !lyrics[idx].text) {
      appEl.style.setProperty('--karaoke-pct', '0%');
      return;
    }
    const start = lyrics[idx].time;
    const end = Number.isFinite(lyrics[idx].end)
      ? lyrics[idx].end
      : (idx + 1 < lyrics.length && Number.isFinite(lyrics[idx + 1].time)
        ? lyrics[idx + 1].time
        : Math.max(start + 2, duration || start + 3));
    const span = Math.max(0.25, end - start);
    const pct = Math.min(100, Math.max(0, ((effectiveTime - start) / span) * 100));
    appEl.style.setProperty('--karaoke-pct', `${pct.toFixed(1)}%`);
  }

  function updateVisualizer() {
    if (!analyser || !freqData || audio.paused) {
      visBars.forEach((bar) => {
        bar.style.height = '4px';
      });
      appEl.style.setProperty('--pulse-scale', '1');
      return;
    }

    analyser.getByteFrequencyData(freqData);
    const barCount = visBars.length;
    const usableBins = Math.min(36, freqData.length);
    const step = Math.max(1, Math.floor(usableBins / barCount));

    for (let i = 0; i < barCount; i += 1) {
      const binIndex = Math.min(freqData.length - 1, i * step);
      const val = freqData[binIndex] / 255;
      const h = 4 + Math.round(val * 28);
      visBars[i].style.height = `${h}px`;
    }

    if (appEl.dataset.template === '3') {
      let bassSum = 0;
      const bins = Math.min(6, freqData.length);
      for (let i = 0; i < bins; i += 1) {
        bassSum += freqData[i];
      }
      const bassNorm = bins > 0 ? bassSum / (bins * 255) : 0;
      appEl.style.setProperty('--pulse-scale', (1 + bassNorm * 0.1).toFixed(4));
    } else {
      appEl.style.setProperty('--pulse-scale', '1');
    }
  }

  function tick() {
    const track = currentTrack();
    const duration = Number.isFinite(audio.duration) ? audio.duration : (track ? track.duration : 0);
    const current = audio.currentTime || 0;
    updateAlbumProgress(current, duration);

    if (!isScrubbing) {
      scrubberEl.max = duration > 0 ? String(duration) : '100';
      scrubberEl.value = String(current);
      timeCurrentEl.textContent = formatTimeShort(current);
      timeDurationEl.textContent = formatTimeShort(duration);
    }

    vhsTimecodeEl.textContent = formatLrcTime(current);

    if (track) {
      const offset = Number(track.offset) || 0;
      const effectiveTime = current + offset;
      const lyrics = track.lyrics || [];
      const idx = findLyricIndex(lyrics, effectiveTime);
      if (idx !== activeLyricIndex) {
        activeLyricIndex = idx;
        renderLyrics(idx, lyrics);
      }
      updateKaraokeProgress(lyrics, idx, effectiveTime, duration);
    }

    updateVisualizer();
    requestAnimationFrame(tick);
  }

  function extractAudioDuration(file) {
    return new Promise((resolve) => {
      const probe = new Audio();
      const url = URL.createObjectURL(file);
      probe.preload = 'metadata';
      probe.onloadedmetadata = () => {
        const dur = Number.isFinite(probe.duration) ? probe.duration : 0;
        URL.revokeObjectURL(url);
        resolve(dur);
      };
      probe.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      probe.src = url;
    });
  }

  function parseFilenameMeta(filename) {
    const clean = filename.replace(/\.[^.]+$/, '');
    const parts = clean.split(' - ');
    if (parts.length >= 2) {
      return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() };
    }
    return { artist: 'Local Audio', title: clean.trim() };
  }

  function syncInputFromStudioLines() {
    lyricsInput.value = studioLines
      .map((item) => (Number.isFinite(item.time) ? (item.text ? `[${formatLrcTime(item.time)}] ${item.text}` : `[${formatLrcTime(item.time)}]`) : item.text))
      .join('\n');
  }

  function renderStudioLines() {
    studioLinesListEl.innerHTML = '';
    const timedCount = studioLines.filter((l) => Number.isFinite(l.time)).length;
    studioProgressEl.textContent = `${timedCount} / ${studioLines.length}`;

    if (!studioLines.length) {
      const empty = document.createElement('li');
      empty.className = 'studio-line-item';
      empty.textContent = 'Сначала вставьте текст на Шаге 1';
      studioLinesListEl.appendChild(empty);
      return;
    }

    studioLines.forEach((item, idx) => {
      const li = document.createElement('li');
      li.className = 'studio-line-item' + (idx === studioCursor ? ' is-active' : '');

      const timeSpan = document.createElement('span');
      timeSpan.className = 'studio-line-time';
      timeSpan.textContent = Number.isFinite(item.time) ? formatLrcTime(item.time) : '--:--.--';

      const textSpan = document.createElement('span');
      textSpan.className = 'studio-line-text';
      textSpan.textContent = item.text;

      li.appendChild(timeSpan);
      li.appendChild(textSpan);
      li.addEventListener('click', () => {
        studioCursor = idx;
        if (Number.isFinite(item.time)) {
          audio.currentTime = item.time;
        }
        renderStudioLines();
      });
      studioLinesListEl.appendChild(li);
    });

    const activeRow = studioLinesListEl.children[studioCursor];
    if (activeRow) {
      activeRow.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  function switchStudioStep(step) {
    const isStep2 = step === 2;
    tabStep1.classList.toggle('is-active', !isStep2);
    tabStep2.classList.toggle('is-active', isStep2);
    studioStep1.hidden = isStep2;
    studioStep2.hidden = !isStep2;

    if (isStep2) {
      studioLines = parseStudioLines(lyricsInput.value);
      if (studioCursor >= studioLines.length) {
        studioCursor = 0;
      }
      renderStudioLines();
    }
  }

  function openStudio(step = 1) {
    if (!currentTrack()) {
      playlistModal.hidden = false;
      return;
    }
    editorModal.hidden = false;
    switchStudioStep(step);
  }

  function bindEvents() {
    document.querySelectorAll('[data-close]').forEach((button) => {
      button.addEventListener('click', () => {
        const modal = document.getElementById(button.dataset.close);
        if (modal) modal.hidden = true;
      });
    });
    templateModeBtn.addEventListener('click', () => {
      const pickerOpen = appEl.dataset.templatePicker !== 'true';
      appEl.dataset.templatePicker = String(pickerOpen);
      templateModeLabel.textContent = pickerOpen ? 'ГОТОВО' : '▦';
      templateModeBtn.setAttribute('aria-label', pickerOpen ? 'Закрыть выбор тем' : 'Открыть выбор тем');
      templateModeBtn.title = pickerOpen ? 'Готово' : 'Выбор тем';
    });
    playlistSearchInput.addEventListener('input', renderPlaylist);
    libraryTabs.forEach((tab) => tab.addEventListener('click', () => {
      libraryMode = tab.dataset.libraryMode;
      renderPlaylist();
    }));

    const updateConnectionStatus = () => {
      const online = navigator.onLine;
      connectionStatusEl.textContent = online ? 'Онлайн' : 'Офлайн';
      connectionStatusEl.dataset.status = online ? 'online' : 'offline';
    };
    window.addEventListener('online', updateConnectionStatus);
    window.addEventListener('offline', updateConnectionStatus);
    updateConnectionStatus();

    offlineMenuTrigger.addEventListener('click', () => {
      centerTapCount += 1;
      clearTimeout(centerTapTimer);
      centerTapTimer = setTimeout(() => { centerTapCount = 0; }, 1600);
      if (centerTapCount >= 10) {
        centerTapCount = 0;
        offlineMenu.hidden = false;
        updateConnectionStatus();
      }
    });
    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((eventName) => {
      albumLyricsListEl.addEventListener(eventName, () => { albumFollowPlayback = false; }, { passive: true });
    });
    albumSyncButton.addEventListener('click', () => {
      albumFollowPlayback = true;
      renderAlbumLyrics(activeLyricIndex, currentTrack()?.lyrics || []);
    });
    tplButtons.forEach((btn) => {
      btn.addEventListener('click', () => setTemplate(Number(btn.dataset.tpl)));
    });

    albumCoverButton.addEventListener('click', () => albumCoverInput.click());
    albumCoverInput.addEventListener('change', async () => {
      const image = albumCoverInput.files && albumCoverInput.files[0];
      const track = currentTrack();
      if (!image || !track || !image.type.startsWith('image/')) return;
      track.coverBlob = image;
      try {
        await putTrack(track);
        showAlbumCover(track);
      } catch (error) {
        albumCoverButton.textContent = 'Не удалось сохранить';
      } finally {
        albumCoverInput.value = '';
      }
    });
    songCatalogSelectEl.addEventListener('change', () => {
      delete lyricsInput.dataset.matchTitle;
      delete lyricsInput.dataset.matchArtist;
      lyricsSearchStatusEl.hidden = true;
    });
    findSyncedLyricsBtn.addEventListener('click', findSyncedLyricsForCurrentTrack);

    playPauseBtn.addEventListener('click', () => togglePlay());
    prevBtn.addEventListener('click', () => switchTrack(-1));
    nextBtn.addEventListener('click', () => switchTrack(1));
    repeatBtn.addEventListener('click', () => {
      audio.loop = !audio.loop;
      try { localStorage.setItem('mono-repeat-one-v1', String(audio.loop)); } catch {}
      updatePlayIcons();
    });

    audio.addEventListener('ended', () => {
      const queuePosition = queueIds.indexOf(currentTrack()?.id);
      if (queuePosition >= 0) {
        if (queuePosition + 1 < queueIds.length) {
          const queuedIndex = tracks.findIndex((track) => track.id === queueIds[queuePosition + 1]);
          if (queuedIndex >= 0) { loadTrack(queuedIndex, true); return; }
        }
        updatePlayIcons();
        return;
      }
      if (tracks.length > 1) {
        switchTrack(1);
      } else {
        updatePlayIcons();
      }
    });
    audio.addEventListener('play', updatePlayIcons);
    audio.addEventListener('play', () => {
      if (listenSession.id === (currentTrack() && currentTrack().id) && !listenSession.counted && listenSession.since === null) listenSession.since = Date.now();
    });
    audio.addEventListener('pause', updatePlayIcons);
    audio.addEventListener('pause', () => {
      if (listenSession.since !== null) {
        listenSession.seconds += (Date.now() - listenSession.since) / 1000;
        listenSession.since = null;
      }
    });
    audio.addEventListener('seeked', () => {
      activeLyricIndex = -2;
    });
    audio.addEventListener('loadedmetadata', () => {
      const track = currentTrack();
      if (track && audio.src === currentObjectUrl && Number.isFinite(audio.duration) && audio.duration > 0) {
        track.duration = audio.duration;
        putTrack(track).catch(() => {});
      }
      activeLyricIndex = -2;
    });
    audio.addEventListener('timeupdate', () => {
      const track = currentTrack();
      if (!track) return;
      const elapsedListening = listenSession.seconds + (listenSession.since === null ? 0 : (Date.now() - listenSession.since) / 1000);
      if (listenSession.id === track.id && !listenSession.counted && elapsedListening >= 30) {
        listenSession.counted = true;
        track.playCount = (Number(track.playCount) || 0) + 1;
        putTrack(track).then(renderStats).catch(() => {});
      }
      const lyrics = track.lyrics || [];
      const idx = findLyricIndex(lyrics, audio.currentTime + (Number(track.offset) || 0));
      if (idx !== activeLyricIndex) {
        activeLyricIndex = idx;
        renderLyrics(idx, lyrics);
      }
    });
    openStatsBtn.addEventListener('click', () => { renderStats(); statsModal.hidden = false; });

    scrubberEl.addEventListener('input', () => {
      isScrubbing = true;
      timeCurrentEl.textContent = formatTimeShort(Number(scrubberEl.value));
    });
    scrubberEl.addEventListener('change', () => {
      audio.currentTime = Number(scrubberEl.value);
      isScrubbing = false;
    });

    openQueueBtn.addEventListener('click', () => {
      libraryMode = 'queue';
      renderPlaylist();
      playlistModal.hidden = false;
    });
    openLibraryBtn.addEventListener('click', () => {
      libraryMode = 'all';
      renderPlaylist();
      playlistModal.hidden = false;
    });
    openEditorBtn.addEventListener('click', () => openStudio(1));
    emptyAddLyricsBtn.addEventListener('click', () => openStudio(1));

    tabStep1.addEventListener('click', () => switchStudioStep(1));
    tabStep2.addEventListener('click', () => switchStudioStep(2));

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.close).hidden = true;
      });
    });

    audioFileInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      for (const file of files) {
        const duration = await extractAudioDuration(file);
        const meta = parseFilenameMeta(file.name);
        const track = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          title: meta.title,
          artist: meta.artist,
          duration,
          blob: file,
          lyrics: [],
          template: 1,
          offset: 0,
          createdAt: Date.now()
        };
        await putTrack(track);
        tracks.push(track);
      }
      await autoLoadCatalogLyricsForNewTracks(files);
      audioFileInput.value = '';
      renderPlaylist();
      if (currentTrackIndex === -1 && tracks.length) {
        loadTrack(0, false);
      }
    });

    offsetSlider.addEventListener('input', () => {
      const val = Number(offsetSlider.value);
      offsetValueEl.textContent = `${val >= 0 ? '+' : ''}${val.toFixed(1)}s`;
      const track = currentTrack();
      if (track) {
        track.offset = val;
        activeLyricIndex = -2;
        putTrack(track).catch(() => {});
      }
    });

    insertTimeBtn.addEventListener('click', () => {
      const val = lyricsInput.value;
      const pos = lyricsInput.selectionStart ?? val.length;
      const lineStart = val.lastIndexOf('\n', pos - 1) + 1;
      const lineEndIdx = val.indexOf('\n', pos);
      const lineEnd = lineEndIdx === -1 ? val.length : lineEndIdx;
      const currentLine = val.slice(lineStart, lineEnd);
      const parsed = parsePlainLine(currentLine);
      const cleanText = parsed ? (Array.isArray(parsed) ? parsed.map((item) => item.text).join(' ') : parsed.text) : currentLine.trim();
      const tag = `[${formatLrcTime(audio.currentTime || 0)}] `;
      const replacement = tag + cleanText;
      lyricsInput.value = val.slice(0, lineStart) + replacement + val.slice(lineEnd);
      const newCursor = lineStart + tag.length;
      lyricsInput.focus();
      lyricsInput.setSelectionRange(newCursor, newCursor);
    });

    lyricsInput.addEventListener('input', () => {
      if (timingDiagnosticsEl) timingDiagnosticsEl.hidden = true;
      delete lyricsInput.dataset.matchTitle;
      delete lyricsInput.dataset.matchArtist;
      lyricsInput.setCustomValidity('');
    });

    applyLrcBtn.addEventListener('click', async () => {
      const track = currentTrack();
      if (!track) return;
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : track.duration;
      const diagnostics = inspectLyrics(lyricsInput.value, dur);
      const parsed = parseSmartLyrics(lyricsInput.value, dur);
      if (!parsed.some((item) => Number.isFinite(item.time))) {
        lyricsInput.setCustomValidity('В тексте не найдены временные метки. Добавьте .lrc или используйте ручную отбивку; для примерной раскладки есть отдельная кнопка.');
        lyricsInput.reportValidity();
        showTimingDiagnostics(['не найдены ни одной временной метки'], 'error');
        return;
      }
      if (diagnostics.outOfRange.length) {
        showTimingDiagnostics(diagnostics.issues, 'error');
        return;
      }
      if (lyricsInput.dataset.matchTitle) {
        track.title = lyricsInput.dataset.matchTitle;
        track.artist = lyricsInput.dataset.matchArtist || track.artist;
        trackTitleEl.textContent = track.title;
        trackArtistEl.textContent = track.artist || 'Local Audio';
        albumTrackTitleEl.textContent = track.title;
        albumTrackArtistEl.textContent = track.artist || 'Local Audio';
        delete lyricsInput.dataset.matchTitle;
        delete lyricsInput.dataset.matchArtist;
      }
      track.lyrics = parsed;
      await putTrack(track);
      lyricsInput.value = formatLRC(parsed);
      showTimingDiagnostics(diagnostics.issues, diagnostics.issues.length ? 'warning' : 'ok');
      activeLyricIndex = -2;
      renderLyrics(findLyricIndex(parsed, (audio.currentTime || 0) + (Number(track.offset) || 0)), parsed);
      // Keep the editor open after a successful apply so the user stays in
      // context and can immediately review or adjust the lyrics.
      editorModal.hidden = false;
    });

    autoTimingBtn.addEventListener('click', async () => {
      const track = currentTrack();
      if (!track) return;
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : track.duration;
      const timed = autoTiming(lyricsInput.value, dur);
      track.lyrics = timed;
      await putTrack(track);
      lyricsInput.value = formatLRC(timed);
      showTimingDiagnostics(['созданы примерные метки автоматически; проверьте их по аудио'], 'warning');
      activeLyricIndex = -2;
      renderLyrics(findLyricIndex(timed, (audio.currentTime || 0) + (Number(track.offset) || 0)), timed);
      editorModal.hidden = false;
    });

    goToTapBtn.addEventListener('click', () => {
      studioCursor = 0;
      switchStudioStep(2);
      if (audio.paused) {
        togglePlay(true);
      }
    });

    stampLineBtn.addEventListener('click', () => {
      if (!studioLines.length) return;
      const stamped = Math.round((audio.currentTime || 0) * 100) / 100;
      const previous = studioCursor > 0 ? studioLines[studioCursor - 1].time : null;
      const next = studioCursor + 1 < studioLines.length ? studioLines[studioCursor + 1].time : null;
      studioLines[studioCursor].time = Math.max(Number.isFinite(previous) ? previous : 0, Math.min(Number.isFinite(next) ? next : stamped, stamped));
      if (studioCursor < studioLines.length - 1) {
        studioCursor += 1;
      }
      syncInputFromStudioLines();
      renderStudioLines();
    });

    function shiftStudioTimes(delta) {
      if (!studioLines.length) return;
      studioLines.forEach((item) => {
        if (Number.isFinite(item.time)) {
          item.time = Math.max(0, Number((item.time + delta).toFixed(2)));
        }
      });
      syncInputFromStudioLines();
      renderStudioLines();
    }

    shiftMinusBtn.addEventListener('click', () => shiftStudioTimes(-0.2));
    shiftPlusBtn.addEventListener('click', () => shiftStudioTimes(0.2));

    saveStudioBtn.addEventListener('click', async () => {
      const track = currentTrack();
      if (!track) return;
      const timed = studioLines
        .map((item) => ({ time: Number.isFinite(item.time) ? item.time : null, text: item.text }))
        .sort((a, b) => (a.time ?? Infinity) - (b.time ?? Infinity));

      const untimedCount = timed.filter((item) => item.text && !Number.isFinite(item.time)).length;
      if (untimedCount) showTimingDiagnostics([`${untimedCount} строк остались без метки`], 'warning');
      else showTimingDiagnostics([], 'ok');

      track.lyrics = timed;
      await putTrack(track);
      lyricsInput.value = formatLRC(timed);
      activeLyricIndex = -2;
      renderLyrics(findLyricIndex(timed, (audio.currentTime || 0) + (Number(track.offset) || 0)), timed);
      editorModal.hidden = untimedCount > 0;
    });

    exportLrcBtn.addEventListener('click', () => {
      const track = currentTrack();
      const lyrics = track && track.lyrics && track.lyrics.length
        ? track.lyrics
        : parseLRC(lyricsInput.value);
      if (!lyrics.length) return;
      const lrcText = formatLRC(lyrics);
      const blob = new Blob([lrcText], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const selectedIndex = songCatalogSelectEl.value === '' ? -1 : Number(songCatalogSelectEl.value);
      const catalogEntry = SONG_CATALOG[selectedIndex];
      const matchesSelectedSong = track && catalogEntry && track.title === catalogEntry.title && track.artist === catalogEntry.artist;
      const repositoryFilename = matchesSelectedSong && catalogEntry.lrcFile
        ? catalogEntry.lrcFile.split('/').pop()
        : null;
      const safeName = (track ? track.title : 'lyrics').replace(/[\\/:*?"<>|]+/g, '_');
      a.href = url;
      a.download = repositoryFilename || `${safeName}.lrc`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  }

  async function init() {
    db = await openDB();
    tracks = await getAllTracks();
    await loadSongCatalog();
    bindEvents();
    renderPlaylist();
    renderLyrics(-1, []);
    if (tracks.length) {
      loadTrack(0, false);
    }
    requestAnimationFrame(tick);

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  init().catch((err) => {
    console.error('Init error:', err);
  });
})();
