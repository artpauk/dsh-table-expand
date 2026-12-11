/**
 * dsh-table-expand — browser half.
 *
 * A Markdown table in the transcript lives in its own horizontal scroll
 * wrapper: the table is laid out at `max-content`, the wrapper clips it, and a
 * wide table can only be read by dragging the wrapper sideways. This module
 * gives every rendered table a small expand control in its top-right corner and
 * opens the whole table in a centered overlay that scrolls vertically (and
 * sideways only when even the overlay is too narrow).
 *
 * The control layer and the overlay are one fixed element owned by this plugin
 * and appended to `document.body`; the application's own DOM is never wrapped,
 * reparented or edited, so no React tree is disturbed. Button positions are
 * therefore recomputed from live geometry on every scroll, resize and DOM
 * mutation, which also covers the transcript's inner scroll container and the
 * skin's page zoom (`getBoundingClientRect()` and the fixed layer share the
 * zoomed coordinate space, while overlay pixel sizes are divided by the zoom
 * factor to land at the intended visual size).
 *
 * The overlay renders a clone of the table's scroll wrapper, so the
 * application's own table styles apply to it unchanged.
 */

window.__ModuleLoader__.load({
  id: 'dsh-table-expand',
  factory() {
    const STYLE_ID = 'dsh-table-expand-styles';
    const HOST_ID = 'dsh-table-expand-host';
    const BUTTON_SIZE = 26;
    /** Gap between the control and the table's visible top/right edge. */
    const BUTTON_INSET = 5;
    /** Smallest visible table area that still gets a control. */
    const MIN_VISIBLE = BUTTON_SIZE + 12;
    /** Keeps the control clear of the window's scrollbar at the right edge. */
    const SCREEN_INSET = 10;

    const STRINGS = {
      ru: { expand: 'Открыть таблицу целиком', title: 'Таблица', close: 'Закрыть', dimensions: 'строк: {rows} · столбцов: {cols}' },
      en: { expand: 'Open table in full view', title: 'Table', close: 'Close', dimensions: '{rows} rows · {cols} columns' },
    };

    const CSS = [
      '#' + HOST_ID + ' {',
      '  position: fixed; inset: 0; pointer-events: none; z-index: 2147483000;',
      '  font-family: var(--dsw-font-family, system-ui, sans-serif);',
      '}',
      // The always-present expand control that floats over each table corner.
      '#' + HOST_ID + ' .dshte-button {',
      '  position: fixed; left: 0; top: 0; width: ' + BUTTON_SIZE + 'px; height: ' + BUTTON_SIZE + 'px;',
      '  box-sizing: border-box; display: flex; align-items: center; justify-content: center;',
      '  padding: 0; margin: 0; border: 0.5px solid var(--dsw-alias-border-l1, #d8dbe2);',
      '  border-radius: 7px; background: var(--dsw-alias-bg-base, #fff);',
      '  color: var(--dsw-alias-label-secondary, #6b7280); cursor: pointer;',
      '  pointer-events: auto; opacity: 0.5; box-shadow: 0 1px 2px rgb(0 0 0 / 10%);',
      '  transition: opacity 120ms ease, background 120ms ease, color 120ms ease;',
      '}',
      '@media (hover: hover) {',
      '  #' + HOST_ID + ' .dshte-button:hover {',
      '    opacity: 1; color: var(--dsw-alias-label-primary, #111827);',
      '    background: var(--dsw-alias-interactive-bg-hover-solid, #f1f2f4);',
      '  }',
      '}',
      '#' + HOST_ID + ' .dshte-button:focus-visible {',
      '  outline: none; opacity: 1;',
      '  box-shadow: 0 0 0 2px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #2d7ff9));',
      '}',
      // Overlay: backdrop, panel, header, scrolling body. The backdrop centers
      // the panel and owns its own gutter, so the panel keeps the table's height
      // when the table is short and clamps to the screen when it is tall.
      '#' + HOST_ID + ' .dshte-backdrop {',
      '  position: fixed; inset: 0; pointer-events: auto;',
      '  display: flex; align-items: center; justify-content: center;',
      '  background: rgb(15 18 24 / 42%);',
      '}',
      '#' + HOST_ID + ' .dshte-panel {',
      '  display: flex; flex-direction: column; overflow: hidden;',
      '  width: fit-content; min-width: min(100%, 380px);',
      '  max-width: min(100%, var(--dshte-max-width, 1600px)); max-height: 100%;',
      '  box-sizing: border-box; pointer-events: auto;',
      '  background: var(--dsw-alias-bg-base, #fff); color: var(--dsw-alias-label-primary, #111827);',
      '  border: 0.5px solid var(--dsw-alias-border-l2, #e3e5ea); border-radius: 14px;',
      '  box-shadow: 0 18px 48px rgb(15 18 24 / 28%);',
      '}',
      '#' + HOST_ID + ' .dshte-head {',
      '  flex: none; display: flex; align-items: center; gap: 10px;',
      '  padding: 10px 12px 10px 18px;',
      '  border-bottom: 0.5px solid var(--dsw-alias-border-l1, #e8eaee);',
      '}',
      '#' + HOST_ID + ' .dshte-title {',
      '  font-size: 13px; font-weight: 500; line-height: 20px;',
      '  color: var(--dsw-alias-label-primary, #111827);',
      '}',
      '#' + HOST_ID + ' .dshte-dims {',
      '  font-size: 12px; line-height: 20px; color: var(--dsw-alias-label-tertiary, #8b919c);',
      '}',
      '#' + HOST_ID + ' .dshte-grow { flex: 1 1 auto; }',
      '#' + HOST_ID + ' .dshte-close {',
      '  flex: none; display: flex; align-items: center; justify-content: center;',
      '  width: 28px; height: 28px; padding: 0; margin: 0;',
      '  border: none; border-radius: 8px; background: transparent;',
      '  color: var(--dsw-alias-label-secondary, #6b7280); cursor: pointer;',
      '}',
      '#' + HOST_ID + ' .dshte-close:hover {',
      '  color: var(--dsw-alias-label-primary, #111827);',
      '  background: var(--dsw-alias-interactive-bg-hover, #f2f3f5);',
      '}',
      '#' + HOST_ID + ' .dshte-body {',
      '  flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain;',
      '  padding: 2px 18px 20px;',
      '}',
      // The transcript wrapper around a table is a horizontal scroll box with
      // the transcript's own breakout width and lead padding; inside the overlay
      // it must stop clipping and stop sizing, so the overlay body becomes the
      // single scroll region for both axes.
      '#' + HOST_ID + ' .dshte-body > div,',
      '#' + HOST_ID + ' .dshte-body > div > div {',
      '  width: auto !important; max-width: none !important; margin: 0 !important;',
      '  padding-left: 0 !important; padding-right: 0 !important;',
      '  overflow: visible !important;',
      '}',
      '#' + HOST_ID + ' .dshte-body table {',
      '  width: max-content !important; max-width: max-content !important; margin: 0 !important;',
      '}',
      '#' + HOST_ID + ' .dshte-body th,',
      '#' + HOST_ID + ' .dshte-body td {',
      '  min-width: 0 !important;',
      '}',
      '#' + HOST_ID + '.dshte-open .dshte-button { display: none; }',
    ].join('\n');

    const ICON_EXPAND = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">'
      + '<path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9" fill="none" stroke="currentColor"'
      + ' stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const ICON_CLOSE = '<svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" focusable="false">'
      + '<path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

    /**
     * UI strings for the page's current language, English when unknown.
     * The locale service writes `lang` after the client modules load, so this is
     * read at every use instead of being captured once at mount.
     */
    function strings() {
      const declared = (document.documentElement.getAttribute('lang') || '').toLowerCase();
      const language = declared || (navigator.language || '').toLowerCase();
      return language.startsWith('ru') ? STRINGS.ru : STRINGS.en;
    }

    /**
     * Zoom factor the surrounding page scales its own layout by (1 when none).
     * A skin may scale `body` (`zoom`), which leaves `getBoundingClientRect()`
     * and the fixed layer in the zoomed space while the viewport measurement
     * stays visual, so overlay pixel sizes are divided by this factor.
     */
    function pageZoom(probe) {
      const body = document.body;
      if (body !== null) {
        const zoom = Number.parseFloat(window.getComputedStyle(body).zoom);
        if (Number.isFinite(zoom) && zoom > 0.2 && zoom < 5) return zoom;
      }
      if (probe !== null && probe !== undefined && probe.offsetWidth > 0) {
        const ratio = probe.getBoundingClientRect().width / probe.offsetWidth;
        if (Number.isFinite(ratio) && ratio > 0.2 && ratio < 5) return ratio;
      }
      return 1;
    }

    /** The element that clips a table horizontally, or the table itself. */
    function scrollWrapper(table) {
      const parent = table.parentElement;
      if (parent === null) return table;
      const overflow = window.getComputedStyle(parent).overflowX;
      return /auto|scroll|hidden|clip/u.test(overflow) ? parent : table;
    }

    /**
     * The box that decides how much of a table is visible. A wide Markdown table
     * is laid out at `max-content` inside a clipping wrapper, so its own rect
     * runs past the transcript edge: the control belongs on the edge of the
     * visible part, which is the nearest clipping ancestor's box.
     */
    function clipBox(table) {
      for (let node = table.parentElement; node !== null && node !== document.body; node = node.parentElement) {
        const style = window.getComputedStyle(node);
        if (/(auto|scroll|hidden|clip)/u.test(style.overflowX)) return node.getBoundingClientRect();
      }
      return table.getBoundingClientRect();
    }

    function dimensions(table) {
      const rows = table.rows.length;
      const columns = rows > 0 ? table.rows[0].cells.length : 0;
      return { rows, columns };
    }

    /**
     * Mounts the control layer, the overlay and their observers.
     * @returns teardown that removes every listener, node and stylesheet.
     */
    function mount() {
      if (typeof document === 'undefined' || document.body === null) return () => {};

      const host = document.createElement('div');
      host.id = HOST_ID;
      host.setAttribute('data-dsh-plugin', 'dsh-table-expand');

      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.dataset.dshPlugin = 'dsh-table-expand';
      style.dataset.plugin = 'dsh-table-expand';
      style.textContent = CSS;
      (document.head ?? document.body).appendChild(style);

      /** @type {Map<HTMLTableElement, HTMLButtonElement>} */
      const buttons = new Map();
      /**
       * @type {{
       *   backdrop: HTMLElement,
       *   panel: HTMLElement,
       *   restore: HTMLElement | null,
       *   labels: { title: HTMLElement, dims: HTMLElement, close: HTMLButtonElement },
       *   dimensions: { rows: number, columns: number },
       * } | null}
       */
      let overlay = null;
      let frame = 0;
      /** Language the control labels were last written in. */
      let labelsLanguage = '';

      function schedule() {
        if (frame !== 0) return;
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          layout();
        });
      }

      function createButton(table) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'dshte-button';
        button.innerHTML = ICON_EXPAND;
        const text = strings();
        button.title = text.expand;
        button.setAttribute('aria-label', text.expand);
        // Opening on the press makes the control reliable even when the table
        // under it shifts between press and release (a scroll settling, a
        // disclosure opening): a 'click' pair would then be split across two
        // elements and never arrive.
        button.addEventListener('pointerdown', (event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.stopPropagation();
          openTable(table, button);
        });
        // Keyboard activation reports no pointer detail; pointer-driven clicks
        // are already handled above and must not open a second overlay.
        button.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (event.detail === 0) openTable(table, button);
        });
        host.appendChild(button);
        return button;
      }

      /** Writes the current language's labels into the open overlay header. */
      function writeOverlayLabels(record, text) {
        const { title, dims, close } = record.labels;
        title.textContent = text.title;
        dims.textContent = text.dimensions
          .replace('{rows}', String(record.dimensions.rows))
          .replace('{cols}', String(record.dimensions.columns));
        close.title = text.close;
        close.setAttribute('aria-label', text.close);
        record.panel.setAttribute('aria-label', text.title);
      }

      /** Whether the application shows a modal surface above the transcript. */
      function applicationModalOpen() {
        for (const modal of document.querySelectorAll('[aria-modal="true"], dialog[open]')) {
          if (host.contains(modal)) continue;
          const rect = modal.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) return true;
        }
        return false;
      }

      /** Places one control on the visible top-right corner of each table. */
      function layout() {
        const text = strings();
        if (labelsLanguage !== text.expand) {
          labelsLanguage = text.expand;
          for (const button of buttons.values()) {
            button.title = text.expand;
            button.setAttribute('aria-label', text.expand);
          }
          if (overlay !== null) writeOverlayLabels(overlay, text);
        }
        if (overlay !== null) return;
        // The control layer outranks the page, so a dialog the application put
        // up (settings, a tour, a confirmation) would otherwise be covered by
        // stray expand controls floating in front of its backdrop.
        if (applicationModalOpen()) {
          for (const button of buttons.values()) button.remove();
          buttons.clear();
          return;
        }
        const width = window.innerWidth;
        const height = window.innerHeight;
        const live = new Set();
        for (const table of document.querySelectorAll('table')) {
          if (!(table instanceof HTMLTableElement)) continue;
          if (host.contains(table)) continue;
          if (table.rows.length < 2) continue;
          const rect = table.getBoundingClientRect();
          if (rect.width < MIN_VISIBLE || rect.height < MIN_VISIBLE) continue;
          const clip = clipBox(table);
          const top = Math.max(rect.top, clip.top, 0);
          const bottom = Math.min(rect.bottom, clip.bottom, height);
          const right = Math.min(clip.right, width - SCREEN_INSET);
          const left = Math.max(clip.left, 0);
          if (bottom <= top || bottom - top < MIN_VISIBLE) continue;
          if (rect.bottom <= 0 || rect.top >= height) continue;
          if (right - left < MIN_VISIBLE) continue;
          live.add(table);
          const button = buttons.get(table) ?? createButton(table);
          buttons.set(table, button);
          button.style.transform = 'translate(' + Math.round(right - BUTTON_SIZE - BUTTON_INSET)
            + 'px, ' + Math.round(top + BUTTON_INSET) + 'px)';
        }
        for (const [table, button] of buttons) {
          if (live.has(table)) continue;
          button.remove();
          buttons.delete(table);
        }
      }

      function closeOverlay() {
        if (overlay === null) return;
        const { backdrop, panel, restore } = overlay;
        overlay = null;
        backdrop.remove();
        panel.remove();
        host.classList.remove('dshte-open');
        if (restore !== null && restore.isConnected) restore.focus({ preventScroll: true });
        else if (document.activeElement === document.body) document.body.blur();
        schedule();
      }

      function openTable(table, anchor) {
        closeOverlay();
        const text = strings();
        const zoom = pageZoom(table);
        const { rows, columns } = dimensions(table);

        const backdrop = document.createElement('div');
        backdrop.className = 'dshte-backdrop';
        backdrop.style.padding = Math.round(20 / zoom) + 'px';
        // Dismissal listens to the press, not the click: the panel appears under
        // the pointer on the press that opened it, and a click handler here would
        // receive that same press's release and close the overlay immediately.
        // A press inside the panel still bubbles up here, so the target decides.
        backdrop.addEventListener('pointerdown', (event) => {
          if (event.target !== backdrop) return;
          event.preventDefault();
          closeOverlay();
        });

        const panel = document.createElement('div');
        panel.className = 'dshte-panel';
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.tabIndex = -1;
        // The panel sizes itself against the backdrop; only its width cap needs
        // the zoom-corrected pixel value.
        panel.style.setProperty('--dshte-max-width', Math.round(1600 / zoom) + 'px');

        const head = document.createElement('div');
        head.className = 'dshte-head';
        const title = document.createElement('span');
        title.className = 'dshte-title';
        const dims = document.createElement('span');
        dims.className = 'dshte-dims';
        const grow = document.createElement('span');
        grow.className = 'dshte-grow';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'dshte-close';
        close.innerHTML = ICON_CLOSE;
        close.addEventListener('click', closeOverlay);
        head.append(title, dims, grow, close);

        const body = document.createElement('div');
        body.className = 'dshte-body';
        const holder = document.createElement('div');
        holder.appendChild(scrollWrapper(table).cloneNode(true));
        body.appendChild(holder);

        panel.append(head, body);
        // The panel is a child of the backdrop so the backdrop's flex centering
        // and gutter size it; a sibling would lay out at the layer's corner.
        backdrop.appendChild(panel);
        host.appendChild(backdrop);
        host.classList.add('dshte-open');
        overlay = {
          backdrop,
          panel,
          restore: anchor,
          labels: { title, dims, close },
          dimensions: { rows, columns },
        };
        writeOverlayLabels(overlay, text);
        panel.focus({ preventScroll: true });
      }

      function onKeyDown(event) {
        if (overlay === null || event.key !== 'Escape') return;
        event.stopPropagation();
        event.preventDefault();
        closeOverlay();
      }

      const observer = new MutationObserver(schedule);
      observer.observe(document.body, { childList: true, subtree: true });
      // The locale service writes `lang` on the document element after the first
      // frame; relabel the controls and any open overlay when it changes.
      const languageObserver = new MutationObserver(schedule);
      languageObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
      window.addEventListener('scroll', schedule, { capture: true, passive: true });
      window.addEventListener('resize', schedule);
      document.addEventListener('keydown', onKeyDown, true);
      document.body.appendChild(host);
      layout();

      return () => {
        observer.disconnect();
        languageObserver.disconnect();
        window.removeEventListener('scroll', schedule, true);
        window.removeEventListener('resize', schedule);
        document.removeEventListener('keydown', onKeyDown, true);
        if (frame !== 0) window.cancelAnimationFrame(frame);
        overlay = null;
        for (const button of buttons.values()) button.remove();
        buttons.clear();
        host.remove();
        style.remove();
      };
    }

    return {
      inject: [],
      apply(ctx) {
        if (ctx !== undefined && ctx !== null && typeof ctx.effect === 'function') {
          ctx.effect(mount);
          return;
        }
        mount();
      },
    };
  },
});
