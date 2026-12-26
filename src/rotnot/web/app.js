/* RotNot Part 2 Frontend: Research Paper Directory -> Vertical Scrollable Reels Player */

const ICONS = {
  soundOn: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  soundOff: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>`,
  check: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  checkSm: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  help: `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  play: `<svg class="icon icon-lg" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
  arrowUp: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>`,
  arrowDown: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`,
  arrowRight: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`,
  external: `<svg class="icon icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>`,
};

const state = {
  papers: [],
  activePaperId: null,
  activeReels: [],
  activeIndex: 0,
  includePrereqs: true,
  sourceMode: "youtube", // "youtube" | "local"
  muted: false,
  pendingNoteReelId: null,
  observer: null,
};

const els = {
  directoryView: document.getElementById("directory-view"),
  playerView: document.getElementById("player-view"),
  papersGrid: document.getElementById("papers-grid"),
  globalStats: document.getElementById("global-stats"),
  playlistLinkBtn: document.getElementById("playlist-link-btn"),
  backBtn: document.getElementById("back-btn"),
  playerPaperTitle: document.getElementById("player-paper-title"),
  playerPaperSub: document.getElementById("player-paper-sub"),
  srcYoutubeBtn: document.getElementById("src-youtube-btn"),
  srcLocalBtn: document.getElementById("src-local-btn"),
  prereqToggle: document.getElementById("prereq-toggle"),
  muteBtn: document.getElementById("mute-btn"),
  reelsFeed: document.getElementById("reels-feed"),
  stepperRail: document.getElementById("stepper-rail"),
  graphModal: document.getElementById("graph-modal"),
  graphList: document.getElementById("graph-list"),
  openGraphBtn: document.getElementById("open-graph-btn"),
  closeGraphBtn: document.getElementById("close-graph-btn"),
  graphModalBackdrop: document.getElementById("graph-modal-backdrop"),
  noteModal: document.getElementById("note-modal"),
  noteInput: document.getElementById("note-input"),
  closeNoteBtn: document.getElementById("close-note-btn"),
  cancelNoteBtn: document.getElementById("cancel-note-btn"),
  submitNoteBtn: document.getElementById("submit-note-btn"),
  noteModalBackdrop: document.getElementById("note-modal-backdrop"),
  toast: document.getElementById("toast"),
};

let toastTimer = null;
function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2400);
}

function tierLabel(tier) {
  return { L1: "L1 • Intuition", L2: "L2 • Mechanics", L3: "L3 • Research" }[tier] || tier;
}

function sourceLinkLabel(paper) {
  try {
    const host = new URL(paper.url).hostname.replace(/^www\./, "");
    const noun = paper.type === "paper" ? "Read paper" : "Read source";
    return `${noun} · ${host}`;
  } catch {
    return "Open source";
  }
}

function escapeHtml(str) {
  return String(str || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function apiJson(url, opts = {}) {
  const res = await fetch(url, opts);
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`HTTP ${res.status}: ${txt}`);
  }
  return res.json();
}

/* ---------- View 1: Research Paper Directory ---------- */
async function loadDirectory() {
  const [papersData, graphData] = await Promise.all([
    apiJson("/papers"),
    apiJson("/graph"),
  ]);
  state.papers = papersData.papers || [];
  const playlist = papersData.playlist || {};
  if (playlist.youtube_playlist_url) {
    els.playlistLinkBtn.href = playlist.youtube_playlist_url;
    els.playlistLinkBtn.innerHTML = `<span>${escapeHtml(playlist.youtube_playlist_name || "YouTube Playlist")}</span>${ICONS.external}`;
    els.playlistLinkBtn.classList.remove("hidden");
  }

  const nodes = graphData.nodes || [];
  const understoodNodes = nodes.filter(
    (n) => n.status === "understood" || n.status === "mastered"
  ).length;
  els.globalStats.textContent = `${understoodNodes} / ${nodes.length} Concepts Understood`;

  if (state.papers.length === 0) {
    els.papersGrid.innerHTML = `<p style="color: var(--muted)">No ingested papers yet. Run <code>uv run rotnot fetch &lt;arxiv-id&gt;</code>.</p>`;
    return;
  }

  els.papersGrid.innerHTML = state.papers
    .map((paper) => {
      const pct =
        paper.concept_count > 0
          ? Math.round((paper.understood_count / paper.concept_count) * 100)
          : 0;
      const authorsShort =
        paper.authors.length > 3
          ? `${paper.authors.slice(0, 3).join(", ")} et al.`
          : paper.authors.join(", ");

      const pillsHtml = paper.concepts
        .map((c, idx) => {
          const arrow = idx < paper.concepts.length - 1 ? `<span class="ramp-arrow">→</span>` : "";
          return `<span class="ramp-pill ${escapeHtml(c.status)}">${escapeHtml(c.title)}</span>${arrow}`;
        })
        .join("");

      return `
        <article class="paper-card" data-paper-id="${escapeHtml(paper.id)}">
          <div class="paper-card-top">
            <span class="paper-badge">${escapeHtml(paper.citation_short)}</span>
            <a class="paper-link" href="${escapeHtml(paper.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" style="display:inline-flex;align-items:center;gap:4px;">
              <span>${escapeHtml(sourceLinkLabel(paper))}</span>${ICONS.external}
            </a>
          </div>
          <h3 class="paper-title">${escapeHtml(paper.title)}</h3>
          <div class="paper-authors">${escapeHtml(authorsShort)}</div>
          <p class="paper-abstract">${escapeHtml(paper.abstract)}</p>
          <div class="ramp-pills">${pillsHtml}</div>
          <div class="progress-row">
            <div class="progress-track">
              <div class="progress-fill" style="width: ${pct}%"></div>
            </div>
            <span class="progress-label">${paper.understood_count}/${paper.concept_count} understood</span>
          </div>
          <div class="paper-card-footer">
            <span style="font-size: 13px; color: var(--muted)">${paper.reel_count} sequential reels</span>
            <span class="btn btn-primary btn-sm"><span>Watch Reels</span>${ICONS.arrowRight}</span>
          </div>
        </article>
      `;
    })
    .join("");

  els.papersGrid.querySelectorAll(".paper-card").forEach((card) => {
    card.addEventListener("click", () => {
      const pid = card.getAttribute("data-paper-id");
      if (pid) openPaper(pid);
    });
  });
}

/* ---------- View 2: Vertical Scrollable Reels Player ---------- */
function sendYtCommand(iframe, func) {
  if (!iframe || !iframe.contentWindow) return;
  iframe.contentWindow.postMessage(
    JSON.stringify({ event: "command", func, args: [] }),
    "*"
  );
}

function pauseAllVideos() {
  els.reelsFeed.querySelectorAll("video").forEach((v) => v.pause());
  els.reelsFeed.querySelectorAll("iframe.reel-iframe").forEach((f) => {
    sendYtCommand(f, "pauseVideo");
  });
}

function updateMuteButton() {
  els.muteBtn.innerHTML = state.muted
    ? `${ICONS.soundOff}<span>Muted</span>`
    : `${ICONS.soundOn}<span>Sound On</span>`;
  els.reelsFeed.querySelectorAll("video").forEach((v) => {
    v.muted = state.muted;
  });
  els.reelsFeed.querySelectorAll("iframe.reel-iframe").forEach((f) => {
    sendYtCommand(f, state.muted ? "mute" : "unMute");
  });
}

function renderStepper() {
  const header = `<div class="stepper-title">Paper Learning Arc</div>`;
  const rows = state.activeReels
    .map((r, idx) => {
      const isActive = idx === state.activeIndex;
      const dotSymbol =
        r.status === "understood" || r.status === "mastered"
          ? ICONS.checkSm
          : r.status === "need_more"
          ? "!"
          : String(idx + 1);
      return `
        <button class="stepper-item ${isActive ? "active" : ""}" data-step-idx="${idx}" type="button">
          <span class="step-dot ${escapeHtml(r.status)}">${dotSymbol}</span>
          <div class="step-info">
            <div class="step-name">${escapeHtml(r.concept_title)}</div>
            <div class="step-tier">${escapeHtml(tierLabel(r.tier))}</div>
          </div>
        </button>
      `;
    })
    .join("");
  els.stepperRail.innerHTML = header + rows;
  els.stepperRail.querySelectorAll(".stepper-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-step-idx"));
      scrollToReel(idx);
    });
  });
}

function scrollToReel(idx) {
  const clamped = Math.max(0, Math.min(state.activeReels.length - 1, idx));
  const slide = els.reelsFeed.querySelector(`.reel-slide[data-index="${clamped}"]`);
  if (slide) {
    slide.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function activateReel(idx) {
  state.activeIndex = idx;
  renderStepper();

  const slides = els.reelsFeed.querySelectorAll(".reel-slide");
  slides.forEach((slide, i) => {
    const video = slide.querySelector("video");
    const iframe = slide.querySelector("iframe.reel-iframe");
    const badge = slide.querySelector(".video-pause-badge");

    if (iframe) {
      const baseSrc = iframe.getAttribute("data-embed-src");
      if (i === idx) {
        if (!iframe.src) {
          iframe.src = `${baseSrc}&autoplay=1&mute=${state.muted ? 1 : 0}`;
        } else {
          sendYtCommand(iframe, state.muted ? "mute" : "unMute");
          sendYtCommand(iframe, "playVideo");
        }
      } else if (iframe.src) {
        sendYtCommand(iframe, "pauseVideo");
      }
      return;
    }

    if (!video) return;
    if (i === idx) {
      video.muted = state.muted;
      video.play().then(
        () => badge?.classList.remove("visible"),
        () => {
          video.muted = true;
          state.muted = true;
          updateMuteButton();
          video.play().catch(() => {});
        }
      );
    } else {
      video.pause();
      video.currentTime = 0;
    }
  });
}

async function submitFeedback(reelId, action, note = null) {
  const payload = { reel_id: reelId, action, watch_pct: 1.0, replays: 0 };
  if (note) payload.note = note;
  const res = await apiJson("/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const newStatus = res.concept_mastery.status;
  const target = state.activeReels.find((r) => r.reel_id === reelId);
  if (target) {
    target.status = newStatus;
    // Update button states on that slide
    const slide = els.reelsFeed.querySelector(`.reel-slide[data-reel-id="${reelId}"]`);
    if (slide) {
      const uBtn = slide.querySelector('[data-action="understood"]');
      const nBtn = slide.querySelector('[data-action="need_more"]');
      uBtn.classList.toggle("active", newStatus === "understood" || newStatus === "mastered");
      nBtn.classList.toggle("active", newStatus === "need_more");
    }
  }
  renderStepper();
  showToast(
    action === "understood"
      ? "Marked Understood — progress saved!"
      : "Flagged as Need More — logged for v2 improvement"
  );
}

async function openPaper(sourceId, pushHash = true) {
  state.activePaperId = sourceId;
  if (pushHash) {
    window.location.hash = `#/paper/${encodeURIComponent(sourceId)}`;
  }

  els.directoryView.classList.add("hidden");
  els.playerView.classList.remove("hidden");
  els.reelsFeed.innerHTML = `<div class="reel-slide"><p style="color: var(--muted)">Loading reels...</p></div>`;

  const data = await apiJson(
    `/papers/${encodeURIComponent(sourceId)}/reels?quality=hd&include_prerequisites=${state.includePrereqs}`
  );
  state.activeReels = data.reels || [];
  state.activeIndex = 0;

  els.playerPaperTitle.textContent = data.paper.title;
  els.playerPaperSub.textContent = `${data.paper.citation_short} • ${state.activeReels.length} reels`;

  if (state.activeReels.length === 0) {
    els.reelsFeed.innerHTML = `<div class="reel-slide"><p style="color: var(--muted)">No reels authored for this paper yet.</p></div>`;
    renderStepper();
    return;
  }

  els.reelsFeed.innerHTML = state.activeReels
    .map((r, idx) => {
      const isUnderstood = r.status === "understood" || r.status === "mastered";
      const isNeedMore = r.status === "need_more";
      const creditsHtml = r.credits
        .map(
          (c) =>
            `<a class="credit-link" href="${escapeHtml(c.url)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:5px;"><span>${escapeHtml(c.display_text)}</span>${ICONS.external}</a>`
        )
        .join("");

      const useYoutube = state.sourceMode === "youtube" && Boolean(r.youtube_id);
      const ytEmbedBase = useYoutube
        ? `https://www.youtube.com/embed/${encodeURIComponent(r.youtube_id)}?enablejsapi=1&rel=0&modestbranding=1&playsinline=1&cc_load_policy=0&iv_load_policy=3&loop=1&playlist=${encodeURIComponent(r.youtube_id)}`
        : "";

      const mediaHtml = useYoutube
        ? `<iframe
              class="reel-iframe"
              data-embed-src="${ytEmbedBase}"
              title="${escapeHtml(r.concept_title)}"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowfullscreen
            ></iframe>`
        : `<video
              class="reel-video"
              src="${escapeHtml(r.media_url)}"
              playsinline
              loop
              preload="metadata"
            ></video>
            <div class="video-pause-badge">
              <div class="video-pause-circle">${ICONS.play}</div>
            </div>
            <div class="video-scrubber">
              <div class="video-scrubber-fill"></div>
            </div>`;

      const ytWatchLink = r.youtube_url
        ? `<a class="credit-link" href="${escapeHtml(r.youtube_url)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:5px;"><span>Open on YouTube</span>${ICONS.external}</a>`
        : "";

      return `
        <section class="reel-slide" data-index="${idx}" data-reel-id="${escapeHtml(r.reel_id)}">
          <div class="reel-video-frame">
            ${mediaHtml}
          </div>

          <div class="reel-side-panel">
            <div class="reel-part-row">
              <span class="part-counter">Part ${r.index} / ${r.total}</span>
              <span class="tier-badge">${escapeHtml(tierLabel(r.tier))}</span>
            </div>
            <h2 class="reel-title">${escapeHtml(r.concept_title)}</h2>
            <p class="reel-desc">${escapeHtml(r.one_liner)}</p>

            <div class="feedback-actions">
              <button
                class="btn btn-green ${isUnderstood ? "active" : ""}"
                data-action="understood"
                data-reel-id="${escapeHtml(r.reel_id)}"
                type="button"
              >
                ${ICONS.check}<span>Understood</span>
              </button>
              <button
                class="btn btn-amber ${isNeedMore ? "active" : ""}"
                data-action="need_more"
                data-reel-id="${escapeHtml(r.reel_id)}"
                type="button"
              >
                ${ICONS.help}<span>Need More</span>
              </button>
            </div>

            <div class="credit-box">
              <span class="credit-label">Paper Credit</span>
              ${creditsHtml}
              ${ytWatchLink}
            </div>

            <div class="mobile-credit-row">
              <a class="credit-link" href="${escapeHtml(data.paper.url)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:4px;">
                <span>${escapeHtml(data.paper.citation_short)}</span>${ICONS.external}
              </a>
              ${r.youtube_url ? `<a class="credit-link" href="${escapeHtml(r.youtube_url)}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0;"><span>YouTube</span>${ICONS.external}</a>` : ""}
            </div>
          </div>

          <div class="reel-rail-nav" aria-label="Reel navigation">
            <button
              class="icon-nav-btn"
              data-nav="prev"
              type="button"
              aria-label="Previous reel"
              title="Previous"
              ${idx === 0 ? "disabled" : ""}
            >
              ${ICONS.arrowUp}
            </button>
            <button
              class="icon-nav-btn"
              data-nav="next"
              type="button"
              aria-label="Next reel"
              title="Next"
              ${idx === r.total - 1 ? "disabled" : ""}
            >
              ${ICONS.arrowDown}
            </button>
          </div>
        </section>
      `;
    })
    .join("");

  // Wire video click-to-toggle & progress scrubber
  els.reelsFeed.querySelectorAll(".reel-slide").forEach((slide) => {
    const frame = slide.querySelector(".reel-video-frame");
    const video = slide.querySelector("video");
    const badge = slide.querySelector(".video-pause-badge");
    const fill = slide.querySelector(".video-scrubber-fill");

    if (video) {
      frame.addEventListener("click", () => {
        if (video.paused) {
          video.play();
          badge.classList.remove("visible");
        } else {
          video.pause();
          badge.classList.add("visible");
        }
      });

      video.addEventListener("timeupdate", () => {
        if (video.duration > 0) {
          fill.style.width = `${(video.currentTime / video.duration) * 100}%`;
        }
      });
    }

    slide.querySelector('[data-action="understood"]').addEventListener("click", (e) => {
      const rid = e.currentTarget.getAttribute("data-reel-id");
      submitFeedback(rid, "understood").catch((err) => showToast(err.message));
    });

    slide.querySelector('[data-action="need_more"]').addEventListener("click", (e) => {
      state.pendingNoteReelId = e.currentTarget.getAttribute("data-reel-id");
      els.noteInput.value = "";
      els.noteModal.classList.remove("hidden");
      els.noteInput.focus();
    });

    slide.querySelector('[data-nav="prev"]').addEventListener("click", () => {
      scrollToReel(state.activeIndex - 1);
    });
    slide.querySelector('[data-nav="next"]').addEventListener("click", () => {
      scrollToReel(state.activeIndex + 1);
    });
  });

  // IntersectionObserver to auto-play active reel on scroll
  if (state.observer) state.observer.disconnect();
  state.observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
          const idx = Number(entry.target.getAttribute("data-index"));
          activateReel(idx);
        }
      }
    },
    { root: els.reelsFeed, threshold: 0.6 }
  );
  els.reelsFeed.querySelectorAll(".reel-slide").forEach((s) => state.observer.observe(s));

  renderStepper();
  activateReel(0);
  els.reelsFeed.focus();
}

function showDirectory(pushHash = true) {
  pauseAllVideos();
  if (state.observer) state.observer.disconnect();
  state.activePaperId = null;
  if (pushHash) {
    window.location.hash = "#/";
  }
  els.playerView.classList.add("hidden");
  els.directoryView.classList.remove("hidden");
  loadDirectory().catch((err) => showToast(err.message));
}

/* ---------- Knowledge Graph Modal ---------- */
async function openGraphModal() {
  els.graphModal.classList.remove("hidden");
  els.graphList.innerHTML = `<p style="color: var(--muted)">Loading graph...</p>`;
  const g = await apiJson("/graph");
  const prereqMap = {};
  for (const e of g.edges || []) {
    (prereqMap[e.to] ||= []).push(e.from);
  }
  els.graphList.innerHTML = (g.nodes || [])
    .map((n) => {
      const reqs = (prereqMap[n.id] || []).join(", ") || "Foundation (no prerequisites)";
      const tiers = Object.keys(n.tiers || {}).join(", ") || "No reels";
      return `
        <div class="graph-node-row">
          <div>
            <div class="graph-node-title">${escapeHtml(n.title)}</div>
            <div class="graph-node-sub">Prereqs: ${escapeHtml(reqs)} • Tiers: ${escapeHtml(tiers)}</div>
          </div>
          <span class="ramp-pill ${escapeHtml(n.status)}">${escapeHtml(n.status)}</span>
        </div>
      `;
    })
    .join("");
}

/* ---------- Event Listeners & Routing ---------- */
els.backBtn.addEventListener("click", () => showDirectory(true));
els.muteBtn.addEventListener("click", () => {
  state.muted = !state.muted;
  updateMuteButton();
});
els.prereqToggle.addEventListener("change", () => {
  state.includePrereqs = els.prereqToggle.checked;
  if (state.activePaperId) {
    openPaper(state.activePaperId, false);
  }
});

function setSourceMode(mode) {
  state.sourceMode = mode;
  els.srcYoutubeBtn.classList.toggle("active", mode === "youtube");
  els.srcLocalBtn.classList.toggle("active", mode === "local");
  if (state.activePaperId) {
    openPaper(state.activePaperId, false);
  }
}
els.srcYoutubeBtn.addEventListener("click", () => setSourceMode("youtube"));
els.srcLocalBtn.addEventListener("click", () => setSourceMode("local"));

els.openGraphBtn.addEventListener("click", () => openGraphModal());
els.closeGraphBtn.addEventListener("click", () => els.graphModal.classList.add("hidden"));
els.graphModalBackdrop.addEventListener("click", () => els.graphModal.classList.add("hidden"));

function closeNoteModal() {
  els.noteModal.classList.add("hidden");
  state.pendingNoteReelId = null;
}
els.closeNoteBtn.addEventListener("click", closeNoteModal);
els.cancelNoteBtn.addEventListener("click", closeNoteModal);
els.noteModalBackdrop.addEventListener("click", closeNoteModal);
els.submitNoteBtn.addEventListener("click", () => {
  const rid = state.pendingNoteReelId;
  const note = els.noteInput.value.trim() || null;
  closeNoteModal();
  if (rid) {
    submitFeedback(rid, "need_more", note).catch((err) => showToast(err.message));
  }
});

// Keyboard shortcuts inside player view
window.addEventListener("keydown", (e) => {
  if (!els.noteModal.classList.contains("hidden")) return;
  if (els.playerView.classList.contains("hidden")) return;

  if (e.key === "ArrowDown" || e.key === "j") {
    e.preventDefault();
    scrollToReel(state.activeIndex + 1);
  } else if (e.key === "ArrowUp" || e.key === "k") {
    e.preventDefault();
    scrollToReel(state.activeIndex - 1);
  } else if (e.key === " ") {
    e.preventDefault();
    const slide = els.reelsFeed.querySelector(`.reel-slide[data-index="${state.activeIndex}"]`);
    const frame = slide?.querySelector(".reel-video-frame");
    frame?.click();
  } else if (e.key === "m" || e.key === "M") {
    state.muted = !state.muted;
    updateMuteButton();
  } else if (e.key === "u" || e.key === "U") {
    const r = state.activeReels[state.activeIndex];
    if (r) submitFeedback(r.reel_id, "understood").catch((err) => showToast(err.message));
  } else if (e.key === "Escape") {
    showDirectory(true);
  }
});

function handleRoute() {
  const hash = window.location.hash || "#/";
  const match = hash.match(/^#\/paper\/(.+)$/);
  if (match) {
    openPaper(decodeURIComponent(match[1]), false);
  } else {
    showDirectory(false);
  }
}

window.addEventListener("hashchange", handleRoute);
handleRoute();
