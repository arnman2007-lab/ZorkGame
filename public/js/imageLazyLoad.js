'use strict';

/**
 * ImageLazyLoad - Defers loading of images until they are near the viewport.
 *
 * Usage:
 *   - Add data-src="..." to any <img> that should be lazy-loaded.
 *   - Optionally add data-srcset="..." for responsive images.
 *   - Call ImageLazyLoad.init() once the DOM is ready.
 *   - Images already in view load immediately; others load as they scroll in.
 *
 * Falls back to immediate loading if IntersectionObserver is unsupported.
 */
var ImageLazyLoad = (function () {
  var DATA_SRC = 'data-src';
  var DATA_SRCSET = 'data-srcset';
  var LOADED_CLASS = 'lazy-loaded';
  var _observer = null;
  var _loadedCount = 0;

  /* ── helpers ─────────────────────────────────────────────────────────────── */

  function getDocument(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  /**
   * Apply data-src / data-srcset to the real src / srcset attributes.
   * Removes the data-* attributes and marks the image as loaded.
   */
  function loadImage(img) {
    var src = img.getAttribute(DATA_SRC);
    var srcset = img.getAttribute(DATA_SRCSET);
    if (src) {
      img.src = src;
      img.removeAttribute(DATA_SRC);
    }
    if (srcset) {
      img.srcset = srcset;
      img.removeAttribute(DATA_SRCSET);
    }
    img.classList.add(LOADED_CLASS);
    _loadedCount++;
  }

  /**
   * Observe a single image element. Loads it when it enters the root margin.
   */
  function observe(img) {
    if (!_observer) {
      loadImage(img);
      return;
    }
    // Already loaded - skip.
    if (!img.getAttribute(DATA_SRC) && !img.getAttribute(DATA_SRCSET)) return;
    _observer.observe(img);
  }

  /**
   * Callback invoked by IntersectionObserver for each entry that changes.
   */
  function onIntersect(entries, obs) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        obs.unobserve(entry.target);
        loadImage(entry.target);
      }
    });
  }

  /* ── public API ──────────────────────────────────────────────────────────── */

  /**
   * Initialise lazy loading.
   * @param {object} [options]
   * @param {string}  [options.selector='img[data-src]'] - CSS selector for images to watch.
   * @param {string}  [options.rootMargin='200px']       - How far before viewport to trigger load.
   * @param {number}  [options.threshold=0]              - Intersection threshold (0–1).
   * @param {Document}[options.document]                 - Override document (for testing).
   */
  function init(options) {
    var opts = options || {};
    var doc = getDocument(opts);
    if (!doc) return;

    var selector = opts.selector || ('img[' + DATA_SRC + ']');
    var rootMargin = (opts.rootMargin !== undefined) ? opts.rootMargin : '200px';
    var threshold = (opts.threshold !== undefined) ? opts.threshold : 0;

    // Build or reset observer.
    _observer = null;
    if (typeof IntersectionObserver !== 'undefined') {
      _observer = new IntersectionObserver(onIntersect, {
        rootMargin: rootMargin,
        threshold: threshold
      });
    }

    var imgs = doc.querySelectorAll(selector);
    imgs.forEach(function (img) { observe(img); });

    return imgs.length;
  }

  /**
   * Observe a single newly-added image (e.g. injected by game UI).
   * Call after init() has been called.
   */
  function observeOne(img) {
    if (!img || img.nodeType !== 1) return false;
    observe(img);
    return true;
  }

  /**
   * Force-load all pending lazy images immediately (e.g. before print).
   * @param {object} [options]
   */
  function loadAll(options) {
    var opts = options || {};
    var doc = getDocument(opts);
    if (!doc) return 0;
    var selector = opts.selector || ('img[' + DATA_SRC + ']');
    var imgs = doc.querySelectorAll(selector);
    imgs.forEach(function (img) {
      if (_observer) _observer.unobserve(img);
      loadImage(img);
    });
    return imgs.length;
  }

  /**
   * Disconnect the observer and reset internal state.
   * Useful in tests or when navigating between game screens.
   */
  function destroy() {
    if (_observer) {
      _observer.disconnect();
      _observer = null;
    }
    _loadedCount = 0;
  }

  /** Returns how many images have been loaded so far. */
  function getLoadedCount() {
    return _loadedCount;
  }

  return {
    init: init,
    observeOne: observeOne,
    loadAll: loadAll,
    destroy: destroy,
    getLoadedCount: getLoadedCount,
    DATA_SRC: DATA_SRC,
    DATA_SRCSET: DATA_SRCSET,
    LOADED_CLASS: LOADED_CLASS
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ImageLazyLoad;
}
