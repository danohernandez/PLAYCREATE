const toolPaths = {
  zoom: '<circle cx="10" cy="10" r="7"/><path d="M15 15L22 22M6 10H14M10 6V14"/>',
  marker: '<path d="M10 3L7 21M17 3L14 21M4 9H21M3 15H20"/>',
  highlight: '<circle cx="9" cy="9" r="6"/><rect x="10" y="10" width="11" height="11" rx="1"/>',
  cone: '<path d="M12 3L19 19H5Z M4 19H20L22 22H2Z"/><path d="M9.5 9H14.5M7.5 14H16.5"/>',
  select: '<path d="M5 3L19 14L12 15L9 22Z" fill="currentColor"/>',
  player: '<circle cx="12" cy="12" r="9"/><text x="12" y="16" text-anchor="middle" font-size="12" fill="currentColor" stroke="none">1</text>',
  defender: '<path d="M5 5L19 19M19 5L5 19"/>',
  ball: '<g transform="translate(12 12) rotate(-20)"><circle r="9" stroke-width="1.7"/><path d="M-9 0H9M0-9V9M-6.364-6.364C-2.52-4.32-2.52 4.32-6.364 6.364M6.364-6.364C2.52-4.32 2.52 4.32 6.364 6.364" stroke-width="1.2"/></g>',
  move: '<path d="M3 20Q5 5 20 5M14 2L21 5L18 12"/>',
  pass: '<path d="M2 12H19" stroke-dasharray="3 3"/><path d="M15 6L21 12L15 18"/>',
  dribble: '<path d="M2 14L4 9L7 16L10 8L13 15L16 10H18"/><path d="M17 6L23 10L17 14Z" fill="currentColor" stroke="none"/>',
  screen: '<path d="M3 12H19M19 4V20"/>',
  text: '<path d="M4 5V3H20V5M12 3V21M8 21H16"/>',
  delete: '<path d="M4 6H20M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17"/>'
};

function toolIcon(id) {
  if (id === 'highlight') {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">' +
      (annotationKind === 'zone' ? '<rect x="4" y="4" width="16" height="16" rx=".5"/>' : '<circle cx="12" cy="12" r="8"/>') +
      '</svg>'
    );
  }
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    toolPaths[id] +
    '</svg>'
  );
}

const toolList = [
  ['select', '↖ Seleccionar'],
  ['zoom', '⌕ Zoom'],
  ['player', '● Jugador'],
  ['defender', 'X1 Defensor'],
  ['ball', '◉ Balón'],
  ['cone', '△ Conos'],
  ['move', '↗ Movimiento'],
  ['pass', '⇢ Pase'],
  ['dribble', '〰 Bote'],
  ['screen', '⊥ Bloqueo'],
  ['marker', '# Entrega mano a mano'],
  ['text', 'T Texto'],
  ['highlight', '◎ Resaltar'],
  ['delete', '⌫ Borrar']
];

const toolShortcutHint = {
  text: ' (T)',
  select: ' (V)',
  player: ' (O)',
  defender: ' (D)',
  ball: ' (B)',
  cone: ' (C)',
  highlight: ' (R)',
  pass: ' (P)',
  zoom: ' (Z)'
};

function setTool(t, options = {}) {
  shapePaletteVisibleId = null;
  if (t !== tool) {
    lineDraft = null;
    marquee = null;
    editorSelection.clear();
    focus = null;
  }
  tool = t;
  $('court').style.cursor = t === 'select' ? 'default' : t === 'text' ? 'text' : t === 'zoom' ? 'zoom-in' : 'crosshair';
  $('court').dataset.tool = t;
  closeCourtTextFormat();
  closeShapeToolMenu();
  if (options.keepTools) {
    $('tools').querySelectorAll('[data-tool]').forEach(button => button.classList.toggle('active', button.dataset.tool === t));
  } else {
    $('tools').innerHTML = toolList
      .map(([id, label]) => {
        const cleanLabel = label.replace(/^[^ ]+ /, '');
        const caret =
          id === 'highlight'
            ? '<i class="shape-tool-caret" data-shape-picker aria-hidden="true"></i>'
            : isLineTool(id)
              ? '<i class="shape-tool-caret" data-line-picker title="Color del trazo" aria-hidden="true"></i>'
              : '';
        return (
          '<button class="' + (id === t ? 'active' : '') + '" data-tool="' + id + '" title="' + cleanLabel +
          (toolShortcutHint[id] || '') + '" aria-label="' + cleanLabel + '">' + toolIcon(id) + caret + '<span>' + cleanLabel + '</span></button>'
        );
      })
      .join('');
  }
  syncCourtTextAvailability();
  renderAnnotationOptions();
}

const lineColorOptions = [
  ['Negro', '#000000'],
  ['Rojo', '#C42636'],
  ['Azul', '#185ACC'],
  ['Celeste', '#007AAD'],
  ['Verde', '#18794E'],
  ['Amarillo', '#C28A00'],
  ['Naranja', '#C65012'],
  ['Morado', '#7842B7']
];

function lineToolColor(type) {
  const color = state.lineToolColors?.[type];
  return /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#000000';
}

function closeShapeToolMenu() {
  const menu = $('shape-tool-menu');
  if (menu) menu.hidden = true;
}

function showToolMenu(type) {
  let menu = $('shape-tool-menu');
  if (!menu) {
    menu = document.createElement('div');
    menu.id = 'shape-tool-menu';
    menu.className = 'shape-tool-menu';
    menu.setAttribute('role', 'menu');
    $('app-frame').append(menu);
  }
  menu.hidden = false;
  menu.dataset.tool = type;
  return menu;
}

function positionToolMenu(menu, button) {
  const rect = button.getBoundingClientRect();
  const frame = $('app-frame');
  const bounds = frame.getBoundingClientRect();
  const scale = bounds.width / 1672;
  menu.style.left = Math.max(8, Math.min(1672 - menu.offsetWidth - 8, (rect.right - bounds.left) / scale + 8)) + 'px';
  menu.style.top = Math.max(8, Math.min(frame.clientHeight - menu.offsetHeight - 8, (rect.top - bounds.top) / scale)) + 'px';
}

function toggleShapeToolMenu() {
  let menu = $('shape-tool-menu');
  if (menu && !menu.hidden && menu.dataset.tool === 'highlight') {
    closeShapeToolMenu();
    return;
  }
  menu = showToolMenu('highlight');
  menu.innerHTML = [
    ['circle', 'Círculo'],
    ['zone', 'Cuadrado']
  ]
    .map(
      ([kind, label]) =>
        '<button type="button" role="menuitemradio" aria-checked="' + (annotationKind === kind) + '" data-shape-kind="' + kind +
        '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">' +
        (kind === 'circle' ? '<circle cx="12" cy="12" r="8"/>' : '<rect x="4" y="4" width="16" height="16"/>') +
        '</svg><span>' + label + '</span></button>'
    )
    .join('');
  positionToolMenu(menu, $('tools').querySelector('[data-tool="highlight"]'));
  menu.onpointerdown = ev => ev.preventDefault();
  menu.onclick = ev => {
    const kind = ev.target.closest('[data-shape-kind]')?.dataset.shapeKind;
    if (!['circle', 'zone'].includes(kind)) return;
    annotationKind = kind;
    setTool('highlight');
    board();
  };
}

function toggleLineToolMenu(button) {
  const type = button?.dataset.tool;
  if (!isLineTool(type)) return;
  const current = $('shape-tool-menu');
  if (current && !current.hidden && current.dataset.tool === type) {
    closeShapeToolMenu();
    return;
  }
  const menu = showToolMenu(type);
  const selection = step().elements.filter(e => e.type === type && (editorSelection.has(e.id) || focus === e.id));
  const selectedColor = selection.length === 1 ? selection[0].color || '#000000' : lineToolColor(type);
  menu.innerHTML = lineColorOptions
    .map(
      ([label, color]) =>
        '<button type="button" role="menuitemradio" aria-checked="' + (selectedColor.toUpperCase() === color) +
        '" data-line-color="' + color + '"><i class="line-color-chip" style="--chip-color:' + color + '"></i>' + label + '</button>'
    )
    .join('');
  positionToolMenu(menu, button);
  menu.onpointerdown = null;
  menu.onclick = event => {
    const color = event.target.closest('[data-line-color]')?.dataset.lineColor;
    if (!color) return;
    const changed = selection.filter(line => line.color !== color);
    if (changed.length) checkpoint();
    state.lineToolColors = { ...state.lineToolColors, [type]: color };
    changed.forEach(line => (line.color = color));
    if (changed.length) {
      closeShapeToolMenu();
      render({ keepLibrary: true });
    } else {
      setTool(type);
      save();
    }
  };
  (menu.querySelector('[aria-checked="true"]') || menu.querySelector('button'))?.focus();
}

$('tools').onclick = ev => {
  if (ev.target.closest('[data-line-picker]')) {
    toggleLineToolMenu(ev.target.closest('[data-tool]'));
    return;
  }
  if (ev.target.closest('[data-shape-picker]')) {
    toggleShapeToolMenu();
    return;
  }
  const t = ev.target.closest('[data-tool]')?.dataset.tool;
  if (t) {
    if (t === 'delete' && step().elements.some(e => editorSelection.has(e.id) || e.id === focus)) deleteElement();
    setTool(t);
  }
};

$('tools').addEventListener('keydown', ev => {
  if (!ev.altKey || ev.key !== 'ArrowDown') return;
  const button = ev.target.closest('[data-tool]');
  const type = button?.dataset.tool;
  if (type === 'highlight') {
    ev.preventDefault();
    toggleShapeToolMenu();
  } else if (isLineTool(type)) {
    ev.preventDefault();
    toggleLineToolMenu(button);
  }
});

document.addEventListener(
  'pointerdown',
  ev => {
    if (!ev.target.closest('#shape-tool-menu,[data-shape-picker],[data-line-picker]')) closeShapeToolMenu();
  },
  true
);
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') closeShapeToolMenu();
});

function selectedCourtShape() {
  const e = step().elements.find(el => el.id === focus);
  return e?.type === 'highlight' && editorSelection.size <= 1 ? e : null;
}

function hideShapePaletteForDrag() {
  if (!selectedCourtShape()) return;
  shapePaletteVisibleId = null;
  lastCourtShapeClick = null;
  const box = $('annotation-options');
  if (box) box.hidden = true;
}

function renderAnnotationOptions() {
  let box = $('annotation-options');
  if (!box) {
    box = document.createElement('div');
    box.id = 'annotation-options';
    box.className = 'annotation-options';
  }
  const shape = selectedCourtShape();
  box.hidden = !(shape && (tool === 'select' || tool === 'highlight') && shapePaletteVisibleId === shape.id);
  if (box.hidden) return;
  box.innerHTML =
    '<div class="annotation-colors">' +
    ['#E45454', '#E99A21', '#007AAD', '#259763', '#875AC7', '#0C1D32']
      .map(
        c =>
          '<button type="button" data-annotation-color="' + c + '" style="background:' + c + '" class="' +
          (shape.color === c ? 'chosen' : '') + '" aria-label="Color ' + c + '" aria-pressed="' + (shape.color === c) + '"></button>'
      )
      .join('') +
    '</div>';
  $('app-frame').append(box);
  const t = projection(play().full);
  const pt = $('court').createSVGPoint();
  pt.x = shape.x * t.sx + t.ox;
  pt.y = (shape.y - (shape.ry || 40)) * t.sy + t.oy;
  const pos = pt.matrixTransform($('court').getScreenCTM());
  const frame = $('app-frame').getBoundingClientRect();
  const scale = frame.width / 1672;
  const width = box.offsetWidth || 246;
  const height = box.offsetHeight || 56;
  box.style.left = Math.max(8, Math.min(1672 - width - 8, (pos.x - frame.left) / scale - width / 2)) + 'px';
  box.style.top = Math.max(8, (pos.y - frame.top) / scale - height - 12) + 'px';
  box.onpointerdown = ev => ev.preventDefault();
  box.onclick = ev => {
    const color = ev.target.closest('[data-annotation-color]')?.dataset.annotationColor;
    if (!color) return;
    annotationColor = color;
    const current = selectedCourtShape();
    if (current && current.color !== color) {
      checkpoint();
      current.color = color;
      render({ keepLibrary: true });
    } else {
      renderAnnotationOptions();
    }
  };
}

function selectedCourtText() {
  const e = step().elements.find(el => el.id === focus);
  return e?.type === 'text' ? e : null;
}

function closeCourtTextFormat() {
  courtTextFormatOpen = false;
  const box = $('court-text-format');
  if (box) box.hidden = true;
}

function selectCourtTextForEditing() {
  if (!activeCourtText) return;
  const input = activeCourtText.input;
  input.focus();
  const range = document.createRange();
  range.selectNodeContents(input);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  showCourtTextFormat();
}

function showCourtTextFormat() {
  if (!activeCourtText) return;
  courtTextFormatOpen = true;
  let box = $('court-text-format');
  if (!box) {
    box = document.createElement('div');
    box.id = 'court-text-format';
    box.className = 'court-text-format';
    box.setAttribute('role', 'toolbar');
    box.setAttribute('aria-label', 'Formato del texto');
    $('app-frame').append(box);
  }
  const d = activeCourtText;
  box.hidden = false;
  box.innerHTML =
    [
      ['bold', 'Negrita', '<b>N</b>'],
      ['underline', 'Subrayado', '<u>S</u>'],
      ['strike', 'Tachado', '<s>T</s>']
    ]
      .map(
        ([key, label, icon]) =>
          '<button type="button" data-text-format="' + key + '" title="' + label + '" aria-label="' + label +
          '" aria-pressed="' + !!d[key] + '">' + icon + '</button>'
      )
      .join('') +
    '<span class="text-format-divider"></span>' +
    ['#0C1D32', '#E45454', '#E99A21', '#007AAD', '#259763', '#875AC7']
      .map(
        c =>
          '<button type="button" data-text-color="' + c + '" class="text-color" style="--swatch:' + c + '" title="Color ' + c +
          '" aria-label="Color ' + c + '" aria-pressed="' + (d.color === c) + '"></button>'
      )
      .join('');
  const frame = $('app-frame').getBoundingClientRect();
  const r = d.input.getBoundingClientRect();
  const scale = frame.width / 1672;
  const width = box.offsetWidth || 324;
  const height = box.offsetHeight || 44;
  box.style.left = Math.max(8, Math.min(1672 - width - 8, (r.left - frame.left) / scale)) + 'px';
  const y = (r.top - frame.top) / scale;
  box.style.top = (y > height + 12 ? y - height - 8 : (r.bottom - frame.top) / scale + 8) + 'px';
  box.onpointerdown = ev => ev.preventDefault();
  box.onclick = ev => {
    const btn = ev.target.closest('button');
    if (!btn || !activeCourtText) return;
    const key = btn.dataset.textFormat;
    const color = btn.dataset.textColor;
    if (key) applyCourtTextFormat({ [key]: !activeCourtText[key] });
    if (color) applyCourtTextFormat({ color });
    showCourtTextFormat();
    activeCourtText.input.focus();
  };
}

function applyCourtTextFormat(values) {
  if (values.color) courtTextColor = values.color;
  if (values.size) courtTextSize = values.size;
  if (values.bold != null) courtTextBold = values.bold;
  if (activeCourtText) {
    Object.assign(activeCourtText, values);
    styleCourtTextEditor();
    return;
  }
  const e = selectedCourtText();
  if (e) {
    checkpoint();
    Object.assign(e, values);
    board();
    save();
  }
}

function styleCourtTextEditor() {
  const d = activeCourtText;
  if (!d) return;
  d.input.style.setProperty('--court-text-color', d.color);
  d.input.style.textDecoration = [d.underline ? 'underline' : '', d.strike ? 'line-through' : ''].filter(Boolean).join(' ') || 'none';
  d.input.style.fontWeight = d.bold ? '700' : '400';
  d.input.style.fontSize = (d.size * d.screenScale) + 'px';
}

function finishCourtText(cancel = false) {
  if (!activeCourtText) return;
  const draft = activeCourtText;
  activeCourtText = null;
  closeCourtTextFormat();
  setTool('select', { keepTools: true });
  const selection = window.getSelection();
  if (selection && (draft.input.contains?.(selection.anchorNode) || draft.input.contains?.(selection.focusNode))) {
    selection.removeAllRanges();
  }
  const value = draft.input.textContent.trim().slice(0, 120);
  const p = state.plays.find(item => item.id === draft.pid);
  const st = p?.steps.find(item => item.id === draft.sid);
  draft.input.remove();
  if (!cancel && value && st) {
    let e = st.elements.find(item => item.id === draft.id);
    if (
      !e ||
      e.n !== value ||
      !!e.bold !== draft.bold ||
      e.size !== draft.size ||
      e.color !== draft.color ||
      !!e.underline !== !!draft.underline ||
      !!e.strike !== !!draft.strike
    ) {
      checkpoint();
      if (e) {
        Object.assign(e, {
          n: value,
          bold: draft.bold,
          underline: !!draft.underline,
          strike: !!draft.strike,
          size: draft.size,
          color: draft.color
        });
      } else {
        e = {
          id: uid(),
          type: 'text',
          x: draft.x,
          y: draft.y,
          n: value,
          size: draft.size,
          color: draft.color,
          bold: draft.bold,
          underline: !!draft.underline,
          strike: !!draft.strike,
          align: 'start'
        };
        st.elements.push(e);
      }
    }
    if (pid === draft.pid && sid === draft.sid) {
      focus = e.id;
      editorSelection = new Set([e.id]);
    }
  }
  board();
  save();
  const thumbnail = [...$('steps').querySelectorAll('[data-step]')].find(el => el.dataset.step === draft.sid)?.querySelector('svg');
  if (thumbnail && st) thumbnail.innerHTML = sceneSVG(st, p.full);
  renderAnnotationOptions();
}

function beginCourtText(point, id) {
  if (activeCourtText) finishCourtText(false);
  const existing = step().elements.find(e => e.id === id && e.type === 'text');
  const p = existing ? { x: existing.x, y: existing.y } : point;
  const t = projection(play().full);
  const svg = $('court');
  const pt = svg.createSVGPoint();
  const size = existing?.size || courtTextSize;
  const displaySize = size * (play().full ? 1 : 1.25);
  const bounds = existing ? courtTextBounds(existing) : null;
  pt.x = (bounds ? bounds.left : p.x) * t.sx + t.ox;
  pt.y = (p.y - displaySize * 0.6) * t.sy + t.oy;
  const screen = pt.matrixTransform(svg.getScreenCTM());
  const frame = $('app-frame');
  const rect = frame.getBoundingClientRect();
  const scale = rect.width / 1672;
  const matrix = svg.getScreenCTM();
  const screenScale = ((play().full ? 1 : 1.25) * (Math.abs(matrix.a) || scale)) / scale;
  const input = document.createElement('span');
  input.className = 'court-text-editor notranslate';
  input.contentEditable = 'plaintext-only';
  input.spellcheck = false;
  input.textContent = existing?.n || '';
  input.setAttribute('role', 'textbox');
  input.setAttribute('aria-label', 'Escribir texto en cancha');
  input.setAttribute('translate', 'no');
  input.style.left = ((screen.x - rect.left) / scale) + 'px';
  input.style.top = ((screen.y - rect.top) / scale) + 'px';
  frame.append(input);
  activeCourtText = {
    pid,
    sid,
    id: existing?.id || null,
    x: p.x,
    y: p.y,
    input,
    size,
    color: existing?.color || courtTextColor,
    bold: !!(existing?.bold ?? courtTextBold),
    underline: !!existing?.underline,
    strike: !!existing?.strike,
    screenScale
  };
  editorSelection.clear();
  focus = null;
  board();
  styleCourtTextEditor();
  renderAnnotationOptions();
  input.addEventListener('keydown', ev => {
    ev.stopImmediatePropagation();
    if (ev.isComposing) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'b') {
      ev.preventDefault();
      applyCourtTextFormat({ bold: !activeCourtText.bold });
      if (courtTextFormatOpen) showCourtTextFormat();
    }
    if (ev.key === 'Enter') {
      ev.preventDefault();
      finishCourtText(false);
    }
    if (ev.key === 'Escape') {
      ev.preventDefault();
      finishCourtText(true);
    }
  });
  input.addEventListener('mousedown', ev => {
    if (ev.detail > 1) ev.preventDefault();
  });
  input.addEventListener('dblclick', ev => {
    ev.preventDefault();
    selectCourtTextForEditing();
  });
  input.addEventListener('blur', () => finishCourtText(false));
  input.focus();
  if (existing) {
    const range = document.createRange();
    range.selectNodeContents(input);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
}

$('court').addEventListener('dblclick', ev => {
  const id = ev.target.closest('[data-id]')?.dataset.id;
  const e = step().elements.find(el => el.id === id);
  if (e?.type === 'text' && (tool === 'select' || tool === 'text')) {
    ev.preventDefault();
    beginCourtText({ x: e.x, y: e.y }, id);
    selectCourtTextForEditing();
  }
});

function commitDraftLine(p) {
  if (!lineDraft || Math.hypot(p.x - lineDraft.x, p.y - lineDraft.y) < 4) return false;
  checkpoint();
  const e = { ...lineDraft, id: uid(), ex: p.x, ey: p.y, lineShape: 'straight' };
  step().elements.push(e);
  focus = e.id;
  editorSelection = new Set([e.id]);
  lineDraft = null;
  drag = null;
  render();
  return true;
}

$('court').onpointerdown = ev => {
  if (ev.button !== 0 || !play().id || !step().id) return;
  ev.preventDefault();
  shapePaletteVisibleId = null;
  if (document.activeElement.closest('#steps [data-step]')) document.activeElement.blur();
  const p = coords(ev);
  const id = ev.target.closest('[data-id]')?.dataset.id;
  const handle = ev.target.dataset.handle;

  const clickedText = step().elements.find(e => e.id === id && e.type === 'text');
  if (clickedText && (tool === 'select' || tool === 'text') && !ev.shiftKey) {
    const now = Date.now();
    const previous = lastCourtTextClick;
    lastCourtTextClick = { id, time: now };
    if (previous?.id === id && now - previous.time < 450) {
      lastCourtTextClick = null;
      drag = null;
      beginCourtText(p, id);
      selectCourtTextForEditing();
      return;
    }
  } else {
    lastCourtTextClick = null;
  }

  const resizeTextId = ev.target.dataset.resizeText;
  const moveTextId = ev.target.dataset.moveText;
  if ((resizeTextId || moveTextId) && (tool === 'select' || tool === 'text')) {
    const e = step().elements.find(el => el.id === (resizeTextId || moveTextId) && el.type === 'text');
    if (e) {
      focus = e.id;
      editorSelection = new Set([e.id]);
      drag = resizeTextId
        ? { mode: 'textResize', id: e.id, handle: ev.target.dataset.resizeSide, original: { ...clone(e), bounds: courtTextBounds(e) }, start: p, changed: false }
        : { mode: 'move', start: p, originals: [clone(e)], changed: false };
      $('court').setPointerCapture(ev.pointerId);
      return;
    }
  }

  const resizeId = ev.target.dataset.resizeHighlight;
  const resizeSide = ev.target.dataset.resizeSide;
  if (resizeId && (tool === 'select' || tool === 'highlight')) {
    const e = step().elements.find(el => el.id === resizeId && el.type === 'highlight');
    if (e) {
      focus = e.id;
      editorSelection = new Set([e.id]);
      drag = { mode: 'highlightResize', id: e.id, handle: resizeSide, original: clone(e), start: p, changed: false };
      $('court').setPointerCapture(ev.pointerId);
      return;
    }
  }

  const clickedShape = step().elements.find(e => e.id === id && e.type === 'highlight');
  if (tool === 'highlight' && (clickedShape || selectedCourtShape())) setTool('select', { keepTools: true });
  if (clickedShape && tool === 'select' && !ev.shiftKey) {
    const now = Date.now();
    const previous = lastCourtShapeClick;
    lastCourtShapeClick = { id, time: now };
    if (previous?.id === id && now - previous.time < 450) {
      shapePaletteVisibleId = id;
      lastCourtShapeClick = null;
    }
  } else {
    lastCourtShapeClick = null;
  }

  if (handle && (tool === 'select' || isLineTool(tool))) {
    const e = step().elements.find(el => el.id === focus);
    if (e?.ex != null) {
      drag = { mode: 'handle', id: e.id, handle, original: clone(e), start: p, changed: false };
      $('court').setPointerCapture(ev.pointerId);
      return;
    }
  }

  if (tool === 'delete') {
    if (id) {
      if (!editorSelection.has(id)) editorSelection = new Set([id]);
      focus = id;
      deleteElement();
    } else {
      editorSelection.clear();
      focus = null;
      marquee = { start: p, end: p };
      drag = { mode: 'marquee', start: p };
      board();
      $('court').setPointerCapture(ev.pointerId);
    }
    return;
  }

  if (tool === 'select') {
    lineDraft = null;
    if (id) {
      if (ev.shiftKey) {
        if (editorSelection.has(id)) editorSelection.delete(id);
        else editorSelection.add(id);
        focus = editorSelection.size === 1 ? [...editorSelection][0] : null;
        board();
        renderAnnotationOptions();
        return;
      }
      if (!editorSelection.has(id)) editorSelection = new Set([id]);
      focus = editorSelection.size === 1 ? id : null;
      drag = {
        mode: 'move',
        start: p,
        originals: step().elements.filter(e => editorSelection.has(e.id)).map(clone),
        changed: false
      };
    } else {
      editorSelection.clear();
      focus = null;
      marquee = { start: p, end: p };
      drag = { mode: 'marquee', start: p };
    }
    board();
    renderAnnotationOptions();
    $('court').setPointerCapture(ev.pointerId);
    return;
  }

  if (isLineTool(tool)) {
    if (lineDraft) {
      commitDraftLine(p);
      return;
    }
    editorSelection.clear();
    focus = null;
    lineDraft = { type: tool, x: p.x, y: p.y, ex: p.x, ey: p.y, color: lineToolColor(tool), width: DEFAULT_LINE_WIDTH };
    drag = { mode: 'lineStart', start: p };
    board();
    $('court').setPointerCapture(ev.pointerId);
    return;
  }

  if (tool === 'text') {
    beginCourtText(p, id);
    return;
  }

  if (tool === 'highlight') {
    checkpoint();
    const e = {
      id: uid(),
      type: 'highlight',
      kind: annotationKind,
      color: annotationColor,
      x: p.x,
      y: p.y,
      rx: annotationKind === 'mark' ? 18 : 40,
      ry: annotationKind === 'mark' ? 18 : 40
    };
    step().elements.push(e);
    focus = e.id;
    editorSelection = new Set([e.id]);
    drag = { mode: 'highlight', start: p, id: e.id };
    board();
    $('court').setPointerCapture(ev.pointerId);
    return;
  }

  editorSelection.clear();
  if (tool === 'ball' && id && ['player', 'defender'].includes(step().elements.find(e => e.id === id)?.type)) {
    giveBall(id);
    return;
  }

  checkpoint();
  const n = String(step().elements.filter(e => e.type === tool).length + 1);
  const e = {
    id: uid(),
    type: tool,
    x: p.x,
    y: p.y,
    color: tool === 'marker' ? '#000000' : DEFAULT_ELEMENT_COLOR,
    size: tool === 'marker' ? 26 : ['player', 'defender'].includes(tool) ? 22 : tool === 'cone' ? 20 : DEFAULT_ELEMENT_SIZE,
    width: DEFAULT_LINE_WIDTH,
    n: tool === 'marker' ? '#' : tool === 'text' ? DEFAULT_TEXT_LABEL : n
  };
  step().elements.push(e);
  focus = e.id;
  editorSelection.add(e.id);
  board();
  $('court').setPointerCapture(ev.pointerId);
};

$('court').onpointermove = ev => {
  if (drag?.mode === 'workspaceZoom') {
    moveWorkspaceZoom(ev);
    return;
  }
  const p = coords(ev);
  if (!drag) {
    if (lineDraft) {
      lineDraft.ex = p.x;
      lineDraft.ey = p.y;
      board();
    }
    return;
  }
  if (drag.mode === 'highlight') {
    const e = step().elements.find(el => el.id === drag.id);
    const dx = p.x - drag.start.x;
    const dy = p.y - drag.start.y;
    if (e && e.kind !== 'mark' && Math.hypot(dx, dy) > 6) {
      e.x = (p.x + drag.start.x) / 2;
      e.y = (p.y + drag.start.y) / 2;
      const r = Math.max(8, Math.abs(dx) / 2, Math.abs(dy) / 2);
      e.rx = e.kind === 'circle' ? r : Math.max(8, Math.abs(dx) / 2);
      e.ry = e.kind === 'circle' ? r : Math.max(8, Math.abs(dy) / 2);
    }
    board();
    return;
  }
  if (drag.mode === 'lineStart') {
    if (lineDraft) {
      lineDraft.ex = p.x;
      lineDraft.ey = p.y;
      board();
    }
    return;
  }
  if (drag.mode === 'marquee') {
    marquee.end = p;
    board();
    return;
  }
  if (Math.hypot(p.x - drag.start.x, p.y - drag.start.y) < 1 && !drag.changed) return;
  if (!drag.changed) {
    checkpoint();
    drag.changed = true;
  }
  if (drag.mode === 'highlightResize' || (drag.mode === 'move' && drag.originals.some(e => e.type === 'highlight'))) {
    hideShapePaletteForDrag();
  }
  if (drag.mode === 'textResize') {
    const e = step().elements.find(el => el.id === drag.id);
    if (e) Object.assign(e, resizeCourtText(drag.original, drag.handle, p));
  } else if (drag.mode === 'highlightResize') {
    const e = step().elements.find(el => el.id === drag.id);
    if (e) Object.assign(e, resizeHighlight(drag.original, drag.handle, p, ev.shiftKey));
  } else if (drag.mode === 'handle') {
    const e = step().elements.find(el => el.id === drag.id);
    if (!e) return;
    if (drag.handle === 'curve') {
      e.cx = 2 * p.x - (e.x + e.ex) / 2;
      e.cy = 2 * p.y - (e.y + e.ey) / 2;
      e.lineShape = 'curve';
    } else if (drag.handle === 'start') {
      e.x = p.x;
      e.y = p.y;
    } else {
      e.ex = p.x;
      e.ey = p.y;
    }
  } else if (drag.mode === 'move') {
    let dx = p.x - drag.start.x;
    let dy = p.y - drag.start.y;
    const h = play().full ? 1035 : 535;
    const xs = drag.originals.flatMap(e => (e.ex != null ? [e.x, e.ex] : [e.x]));
    const ys = drag.originals.flatMap(e => (e.ey != null ? [e.y, e.ey] : [e.y]));
    dx = Math.max(25 - Math.min(...xs), Math.min(575 - Math.max(...xs), dx));
    dy = Math.max(25 - Math.min(...ys), Math.min(h - Math.max(...ys), dy));
    drag.originals.forEach(o => {
      const e = step().elements.find(el => el.id === o.id);
      if (!e) return;
      e.x = o.x + dx;
      e.y = o.y + dy;
      if (o.ex != null) {
        e.ex = o.ex + dx;
        e.ey = o.ey + dy;
      }
      if (o.cx != null) {
        e.cx = o.cx + dx;
        e.cy = o.cy + dy;
      }
      step()
        .elements.filter(b => b.type === 'ball' && b.holder === e.id && !editorSelection.has(b.id))
        .forEach(b => {
          b.x = Math.min(575, e.x + 23);
          b.y = e.y + 6;
        });
    });
  }
  board();
};

function finish(ev) {
  if (drag?.mode === 'workspaceZoom') {
    const current = drag;
    drag = null;
    document.querySelector('.court-space').classList.remove('workspace-panning');
    if (!current.moved) {
      zoomWorkspaceAt(ev.clientX, ev.clientY, current.zoomOut || ev.altKey || ev.ctrlKey || ev.metaKey ? 1 / 1.25 : 1.25);
    }
    return;
  }
  if (drag?.mode === 'highlight') {
    const id = drag.id;
    drag = null;
    setTool('select');
    focus = id;
    editorSelection = new Set([id]);
    render({ keepLibrary: true });
    return;
  }
  if (drag?.mode === 'lineStart') {
    const p = coords(ev);
    if (Math.hypot(p.x - drag.start.x, p.y - drag.start.y) > 6) commitDraftLine(p);
    drag = null;
    board();
    return;
  }
  if (drag?.mode === 'marquee' && marquee) {
    const a = marquee.start;
    const b = marquee.end;
    const box = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
    if (box.w > 2 || box.h > 2) {
      editorSelection = new Set(step().elements.filter(e => inSelectionBox(e, box)).map(e => e.id));
    }
    focus = editorSelection.size === 1 ? [...editorSelection][0] : null;
    marquee = null;
  }
  if (drag?.mode === 'marquee' && !editorSelection.size) deleteContext = 'steps';
  drag = null;
  render();
  renderAnnotationOptions();
}

$('court').onpointerup = finish;
$('court').onpointercancel = () => {
  document.querySelector('.court-space').classList.remove('workspace-panning');
  if (drag?.mode === 'lineStart') lineDraft = null;
  drag = null;
  marquee = null;
  render();
};

function focusStepThumbnail() {
  const panel = [...document.querySelectorAll('.board [data-court-step]')].find(b => b.dataset.courtStep === sid);
  if (panel) {
    panel.focus({ preventScroll: true });
    return;
  }
  const button = [...$('steps').querySelectorAll('[data-step]')].find(b => b.dataset.step === sid);
  if (button) button.focus({ preventScroll: true });
}

$('steps').onclick = ev => {
  const id = ev.target.closest('[data-step]')?.dataset.step;
  if (id) {
    sid = id;
    focus = null;
    editorSelection.clear();
    lineDraft = null;
    render();
    focusStepThumbnail();
  }
};

function insertCopiedStep(source, sourceFull, after = play().steps.findIndex(s => s.id === sid), label = 'Paso') {
  if (!play().id) return;
  const p = play();
  const copy = clone(source);
  copy.id = uid();
  copy.name = label + ' ' + (p.steps.length + 1);
  const ids = new Map(copy.elements.map(e => [e.id, uid()]));
  copy.elements.forEach(e => {
    e.id = ids.get(e.id);
    if (e.holder) {
      if (ids.has(e.holder)) e.holder = ids.get(e.holder);
      else delete e.holder;
    }
  });
  if (sourceFull !== p.full) {
    const factor = p.full ? 1060 / 560 : 560 / 1060;
    copy.elements.forEach(e => {
      e.y *= factor;
      if (e.ey != null) e.ey *= factor;
      if (e.cy != null) e.cy *= factor;
    });
  }
  checkpoint();
  p.steps.splice(after + 1, 0, copy);
  sid = copy.id;
  focus = null;
  setTool('select');
  render();
  focusStepThumbnail();
  const thumb = [...$('steps').querySelectorAll('[data-step]')].find(el => el.dataset.step === sid);
  thumb?.scrollIntoView({ block: 'nearest' });
}

function continuationStep(source, full) {
  const t = projection(full);
  const motion = prepareCourtMotion(projectSceneElements(source, full));
  const remaining = source.elements.filter(element => !isCourtAction(element));
  const ballId = motion.syntheticBall ? uid() : motion.ball?.id;
  if (motion.syntheticBall) remaining.push({ ...motion.ball, id: ballId });
  return {
    notes: '',
    elements: remaining.map(element => {
      const isBall = element.type === 'ball' && element.id === ballId;
      const point = isBall ? motion.finalBallPosition : motion.finalPositions.get(element.id);
      if (!point) return element;
      const copy = { ...element, x: (point.x - t.ox) / t.sx, y: (point.y - t.oy) / t.sy };
      if (isBall) {
        if (motion.finalHolder !== undefined) copy.holder = motion.finalHolder;
        else delete copy.holder;
      }
      return copy;
    })
  };
}

function newStep() {
  const p = play();
  if (!p.id) return;
  if (activeCourtText) finishCourtText(false);
  insertCopiedStep(continuationStep(step(), p.full), p.full, undefined, 'Secuencia');
}

function duplicateStep() {
  insertCopiedStep(step(), play().full);
}

function copyCurrentStep() {
  if (!play().id) return;
  stepClipboard = { step: clone(step()), full: play().full };
}

function pasteCopiedStep() {
  if (stepClipboard) insertCopiedStep(stepClipboard.step, stepClipboard.full);
}

function deleteStep(id = sid) {
  const p = play();
  const index = p.steps.findIndex(st => st.id === id);
  if (index < 0) return false;
  if (activeCourtText) finishCourtText(false);
  checkpoint();
  p.steps.splice(index, 1);
  sid = p.steps[Math.min(index, p.steps.length - 1)]?.id || null;
  focus = null;
  editorSelection.clear();
  lineDraft = null;
  marquee = null;
  drag = null;
  shapePaletteVisibleId = null;
  setTool('select');
  deleteContext = 'steps';
  render();
  return true;
}

function deleteElement() {
  const ids = new Set([...editorSelection, ...(focus ? [focus] : [])]);
  if (!step().elements.some(e => ids.has(e.id))) return;
  checkpoint();
  step().elements = step().elements.filter(e => !ids.has(e.id) && !ids.has(e.holder));
  editorSelection.clear();
  focus = null;
  lineDraft = null;
  render();
}

function giveBall(id) {
  const holder = step().elements.find(e => e.id === id);
  if (!holder) return;
  checkpoint();
  step().elements = step().elements.filter(e => e.type !== 'ball');
  step().elements.push({
    id: uid(),
    type: 'ball',
    holder: id,
    x: Math.min(575, holder.x + 23),
    y: holder.y + 6,
    color: '#ef9924',
    size: 20,
    width: 2
  });
  focus = id;
  render();
}

function setCourt(full) {
  if (!play().id || play().full === full) return;
  checkpoint();
  const factor = full ? 1060 / 560 : 560 / 1060;
  play().steps.forEach(s =>
    s.elements.forEach(e => {
      e.y *= factor;
      if (e.ey != null) e.ey *= factor;
      if (e.cy != null) e.cy *= factor;
    })
  );
  play().full = full;
  render();
}
