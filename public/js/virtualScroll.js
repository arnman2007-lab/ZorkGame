'use strict';

/**
 * VirtualScroll - renders only visible items in a scrollable list.
 *
 * Reduces DOM node count for long chat histories and large inventory grids
 * by keeping only the visible rows (plus a small buffer) in the DOM.
 *
 * Usage:
 *   var vs = VirtualScroll.create({
 *     container: document.getElementById('chat-messages'),
 *     itemHeight: 20,
 *     items: messages,
 *     renderItem: function (item, index) {
 *       var div = document.createElement('div');
 *       div.textContent = item.text;
 *       return div;
 *     }
 *   });
 *   vs.setItems(newMessages);   // replace item list
 *   vs.scrollToBottom();        // jump to end (chat use-case)
 *   vs.destroy();               // clean up listeners
 */
var VirtualScroll = (function () {
  var DEFAULT_ITEM_HEIGHT = 24;
  var BUFFER_SIZE = 5;

  /**
   * Create a virtual scroller.
   * @param {Object}   options
   * @param {Element}  options.container    - Scroll container element
   * @param {number}   [options.itemHeight] - px height per item (default 24)
   * @param {number}   [options.bufferSize] - extra items above/below viewport (default 5)
   * @param {Array}    [options.items]      - initial items
   * @param {Function} options.renderItem   - function(item, index) → Element
   * @returns {Object} scroller instance
   */
  function create(options) {
    var opts = options || {};
    var container = opts.container || null;
    var itemHeight = (typeof opts.itemHeight === 'number' && opts.itemHeight > 0)
      ? opts.itemHeight : DEFAULT_ITEM_HEIGHT;
    var bufferSize = (typeof opts.bufferSize === 'number' && opts.bufferSize >= 0)
      ? opts.bufferSize : BUFFER_SIZE;
    var renderItem = typeof opts.renderItem === 'function' ? opts.renderItem : null;
    var items = Array.isArray(opts.items) ? opts.items.slice() : [];

    var _spacer = null;
    var _renderedStart = -1;
    var _renderedEnd = -1;
    var _scrollHandler = null;

    function _getDoc() {
      if (container && container.ownerDocument) return container.ownerDocument;
      if (typeof document !== 'undefined') return document;
      return null;
    }

    function _setup() {
      if (!container) return;
      container.style.overflowY = 'auto';
      container.style.position = 'relative';

      var doc = _getDoc();
      if (!doc) return;

      _spacer = doc.createElement('div');
      _spacer.style.position = 'relative';
      _spacer.style.width = '100%';
      _spacer.style.height = (items.length * itemHeight) + 'px';
      container.appendChild(_spacer);

      _scrollHandler = function () { render(); };
      if (typeof container.addEventListener === 'function') {
        container.addEventListener('scroll', _scrollHandler);
      }
    }

    function _visibleRange() {
      if (!container) {
        var end = Math.min(items.length, bufferSize * 2 + 1);
        return { start: 0, end: end };
      }
      var scrollTop = typeof container.scrollTop === 'number' ? container.scrollTop : 0;
      var viewHeight = typeof container.clientHeight === 'number' ? container.clientHeight : (DEFAULT_ITEM_HEIGHT * 10);
      var start = Math.max(0, Math.floor(scrollTop / itemHeight) - bufferSize);
      var end = Math.min(items.length, Math.ceil((scrollTop + viewHeight) / itemHeight) + bufferSize);
      return { start: start, end: end };
    }

    /**
     * Re-render only the items currently in the visible viewport + buffer.
     * No-op when the visible range has not changed since the last render.
     */
    function render() {
      if (!_spacer || !renderItem) return;

      var range = _visibleRange();
      if (range.start === _renderedStart && range.end === _renderedEnd) return;

      _renderedStart = range.start;
      _renderedEnd = range.end;

      _spacer.innerHTML = '';
      for (var i = range.start; i < range.end; i++) {
        var el = renderItem(items[i], i);
        if (!el) continue;
        el.style.position = 'absolute';
        el.style.top = (i * itemHeight) + 'px';
        el.style.width = '100%';
        _spacer.appendChild(el);
      }
    }

    /**
     * Replace the items list and re-render the visible window.
     * @param {Array} newItems
     */
    function setItems(newItems) {
      items = Array.isArray(newItems) ? newItems.slice() : [];
      if (_spacer) {
        _spacer.style.height = (items.length * itemHeight) + 'px';
      }
      _renderedStart = -1;
      _renderedEnd = -1;
      render();
    }

    /** @returns {Array} shallow copy of the current items */
    function getItems() {
      return items.slice();
    }

    /** Scroll the container to the very bottom (useful for chat append). */
    function scrollToBottom() {
      if (!container) return;
      var sh = typeof container.scrollHeight === 'number' ? container.scrollHeight : 0;
      container.scrollTop = sh;
    }

    /** Remove scroll listener and detach the spacer element from the DOM. */
    function destroy() {
      if (container && _scrollHandler && typeof container.removeEventListener === 'function') {
        container.removeEventListener('scroll', _scrollHandler);
      }
      if (_spacer && _spacer.parentNode) {
        _spacer.parentNode.removeChild(_spacer);
      }
      _spacer = null;
      _scrollHandler = null;
    }

    /**
     * @returns {{ start: number, end: number }} the last-rendered index range
     *   (start inclusive, end exclusive).  Returns {start:-1, end:-1} before first render.
     */
    function getRenderedRange() {
      return { start: _renderedStart, end: _renderedEnd };
    }

    _setup();

    return {
      render: render,
      setItems: setItems,
      getItems: getItems,
      scrollToBottom: scrollToBottom,
      destroy: destroy,
      getRenderedRange: getRenderedRange
    };
  }

  return {
    DEFAULT_ITEM_HEIGHT: DEFAULT_ITEM_HEIGHT,
    BUFFER_SIZE: BUFFER_SIZE,
    create: create
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = VirtualScroll;
}
