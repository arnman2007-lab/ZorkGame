'use strict';

var InventoryFilter = (function () {
  var FILTER_TYPES = [
    { id: 'all',        label: 'All' },
    { id: 'weapon',     label: 'Weapon' },
    { id: 'armor',      label: 'Armor' },
    { id: 'consumable', label: 'Consume' },
    { id: 'accessory',  label: 'Acc.' },
    { id: 'quest',      label: 'Quest' }
  ];

  var SORT_OPTIONS = [
    { id: 'none',         label: 'Default' },
    { id: 'name_asc',     label: 'Name A-Z' },
    { id: 'name_desc',    label: 'Name Z-A' },
    { id: 'type',         label: 'Type' },
    { id: 'weight_asc',   label: 'Light first' },
    { id: 'weight_desc',  label: 'Heavy first' },
    { id: 'value_asc',    label: 'Cheap first' },
    { id: 'value_desc',   label: 'Costly first' },
    { id: 'equipped',     label: 'Equipped first' }
  ];

  function getFilterTypes() {
    return FILTER_TYPES.slice();
  }

  function getSortOptions() {
    return SORT_OPTIONS.slice();
  }

  // filterItems: returns a new array with only items matching filterType.
  // Items without a type field are included only when filterType is 'all'.
  // filterType is compared case-insensitively.
  function filterItems(items, filterType) {
    if (!Array.isArray(items)) return [];
    var ft = (filterType || 'all').toLowerCase();
    if (ft === 'all') return items.slice();
    return items.filter(function (item) {
      if (!item) return false;
      var t = (item.type || '').toLowerCase();
      return t === ft;
    });
  }

  // sortItems: returns a new sorted array.  Does not mutate the input.
  function sortItems(items, sortBy) {
    if (!Array.isArray(items)) return [];
    var copy = items.slice();
    var sb = sortBy || 'none';

    if (sb === 'none') return copy;

    copy.sort(function (a, b) {
      if (!a && !b) return 0;
      if (!a) return 1;
      if (!b) return -1;

      switch (sb) {
        case 'name_asc':
          return (a.name || '').localeCompare(b.name || '');
        case 'name_desc':
          return (b.name || '').localeCompare(a.name || '');
        case 'type':
          var tCmp = (a.type || '').localeCompare(b.type || '');
          return tCmp !== 0 ? tCmp : (a.name || '').localeCompare(b.name || '');
        case 'weight_asc':
          return (a.weight || 0) - (b.weight || 0);
        case 'weight_desc':
          return (b.weight || 0) - (a.weight || 0);
        case 'value_asc':
          return (a.value_copper || 0) - (b.value_copper || 0);
        case 'value_desc':
          return (b.value_copper || 0) - (a.value_copper || 0);
        case 'equipped':
          var aEq = a.equipped ? 0 : 1;
          var bEq = b.equipped ? 0 : 1;
          return aEq !== bEq ? aEq - bEq : (a.name || '').localeCompare(b.name || '');
        default:
          return 0;
      }
    });

    return copy;
  }

  // applyFilterAndSort: convenience wrapper
  function applyFilterAndSort(items, filterType, sortBy) {
    return sortItems(filterItems(items, filterType), sortBy);
  }

  // escapeHtml: prevent XSS in generated HTML
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // buildFilterBarHtml: returns an HTML string for filter type buttons.
  // currentFilter: string id of the active filter (defaults to 'all').
  function buildFilterBarHtml(currentFilter) {
    var active = currentFilter || 'all';
    var html = '<div class="inv-filter-bar flex flex-wrap gap-0.5 mb-1">';
    FILTER_TYPES.forEach(function (ft) {
      var isActive = ft.id === active;
      var baseStyle = 'inv-filter-btn text-xs px-1.5 py-0.5 rounded cursor-pointer transition-colors';
      var colorStyle = isActive
        ? 'bg-amber-700 text-amber-100'
        : 'bg-slate-700 text-slate-400 hover:bg-slate-600 hover:text-slate-200';
      html += '<button class="' + baseStyle + ' ' + colorStyle + '" '
        + 'data-filter="' + escapeHtml(ft.id) + '">'
        + escapeHtml(ft.label) + '</button>';
    });
    html += '</div>';
    return html;
  }

  // buildSortSelectHtml: returns an HTML string for the sort <select> element.
  // currentSort: string id of the active sort option (defaults to 'none').
  function buildSortSelectHtml(currentSort) {
    var active = currentSort || 'none';
    var html = '<select class="inv-sort-select text-xs bg-slate-700 text-slate-300 rounded px-1 py-0.5 w-full mb-1 cursor-pointer" '
      + 'id="inv-sort-select">';
    SORT_OPTIONS.forEach(function (so) {
      var sel = so.id === active ? ' selected' : '';
      html += '<option value="' + escapeHtml(so.id) + '"' + sel + '>'
        + escapeHtml(so.label) + '</option>';
    });
    html += '</select>';
    return html;
  }

  // buildControlsHtml: builds filter bar + sort select combined into one wrapper.
  function buildControlsHtml(currentFilter, currentSort) {
    return '<div class="inv-filter-controls px-0 py-1">'
      + buildFilterBarHtml(currentFilter)
      + buildSortSelectHtml(currentSort)
      + '</div>';
  }

  // init: attach filter/sort controls into a container element.
  // options:
  //   containerEl  - element to prepend controls into
  //   document     - override document (for testing)
  //   onFilterChange(filterType)  - callback when filter changes
  //   onSortChange(sortBy)        - callback when sort changes
  //   currentFilter, currentSort  - initial state strings
  //
  // Returns { filterType, sortBy } state object with getState().
  function init(options) {
    if (!options || !options.containerEl) return null;

    var doc = options.document || (typeof document !== 'undefined' ? document : null);
    if (!doc) return null;

    var state = {
      filterType: options.currentFilter || 'all',
      sortBy: options.currentSort || 'none'
    };

    // Create wrapper element for the controls
    var wrapper = doc.createElement('div');
    wrapper.id = 'inv-filter-wrapper';
    wrapper.innerHTML = buildControlsHtml(state.filterType, state.sortBy);

    // Prepend before existing content
    var container = options.containerEl;
    if (container.firstChild) {
      container.insertBefore(wrapper, container.firstChild);
    } else {
      container.appendChild(wrapper);
    }

    // Attach filter button listeners
    var filterBtns = wrapper.querySelectorAll
      ? wrapper.querySelectorAll('.inv-filter-btn')
      : [];
    for (var i = 0; i < filterBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var ft = btn.getAttribute('data-filter') || 'all';
          state.filterType = ft;
          // Update active styling
          var allBtns = wrapper.querySelectorAll('.inv-filter-btn');
          for (var j = 0; j < allBtns.length; j++) {
            var b = allBtns[j];
            var active = b.getAttribute('data-filter') === ft;
            b.className = 'inv-filter-btn text-xs px-1.5 py-0.5 rounded cursor-pointer transition-colors '
              + (active
                ? 'bg-amber-700 text-amber-100'
                : 'bg-slate-700 text-slate-400 hover:bg-slate-600 hover:text-slate-200');
          }
          if (options.onFilterChange) options.onFilterChange(ft);
        });
      })(filterBtns[i]);
    }

    // Attach sort select listener
    var sortSelect = wrapper.querySelector ? wrapper.querySelector('#inv-sort-select') : null;
    if (sortSelect) {
      sortSelect.addEventListener('change', function () {
        state.sortBy = sortSelect.value || 'none';
        if (options.onSortChange) options.onSortChange(state.sortBy);
      });
    }

    return {
      getState: function () { return { filterType: state.filterType, sortBy: state.sortBy }; }
    };
  }

  return {
    getFilterTypes: getFilterTypes,
    getSortOptions: getSortOptions,
    filterItems: filterItems,
    sortItems: sortItems,
    applyFilterAndSort: applyFilterAndSort,
    escapeHtml: escapeHtml,
    buildFilterBarHtml: buildFilterBarHtml,
    buildSortSelectHtml: buildSortSelectHtml,
    buildControlsHtml: buildControlsHtml,
    init: init
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = InventoryFilter;
}
