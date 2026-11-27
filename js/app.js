function render(options = {}) {
  document.body.classList.toggle('light', state.theme === 'light');
  $('title').textContent = play().name;
  $('title').title = play().name;
  $('editor-playback').disabled = !play().steps.length;
  $('half').classList.toggle('active', !play().full);
  $('full').classList.toggle('active', play().full);
  $('stepStatus').textContent =
    play().id && play().steps.length ? 'Paso ' + (play().steps.findIndex(s => s.id === sid) + 1) + ' de ' + play().steps.length : 'Sin secuencias';
  if (options.keepLibrary) syncExportSelection();
  else library();
  board();
  const t = projection(play().full);
  $('steps').innerHTML =
    play()
      .steps.map(
        (s, i) =>
          '<button class="thumb ' + (sid === s.id ? 'active' : '') + '" data-step="' + s.id + '"><svg viewBox="0 0 ' + t.w + ' ' + t.h + '">' +
          sceneSVG(s, play().full) + '</svg><span data-rename-step="' + esc(s.id) + '">' + (i + 1) + '. ' + esc(s.name) + '</span></button>'
      )
      .join('') +
    '<button onclick="newStep()" ' + (!play().id ? 'disabled' : '') + ' title="Agregar una secuencia desde las posiciones finales">+ Agregar secuencia</button>';
  save();
  renderAnnotationOptions();
}

document.onkeydown = ev => {
  const active = document.activeElement;
  if (active.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.closest('#library-color-popup')) return;
  if (ev.ctrlKey && ev.key.toLowerCase() === 'z') {
    ev.preventDefault();
    if (tool === 'zoom') zoomWorkspaceCenter(1 / 1.25);
    else undo();
  }
  if (ev.ctrlKey && ev.key.toLowerCase() === 'y') {
    ev.preventDefault();
    redo();
  }
  if (ev.key === 'Delete') {
    ev.preventDefault();
    if (ev.repeat) return;
    if (deleteContext === 'library') {
      if (libraryPicked.size) deleteLibrarySelection();
      return;
    }
    if (deleteContext === 'steps' || active.closest('#steps [data-step]')) {
      deleteStep();
      focusStepThumbnail();
    } else {
      deleteElement();
    }
  }
};

document.addEventListener('keydown', ev => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  if (ev.ctrlKey && ev.key.toLowerCase() === 'e') {
    ev.preventDefault();
    exportDialog();
  }
  if (ev.ctrlKey && ev.key.toLowerCase() === 'd') {
    ev.preventDefault();
    duplicateStep();
  }
  if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
    const i = play().steps.findIndex(s => s.id === sid);
    const s = play().steps[i + (ev.key === 'ArrowRight' ? 1 : -1)];
    if (s) {
      sid = s.id;
      focus = null;
      render();
    }
  }
});

document.addEventListener('keydown', ev => {
  const active = document.activeElement;
  if (
    ev.defaultPrevented ||
    active.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) ||
    !(ev.ctrlKey || ev.metaKey) ||
    ev.altKey
  ) {
    return;
  }
  const key = ev.key.toLowerCase();
  if (key === 'c') {
    if (window.getSelection()?.toString()) return;
    ev.preventDefault();
    copyCurrentStep();
  }
  if (key === 'v' && stepClipboard) {
    ev.preventDefault();
    if (!ev.repeat) pasteCopiedStep();
  }
});

function handleToolShortcut(ev) {
  const active = document.activeElement;
  const target = ev.target;
  if (
    ev.defaultPrevented ||
    ev.isComposing ||
    ev.ctrlKey ||
    ev.metaKey ||
    ev.altKey ||
    active?.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(active?.tagName) ||
    target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')
  ) {
    return;
  }
  const shortcut = { t: 'text', v: 'select', o: 'player', d: 'defender', b: 'ball', c: 'cone', r: 'highlight', p: 'pass', z: 'zoom' }[
    ev.key.toLowerCase()
  ];
  if (!shortcut) return;
  ev.preventDefault();
  if (ev.repeat) return;
  setTool(shortcut);
  board();
}

document.addEventListener('keydown', handleToolShortcut);

function returnToCursorOutside(ev) {
  const path = ev.composedPath ? ev.composedPath() : [];
  if (ev.button !== 0 || ev.target.closest('#court-text-format,#shape-tool-menu')) return;
  if (tool === 'zoom' && ev.target.closest('.court-space') && !ev.target.closest('button,input,textarea')) return;
  if (activeCourtText && !ev.target.closest('.court-text-editor')) {
    const inCourt = path.includes($('court')) || ev.target.closest('#court');
    finishCourtText(false);
    if (inCourt) {
      ev.preventDefault();
      ev.stopPropagation();
      setTool('select');
      return;
    }
  }
  closeCourtTextFormat();
  if (
    ev.button !== 0 ||
    path.includes($('court')) ||
    path.includes($('tools')) ||
    ev.target.closest('#court,.court-panel-drawing,#tools,#annotation-options,.court-text-editor,.court-title-box,.court-note-box')
  ) {
    return;
  }
  if (drag) return;
  if (tool !== 'select') setTool('select');
  editorSelection.clear();
  focus = null;
  lineDraft = null;
  marquee = null;
  board();
  renderAnnotationOptions();
}

document.addEventListener('pointerdown', returnToCursorOutside, true);

document.addEventListener(
  'pointerdown',
  ev => {
    if (ev.target.closest('#library')) deleteContext = 'library';
    else if (ev.target.closest('#steps')) deleteContext = 'steps';
    else if (ev.target.closest('#court,.court-panel-drawing,#tools,#annotation-options,.court-text-editor')) deleteContext = 'court';
  },
  true
);

installLibraryReordering();
installLibrarySelection();
installInlineRenaming($('steps'));
fitFrame();
setTool('select');
render();

if ('serviceWorker' in navigator) {
  const previouslyControlled = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (previouslyControlled && !reloading) {
      reloading = true;
      if (typeof save === 'function') save();
      location.reload();
    }
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then(reg => {
        reg.update().catch(() => {});
        window.addEventListener('focus', () => reg.update().catch(() => {}));
      })
      .catch(e => console.warn('Sin modo offline', e));
  });
}
