'use strict';

var WsStatusIndicator = (function () {
  var INDICATOR_ID = 'ws-status-indicator';
  var DOT_ID = 'ws-status-dot';
  var LABEL_ID = 'ws-status-label';

  var _currentStatus = 'disconnected';

  var STATUS_CONFIG = {
    open: {
      label: 'Online',
      dotColor: 'rgb(34,197,94)',   // green-500
      labelColor: 'rgb(134,239,172)' // green-300
    },
    connecting: {
      label: 'Connecting\u2026',
      dotColor: 'rgb(234,179,8)',   // yellow-500
      labelColor: 'rgb(253,224,71)' // yellow-300
    },
    closing: {
      label: 'Closing\u2026',
      dotColor: 'rgb(234,179,8)',
      labelColor: 'rgb(253,224,71)'
    },
    closed: {
      label: 'Offline',
      dotColor: 'rgb(239,68,68)',   // red-500
      labelColor: 'rgb(252,165,165)' // red-300
    },
    disconnected: {
      label: 'Offline',
      dotColor: 'rgb(239,68,68)',
      labelColor: 'rgb(252,165,165)'
    }
  };

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function getIndicatorEl(options) {
    if (options && options.indicatorEl) return options.indicatorEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(INDICATOR_ID);
  }

  function getDotEl(options) {
    if (options && options.dotEl) return options.dotEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(DOT_ID);
  }

  function getLabelEl(options) {
    if (options && options.labelEl) return options.labelEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(LABEL_ID);
  }

  // Updates the indicator element's visual state based on a WsConnection state string.
  // state: 'open' | 'connecting' | 'closing' | 'closed' | 'disconnected'
  function update(state, options) {
    var config = STATUS_CONFIG[state] || STATUS_CONFIG.disconnected;
    _currentStatus = state || 'disconnected';

    var dotEl = getDotEl(options);
    var labelEl = getLabelEl(options);

    if (dotEl) {
      dotEl.style.backgroundColor = config.dotColor;
    }
    if (labelEl) {
      labelEl.textContent = config.label;
      labelEl.style.color = config.labelColor;
    }
  }

  // Returns the current status string.
  function getStatus() {
    return _currentStatus;
  }

  // Creates the status indicator DOM element and appends it to a container element.
  // options.containerId: id of the container element (default: appends to body)
  // options.containerEl: container DOM element (overrides containerId)
  // options.document: document object (for testing)
  // Returns the created indicator element, or existing element if already initialized.
  function init(options) {
    var doc = getDoc(options);
    if (!doc) return null;

    var existing = doc.getElementById(INDICATOR_ID);
    if (existing) return existing;

    var wrapper = doc.createElement('div');
    wrapper.id = INDICATOR_ID;
    wrapper.style.cssText = 'display:flex; align-items:center; gap:4px;';

    var dot = doc.createElement('span');
    dot.id = DOT_ID;
    dot.style.cssText = 'display:inline-block; width:8px; height:8px; border-radius:50%;'
      + ' background-color:rgb(239,68,68); flex-shrink:0;';

    var label = doc.createElement('span');
    label.id = LABEL_ID;
    label.style.cssText = 'font-size:11px; color:rgb(252,165,165);';
    label.textContent = 'Offline';

    wrapper.appendChild(dot);
    wrapper.appendChild(label);

    var containerEl = (options && options.containerEl) || null;
    if (!containerEl && options && options.containerId) {
      containerEl = doc.getElementById(options.containerId);
    }
    if (containerEl) {
      containerEl.appendChild(wrapper);
    } else {
      doc.body.appendChild(wrapper);
    }

    return wrapper;
  }

  // Resets internal state (for testing).
  function _reset() {
    _currentStatus = 'disconnected';
  }

  return {
    INDICATOR_ID: INDICATOR_ID,
    DOT_ID: DOT_ID,
    LABEL_ID: LABEL_ID,
    STATUS_CONFIG: STATUS_CONFIG,
    init: init,
    update: update,
    getStatus: getStatus,
    _reset: _reset
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = WsStatusIndicator;
}
