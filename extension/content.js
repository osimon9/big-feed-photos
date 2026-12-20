"use strict";

(() => {
  // Anything smaller is an avatar, emoji, etc.
  const MIN_PHOTO_SIZE = 200;
  // Delay that tells a double click (= like) apart from a single click.
  const DOUBLE_CLICK_MS = 280;
  const SLIDE_TIMEOUT_MS = 2000;

  let clickTimer = null;
  let view = null; // { dialog, photo, prev, next, article, slide, centerX, busy }

  const centerX = (el) => {
    const r = el.getBoundingClientRect();
    return r.left + r.width / 2;
  };

  const isLarge = (el) => {
    const r = el.getBoundingClientRect();
    return r.width >= MIN_PHOTO_SIZE && r.height >= MIN_PHOTO_SIZE;
  };

  /** Largest variant Instagram offers in the srcset. */
  function largestUrl(img) {
    let best = { url: img.currentSrc || img.src, width: 0 };
    for (const m of (img.srcset || "").matchAll(/(\S+)\s+(\d+)w/g)) {
      const width = Number(m[2]);
      if (width > best.width) best = { url: m[1], width };
    }
    return best.url;
  }

  /** The feed photo under the pointer, or null. */
  function photoAt(event) {
    // Feed only; Instagram already shows photos large on profiles and post pages.
    if (location.pathname !== "/") return null;
    const article = event.target.closest?.("article");
    if (!article || article.closest('[role="dialog"]')) return null;

    // Leave arrows, mute/tag buttons and links (except to the post itself) alone.
    if (event.target.closest("button")) return null;
    const link = event.target.closest("a");
    if (link && !/\/p\//.test(link.pathname)) return null;

    // The <img> is usually covered by a transparent element, so check every layer.
    const stack = document
      .elementsFromPoint(event.clientX, event.clientY)
      .filter((el) => article.contains(el));
    if (stack.some((el) => el.tagName === "VIDEO")) return null;
    const img = stack.find((el) => el.tagName === "IMG" && isLarge(el));
    return img ? { img, article } : null;
  }

  /** The photo or video currently visible in the carousel. */
  function currentSlide() {
    const visible = [...view.article.querySelectorAll("img, video")].filter(
      (el) => isLarge(el) && Math.abs(centerX(el) - view.centerX) < 3
    );
    return visible.find((el) => el.tagName === "VIDEO") || visible[0] || null;
  }

  /**
   * Instagram's own carousel arrow, found by position rather than by label so
   * that it works in every language.
   */
  function nativeArrow(direction) {
    const area = view.slide.getBoundingClientRect();
    return [...view.article.querySelectorAll("button")].find((button) => {
      const r = button.getBoundingClientRect();
      if (!r.width) return false;
      const x = (r.left + r.width / 2 - area.left) / area.width;
      const y = (r.top + r.height / 2 - area.top) / area.height;
      const atEdge = direction > 0 ? x > 0.8 && x <= 1 : x >= 0 && x < 0.2;
      return atEdge && Math.abs(y - 0.5) < 0.15;
    });
  }

  function updateArrows() {
    view.prev.hidden = !nativeArrow(-1);
    view.next.hidden = !nativeArrow(1);
  }

  async function waitForNewSlide(current, old) {
    const end = performance.now() + SLIDE_TIMEOUT_MS;
    while (view === current && performance.now() < end) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      if (view !== current) return null;
      const slide = currentSlide();
      if (slide && slide !== old) return slide;
    }
    return null;
  }

  /** Advances the carousel in the feed and shows the new photo, skipping videos. */
  async function go(direction) {
    const current = view;
    if (!current || current.busy) return;
    current.busy = true;
    try {
      let arrow;
      while ((arrow = nativeArrow(direction))) {
        arrow.click();
        const slide = await waitForNewSlide(current, current.slide);
        if (!slide) break;
        current.slide = slide;
        if (slide.tagName === "IMG") {
          show(slide);
          break;
        }
      }
      if (view === current) updateArrows();
    } finally {
      current.busy = false;
    }
  }

  function show(img) {
    const { photo } = view;
    const fallback = img.currentSrc || img.src;
    photo.onerror = () => {
      photo.onerror = null;
      photo.src = fallback;
    };
    photo.alt = img.alt;
    photo.src = largestUrl(img);
  }

  function makeButton(className, label, text) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.setAttribute("aria-label", label);
    button.textContent = text;
    return button;
  }

  function open(img, article) {
    const dialog = document.createElement("dialog");
    dialog.id = "bfp-dialog";
    const photo = document.createElement("img");
    photo.className = "bfp-photo";
    const prev = makeButton("bfp-prev", browser.i18n.getMessage("previous"), "‹");
    const next = makeButton("bfp-next", browser.i18n.getMessage("next"), "›");
    const close = makeButton("bfp-close", browser.i18n.getMessage("close"), "×");
    dialog.append(photo, prev, next, close);

    view = { dialog, photo, prev, next, article, slide: img, centerX: centerX(img), busy: false };

    dialog.addEventListener("click", (event) => {
      event.stopPropagation();
      if (event.target === prev) go(-1);
      else if (event.target === next) go(1);
      else dialog.close();
    });
    // Keep the feed behind the overlay from scrolling.
    dialog.addEventListener("wheel", (event) => event.preventDefault(), { passive: false });
    dialog.addEventListener("close", () => {
      dialog.remove();
      view = null;
    });

    show(img);
    updateArrows();
    document.body.append(dialog);
    dialog.showModal();
  }

  // On window rather than the dialog: hiding a focused arrow moves focus out of
  // the dialog.
  window.addEventListener(
    "keydown",
    (event) => {
      if (!view) return;
      event.stopImmediatePropagation(); // don't trigger Instagram's shortcuts
      if (event.key === "ArrowLeft") go(-1);
      else if (event.key === "ArrowRight") go(1);
    },
    true
  );

  document.addEventListener(
    "click",
    (event) => {
      if (view || !event.isTrusted || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      clearTimeout(clickTimer);
      if (event.detail > 1) return; // double click: Instagram handles the like
      const hit = photoAt(event);
      if (!hit) return;
      clickTimer = setTimeout(() => {
        if (!view && hit.img.isConnected && location.pathname === "/") open(hit.img, hit.article);
      }, DOUBLE_CLICK_MS);
    },
    true
  );
})();
