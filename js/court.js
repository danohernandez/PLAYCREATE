function centerWorkTitle() {
  const space = document.querySelector('.court-space');
  if (!space) return;
  $('title').style.left = (space.parentElement.offsetLeft + space.offsetLeft + space.clientWidth / 2) + 'px';
  $('title').style.width = Math.min(500, space.clientWidth) + 'px';
}

function fitFrame() {
  const v = window.visualViewport;
  const w = v ? v.width : document.documentElement.clientWidth;
  const h = v ? v.height : document.documentElement.clientHeight;
  const scale = w / 1672;
  const frame = $('app-frame');
  frame.style.height = (h / scale) + 'px';
  frame.style.transform = 'scale(' + scale + ')';
  frame.style.left = (v ? v.offsetLeft : 0) + 'px';
  frame.style.top = (v ? v.offsetTop : 0) + 'px';
  centerWorkTitle();
}

window.addEventListener('resize', fitFrame);
window.addEventListener('orientationchange', () => setTimeout(fitFrame, 150));
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', fitFrame);
  window.visualViewport.addEventListener('scroll', fitFrame);
}

function projection(full) {
  return full ? { sx: 1, sy: 1, ox: 0, oy: 0, w: 600, h: 1060 } : { sx: 1, sy: 1, ox: 0, oy: 20, w: 600, h: 600 };
}

function offensiveScale() {
  return typeof matchMedia === 'function' && matchMedia('(hover:hover) and (pointer:fine)').matches ? 0.8 : 1;
}

function projectSceneElements(st, full) {
  const t = projection(full);
  return st.elements
    .filter(e => !(e.type === 'text' && activeCourtText?.id === e.id))
    .sort((a, b) => (a.type === 'highlight' ? 0 : 1) - (b.type === 'highlight' ? 0 : 1))
    .map(e => ({
      ...e,
      x: e.x * t.sx + t.ox,
      y: e.y * t.sy + t.oy,
      size: (e.size || 20) * (full ? 1 : 1.25) * (['player', 'defender'].includes(e.type) ? offensiveScale() : 1),
      ...(e.ex != null ? { ex: e.ex * t.sx + t.ox, ey: e.ey * t.sy + t.oy } : {}),
      ...(e.cx != null ? { cx: e.cx * t.sx + t.ox, cy: e.cy * t.sy + t.oy } : {})
    }));
}

function sceneSVG(st, full) {
  return (full ? courtBase(true) : referenceCourt()) + projectSceneElements(st, full).map(elementSVG).join('');
}

function coords(ev) {
  const pt = $('court').createSVGPoint();
  pt.x = ev.clientX;
  pt.y = ev.clientY;
  const p = pt.matrixTransform($('court').getScreenCTM().inverse());
  const t = projection(play().full);
  return {
    x: Math.max(25, Math.min(575, (p.x - t.ox) / t.sx)),
    y: Math.max(25, Math.min(play().full ? 1035 : 535, (p.y - t.oy) / t.sy))
  };
}

function isLineTool(t) {
  return ['move', 'pass', 'dribble', 'screen'].includes(t);
}

function curveControl(e) {
  return { x: e.cx ?? (e.x + e.ex) / 2, y: e.cy ?? (e.y + e.ey) / 2 };
}

function curveMidpoint(e) {
  const c = curveControl(e);
  return { x: (e.x + e.ex) / 4 + c.x / 2, y: (e.y + e.ey) / 4 + c.y / 2 };
}

function lineSamples(e) {
  const c = curveControl(e);
  const points = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const u = 1 - t;
    points.push(
      e.lineShape === 'angle'
        ? t < 0.5
          ? { x: e.x + (c.x - e.x) * t * 2, y: e.y + (c.y - e.y) * t * 2 }
          : { x: c.x + (e.ex - c.x) * (t - 0.5) * 2, y: c.y + (e.ey - c.y) * (t - 0.5) * 2 }
        : {
            x: u * u * e.x + 2 * u * t * c.x + t * t * e.ex,
            y: u * u * e.y + 2 * u * t * c.y + t * t * e.ey
          }
    );
  }
  return points;
}

function shapeLine(e, shape) {
  e.lineShape = shape;
  if (shape === 'straight') {
    delete e.cx;
    delete e.cy;
    return;
  }
  const dx = e.ex - e.x;
  const dy = e.ey - e.y;
  e.cx = Math.max(25, Math.min(575, (e.x + e.ex) / 2 - dy * 0.3));
  e.cy = Math.max(25, Math.min(play().full ? 1035 : 535, (e.y + e.ey) / 2 + dx * 0.3));
}

function inSelectionBox(e, box) {
  if (e.ex != null) {
    return lineSamples(e).some(
      p => p.x >= box.x - 5 && p.x <= box.x + box.w + 5 && p.y >= box.y - 5 && p.y <= box.y + box.h + 5
    );
  }
  const r = e.type === 'ball' ? (e.size || 20) * 0.6 : e.type === 'highlight' ? Math.max(e.rx || 40, e.ry || 40) : e.size || 20;
  return e.x + r >= box.x && e.x - r <= box.x + box.w && e.y + r >= box.y && e.y - r <= box.y + box.h;
}

function highlightSelectionSVG(e, t, handles) {
  const rx = e.rx || 40;
  const ry = e.ry || 40;
  const l = e.x - rx;
  const r = e.x + rx;
  const top = e.y - ry;
  const b = e.y + ry;
  let html =
    '<rect x="' + (l * t.sx + t.ox) + '" y="' + (top * t.sy + t.oy) + '" width="' + (rx * 2 * t.sx) + '" height="' + (ry * 2 * t.sy) +
    '" fill="none" stroke="#007AAD" stroke-width="1" stroke-opacity=".6" pointer-events="none"/>';
  if (handles) {
    const points = [
      ['nw', l, top],
      ['n', e.x, top],
      ['ne', r, top],
      ['e', r, e.y],
      ['se', r, b],
      ['s', e.x, b],
      ['sw', l, b],
      ['w', l, e.y]
    ];
    points.forEach(([handle, x, y]) => {
      const cursor =
        handle === 'n' || handle === 's'
          ? 'ns-resize'
          : handle === 'e' || handle === 'w'
            ? 'ew-resize'
            : handle === 'nw' || handle === 'se'
              ? 'nwse-resize'
              : 'nesw-resize';
      html +=
        '<circle data-resize-highlight="' + esc(e.id) + '" data-resize-side="' + handle + '" cx="' + (x * t.sx + t.ox) +
        '" cy="' + (y * t.sy + t.oy) + '" r="6" fill="white" stroke="#007AAD" stroke-width="2" style="cursor:' + cursor +
        '"><title>Arrastra para cambiar el tamaño</title></circle>';
    });
  }
  return html;
}

function resizeHighlight(original, handle, point, keepRatio = false) {
  let l = original.x - (original.rx || 40);
  let r = original.x + (original.rx || 40);
  let top = original.y - (original.ry || 40);
  let b = original.y + (original.ry || 40);
  const min = 12;
  if (handle.includes('w')) l = Math.min(point.x, r - min);
  if (handle.includes('e')) r = Math.max(point.x, l + min);
  if (handle.includes('n')) top = Math.min(point.y, b - min);
  if (handle.includes('s')) b = Math.max(point.y, top + min);
  if (keepRatio && handle.length === 2) {
    const width = (original.rx || 40) * 2;
    const height = (original.ry || 40) * 2;
    const scale = Math.max((r - l) / width, (b - top) / height, min / width, min / height);
    if (handle.includes('w')) l = r - width * scale;
    else r = l + width * scale;
    if (handle.includes('n')) top = b - height * scale;
    else b = top + height * scale;
  }
  return { x: (l + r) / 2, y: (top + b) / 2, rx: (r - l) / 2, ry: (b - top) / 2 };
}

var courtTextMeasureContext = null;

function courtTextBounds(e) {
  const font = (e.size || 20) * (play().full ? 1 : 1.25);
  if (!courtTextMeasureContext) {
    try {
      courtTextMeasureContext = document.createElement('canvas').getContext('2d');
    } catch (err) {}
  }
  let width;
  if (courtTextMeasureContext) {
    courtTextMeasureContext.font = (e.bold ? '700 ' : '400 ') + font + 'px Arial';
    width = courtTextMeasureContext.measureText(e.n || '').width;
  } else {
    width = String(e.n || '').length * font * 0.58;
  }
  width = Math.max(font * 0.6, width);
  const height = font * 1.2;
  return { left: e.align === 'start' ? e.x : e.x - width / 2, top: e.y - height / 2, width, height };
}

function textSelectionSVG(e, t) {
  const b = courtTextBounds(e);
  const frame = { ...e, x: b.left + b.width / 2, y: e.y, rx: b.width / 2 + 4, ry: b.height / 2 + 4 };
  const hit =
    '<rect data-move-text="' + esc(e.id) + '" x="' + ((b.left - 4) * t.sx + t.ox) + '" y="' + ((b.top - 4) * t.sy + t.oy) +
    '" width="' + ((b.width + 8) * t.sx) + '" height="' + ((b.height + 8) * t.sy) +
    '" fill="none" stroke="transparent" stroke-width="12" pointer-events="stroke" style="cursor:move"/>';
  return hit + highlightSelectionSVG(frame, t, true).replaceAll('data-resize-highlight=', 'data-resize-text=');
}

function resizeCourtText(original, side, point) {
  const b = original.bounds;
  const box = { x: b.left + b.width / 2, y: original.y, rx: b.width / 2 + 4, ry: b.height / 2 + 4 };
  const resized = resizeHighlight(box, side, point, false);
  const sx = Math.max(1, resized.rx * 2 - 8) / b.width;
  const sy = Math.max(1, resized.ry * 2 - 8) / b.height;
  const scale = side === 'n' || side === 's' ? sy : side === 'e' || side === 'w' ? sx : Math.max(sx, sy);
  const size = Math.max(10, Math.min(100, original.size * scale));
  const factor = size / original.size;
  const w = b.width * factor;
  const h = b.height * factor;
  const left = side.includes('w') ? b.left + b.width - w : side.includes('e') ? b.left : b.left + (b.width - w) / 2;
  const top = side.includes('n') ? b.top + b.height - h : side.includes('s') ? b.top : b.top + (b.height - h) / 2;
  return { size, x: original.align === 'start' ? left : left + w / 2, y: top + h / 2 };
}

function workspaceZoomGeometry(zoom, pan, point, center, frameScale, factor) {
  const next = Math.max(0.5, Math.min(4, zoom * factor));
  const ratio = next / zoom;
  return {
    zoom: next,
    pan: {
      x: pan.x + ((1 - ratio) * (point.x - center.x)) / frameScale,
      y: pan.y + ((1 - ratio) * (point.y - center.y)) / frameScale
    }
  };
}

function workspacePanLimits(root, space, zoom) {
  const x = Math.max(0, (root.offsetWidth * zoom - space.clientWidth) / 2, (root.offsetWidth * (zoom - 1)) / 2);
  const y = Math.max(0, (root.offsetHeight * zoom - space.clientHeight) / 2, (root.offsetHeight * (zoom - 1)) / 2);
  const extraDown = (y - -y) * 0.1;
  return { x: { min: -x, max: x }, y: { min: -y - extraDown, max: y } };
}

function updateWorkspaceScrollbars(space, limits, visible) {
  for (const axis of ['x', 'y']) {
    let bar = space.querySelector('.workspace-scrollbar-' + axis);
    if (!visible) {
      if (bar) bar.hidden = true;
      continue;
    }
    const horizontal = axis === 'x';
    const position = horizontal ? 'scrollLeft' : 'scrollTop';
    const extent = horizontal ? 'scrollWidth' : 'scrollHeight';
    const viewport = horizontal ? 'clientWidth' : 'clientHeight';
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'workspace-scrollbar workspace-scrollbar-' + axis;
      bar.tabIndex = 0;
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', horizontal ? 'Desplazar canchas horizontalmente' : 'Desplazar canchas verticalmente');
      const spacer = document.createElement('div');
      spacer.setAttribute('aria-hidden', 'true');
      bar.append(spacer);
      space.append(bar);
      bar.addEventListener('wheel', event => event.stopPropagation());
      bar.addEventListener('keydown', event => event.stopPropagation());
      bar.addEventListener('scroll', () => {
        if (bar.hidden || bar[position] === Number(bar.dataset.position)) return;
        const range = bar[extent] - bar[viewport];
        const min = Number(bar.dataset.min);
        const max = Number(bar.dataset.max);
        if (range > 0) {
          workspacePan[axis] = max - ((max - min) * bar[position]) / range;
          updateWorkspaceZoom();
        }
      });
    }
    bar.hidden = false;
    const { min, max } = limits[axis];
    const span = max - min;
    const range = Math.max(1, Math.ceil(span));
    bar.dataset.min = String(min);
    bar.dataset.max = String(max);
    bar.firstElementChild.style[horizontal ? 'width' : 'height'] = (bar[viewport] + range) + 'px';
    const target = span ? Math.round(((max - workspacePan[axis]) / span) * range) : 0;
    bar.dataset.position = String(target);
    if (bar[position] !== target) bar[position] = target;
  }
}

function updateWorkspaceZoom() {
  const key = play().id + ':' + play().full;
  if (workspaceViewKey !== key) {
    workspaceViewKey = key;
    workspaceZoom = 1;
    workspacePan = { x: 0, y: 0 };
  }
  const root = document.querySelector('.court-space .board');
  const space = document.querySelector('.court-space');
  const visible = workspaceZoom > 1 && play().steps.length > 0;
  const limits = workspacePanLimits(root, space, workspaceZoom);
  if (visible) {
    workspacePan.x = Math.max(limits.x.min, Math.min(limits.x.max, workspacePan.x));
    workspacePan.y = Math.max(limits.y.min, Math.min(limits.y.max, workspacePan.y));
  }
  updateWorkspaceScrollbars(space, limits, visible);
  root.style.transform = 'translate(' + workspacePan.x + 'px,' + workspacePan.y + 'px) scale(' + workspaceZoom + ')';
  root.style.transformOrigin = 'center center';
  let control = document.getElementById('workspace-zoom-reset');
  if (!control) {
    control = document.createElement('button');
    control.id = 'workspace-zoom-reset';
    control.className = 'workspace-zoom-reset';
    control.type = 'button';
    control.setAttribute('aria-label', 'Ajustar todas las canchas a la pantalla');
    control.title = 'Restablecer zoom y posición';
    space.append(control);
    control.onclick = () => resetWorkspaceZoom();
  }
  control.hidden = !play().steps.length;
  control.textContent = Math.round(workspaceZoom * 100) + '% · Ajustar';
}

function zoomWorkspaceAt(clientX, clientY, factor) {
  if (!play().steps.length) return;
  const rect = document.querySelector('.court-space .board').getBoundingClientRect();
  const frameScale = $('app-frame').getBoundingClientRect().width / 1672;
  const next = workspaceZoomGeometry(
    workspaceZoom,
    workspacePan,
    { x: clientX, y: clientY },
    { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
    frameScale,
    factor
  );
  workspaceZoom = next.zoom;
  workspacePan = next.pan;
  updateWorkspaceZoom();
}

function zoomWorkspaceCenter(factor) {
  const r = document.querySelector('.court-space').getBoundingClientRect();
  zoomWorkspaceAt(r.left + r.width / 2, r.top + r.height / 2, factor);
}

function resetWorkspaceZoom() {
  workspaceZoom = 1;
  workspacePan = { x: 0, y: 0 };
  updateWorkspaceZoom();
}

function scrollWorkspace(ev) {
  if (!play().steps.length) return;
  const frameScale = $('app-frame').getBoundingClientRect().width / 1672;
  const factor = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? document.querySelector('.court-space').clientHeight * frameScale : 1;
  let dx = ev.deltaX * factor;
  let dy = ev.deltaY * factor;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
  ev.preventDefault();
  if (ev.altKey) {
    zoomWorkspaceAt(ev.clientX, ev.clientY, Math.exp(-dy * 0.002));
    return;
  }
  if (ev.shiftKey && Math.abs(dx) < Math.abs(dy)) {
    dx = dy;
    dy = 0;
  }
  workspacePan = { x: workspacePan.x - dx / frameScale, y: workspacePan.y - dy / frameScale };
  updateWorkspaceZoom();
}

document.querySelector('.court-space').addEventListener('wheel', scrollWorkspace, { passive: false });
window.addEventListener('resize', () => {
  if (workspaceZoom > 1) updateWorkspaceZoom();
});

function beginWorkspaceZoom(ev) {
  if (!play().steps.length || ev.button !== 0) return;
  drag = {
    mode: 'workspaceZoom',
    clientX: ev.clientX,
    clientY: ev.clientY,
    pan: { ...workspacePan },
    frameScale: $('app-frame').getBoundingClientRect().width / 1672,
    moved: false,
    zoomOut: !!(ev.altKey || ev.ctrlKey || ev.metaKey)
  };
  $('court').setPointerCapture(ev.pointerId);
}

function moveWorkspaceZoom(ev) {
  if (Math.hypot(ev.clientX - drag.clientX, ev.clientY - drag.clientY) < 4 && !drag.moved) return;
  drag.moved = true;
  workspacePan = {
    x: drag.pan.x + (ev.clientX - drag.clientX) / drag.frameScale,
    y: drag.pan.y + (ev.clientY - drag.clientY) / drag.frameScale
  };
  document.querySelector('.court-space').classList.add('workspace-panning');
  updateWorkspaceZoom();
}

document.querySelector('.court-space').addEventListener(
  'pointerdown',
  ev => {
    if (tool !== 'zoom' || ev.button !== 0) return;
    if (ev.target.closest('#workspace-zoom-reset,.workspace-scrollbar,[data-remove-court],[data-add-court],[data-sheet-page]')) {
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    beginWorkspaceZoom(ev);
  },
  true
);

function courtSheetDimensions(count) {
  const columns = count > 1 ? 2 : 1;
  return { columns, rows: Math.max(1, Math.ceil(count / columns)) };
}

function courtSheetPage(p = play()) {
  const index = Math.floor(Math.max(0, p.steps.findIndex(st => st.id === sid)) / COURTS_PER_SHEET);
  const start = index * COURTS_PER_SHEET;
  return {
    start,
    index,
    count: Math.ceil(p.steps.length / COURTS_PER_SHEET),
    steps: p.steps.slice(start, start + COURTS_PER_SHEET)
  };
}

function courtTitle(p, st) {
  return typeof st.courtTitle === 'string' ? st.courtTitle : p.name;
}

function selectSheetCourt(id) {
  if (!play().steps.some(st => st.id === id)) return;
  if (activeCourtText) finishCourtText(false);
  if (document.activeElement.matches('[data-court-note-editor]')) finishCourtNote(document.activeElement);
  sid = id;
  focus = null;
  editorSelection.clear();
  lineDraft = null;
  marquee = null;
  drag = null;
  shapePaletteVisibleId = null;
  deleteContext = 'steps';
  render({ keepLibrary: true });
  document.querySelector('.court-panel.active')?.scrollIntoView({ block: 'nearest' });
}

function addCourtSequence() {
  const p = play();
  if (!p.id || (p.full && p.steps.length)) return;
  if (activeCourtText) finishCourtText(false);
  const page = courtSheetPage(p);
  if (page.steps.length >= COURTS_PER_SHEET) return;
  const source = page.steps.at(-1) || step();
  insertCopiedStep(continuationStep(source, p.full), p.full, page.start + page.steps.length - 1, 'Secuencia');
}

function changeCourtSheetPage(delta) {
  const p = play();
  const page = courtSheetPage(p);
  const target = p.steps[(page.index + delta) * COURTS_PER_SHEET];
  if (target) selectSheetCourt(target.id);
}

function canEditCourtFields() {
  return tool === 'select' || tool === 'text';
}

function syncCourtTextAvailability() {
  const space = document.querySelector('.court-space');
  const editable = canEditCourtFields();
  space.classList.toggle('court-fields-locked', !editable);
  for (const field of space.querySelectorAll('[data-court-title],[data-edit-court-note],[data-court-note-editor]')) {
    if (!editable && field === document.activeElement) field.blur();
    if (field.matches('input,textarea')) field.readOnly = !editable;
    if (editable) field.removeAttribute('tabindex');
    else field.tabIndex = -1;
  }
}

function courtNoteMarkup(st, number) {
  const notes = String(st.notes || '');
  const empty = !notes.trim();
  return (
    '<div class="court-note-box"><button type="button" data-edit-court-note data-empty="' + empty +
    '" aria-label="Editar nota de la cancha ' + number + '">' + esc(empty ? 'Escribir nota…' : notes) +
    '</button><textarea data-court-note-editor="' + esc(st.id) + '" aria-label="Nota de la cancha ' + number +
    '" aria-description="Enter para guardar. Shift más Enter para un salto de renglón." placeholder="Escribe la nota…" hidden>' +
    esc(notes) + '</textarea></div>'
  );
}

function finishCourtNote(input, options = {}) {
  if (input.hidden) return;
  const box = input.closest('.court-note-box');
  const view = box.querySelector('[data-edit-court-note]');
  const target = play().steps.find(st => st.id === input.dataset.courtNoteEditor);
  if (target) {
    if (!options.cancel && String(target.notes || '') !== input.value) {
      checkpoint();
      target.notes = input.value;
      save();
    }
    const value = String(target.notes || '');
    const empty = !value.trim();
    view.textContent = empty ? 'Escribir nota…' : value;
    view.dataset.empty = String(empty);
    input.value = value;
  }
  input.hidden = true;
  view.hidden = false;
  if (options.focus) view.focus({ preventScroll: true });
}

function renderCourtSheet() {
  const court = $('court');
  const root = document.querySelector('.court-space .board');
  if (!root || !court) return;
  const p = play();
  const page = courtSheetPage(p);
  const multi = !!p.id && !p.full && p.steps.length > 1;
  root.classList.toggle('court-sheet', multi);
  const { columns, rows } = courtSheetDimensions(page.steps.length);
  root.style.setProperty('--court-columns', String(columns));
  root.style.setProperty('--court-rows', String(rows));
  root.style.setProperty('--court-navigation', multi && page.count > 1 ? '28px' : '0px');
  root.classList.toggle('has-sheet-navigation', multi && page.count > 1);
  const visible = multi ? page.steps : p.id && step().id ? [step()] : [];
  const key = JSON.stringify([p.id, p.full, multi, page.start, sid, visible.map(st => [st.id, st.name, courtTitle(p, st)]), p.steps.length]);
  if (key !== courtSheetKey) {
    courtSheetKey = key;
    const t = projection(p.full);
    court.style.display = visible.length ? '' : 'none';
    root.innerHTML =
      (!visible.length && p.id
        ? '<div class="court-empty"><button type="button" data-add-court class="restore-court-sequence" aria-label="Agregar cancha">+ Agregar cancha</button></div>'
        : '') +
      (multi && page.count > 1
        ? '<div class="court-sheet-heading"><span>Hoja ' + (page.index + 1) + ' / ' + page.count + '</span>' +
          '<button type="button" data-sheet-page="-1" ' + (page.index === 0 ? 'disabled' : '') + ' aria-label="Hoja anterior">Anterior</button>' +
          '<button type="button" data-sheet-page="1" ' + (page.index + 1 === page.count ? 'disabled' : '') + ' aria-label="Hoja siguiente">Siguiente</button></div>'
        : '') +
      visible
        .map(
          (st, i) =>
            '<section class="court-panel ' + (st.id === sid ? 'active' : '') + '" data-court-step="' + esc(st.id) +
            '" tabindex="0" role="group" aria-label="Cancha ' + (page.start + i + 1) + '">' +
            '<button type="button" class="remove-court-sequence" data-remove-court="' + esc(st.id) +
            '" title="Eliminar cancha" aria-label="Eliminar cancha ' + (page.start + i + 1) + '">×</button>' +
            '<div class="court-title-box"><input data-court-title="' + esc(st.id) + '" aria-label="Título de la cancha ' +
            (page.start + i + 1) + '" maxlength="100" value="' + esc(courtTitle(p, st)) + '"></div>' +
            '<div class="court-panel-drawing">' +
            (st.id === sid
              ? ''
              : '<svg data-sheet-preview="' + esc(st.id) + '" viewBox="0 0 ' + t.w + ' ' + t.h + '" preserveAspectRatio="xMidYMid meet">' +
                sceneSVG(st, p.full) + '</svg>') +
            (!p.full && i === visible.length - 1 && page.steps.length < COURTS_PER_SHEET
              ? '<button type="button" class="add-court-sequence" data-add-court title="Agregar media cancha como siguiente secuencia" aria-label="Agregar media cancha como siguiente secuencia">+</button>'
              : '') +
            '</div>' + courtNoteMarkup(st, page.start + i + 1) + '</section>'
        )
        .join('');
    syncCourtTextAvailability();
    const active = [...root.querySelectorAll('[data-court-step]')].find(el => el.dataset.courtStep === sid);
    if (active) active.querySelector('.court-panel-drawing').prepend(court);
    else root.append(court);

    root.onchange = ev => {
      const id = ev.target.dataset.courtTitle;
      if (!id) return;
      const target = p.steps.find(item => item.id === id);
      if (!target) return;
      const name = ev.target.value.trim();
      if (name !== courtTitle(p, target)) {
        checkpoint();
        if (name) target.courtTitle = name;
        else delete target.courtTitle;
        save();
      }
      ev.target.value = courtTitle(p, target);
    };

    root.querySelectorAll('[data-court-note-editor]').forEach(input => {
      input.onblur = () => finishCourtNote(input);
      input.closest('.court-note-box').addEventListener('wheel', event => {
        if (tool !== 'zoom' && !event.altKey) event.stopPropagation();
      });
    });

    root.onkeydown = ev => {
      if (ev.target.matches('[data-court-note-editor]')) {
        if (ev.isComposing) return;
        if ((ev.key === 'Enter' && !ev.shiftKey) || ev.key === 'Escape') {
          ev.preventDefault();
          ev.stopPropagation();
          finishCourtNote(ev.target, { cancel: ev.key === 'Escape', focus: true });
        }
        return;
      }
      if (!ev.target.matches('[data-court-title]')) return;
      if (ev.key === 'Enter') {
        ev.preventDefault();
        ev.target.blur();
      }
      if (ev.key === 'Escape') {
        const target = p.steps.find(item => item.id === ev.target.dataset.courtTitle);
        if (target) ev.target.value = courtTitle(p, target);
        ev.preventDefault();
        ev.target.blur();
      }
    };

    root.onpointerdown = ev => {
      if (ev.target.closest('button,input,textarea')) return;
      const panel = ev.target.closest('[data-court-step]');
      if (panel && panel.dataset.courtStep !== sid) {
        ev.preventDefault();
        ev.stopPropagation();
        selectSheetCourt(panel.dataset.courtStep);
      }
    };

    root.onclick = ev => {
      const note = ev.target.closest('[data-edit-court-note]');
      if (note) {
        if (!canEditCourtFields()) return;
        const input = note.parentElement.querySelector('[data-court-note-editor]');
        note.hidden = true;
        input.hidden = false;
        input.focus({ preventScroll: true });
        input.setSelectionRange(input.value.length, input.value.length);
        return;
      }
      const remove = ev.target.closest('[data-remove-court]');
      if (remove) {
        ev.preventDefault();
        ev.stopPropagation();
        deleteStep(remove.dataset.removeCourt);
        return;
      }
      if (ev.target.closest('[data-add-court]')) {
        ev.preventDefault();
        ev.stopPropagation();
        addCourtSequence();
        return;
      }
      const pager = ev.target.closest('[data-sheet-page]');
      if (pager) {
        changeCourtSheetPage(Number(pager.dataset.sheetPage));
        return;
      }
      const panel = ev.target.closest('[data-court-step]');
      if (panel && !editorSelection.size && !focus) {
        deleteContext = 'steps';
      }
    };

    root.onfocusin = ev => {
      if (ev.target.matches('[data-court-step]')) {
        if (ev.target.dataset.courtStep !== sid) selectSheetCourt(ev.target.dataset.courtStep);
        deleteContext = 'steps';
      }
    };
    root.ondblclick = null;
  }

  root.querySelectorAll('[data-sheet-preview]').forEach(svg => {
    const st = p.steps.find(item => item.id === svg.dataset.sheetPreview);
    if (st) svg.innerHTML = sceneSVG(st, p.full);
  });
}

function board() {
  renderCourtSheet();
  updateWorkspaceZoom();
  const p = play();
  const st = step();
  const t = projection(p.full);
  const court = $('court');
  court.setAttribute('viewBox', '0 0 ' + t.w + ' ' + t.h);
  let html = sceneSVG(st, p.full);
  const ids = new Set([...editorSelection, ...(focus ? [focus] : [])]);
  st.elements
    .filter(e => ids.has(e.id))
    .forEach(e => {
      if (e.type === 'text') {
        html += textSelectionSVG(e, t);
      } else if (e.type === 'highlight') {
        html += highlightSelectionSVG(e, t, e.id === focus && (tool === 'select' || tool === 'highlight'));
      } else if (e.ex != null) {
        const pts = lineSamples(e);
        html +=
          '<path d="M' + pts.map(q => (q.x * t.sx + t.ox) + ' ' + (q.y * t.sy + t.oy)).join(' L') +
          '" fill="none" stroke="#007AAD" stroke-opacity=".6" stroke-width="' + ((e.width || 3) + 5) + '" pointer-events="none"/>';
      } else {
        const r = (e.size || 20) * (p.full ? 1 : 1.25) * (['player', 'defender'].includes(e.type) ? offensiveScale() : 1) + 6;
        html +=
          '<circle cx="' + (e.x * t.sx + t.ox) + '" cy="' + (e.y * t.sy + t.oy) + '" r="' + r +
          '" fill="none" stroke="#007AAD" stroke-dasharray="4 3" pointer-events="none"/>';
      }
    });

  const focused = st.elements.find(e => e.id === focus);
  if (focused?.ex != null && (tool === 'select' || isLineTool(tool))) {
    const middle = curveMidpoint(focused);
    for (const [handle, q, r, color] of [
      ['start', { x: focused.x, y: focused.y }, 8, '#007AAD'],
      ['end', { x: focused.ex, y: focused.ey }, 8, '#007AAD'],
      ['curve', middle, 12, '#00AFC4']
    ]) {
      html +=
        '<circle data-handle="' + handle + '" cx="' + (q.x * t.sx + t.ox) + '" cy="' + (q.y * t.sy + t.oy) +
        '" r="' + r + '" fill="' + color + '" stroke="white" stroke-width="2.5" style="cursor:grab"><title>' +
        (handle === 'curve' ? 'Arrastra para curvar' : 'Arrastra para ajustar el extremo') + '</title></circle>';
    }
  }

  if (lineDraft) {
    html +=
      '<g opacity=".65" pointer-events="none">' +
      elementSVG({
        ...lineDraft,
        id: 'draft',
        x: lineDraft.x * t.sx + t.ox,
        y: lineDraft.y * t.sy + t.oy,
        ex: lineDraft.ex * t.sx + t.ox,
        ey: lineDraft.ey * t.sy + t.oy
      }) +
      '</g><circle cx="' + (lineDraft.x * t.sx + t.ox) + '" cy="' + (lineDraft.y * t.sy + t.oy) +
      '" r="7" fill="#007AAD" pointer-events="none"/>';
  }

  if (marquee) {
    const a = marquee.start;
    const b = marquee.end;
    html +=
      '<rect x="' + (Math.min(a.x, b.x) * t.sx + t.ox) + '" y="' + (Math.min(a.y, b.y) * t.sy + t.oy) +
      '" width="' + (Math.abs(a.x - b.x) * t.sx) + '" height="' + (Math.abs(a.y - b.y) * t.sy) +
      '" fill="#007AAD" fill-opacity=".12" stroke="#007AAD" stroke-width="1.5" stroke-dasharray="5 3" pointer-events="none"/>';
  }

  court.innerHTML = html;
  centerWorkTitle();
}
