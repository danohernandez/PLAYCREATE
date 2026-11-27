function folderIds(id) {
  const ids = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    state.folders.forEach(f => {
      if (ids.has(f.parent) && !ids.has(f.id)) {
        ids.add(f.id);
        changed = true;
      }
    });
  }
  return ids;
}

function addFolder(parent = null) {
  if (activeLibraryRename) activeLibraryRename.finish(false, true);
  if (libraryDraft) finishPlayName(false, true);
  if (folderDraft) finishFolderName(false, true);
  if (parent && !state.folders.some(f => f.id === parent)) parent = null;
  folderDraft = { parent, name: '' };
  libraryFolder = parent;
  let f = state.folders.find(item => item.id === parent);
  const seen = new Set();
  while (f && !seen.has(f.id)) {
    seen.add(f.id);
    collapsedFolders.delete(f.id);
    f = state.folders.find(p => p.id === f.parent);
  }
  $('search').value = '';
  library();
  const input = $('library').querySelector('[data-new-folder-name]');
  if (input) {
    input.focus();
    input.scrollIntoView({ block: 'nearest' });
  }
}

function finishFolderName(cancel, passive = false) {
  if (!folderDraft) return;
  const draft = folderDraft;
  const input = $('library').querySelector('[data-new-folder-name]');
  const row = input?.closest('.tree-new-folder');
  if (input) draft.name = input.value;
  const depth = row ? Number(row.style.getPropertyValue('--depth')) || 0 : 0;
  folderDraft = null;
  const name = draft.name.trim();
  if (cancel || !name || (draft.parent && !state.folders.some(f => f.id === draft.parent))) {
    if (passive) {
      row?.remove();
      syncExportSelection();
    } else {
      library();
    }
    return;
  }
  checkpoint();
  const f = { id: uid(), name, color: '#007AAD' };
  if (draft.parent) {
    f.parent = draft.parent;
    state.folders.push(f);
  } else {
    state.folders.unshift(f);
  }
  libraryFolder = f.id;
  if (passive) {
    if (row) row.outerHTML = '<div class="folder">' + libraryFolderHeader(f, depth, true) + '<div role="group" class="tree-children"></div></div>';
    save();
    syncExportSelection();
  } else {
    libraryPicked = new Set(['f:' + f.id]);
    libraryAnchor = 'f:' + f.id;
    render();
  }
}

function addPlay(folderId) {
  const target = folderId || libraryFolder || play().folder;
  if (libraryDraft) finishPlayName(false);
  if (!state.folders.some(f => f.id === target)) return;
  libraryFolder = target;
  libraryDraft = { folder: target, name: '' };
  let f = state.folders.find(item => item.id === target);
  const seen = new Set();
  while (f && !seen.has(f.id)) {
    seen.add(f.id);
    collapsedFolders.delete(f.id);
    f = state.folders.find(p => p.id === f.parent);
  }
  $('search').value = '';
  library();
  const input = $('library').querySelector('[data-new-play-name]');
  if (input) {
    input.focus();
    input.scrollIntoView({ block: 'nearest' });
  }
}

function finishPlayName(cancel, passive = false) {
  if (!libraryDraft) return;
  const draft = libraryDraft;
  const input = $('library').querySelector('[data-new-play-name]');
  if (input) draft.name = input.value;
  const row = input?.closest('.tree-new-play');
  const depth = row ? Number(row.style.getPropertyValue('--depth')) || 1 : 1;
  libraryDraft = null;
  const name = draft.name.trim();
  if (cancel || !name || !state.folders.some(f => f.id === draft.folder)) {
    if (passive) {
      row?.remove();
      syncExportSelection();
    } else {
      library();
    }
    return;
  }
  checkpoint();
  const p = { id: uid(), folder: draft.folder, name, full: false, steps: [{ id: uid(), name: 'Inicio', notes: '', elements: [] }] };
  state.plays.push(p);
  if (passive) {
    if (row) row.outerHTML = libraryPlayRow(p, depth);
    save();
    syncExportSelection();
  } else {
    pid = p.id;
    sid = p.steps[0].id;
    focus = null;
    render();
  }
}

function libraryFolderDraftRow(depth) {
  return (
    '<div class="row tree-new-folder" style="--depth:' + depth + '"><span class="tree-spacer"></span>' +
    libraryFolderIcon() +
    '<input data-new-folder-name class="inline-play-name" aria-label="Nombre de la carpeta" placeholder="Nombre de carpeta" value="' +
    esc(folderDraft?.name || '') + '" autocomplete="off" maxlength="160"></div>'
  );
}

function libraryColorIcon(type, id, color, icon) {
  return '<span class="tree-item-icon" aria-hidden="true">' + icon + '</span>';
}

function changeLibraryColor(type, id, color) {
  if (color !== null && !/^#[0-9a-f]{6}$/i.test(color)) return false;
  const item = (type === 'folder' ? state.folders : state.plays).find(x => x.id === id);
  if (!item || item.color === color) return false;
  checkpoint();
  if (color === null) delete item.color;
  else item.color = color;
  save();
  return true;
}

function libraryFolderIcon() {
  return '<svg class="folder-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 5h8l2 3h10v12H2Z" fill="currentColor"/></svg>';
}

function libraryPlayIcon() {
  return '<svg class="play-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M5 2h9l5 5v15H5Z M14 2v6h5"/></svg>';
}

function libraryMenuColor(color) {
  const current = normalizeLibraryColor(color);
  return '<span class="library-menu-color-dot" aria-hidden="true" style="background:' + (current || 'transparent') + '"></span>';
}

function libraryShareIcon() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 3v5C6.4 8.3 3.2 12 2 20c2.9-4.4 6.4-5.8 11-5.8V19l9-8-9-8z"/></svg>';
}

function libraryAction(attr, id, label, icon) {
  return '<button class="tree-action" ' + attr + '="' + esc(id) + '" title="' + label + '" aria-label="' + label + '">' + icon + '</button>';
}

function libraryTint(color, background, amount) {
  color = /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#007AAD';
  const rgb = [1, 3, 5].map(i =>
    Math.round(parseInt(color.slice(i, i + 2), 16) * amount + parseInt(background.slice(i, i + 2), 16) * (1 - amount))
  );
  return '#' + rgb.map(c => c.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function libraryRowStyle(color, depth) {
  color = /^#[0-9a-f]{6}$/i.test(color || '') ? color : '#007AAD';
  return (
    '--depth:' + depth + ';--row-color:' + color + ';--row-bg:' + libraryTint(color, '#FFFBFC', 0.32) +
    ';--row-bg-dark:' + libraryTint(color, '#0C1D32', 0.36) + ';--row-fg:#0C1D32'
  );
}

function libraryDragHandle(key) {
  return (
    '<button type="button" class="tree-drag-handle" data-library-drag-key="' + esc(key) +
    '" aria-label="Reordenar: arrastra arriba o abajo" title="Arrastra para reordenar"><svg viewBox="0 0 10 14" aria-hidden="true" fill="currentColor">' +
    '<circle cx="3" cy="3" r="1"/><circle cx="7" cy="3" r="1"/><circle cx="3" cy="7" r="1"/><circle cx="7" cy="7" r="1"/><circle cx="3" cy="11" r="1"/><circle cx="7" cy="11" r="1"/></svg></button>'
  );
}

const defaultLibraryTags = ['Ofensiva', 'Defensa', 'Saque de banda', 'Entrenamiento'];
const tagKey = tag => tag.toLocaleLowerCase('es');

function normalizePlayTags(tags, limit = 8) {
  const unique = new Map();
  for (const item of tags) {
    if (typeof item !== 'string') continue;
    const tag = item.trim().replace(/\s+/g, ' ').slice(0, 32);
    if (tag && !unique.has(tagKey(tag))) unique.set(tagKey(tag), tag);
    if (unique.size >= limit) break;
  }
  return [...unique.values()];
}

function playTags(p) {
  return normalizePlayTags(Array.isArray(p.tags) ? p.tags : []);
}

function libraryTagCatalog() {
  const saved = Array.isArray(state.libraryTags) ? state.libraryTags : [];
  return normalizePlayTags([...defaultLibraryTags, ...saved, ...state.plays.flatMap(playTags)], Infinity);
}

function openPlayTags(id) {
  const p = state.plays.find(item => item.id === id);
  if (!p) return;
  const dialog = $('play-tags-dialog');
  dialog.dataset.playId = id;
  $('play-tags-input').value = playTags(p).join(', ');
  const suggestions = libraryTagCatalog().map(tag => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = tag;
    button.onclick = () => addSuggestedTag(tag);
    return button;
  });
  $('tag-suggestions').replaceChildren(...suggestions);
  dialog.showModal();
  $('play-tags-input').focus();
}

function addSuggestedTag(tag) {
  const input = $('play-tags-input');
  input.value = normalizePlayTags([...input.value.split(','), tag]).join(', ');
}

function savePlayTags(event) {
  event.preventDefault();
  const dialog = $('play-tags-dialog');
  const p = state.plays.find(item => item.id === dialog.dataset.playId);
  if (p) {
    const tags = normalizePlayTags($('play-tags-input').value.split(','));
    if (JSON.stringify(tags) !== JSON.stringify(playTags(p))) {
      checkpoint();
      state.libraryTags = normalizePlayTags([...libraryTagCatalog(), ...tags], Infinity);
      if (tags.length) p.tags = tags;
      else delete p.tags;
      save();
      library();
    }
  }
  dialog.close();
}

function updateTagFilter() {
  const filter = $('library-tag');
  const previous = filter.value;
  const catalog = libraryTagCatalog();
  state.libraryTags = catalog;
  const tags = new Map(catalog.map(tag => [tagKey(tag), tag]));
  filter.replaceChildren(new Option('Todas las etiquetas', ''));
  [...tags].sort((a, b) => a[1].localeCompare(b[1], 'es')).forEach(([value, label]) => filter.add(new Option(label, value)));
  filter.value = tags.has(previous) ? previous : '';
  return filter.value;
}

function libraryTaggedPlayIcon(p) {
  for (const label of playTags(p)) {
    const tag = tagKey(label);
    let code, style;
    if (/\bsaques?\b/.test(tag) || ['sl', 'sf', 'sb'].includes(tag)) {
      code = /\b(?:fondo|base)\b/.test(tag) || tag === 'sf' || tag === 'sb' ? 'SB' : 'SL';
      style = 'inbound';
    } else if (tag === 'of' || /\bofensiv[ao]s?\b/.test(tag)) {
      code = 'OF';
      style = 'offense';
    } else if (tag === 'df' || /\b(?:defensas?|defensiv[ao]s?)\b/.test(tag)) {
      code = 'DF';
      style = 'defense';
    } else continue;
    return '<span class="play-tag-icon ' + style + '" title="' + esc(label) + '">' + code + '</span>';
  }
  return libraryPlayIcon();
}

function libraryPlayRow(p, rowDepth) {
  const color = normalizeLibraryColor(p.color);
  return (
    '<div class="row play ' + (color ? 'has-row-color ' : '') + (p.id === pid ? 'current' : '') +
    '" role="treeitem" data-library-key="p:' + esc(p.id) + '" aria-selected="false" style="' +
    (color ? libraryRowStyle(color, rowDepth) : '--depth:' + rowDepth) + '">' +
    '<span class="tree-spacer"></span>' + libraryDragHandle('p:' + p.id) +
    libraryColorIcon('play', p.id, color, libraryTaggedPlayIcon(p)) +
    '<span class="label" data-play="' + esc(p.id) + '" title="' + esc(p.name) + '">' + esc(p.name) + '</span>' +
    libraryAction('data-shareplay', p.id, 'Compartir jugada', libraryShareIcon()) +
    '<span class="tree-actions"><details class="tree-menu"><summary title="Más opciones">⋯</summary><div>' +
    libraryAction('data-pname', p.id, 'Renombrar jugada', '✎') +
    libraryAction('data-colorplay', p.id, 'Cambiar color', libraryMenuColor(p.color)) +
    libraryAction('data-playtags', p.id, 'Editar etiquetas', '#') +
    libraryAction('data-pdelete', p.id, 'Eliminar jugada', '×') +
    '</div></details></span></div>'
  );
}

function libraryFolderHeader(f, depth, open) {
  const color = normalizeLibraryColor(f.color);
  return (
    '<div class="row folder-row ' + (color ? 'has-row-color ' : '') + (libraryFolder === f.id ? 'folder-selected' : '') +
    '" role="treeitem" data-library-key="f:' + esc(f.id) + '" aria-selected="false" aria-expanded="' + !!open +
    '" style="' + (color ? libraryRowStyle(color, depth) : '--depth:' + depth) + '">' +
    libraryDragHandle('f:' + f.id) +
    '<button class="chevron" data-collapse="' + esc(f.id) + '" title="' + (open ? 'Contraer' : 'Expandir') +
    ' carpeta"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4L10 8L6 12"/></svg></button>' +
    libraryColorIcon('folder', f.id, f.color, libraryFolderIcon()) +
    '<span class="label" data-rename-folder="' + esc(f.id) + '" data-collapse="' + esc(f.id) + '" title="' + esc(f.name) + '">' +
    esc(f.name) + '</span>' +
    libraryAction('data-sharefolder', f.id, 'Compartir carpeta', libraryShareIcon()) +
    '<span class="tree-actions">' + libraryAction('data-addsequence', f.id, 'Agregar jugada o drill', '+') +
    '<details class="tree-menu"><summary title="Más opciones">⋯</summary><div>' +
    libraryAction('data-subfolder', f.id, 'Crear subcarpeta', libraryFolderIcon()) +
    libraryAction('data-fname', f.id, 'Renombrar carpeta', '✎') +
    libraryAction('data-colorfolder', f.id, 'Cambiar color', libraryMenuColor(f.color)) +
    libraryAction('data-fdelete', f.id, 'Eliminar carpeta', '×') +
    '</div></details></span></div>'
  );
}

function library() {
  const query = $('search').value.trim().toLowerCase();
  const tag = updateTagFilter();
  const matchesTag = p => !tag || playTags(p).some(value => tagKey(value) === tag);

  function branch(f, depth, ancestors) {
    if (ancestors.has(f.id)) return '';
    const next = new Set(ancestors);
    next.add(f.id);
    const ids = folderIds(f.id);
    const all = state.plays.filter(p => ids.has(p.folder) && matchesTag(p));
    const direct = all.filter(p => p.folder === f.id);
    if (tag && !all.length && folderDraft?.parent !== f.id && libraryDraft?.folder !== f.id) return '';
    const children = state.folders.filter(c => c.parent === f.id);
    const matching = all.some(
      p => p.name.toLowerCase().includes(query) || state.folders.some(folder => folder.id === p.folder && folder.name.toLowerCase().includes(query))
    );
    if (query && !f.name.toLowerCase().includes(query) && !matching && (tag || !children.length)) return '';
    const open = !!(query || tag) || !collapsedFolders.has(f.id);
    const content = direct
      .filter(p => !query || p.name.toLowerCase().includes(query) || f.name.toLowerCase().includes(query))
      .map(p => libraryPlayRow(p, depth + 1))
      .join('');
    const draftFolder = folderDraft?.parent === f.id ? libraryFolderDraftRow(depth + 1) : '';
    const draftPlay =
      libraryDraft?.folder === f.id
        ? '<div class="row play tree-new-play" style="--depth:' + (depth + 1) + '"><span class="tree-spacer"></span>' +
          libraryPlayIcon() + '<input data-new-play-name class="inline-play-name" aria-label="Nombre de la jugada o drill" placeholder="Nombre de jugada o drill" value="' +
          esc(libraryDraft.name) + '" autocomplete="off" maxlength="160"></div>'
        : '';
    return (
      '<div class="folder">' + libraryFolderHeader(f, depth, open) +
      (open ? '<div role="group" class="tree-children">' + draftFolder + draftPlay + children.map(c => branch(c, depth + 1, next)).join('') + content + '</div>' : '') +
      '</div>'
    );
  }

  const roots = state.folders.filter(f => !f.parent || !state.folders.some(p => p.id === f.parent));
  const draft = folderDraft && !folderDraft.parent ? libraryFolderDraftRow(0) : '';
  $('library').innerHTML = draft + roots.map(f => branch(f, 0, new Set())).join('') || '<p class="tree-empty">Sin resultados</p>';
  syncExportSelection();
}

function renameTarget(type, id) {
  if (type === 'folder') return state.folders.find(f => f.id === id);
  if (type === 'play') return state.plays.find(p => p.id === id);
  if (type === 'step') return play().steps.find(s => s.id === id);
}

function beginInlineRename(type, id) {
  clearTimeout(renameClickTimer);
  if (activeLibraryRename) activeLibraryRename.finish(false, true);
  const attr = type === 'folder' ? 'data-rename-folder' : type === 'play' ? 'data-play' : 'data-rename-step';
  const root = type === 'step' ? document.querySelector('.board.court-sheet') || $('steps') : $('library');
  const label = [...root.querySelectorAll('[' + attr + ']')].find(el => el.getAttribute(attr) === id);
  const item = renameTarget(type, id);
  if (!label || !item) return;
  root.querySelectorAll('details[open]').forEach(el => el.removeAttribute('open'));
  const input = document.createElement('input');
  input.type = 'text';
  input.value = item.name;
  input.className = 'inline-rename';
  input.maxLength = 160;
  input.setAttribute(
    'aria-label',
    type === 'folder' ? 'Nombre de la carpeta' : type === 'play' ? 'Nombre de la jugada o drill' : 'Nombre del paso'
  );
  label.replaceWith(input);
  let done = false;
  function finish(cancel, passive = false) {
    if (done) return;
    done = true;
    if (activeLibraryRename?.input === input) activeLibraryRename = null;
    const name = input.value.trim();
    const current = renameTarget(type, id);
    if (!cancel && name && current && name !== current.name) {
      checkpoint();
      current.name = name;
    }
    if (passive) {
      label.textContent = type === 'step' ? (play().steps.findIndex(s => s.id === id) + 1) + '. ' + (current?.name || item.name) : current?.name || item.name;
      label.title = current?.name || item.name;
      if (input.isConnected) input.replaceWith(label);
      if (type === 'play' && id === pid) {
        $('title').textContent = current.name;
        $('title').title = current.name;
      }
      save();
      syncExportSelection();
    } else {
      render();
    }
  }
  input.addEventListener('keydown', ev => {
    ev.stopImmediatePropagation();
    if (ev.isComposing) return;
    if (ev.key === 'Enter') {
      ev.preventDefault();
      finish(false);
    }
    if (ev.key === 'Escape') {
      ev.preventDefault();
      finish(true);
    }
  });
  ['click', 'dblclick', 'pointerdown'].forEach(name => input.addEventListener(name, ev => ev.stopPropagation()));
  input.addEventListener('blur', () => finish(false, true));
  if (type !== 'step') activeLibraryRename = { input, type, id, finish };
  input.focus();
  input.select();
}

function nameFromEvent(ev) {
  const el = ev.target.closest('[data-rename-folder],[data-play],[data-rename-step]');
  if (!el) return null;
  return {
    el,
    type: el.hasAttribute('data-rename-folder') ? 'folder' : el.hasAttribute('data-play') ? 'play' : 'step',
    id: el.getAttribute('data-rename-folder') || el.getAttribute('data-play') || el.getAttribute('data-rename-step')
  };
}

function selectionKeysForClick(key, ctrl, shift, order) {
  const next = ctrl ? new Set(libraryPicked) : new Set();
  if (shift && libraryAnchor && order.includes(libraryAnchor) && order.includes(key)) {
    const a = order.indexOf(libraryAnchor);
    const b = order.indexOf(key);
    order.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(k => next.add(k));
  } else if (ctrl) {
    if (next.has(key)) next.delete(key);
    else next.add(key);
    libraryAnchor = key;
  } else {
    next.add(key);
    libraryAnchor = key;
  }
  return next;
}

function exportIdsForKeys(keys) {
  const result = new Set();
  keys.forEach(key => {
    const id = key.slice(2);
    if (key.startsWith('f:')) {
      const ids = folderIds(id);
      state.plays.filter(p => ids.has(p.folder)).forEach(p => result.add(p.id));
    } else if (key.startsWith('p:') && state.plays.some(p => p.id === id)) {
      result.add(id);
    }
  });
  return result;
}

function syncExportSelection() {
  libraryPicked = new Set(
    [...libraryPicked].filter(key =>
      key.startsWith('f:') ? state.folders.some(f => f.id === key.slice(2)) : state.plays.some(p => p.id === key.slice(2))
    )
  );
  selected = exportIdsForKeys(libraryPicked);
  [...$('library').querySelectorAll('[data-library-key]')].forEach(row => {
    const key = row.dataset.libraryKey;
    const chosen = libraryPicked.has(key);
    if (key.startsWith('p:')) row.classList.toggle('current', key === 'p:' + pid);
    if (row.classList.contains('folder-row')) row.classList.toggle('folder-selected', key === 'f:' + libraryFolder);
    row.classList.toggle('export-selected', chosen);
    row.setAttribute('aria-selected', String(chosen));
  });
}

function libraryControl(target) {
  return target.closest('button,input,textarea,summary,.tree-menu,.inline-rename');
}

function activateLibraryPlay(id) {
  if (!state.plays.some(p => p.id === id)) return;
  pid = id;
  libraryFolder = play().folder;
  sid = play().steps[0]?.id || null;
  editorSelection.clear();
  lineDraft = null;
  focus = null;
  render({ keepLibrary: true });
}

function removeLibraryBox() {
  if (libraryBox) {
    libraryBox.remove();
    libraryBox = null;
  }
}

function installLibrarySelection() {
  const root = $('library');
  root.addEventListener(
    'click',
    ev => {
      if (libraryControl(ev.target)) return;
      ev.stopImmediatePropagation();
      clearTimeout(renameClickTimer);
      if (suppressLibraryClick) {
        suppressLibraryClick = false;
        return;
      }
      const row = ev.target.closest('[data-library-key]');
      if (!row) {
        libraryPicked.clear();
        libraryAnchor = null;
        libraryFolder = null;
        syncExportSelection();
        return;
      }
      if (ev.detail > 1) return;
      const key = row.dataset.libraryKey;
      const ctrl = ev.ctrlKey || ev.metaKey;
      libraryPicked = selectionKeysForClick(
        key,
        ctrl,
        ev.shiftKey,
        [...root.querySelectorAll('[data-library-key]')].map(el => el.dataset.libraryKey)
      );
      if (key.startsWith('f:')) libraryFolder = key.slice(2);
      syncExportSelection();
      if (key.startsWith('p:') && !ctrl && !ev.shiftKey) renameClickTimer = setTimeout(() => activateLibraryPlay(key.slice(2)), 300);
    },
    true
  );
  root.addEventListener(
    'dblclick',
    ev => {
      if (libraryControl(ev.target)) return;
      const row = ev.target.closest('[data-library-key]');
      if (!row) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      clearTimeout(renameClickTimer);
      const key = row.dataset.libraryKey;
      beginInlineRename(key.startsWith('f:') ? 'folder' : 'play', key.slice(2));
    },
    true
  );
  root.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || libraryControl(ev.target) || ev.pointerType === 'touch') return;
    clearTimeout(renameClickTimer);
    if (document.activeElement.closest('#steps [data-step]')) document.activeElement.blur();
    libraryDrag = {
      x: ev.clientX,
      y: ev.clientY,
      base: ev.ctrlKey || ev.metaKey ? new Set(libraryPicked) : new Set(),
      moving: false,
      anchor: ev.target.closest('[data-library-key]')?.dataset.libraryKey || null
    };
    suppressLibraryClick = false;
    ev.preventDefault();
  });
  root.addEventListener('pointermove', ev => {
    if (!libraryDrag) return;
    const d = libraryDrag;
    if (!d.moving && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 6) return;
    if (!d.moving) {
      d.moving = true;
      root.setPointerCapture(ev.pointerId);
    }
    if (!libraryBox) {
      libraryBox = document.createElement('div');
      libraryBox.className = 'library-selection-box';
      document.body.append(libraryBox);
    }
    const bounds = root.getBoundingClientRect();
    if (ev.clientY < bounds.top + 20) root.scrollTop -= 12;
    else if (ev.clientY > bounds.bottom - 20) root.scrollTop += 12;
    const rect = {
      left: Math.max(bounds.left, Math.min(d.x, ev.clientX)),
      right: Math.min(bounds.right, Math.max(d.x, ev.clientX)),
      top: Math.max(bounds.top, Math.min(d.y, ev.clientY)),
      bottom: Math.min(bounds.bottom, Math.max(d.y, ev.clientY))
    };
    Object.assign(libraryBox.style, {
      left: rect.left + 'px',
      top: rect.top + 'px',
      width: Math.max(0, rect.right - rect.left) + 'px',
      height: Math.max(0, rect.bottom - rect.top) + 'px'
    });
    const next = new Set(d.base);
    root.querySelectorAll('[data-library-key]').forEach(row => {
      const r = row.getBoundingClientRect();
      if (r.right >= rect.left && r.left <= rect.right && r.bottom >= rect.top && r.top <= rect.bottom) {
        next.add(row.dataset.libraryKey);
      }
    });
    libraryPicked = next;
    syncExportSelection();
  });
  root.addEventListener('pointerup', ev => {
    if (!libraryDrag) return;
    const d = libraryDrag;
    libraryDrag = null;
    if (root.hasPointerCapture(ev.pointerId)) root.releasePointerCapture(ev.pointerId);
    removeLibraryBox();
    if (d.moving) {
      libraryAnchor = d.anchor || [...libraryPicked][0] || null;
      suppressLibraryClick = true;
    }
  });
  root.addEventListener('pointercancel', () => {
    if (libraryDrag) {
      libraryPicked = new Set(libraryDrag.base);
      libraryDrag = null;
      syncExportSelection();
    }
    removeLibraryBox();
  });
}

function installInlineRenaming(root) {
  root.addEventListener(
    'click',
    ev => {
      const info = nameFromEvent(ev);
      if (!info) return;
      ev.stopImmediatePropagation();
      clearTimeout(renameClickTimer);
      if (ev.detail > 1) return;
      renameClickTimer = setTimeout(() => {
        if (info.type === 'folder') {
          libraryFolder = info.id;
          if (collapsedFolders.has(info.id)) collapsedFolders.delete(info.id);
          else collapsedFolders.add(info.id);
          library();
        }
        if (info.type === 'play') {
          pid = info.id;
          libraryFolder = play().folder;
          sid = play().steps[0]?.id || null;
          focus = null;
          render();
        }
        if (info.type === 'step') {
          sid = info.id;
          focus = null;
          editorSelection.clear();
          lineDraft = null;
          render();
          focusStepThumbnail();
        }
      }, 300);
    },
    true
  );
  root.addEventListener(
    'dblclick',
    ev => {
      const info = nameFromEvent(ev);
      if (!info) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      clearTimeout(renameClickTimer);
      beginInlineRename(info.type, info.id);
    },
    true
  );
}

function leaveLibraryFolder(ev) {
  if (ev.button !== 0) return;
  const root = $('library');
  const target = ev.target;
  if (folderDraft) {
    const input = root.querySelector('[data-new-folder-name]');
    if (!input?.closest('.tree-new-folder')?.contains(target)) {
      if (input) folderDraft.name = input.value;
      finishFolderName(false, true);
    }
  }
  const rename = activeLibraryRename;
  if (rename && !rename.input.closest('.row')?.contains(target)) rename.finish(false, true);
  if (libraryDraft) {
    const input = root.querySelector('[data-new-play-name]');
    if (!input?.closest('.tree-new-play')?.contains(target)) {
      if (input) libraryDraft.name = input.value;
      finishPlayName(false, true);
    }
  }
  root.querySelectorAll('details[open]').forEach(menu => {
    if (!menu.contains(target)) menu.removeAttribute('open');
  });
  const row = target.closest('[data-library-key]');
  if (!row) {
    clearTimeout(renameClickTimer);
    libraryFolder = null;
    if (!target.closest('.export-button,#export,#library-color-popup') && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey) {
      libraryPicked.clear();
      libraryAnchor = null;
    }
    syncExportSelection();
  }
}

function normalizeLibraryColor(color) {
  color = String(color || '').trim();
  if (color && !color.startsWith('#')) color = '#' + color;
  if (/^#[0-9a-f]{3}$/i.test(color)) color = '#' + color.slice(1).split('').map(c => c + c).join('');
  return /^#[0-9a-f]{6}$/i.test(color) ? color.toUpperCase() : null;
}

function recentLibraryColors() {
  let stored = [];
  try {
    stored = JSON.parse(localStorage.getItem(LIBRARY_RECENT_COLOR_KEY) || '[]');
  } catch (e) {}
  const values = [
    ...(Array.isArray(stored) ? stored : []),
    ...(Array.isArray(state.libraryRecentColors) ? state.libraryRecentColors : []),
    ...state.folders.map(f => f.color),
    ...state.plays.map(p => p.color)
  ];
  return [...new Set(values.map(normalizeLibraryColor).filter(Boolean))].slice(0, 20);
}

function rememberLibraryColor(color) {
  color = normalizeLibraryColor(color);
  if (!color) return;
  state.libraryRecentColors = [color, ...recentLibraryColors().filter(c => c !== color)].slice(0, 20);
  try {
    localStorage.setItem(LIBRARY_RECENT_COLOR_KEY, JSON.stringify(state.libraryRecentColors));
  } catch (e) {}
  save();
}

function libraryPaletteColors() {
  const themes = ['#FFFFFF', '#111827', '#D9E2E9', '#0C1D32', '#007AAD', '#2563EB', '#7C3AED', '#DB2777', '#E87515', '#159447'];
  return themes.concat(...[0.8, 0.6, 0.4, 0.2].map(amount => themes.map(c => libraryTint(c, '#FFFFFF', amount))));
}

function paletteSwatches(colors, current) {
  return colors
    .map(
      color =>
        '<button class="library-color-swatch ' + (color === current ? 'chosen' : '') + '" type="button" data-library-color="' +
        color + '" style="background:' + color + '" aria-label="Color ' + color + '" aria-pressed="' + (color === current) +
        '" title="' + color + '"></button>'
    )
    .join('');
}

function closeLibraryPalette() {
  const popup = $('library-color-popup');
  if (popup) popup.remove();
  libraryPaletteTarget = null;
}

function openLibraryPalette(type, id, anchor) {
  closeLibraryPalette();
  const item = (type === 'folder' ? state.folders : state.plays).find(x => x.id === id);
  if (!item) return;
  const current = normalizeLibraryColor(item.color);
  libraryPaletteTarget = { type, id };
  const popup = document.createElement('div');
  popup.id = 'library-color-popup';
  popup.className = 'library-color-popup';
  popup.setAttribute('role', 'dialog');
  popup.setAttribute('aria-label', 'Cambiar color de fila');
  popup.innerHTML =
    '<header><strong>Color de fila</strong><button type="button" data-palette-close aria-label="Cerrar paleta">×</button></header>' +
    '<p class="palette-item-name">' + esc(item.name) + '</p>' +
    '<p class="palette-caption">Colores</p><div class="library-color-grid">' + paletteSwatches(libraryPaletteColors(), current) + '</div>' +
    '<p class="palette-caption">Colores recientes</p><div class="library-color-grid palette-recents">' +
    paletteSwatches(recentLibraryColors(), current) + '</div>' +
    '<label class="palette-custom">Personalizado<input id="library-custom-color" aria-label="Color hexadecimal" value="' +
    (current || '#007AAD') + '" maxlength="7" spellcheck="false"><button type="button" data-palette-custom>Aplicar</button></label>' +
    '<p class="palette-error" role="alert"></p>' +
    '<p class="palette-caption">Color base: ' + (current || 'Sin color') + '</p>' +
    (type === 'folder'
      ? '<button type="button" data-palette-clear ' + (current ? '' : 'disabled') + '>Quitar color</button><small>Fondo sin color: ' +
        (state.theme === 'light' ? '#D9E2E9' : 'fondo de la biblioteca') + '.</small>'
      : '') +
    '<small>El color se aplica como un tono suave a toda la fila.</small>';
  $('app-frame').append(popup);
  const frame = $('app-frame');
  const fr = frame.getBoundingClientRect();
  const r = anchor.getBoundingClientRect();
  const scale = fr.width / 1672;
  const width = 332;
  let left = (r.right - fr.left) / scale + 8;
  let top = (r.top - fr.top) / scale;
  left = Math.max(8, Math.min(1672 - width - 8, left));
  top = Math.max(8, Math.min(frame.clientHeight - popup.offsetHeight - 8, top));
  popup.style.left = left + 'px';
  popup.style.top = top + 'px';
  popup.querySelector('.library-color-swatch')?.focus({ preventScroll: true });
  popup.onclick = ev => {
    if (ev.target.closest('[data-palette-close]')) {
      closeLibraryPalette();
      return;
    }
    if (ev.target.closest('[data-palette-clear]')) {
      changeLibraryColor(type, id, null);
      closeLibraryPalette();
      library();
      return;
    }
    const swatch = ev.target.closest('[data-library-color]');
    if (swatch) {
      applyLibraryPaletteColor(swatch.dataset.libraryColor);
      return;
    }
    if (ev.target.closest('[data-palette-custom]')) applyLibraryPaletteColor($('library-custom-color').value);
  };
  popup.addEventListener('keydown', ev => {
    ev.stopPropagation();
    if (ev.key === 'Escape') {
      ev.preventDefault();
      closeLibraryPalette();
    } else if (ev.key === 'Enter' && ev.target.id === 'library-custom-color') {
      ev.preventDefault();
      applyLibraryPaletteColor(ev.target.value);
    }
  });
}

function applyLibraryPaletteColor(color) {
  color = normalizeLibraryColor(color);
  const popup = $('library-color-popup');
  if (!color) {
    if (popup) popup.querySelector('.palette-error').textContent = 'Escribe un color como #007AAD.';
    return false;
  }
  if (!libraryPaletteTarget) return false;
  const { type, id } = libraryPaletteTarget;
  if (!(type === 'folder' ? state.folders : state.plays).some(x => x.id === id)) {
    closeLibraryPalette();
    return false;
  }
  changeLibraryColor(type, id, color);
  rememberLibraryColor(color);
  closeLibraryPalette();
  library();
  return true;
}

function libraryDeletionTargets(keys) {
  const folders = new Set();
  const plays = new Set();
  keys.forEach(key => {
    const id = key.slice(2);
    if (key.startsWith('f:') && state.folders.some(f => f.id === id)) folderIds(id).forEach(f => folders.add(f));
    if (key.startsWith('p:') && state.plays.some(p => p.id === id)) plays.add(id);
  });
  state.plays.forEach(p => {
    if (folders.has(p.folder)) plays.add(p.id);
  });
  return { folders, plays };
}

function deleteLibrarySelection(keys = libraryPicked) {
  const targets = libraryDeletionTargets(keys);
  if (!targets.folders.size && !targets.plays.size) return false;
  clearTimeout(renameClickTimer);
  checkpoint();
  state.folders = state.folders.filter(f => !targets.folders.has(f.id));
  state.plays = state.plays.filter(p => !targets.plays.has(p.id));
  if (!state.plays.some(p => p.id === pid)) pid = state.plays[0]?.id || null;
  if (!play().steps.some(s => s.id === sid)) sid = play().steps[0]?.id || null;
  libraryPicked.clear();
  selected.clear();
  libraryAnchor = null;
  libraryFolder = null;
  libraryDraft = null;
  folderDraft = null;
  activeLibraryRename = null;
  editorSelection.clear();
  focus = null;
  lineDraft = null;
  marquee = null;
  drag = null;
  closeLibraryPalette();
  render();
  save();
  return true;
}

function librarySortInfo(key) {
  const type = key?.slice(0, 2);
  const id = key?.slice(2);
  const list = type === 'f:' ? state.folders : type === 'p:' ? state.plays : null;
  const item = list?.find(x => x.id === id);
  if (!item) return null;
  return { type, id, item, list, parent: type === 'f:' ? item.parent || null : item.folder };
}

function canReorderLibrary(sourceKey, targetKey) {
  const source = librarySortInfo(sourceKey);
  const target = librarySortInfo(targetKey);
  return !!(source && target && source.id !== target.id && source.type === target.type && source.parent === target.parent);
}

function reorderLibraryItem(sourceKey, targetKey, after) {
  if (!canReorderLibrary(sourceKey, targetKey)) return false;
  const source = librarySortInfo(sourceKey);
  const target = librarySortInfo(targetKey);
  const next = source.list.filter(x => x.id !== source.id);
  const targetIndex = next.findIndex(x => x.id === target.id);
  next.splice(targetIndex + (after ? 1 : 0), 0, source.item);
  if (next.every((item, i) => item === source.list[i])) return false;
  checkpoint();
  if (source.type === 'f:') state.folders = next;
  else state.plays = next;
  library();
  save();
  return true;
}

function clearLibrarySortMarker() {
  $('library')
    .querySelectorAll('.library-drop-before,.library-drop-after,.library-sort-source')
    .forEach(row => row.classList.remove('library-drop-before', 'library-drop-after', 'library-sort-source'));
}

function installLibraryReordering() {
  const root = $('library');
  root.addEventListener(
    'pointerdown',
    ev => {
      const handle = ev.target.closest('[data-library-drag-key]');
      if (!handle) {
        suppressLibrarySortClick = false;
        return;
      }
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      clearTimeout(renameClickTimer);
      suppressLibrarySortClick = false;
      if (!librarySortInfo(handle.dataset.libraryDragKey)) return;
      libraryDrag = null;
      removeLibraryBox();
      librarySortDrag = { key: handle.dataset.libraryDragKey, x: ev.clientX, y: ev.clientY, moving: false, target: null, after: false };
      root.setPointerCapture(ev.pointerId);
    },
    true
  );
  root.addEventListener(
    'pointermove',
    ev => {
      const currentDrag = librarySortDrag;
      if (!currentDrag) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      if (!currentDrag.moving && Math.hypot(ev.clientX - currentDrag.x, ev.clientY - currentDrag.y) < 5) return;
      currentDrag.moving = true;
      const bounds = root.getBoundingClientRect();
      if (ev.clientY < bounds.top + 22) root.scrollTop -= 12;
      else if (ev.clientY > bounds.bottom - 22) root.scrollTop += 12;
      clearLibrarySortMarker();
      const source = [...root.querySelectorAll('[data-library-key]')].find(row => row.dataset.libraryKey === currentDrag.key);
      source?.classList.add('library-sort-source');
      const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-library-key]');
      if (!target || !root.contains(target) || !canReorderLibrary(currentDrag.key, target.dataset.libraryKey)) {
        currentDrag.target = null;
        return;
      }
      const rect = target.getBoundingClientRect();
      currentDrag.target = target.dataset.libraryKey;
      currentDrag.after = ev.clientY > rect.top + rect.height / 2;
      target.classList.add(currentDrag.after ? 'library-drop-after' : 'library-drop-before');
    },
    true
  );
  root.addEventListener(
    'pointerup',
    ev => {
      const currentDrag = librarySortDrag;
      if (!currentDrag) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      librarySortDrag = null;
      suppressLibrarySortClick = true;
      if (root.hasPointerCapture(ev.pointerId)) root.releasePointerCapture(ev.pointerId);
      clearLibrarySortMarker();
      if (currentDrag.moving && currentDrag.target) reorderLibraryItem(currentDrag.key, currentDrag.target, currentDrag.after);
    },
    true
  );
  root.addEventListener(
    'pointercancel',
    ev => {
      if (!librarySortDrag) return;
      librarySortDrag = null;
      suppressLibrarySortClick = true;
      if (root.hasPointerCapture(ev.pointerId)) root.releasePointerCapture(ev.pointerId);
      clearLibrarySortMarker();
    },
    true
  );
  root.addEventListener(
    'click',
    ev => {
      if (suppressLibrarySortClick || ev.target.closest('[data-library-drag-key]')) {
        suppressLibrarySortClick = false;
        ev.preventDefault();
        ev.stopImmediatePropagation();
      }
    },
    true
  );
  root.addEventListener(
    'keydown',
    ev => {
      const handle = ev.target.closest('[data-library-drag-key]');
      if (!handle || !ev.altKey || !['ArrowUp', 'ArrowDown'].includes(ev.key)) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      const key = handle.dataset.libraryDragKey;
      const info = librarySortInfo(key);
      if (!info) return;
      const siblings = info.list.filter(item => (info.type === 'f:' ? item.parent || null : item.folder) === info.parent);
      const i = siblings.findIndex(item => item.id === info.id);
      const target = siblings[i + (ev.key === 'ArrowDown' ? 1 : -1)];
      if (target && reorderLibraryItem(key, info.type + target.id, ev.key === 'ArrowDown')) {
        [...root.querySelectorAll('[data-library-drag-key]')].find(el => el.dataset.libraryDragKey === key)?.focus({ preventScroll: true });
      }
    },
    true
  );
}

$('library').onclick = ev => {
  const el = ev.target.closest('button,[data-play],[data-fname]');
  if (!el) return;
  const d = el.dataset;
  if (d.sharefolder) { openLibraryShare('folder', d.sharefolder); return; }
  if (d.shareplay) { openLibraryShare('play', d.shareplay); return; }
  if (d.colorfolder) { openLibraryPalette('folder', d.colorfolder, el); return; }
  if (d.colorplay) { openLibraryPalette('play', d.colorplay, el); return; }
  if (d.playtags) { openPlayTags(d.playtags); return; }
  if (d.pname) { beginInlineRename('play', d.pname); return; }
  if (d.addsequence) {
    libraryFolder = d.addsequence;
    collapsedFolders.delete(d.addsequence);
    addPlay(d.addsequence);
    return;
  }
  if (d.subfolder) { addFolder(d.subfolder); return; }
  if (d.play) {
    pid = d.play;
    libraryFolder = play().folder;
    sid = play().steps[0]?.id || null;
    focus = null;
    render();
    return;
  }
  if (d.fname) { beginInlineRename('folder', d.fname); return; }
  if (d.pdelete) { deleteLibrarySelection(new Set(['p:' + d.pdelete])); return; }
  if (d.fdelete) { deleteLibrarySelection(new Set(['f:' + d.fdelete])); }
};

$('library').addEventListener('click', ev => {
  const id = ev.target.closest('[data-collapse]')?.dataset.collapse;
  if (id) {
    libraryFolder = id;
    if (collapsedFolders.has(id)) collapsedFolders.delete(id);
    else collapsedFolders.add(id);
    library();
  }
});

$('library').addEventListener('input', ev => {
  if (ev.target.matches('[data-new-play-name]') && libraryDraft) libraryDraft.name = ev.target.value;
  if (ev.target.matches('[data-new-folder-name]') && folderDraft) folderDraft.name = ev.target.value;
});

$('library').addEventListener('keydown', ev => {
  if (ev.target.matches('[data-new-play-name]')) {
    ev.stopPropagation();
    if (ev.isComposing) return;
    if (ev.key === 'Enter') {
      ev.preventDefault();
      if (libraryDraft) libraryDraft.name = ev.target.value;
      finishPlayName(false);
    }
    if (ev.key === 'Escape') {
      ev.preventDefault();
      finishPlayName(true);
    }
    return;
  }
  if (ev.target.matches('[data-new-folder-name]')) {
    ev.stopImmediatePropagation();
    if (ev.isComposing) return;
    if (ev.key === 'Enter') {
      ev.preventDefault();
      if (folderDraft) folderDraft.name = ev.target.value;
      finishFolderName(false);
    }
    if (ev.key === 'Escape') {
      ev.preventDefault();
      finishFolderName(true);
    }
  }
});

$('library').addEventListener('focusout', ev => {
  if (ev.target.matches('[data-new-play-name]') && libraryDraft) {
    libraryDraft.name = ev.target.value;
    finishPlayName(false, true);
  }
  if (ev.target.matches('[data-new-folder-name]') && folderDraft) {
    folderDraft.name = ev.target.value;
    finishFolderName(false, true);
  }
});

$('library').onchange = ev => {
  if (ev.target.matches('[data-new-play-name]')) return;
  const d = ev.target.dataset;
  if (d.fcolor) {
    changeLibraryColor('folder', d.fcolor, ev.target.value);
    library();
  } else if (d.pcolor) {
    changeLibraryColor('play', d.pcolor, ev.target.value);
    library();
  }
};

document.addEventListener('pointerdown', leaveLibraryFolder, true);
document.addEventListener(
  'pointerdown',
  ev => {
    if (libraryPaletteTarget && !ev.target.closest('#library-color-popup,[data-colorfolder],[data-colorplay]')) {
      closeLibraryPalette();
    }
  },
  true
);
