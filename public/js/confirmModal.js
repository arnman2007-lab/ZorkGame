'use strict';

var ConfirmModal = (function () {
  var MODAL_ID = 'confirm-modal';

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getDoc(options) {
    return (options && options.document) || (typeof document !== 'undefined' ? document : null);
  }

  function getModalEl(options) {
    if (options && options.modalEl) return options.modalEl;
    var doc = getDoc(options);
    if (!doc) return null;
    return doc.getElementById(MODAL_ID);
  }

  // Builds inner HTML for the confirmation modal panel
  function buildHtml(message, confirmLabel, cancelLabel) {
    var msg = escapeHtml(message || 'Are you sure?');
    var confirmText = escapeHtml(confirmLabel || 'Confirm');
    var cancelText = escapeHtml(cancelLabel || 'Cancel');

    var html = '<div class="confirm-modal-panel" style="background:rgb(15 23 42);border:1px solid rgb(71 85 105);'
      + 'border-radius:6px;min-width:260px;max-width:380px;box-shadow:0 8px 24px rgba(0,0,0,0.6);">';

    // Header
    html += '<div class="confirm-modal-header" style="padding:8px 12px 6px;border-bottom:1px solid rgb(51 65 85);'
      + 'font-weight:bold;color:rgb(248 113 113);font-size:13px;">Confirm Action</div>';

    // Message
    html += '<div class="confirm-modal-message" style="padding:12px;color:rgb(203 213 225);font-size:12px;line-height:1.5;">'
      + msg + '</div>';

    // Buttons
    html += '<div style="padding:6px 12px 10px;display:flex;gap:8px;justify-content:flex-end;">';

    html += '<button data-confirm-action="cancel" '
      + 'style="padding:4px 12px;background:rgb(51 65 85);border:none;'
      + 'border-radius:3px;color:rgb(148 163 184);font-size:11px;cursor:pointer;">'
      + cancelText + '</button>';

    html += '<button data-confirm-action="confirm" '
      + 'style="padding:4px 12px;background:rgb(220 38 38);border:none;'
      + 'border-radius:3px;color:rgb(255 255 255);font-size:11px;cursor:pointer;font-weight:bold;">'
      + confirmText + '</button>';

    html += '</div></div>';

    return html;
  }

  function close(options) {
    var modalEl = getModalEl(options);
    if (!modalEl) return;
    modalEl.style.display = 'none';
    modalEl._onConfirm = null;
    modalEl._onCancel = null;
  }

  function open(message, options) {
    var modalEl = getModalEl(options);
    if (!modalEl) return;
    var confirmLabel = (options && options.confirmLabel) || 'Confirm';
    var cancelLabel = (options && options.cancelLabel) || 'Cancel';
    modalEl._onConfirm = (options && options.onConfirm) || null;
    modalEl._onCancel = (options && options.onCancel) || null;
    modalEl.innerHTML = buildHtml(message, confirmLabel, cancelLabel);
    modalEl.style.display = 'flex';
  }

  function handleClick(e, options) {
    var modalEl = getModalEl(options);
    if (!modalEl) return;
    var target = e && e.target;
    if (!target) return;

    // Click on the overlay background (not a child element)
    if (target === modalEl) {
      var onCancel = modalEl._onCancel;
      close(options);
      if (onCancel) onCancel();
      return;
    }

    var action = target.getAttribute && target.getAttribute('data-confirm-action');
    if (action === 'confirm') {
      var onConfirm = modalEl._onConfirm;
      close(options);
      if (onConfirm) onConfirm();
    } else if (action === 'cancel') {
      var onCancelBtn = modalEl._onCancel;
      close(options);
      if (onCancelBtn) onCancelBtn();
    }
  }

  function init(options) {
    var doc = getDoc(options);
    if (!doc) return null;
    var existing = doc.getElementById(MODAL_ID);
    if (existing) return existing;

    var el = doc.createElement('div');
    el.id = MODAL_ID;
    el.style.cssText = 'position:fixed;z-index:9100;inset:0;background:rgba(0,0,0,0.7);'
      + 'display:none;align-items:center;justify-content:center;';

    el.addEventListener('click', function (e) {
      handleClick(e, { modalEl: el, document: doc });
    });

    doc.body.appendChild(el);
    return el;
  }

  return {
    MODAL_ID: MODAL_ID,
    escapeHtml: escapeHtml,
    buildHtml: buildHtml,
    init: init,
    open: open,
    close: close,
    handleClick: handleClick
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ConfirmModal;
}
