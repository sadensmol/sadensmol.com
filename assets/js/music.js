(function () {
  var COPIED_MS = 2000;
  var player = document.getElementById("player");
  var audio = player.querySelector("audio");
  var sharedPage = null;

  function share(link, title) {
    var url = new URL(link.getAttribute("href"), window.location.href).href;

    if (navigator.share) {
      return navigator.share({ title: title, url: url }).catch(function (err) {
        if (err.name !== "AbortError") console.warn("cannot share the song:", err);
      });
    }

    return navigator.clipboard.writeText(url).then(function () {
      link.textContent = "Copied!";
      clearTimeout(link.copiedTimer);
      link.copiedTimer = setTimeout(function () {
        link.textContent = "Share";
      }, COPIED_MS);
    });
  }

  function isCurrent(link) {
    return link.getAttribute("href") === audio.getAttribute("src");
  }

  function playAudio() {
    audio.play().catch(function (err) {
      console.warn("cannot start the song:", err);
    });
  }

  function currentPage() {
    return `${window.location.pathname}${window.location.search}`;
  }

  function markPlayed() {
    history.replaceState(Object.assign({}, history.state, { played: true }), "");
  }

  function drawRows() {
    document.querySelectorAll(".track").forEach(function (row) {
      var toggle = row.querySelector(".track-toggle");
      if (!toggle) return;

      var link = row.querySelector(".track-play");
      var playing = isCurrent(link) && !audio.paused;
      row.classList.toggle("playing", playing);
      toggle.setAttribute("aria-label", `${playing ? "Pause" : "Play"} ${link.textContent}`);
    });
  }

  function sharedId() {
    return new URLSearchParams(window.location.search).get("play");
  }

  function holdsSong(section, id) {
    return Array.from(section.querySelectorAll(".track")).some(function (row) {
      return row.getAttribute("data-track-id") === id;
    });
  }

  function showAlbum() {
    var sections = Array.from(document.querySelectorAll("section.album"));
    if (sections.length === 0) return null;

    var hash = window.location.hash.slice(1);
    var id = sharedId();
    var shown =
      sections.find(function (section) {
        return section.getAttribute("id") === hash;
      }) ||
      sections.find(function (section) {
        return id !== null && holdsSong(section, id);
      }) ||
      sections.find(function (section) {
        return Array.from(section.querySelectorAll(".track-play")).some(isCurrent);
      }) ||
      sections[0];

    sections.forEach(function (section) {
      section.hidden = section !== shown;
    });
    document.querySelectorAll(".album-nav a").forEach(function (entry) {
      if (entry.getAttribute("href") === `#${shown.getAttribute("id")}`) entry.setAttribute("aria-current", "true");
      else entry.removeAttribute("aria-current");
    });
    return shown;
  }

  function bindToggle(row) {
    var toggle = row.querySelector(".track-toggle");
    if (!toggle) return;

    var link = row.querySelector(".track-play");
    toggle.addEventListener("click", function () {
      if (!isCurrent(link)) {
        link.click();
        return;
      }

      if (!audio.paused) {
        audio.pause();
        return;
      }

      playAudio();
    });
    toggle.hidden = false;
  }

  function start() {
    sharedPage = null;
    var rows = Array.from(document.querySelectorAll(".track"));

    rows.forEach(function (row) {
      bindToggle(row);

      var link = row.querySelector(".track-share");
      link.addEventListener("click", async function (event) {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

        event.preventDefault();
        try {
          await share(link, row.querySelector(".track-play").textContent);
        } catch (err) {
          // navigator.clipboard is undefined on a page without HTTPS.
          console.warn("cannot copy the link of the song:", err);
        }
      });
    });

    drawRows();
    var album = showAlbum();
    // The page scrolled to the album while the albums above it still showed; a saved scroll wins.
    var savedScroll = history.state && Number.isFinite(history.state.scroll);
    var byHash = album !== null && album.getAttribute("id") === window.location.hash.slice(1);
    if (byHash && !savedScroll) album.scrollIntoView();

    var id = sharedId();
    var shared = rows.find(function (row) {
      return id !== null && row.getAttribute("data-track-id") === id;
    });

    if (album !== null && !byHash && !shared && !savedScroll) {
      var currentRow = Array.from(album.querySelectorAll(".track")).find(function (row) {
        return isCurrent(row.querySelector(".track-play"));
      });
      if (currentRow) currentRow.scrollIntoView({ block: "nearest" });
    }
    if (!shared) return;

    sharedPage = currentPage();
    if (history.state && history.state.played) return;

    player.playTrack(shared.querySelector(".track-play"), { shared: true });
    markPlayed();
  }

  ["play", "pause", "ended", "emptied"].forEach(function (type) {
    audio.addEventListener(type, drawRows);
  });
  // A hash link of the page makes a history entry without a state.
  window.addEventListener("popstate", function () {
    if (currentPage() === sharedPage) markPlayed();
  });
  window.addEventListener("hashchange", showAlbum);
  window.addEventListener("page:load", start);
  start();
})();
