(function () {
  var KEY = "player";
  var OWN_HANDLER = "#player, .track-toggle, .track-play, .track-share, .track-download, .album-play, .album-stop, .album-shuffle, a[href]";
  var IGNORED_KEYS = [
    "Escape",
    "Tab",
    "Shift",
    "Control",
    "Alt",
    "AltGraph",
    "Meta",
    "CapsLock",
    "NumLock",
    "ScrollLock",
    "Fn",
    "FnLock",
  ];

  var player = document.getElementById("player");
  if (!player) return;

  var titleEl = player.querySelector(".player-title");
  var audio = player.querySelector("audio");
  var prevButton = player.querySelector(".player-prev");
  var nextButton = player.querySelector(".player-next");
  var autoplayPrompt = player.querySelector(".player-autoplay-prompt");
  var autoplayTitle = player.querySelector(".player-autoplay-title");
  var autoplayButton = player.querySelector(".player-autoplay");
  var sharedStart = null;
  var bound = new WeakSet();
  var tracks = [];
  var albums = [];
  // Kept when the visitor leaves the album's page, so the next song still starts.
  var queue = null;
  var round = [];
  // The songs of the queue that played before the current one, the newest last.
  var played = [];
  var shuffled = new Set();

  function readState() {
    try {
      var state = JSON.parse(sessionStorage.getItem(KEY));
      var valid =
        state &&
        typeof state.src === "string" &&
        typeof state.title === "string" &&
        Number.isFinite(state.time) &&
        state.time >= 0 &&
        typeof state.playing === "boolean";
      return valid ? state : null;
    } catch (err) {
      console.warn("cannot read the player state:", err);
      return null;
    }
  }

  function holds(album, src) {
    return album.songs.some(function (song) {
      return song.src === src;
    });
  }

  function drawAlbums(src) {
    albums.forEach(function (album) {
      if (!album.element) return;

      album.element.querySelector(".album-stop").disabled = !holds(album, src);
      album.element.querySelector(".album-shuffle").setAttribute("aria-pressed", String(shuffled.has(album.id)));
    });
  }

  function canSkip() {
    return audio.hasAttribute("src") && queue !== null && queue.songs.length > 0;
  }

  function markCurrent(src) {
    tracks.forEach(function (link) {
      link.ariaCurrent = link.getAttribute("href") === src ? "true" : null;
    });
    drawAlbums(src);
    [prevButton, nextButton].forEach(function (button) {
      if (button) button.disabled = !canSkip();
    });
  }

  function isQueue(album) {
    return (
      queue !== null &&
      queue.id === album.id &&
      queue.songs.map(srcOf).join("\n") === album.songs.map(srcOf).join("\n")
    );
  }

  function followSong(src) {
    var album =
      albums.find(function (each) {
        return holds(each, src);
      }) || albums[0];
    if (!album || isQueue(album)) return;

    queue = album;
    round = [src];
    played = [];
  }

  function clearSharedStart() {
    if (sharedStart && sharedStart.controller) sharedStart.controller.abort();
    sharedStart = null;
    if (autoplayPrompt) autoplayPrompt.hidden = true;
    if (autoplayTitle) autoplayTitle.textContent = "";
  }

  function retrySharedStart() {
    if (!sharedStart || !sharedStart.controller || sharedStart.retrying || !audio.paused) return;

    sharedStart.retrying = true;
    startAudio(sharedStart);
  }

  function waitForGesture(attempt) {
    attempt.controller = new AbortController();
    var signal = attempt.controller.signal;
    if (autoplayTitle) autoplayTitle.textContent = titleEl.textContent;
    if (autoplayButton) autoplayButton.setAttribute("aria-label", `Play ${titleEl.textContent}`);
    if (autoplayPrompt) autoplayPrompt.hidden = false;

    function retryOnGesture(event) {
      if (event.type === "keydown" && IGNORED_KEYS.includes(event.key)) return;
      if (event.target.closest && event.target.closest(OWN_HANDLER)) return;

      retrySharedStart();
    }

    ["click", "keydown", "touchend"].forEach(function (type) {
      document.addEventListener(type, retryOnGesture, { capture: true, passive: true, signal: signal });
    });
    ["play", "playing"].forEach(function (type) {
      audio.addEventListener(type, function () {
        if (!audio.paused) clearSharedStart();
      }, { signal: signal });
    });
  }

  function startAudio(attempt) {
    audio.play().then(function () {
      if (attempt && attempt === sharedStart) clearSharedStart();
    }, function (err) {
      console.warn("cannot start the song:", err);
      if (!attempt || attempt !== sharedStart) return;

      if (!err || err.name !== "NotAllowedError" || !audio.paused) {
        clearSharedStart();
        return;
      }

      attempt.retrying = false;
      if (!attempt.controller) waitForGesture(attempt);
    });
  }

  function load(state, shared) {
    clearSharedStart();
    titleEl.textContent = state.title;
    audio.src = state.src;
    audio.currentTime = state.time;
    player.hidden = false;
    followSong(state.src);
    markCurrent(state.src);
    if (!state.playing) return;

    if (shared) sharedStart = { controller: null, retrying: false };
    startAudio(sharedStart);
  }

  function stop() {
    clearSharedStart();
    audio.pause();
    audio.removeAttribute("src");
    // Removing src alone keeps the old song loaded in the controls.
    audio.load();
    player.hidden = true;
    markCurrent(null);
  }

  function close() {
    stop();
    try {
      sessionStorage.removeItem(KEY);
    } catch (err) {
      console.warn("cannot remove the player state:", err);
    }
  }

  function play(song, shared) {
    load({ src: song.src, title: song.title, time: 0, playing: true }, shared);
  }

  function songOf(link) {
    return { src: link.getAttribute("href"), title: link.textContent };
  }

  function srcOf(song) {
    return song.src;
  }

  function randomOf(songs) {
    return songs[Math.floor(Math.random() * songs.length)];
  }

  function albumOf(section) {
    return {
      id: section.getAttribute("data-album-id"),
      element: section,
      songs: Array.from(section.querySelectorAll(".track-play")).map(songOf),
    };
  }

  function collectAlbums() {
    var sections = Array.from(document.querySelectorAll("section.album"));
    if (sections.length > 0) return sections.map(albumOf);
    // A page with songs outside of albums plays them as one album.
    return tracks.length > 0 ? [{ id: null, element: null, songs: tracks.map(songOf) }] : [];
  }

  function playIn(album, song, shared) {
    queue = album;
    round = [song.src];
    played = [];
    play(song, shared);
  }

  function playAlbum(section) {
    var album = albumOf(section);
    if (album.songs.length === 0) return;

    playIn(album, shuffled.has(album.id) ? randomOf(album.songs) : album.songs[0]);
  }

  function toggleShuffle(section) {
    var id = section.getAttribute("data-album-id");
    if (shuffled.has(id)) shuffled.delete(id);
    else shuffled.add(id);
    if (queue !== null && queue.id === id) round = [audio.getAttribute("src")];
    drawAlbums(audio.getAttribute("src"));
  }

  function nextSong() {
    var songs = queue.songs;
    var src = audio.getAttribute("src");
    if (!shuffled.has(queue.id)) {
      var current = songs.findIndex(function (song) {
        return song.src === src;
      });
      return songs[(current + 1) % songs.length];
    }

    var left = songs.filter(function (song) {
      return !round.includes(song.src);
    });
    if (left.length === 0) {
      round = [];
      left =
        songs.length > 1
          ? songs.filter(function (song) {
              return song.src !== src;
            })
          : songs;
    }
    var next = randomOf(left);
    round.push(next.src);
    return next;
  }

  function playNext() {
    if (!canSkip()) return;

    var next = nextSong();
    played.push(audio.getAttribute("src"));
    play(next);
  }

  function playPrevious() {
    if (!canSkip()) return;

    var src = played.pop();
    var songs = queue.songs;
    var previous = songs.find(function (song) {
      return song.src === src;
    });
    if (!previous) {
      var current = songs.findIndex(function (song) {
        return song.src === audio.getAttribute("src");
      });
      previous = songs[(current - 1 + songs.length) % songs.length];
    }
    play(previous);
  }

  function bindSkip(button, action) {
    if (!button) return;

    button.addEventListener("click", action);
    button.hidden = false;
  }

  function bindAlbum(section) {
    var buttons = {
      play: section.querySelector(".album-play"),
      stop: section.querySelector(".album-stop"),
      shuffle: section.querySelector(".album-shuffle"),
    };
    if (!buttons.play || !buttons.stop || !buttons.shuffle || bound.has(section)) return;

    bound.add(section);
    buttons.play.addEventListener("click", function () {
      playAlbum(section);
    });
    buttons.stop.addEventListener("click", close);
    buttons.shuffle.addEventListener("click", function () {
      toggleShuffle(section);
    });
    Object.values(buttons).forEach(function (button) {
      button.hidden = false;
    });
  }

  function restore() {
    var state = readState();
    if (!state) {
      stop();
      return;
    }

    if (sharedStart && audio.paused && !state.playing &&
        state.src === audio.getAttribute("src") && state.title === titleEl.textContent) {
      if (audio.currentTime !== state.time) audio.currentTime = state.time;
      return;
    }

    load(state);
  }

  function playTrack(link, { shared = false } = {}) {
    var song = songOf(link);
    var album = albums.find(function (each) {
      return holds(each, song.src);
    });
    if (album) playIn(album, song, shared);
    else play(song, shared);
  }

  function collectTracks() {
    tracks = Array.from(document.querySelectorAll(".track-play"));
    albums = collectAlbums();
    albums.forEach(function (album) {
      if (album.element) bindAlbum(album.element);
    });

    tracks.forEach(function (link) {
      if (bound.has(link)) return;

      bound.add(link);
      link.addEventListener("click", function (event) {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

        event.preventDefault();
        playTrack(link);
      });
    });
  }

  audio.onended = playNext;

  player.playTrack = playTrack;
  if (autoplayButton) autoplayButton.addEventListener("click", retrySharedStart);
  player.querySelector(".player-close").addEventListener("click", close);
  bindSkip(prevButton, playPrevious);
  bindSkip(nextButton, playNext);
  if (navigator.mediaSession) {
    navigator.mediaSession.setActionHandler("nexttrack", playNext);
    navigator.mediaSession.setActionHandler("previoustrack", playPrevious);
  }

  window.addEventListener("pagehide", function () {
    if (!audio.hasAttribute("src")) return;

    try {
      sessionStorage.setItem(
        KEY,
        JSON.stringify({
          src: audio.getAttribute("src"),
          title: titleEl.textContent,
          time: audio.currentTime,
          playing: !audio.paused,
        })
      );
    } catch (err) {
      console.warn("cannot save the player state:", err);
    }
    audio.pause();
  });

  window.addEventListener("pageshow", function (event) {
    if (event.persisted) restore();
  });

  window.addEventListener("page:load", function () {
    collectTracks();
    if (audio.hasAttribute("src")) followSong(audio.getAttribute("src"));
    markCurrent(audio.getAttribute("src"));
  });

  collectTracks();
  restore();
})();
