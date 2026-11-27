const playbackDialog = $('library-playback');
const playbackCourt = $('playback-court');
const playbackStage = $('playback-stage');

const editorPlayback = createSequencePlayback({
  previous: $('playback-previous'),
  next: $('playback-next'),
  toggle: $('playback-toggle'),
  speed: $('playback-speed'),
  position: $('playback-position'),
  progress: $('playback-progress'),
  clock: $('playback-clock'),
  fullscreen: $('playback-fullscreen'),
  fullscreenTarget: playbackStage,
  render(frame, index) {
    $('playback-step').textContent = frame.name || 'Secuencia ' + (index + 1);
    $('playback-notes').textContent = frame.notes || '';
    try {
      return createCourtMotion(playbackCourt, frame.elements, frame.full, frame.motion);
    } catch (error) {
      console.error('No se pudo iniciar la animación', error);
      drawPlaybackCourt(playbackCourt, frame.elements, frame.full);
      $('playback-step').textContent += ' · Animación no disponible';
    }
  }
});

playbackDialog.addEventListener('close', () => {
  editorPlayback.stop();
  if (document.fullscreenElement === playbackStage) document.exitFullscreen().catch(() => {});
});

playbackDialog.addEventListener('keydown', event => {
  event.stopPropagation();
  if (event.target.matches('select,input')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    editorPlayback.move(event.key === 'ArrowRight' ? 1 : -1);
  }
});

function openLibraryPlayback(id) {
  if (activeCourtText) finishCourtText(false);
  const p = state.plays.find(item => item.id === id);
  if (!p?.steps.length) {
    alert('Agrega una secuencia para reproducir la jugada.');
    return;
  }
  $('playback-title').textContent = p.name;
  playbackDialog.playId = id;
  playbackDialog.showModal();
  const frames = p.steps.map(st => {
    const elements = projectSceneElements(st, p.full);
    return { name: st.name, notes: st.notes, elements, full: p.full, motion: prepareCourtMotion(elements) };
  });
  editorPlayback.load(connectPlaybackFrames(frames), true);
}

function sharePlaybackPlay() {
  const id = playbackDialog.playId;
  editorPlayback.stop();
  playbackDialog.close();
  openLibraryShare('play', id);
}

function snapshotSharedPlay(p) {
  return {
    name: String(p.name || 'Jugada'),
    full: !!p.full,
    steps: p.steps.map(st => {
      const projected = projectSceneElements(st, p.full);
      const indices = new Map(projected.map((element, index) => [element.id, index]));
      return {
        name: String(st.name || ''),
        notes: String(st.notes || ''),
        elements: projected.map(element => packSharedElement(element, indices.get(element.holder)))
      };
    })
  };
}

let courtImageRequest = null;
let courtImageUrl = null;

function resetCourtImage() {
  courtImageRequest = null;
  if (courtImageUrl) {
    URL.revokeObjectURL(courtImageUrl);
    courtImageUrl = null;
  }
  const link = $('share-image-download');
  link.hidden = true;
  link.removeAttribute('href');
  $('share-image-status').hidden = true;
  $('send-shared-images').disabled = false;
}

$('share-play').addEventListener('close', () => {
  if (!$('share-play').open) resetCourtImage();
});

function openLibraryShare(type, id) {
  if (activeCourtText) finishCourtText(false);
  const folder = type === 'folder' ? state.folders.find(f => f.id === id) : null;
  const folderSet = folder ? folderIds(folder.id) : null;
  const plays = state.plays.filter(p => p.steps.length && (folderSet ? folderSet.has(p.folder) : type === 'play' && p.id === id));
  if (!plays.length) {
    alert(
      type === 'folder'
        ? 'La carpeta no tiene jugadas con canchas para compartir.'
        : 'Agrega al menos una cancha para compartir la jugada.'
    );
    return;
  }
  const dialog = $('share-play');
  const link = $('shared-link');
  resetCourtImage();
  dialog.shareSelection = { folder, plays };
  $('share-play-title').textContent = folder ? 'Compartir carpeta' : 'Compartir jugada';
  $('share-status').textContent = folder ? folder.name : plays[0].name;
  link.value = '';
  link.hidden = true;
  $('copy-shared-link').disabled = false;
  dialog.showModal();
}

function visibleCourtImageMarkup(p, steps) {
  const { w, h } = projection(p.full);
  const { columns, rows } = courtSheetDimensions(steps.length);
  const titleHeight = 48;
  const panelHeight = h + titleHeight;
  const width = columns * w;
  const height = rows * panelHeight;
  const panels = steps.map((st, index) => {
    const x = (index % columns) * w;
    const y = Math.floor(index / columns) * panelHeight;
    return (
      '<svg x="' + x + '" y="' + y + '" width="' + w + '" height="' + panelHeight + '" viewBox="0 0 ' + w + ' ' + panelHeight + '">' +
      '<rect x="0.5" y="0.5" width="' + (w - 1) + '" height="' + (titleHeight - 1) + '" fill="#fff" stroke="#aebeca"/>' +
      '<text x="' + w / 2 + '" y="30" text-anchor="middle" font-family="Arial,sans-serif" font-size="25" font-weight="bold" fill="#0c1d32">' +
      esc(courtTitle(p, st)) + '</text>' +
      '<svg y="' + titleHeight + '" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
      sceneSVG(st, p.full) + '</svg></svg>'
    );
  });
  const background = state.theme === 'light' ? '#F8FAFC' : '#101B28';
  return {
    width,
    height,
    svg:
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">' +
      '<rect width="100%" height="100%" fill="' + background + '"/>' + panels.join('') + '</svg>'
  };
}

async function renderVisibleCourtImage({ svg, width, height }) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * 1.5);
    canvas.height = Math.round(height * 1.5);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!png) throw Error('No se pudo generar la imagen.');
    return png;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function copyVisibleCourtImage() {
  const dialog = $('share-play');
  const p = play();
  const status = $('share-image-status');
  const button = $('send-shared-images');
  const link = $('share-image-download');
  if (!dialog.open || courtImageRequest) return;
  if (activeCourtText) finishCourtText(false);
  const visible = p.full ? (step().id ? [step()] : []) : courtSheetPage(p).steps;
  status.hidden = false;
  if (!visible.length) {
    status.textContent = 'Abre una jugada con canchas para copiar su vista.';
    return;
  }
  resetCourtImage();
  const request = {};
  courtImageRequest = request;
  const active = () => dialog.open && courtImageRequest === request;
  status.hidden = false;
  status.textContent = 'Preparando imagen…';
  button.disabled = true;
  try {
    const png = renderVisibleCourtImage(visibleCourtImageMarkup(p, visible));
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem !== 'function') throw Error('Portapapeles no disponible');
      await navigator.clipboard.write([
        new ClipboardItem({
          'image/png': png.then(blob => {
            if (!active()) throw Error('Se cerró el cuadro de compartir.');
            return blob;
          })
        })
      ]);
      if (active()) status.textContent = 'Imagen copiada. Ya puedes pegarla en el chat.';
    } catch (error) {
      const blob = await png;
      if (!active()) return;
      courtImageUrl = URL.createObjectURL(blob);
      const name = String(p.name || 'Jugada').replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 65) || 'Jugada';
      link.href = courtImageUrl;
      link.download = name + '.png';
      link.hidden = false;
      status.textContent = 'El navegador no pudo copiar la imagen. Puedes descargarla.';
    }
  } catch (error) {
    if (active()) status.textContent = 'No se pudo preparar la imagen. Vuelve a intentar.';
  } finally {
    if (active()) {
      courtImageRequest = null;
      button.disabled = false;
    }
  }
}

function openSharedPdf() {
  const dialog = $('share-play');
  const selection = dialog.shareSelection;
  if (!selection) return;
  dialog.close();
  exportDialog(selection);
}

async function createSharedPlayLink(snapshot) {
  const payload = new Blob([JSON.stringify(snapshot)]);
  if (payload.size > 4 * 1024 * 1024) throw Error('La jugada o carpeta es demasiado grande para compartirla.');
  if (typeof CompressionStream !== 'function') throw Error('Abre Design Play en un navegador actualizado para generar el enlace.');
  const stream = payload.stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = await new Response(stream).arrayBuffer();
  if (bytes.byteLength > 512 * 1024) throw Error('La jugada o carpeta es demasiado grande para compartirla.');
  const origin = 'https://dp.neonshell5.chatgpt.site';
  let response;
  try {
    response = await fetch(origin + '/api/shares', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: bytes,
      signal: AbortSignal.timeout(15000)
    });
  } catch (error) {
    throw Error('No se pudo guardar la copia. Comprueba tu conexión y vuelve a intentar.');
  }
  if (response.status === 429) throw Error('Espera un momento antes de crear otro enlace.');
  if (response.status === 413) throw Error('La jugada o carpeta es demasiado grande para compartirla.');
  if (!response.ok) throw Error('No se pudo crear el enlace. Vuelve a intentar en un momento.');
  let result;
  try {
    result = await response.json();
  } catch (error) {
    throw Error('No se pudo recibir el enlace. Vuelve a intentar en un momento.');
  }
  if (!/^[A-Za-z0-9_-]{16}$/.test(result?.code || '')) throw Error('El servicio devolvió un código inválido.');
  return origin + '/' + result.code;
}

async function copySharedPlayLink() {
  const dialog = $('share-play');
  const selection = dialog.shareSelection;
  if (!selection) return;
  const link = $('shared-link');
  const status = $('share-status');
  const copy = $('copy-shared-link');
  const stillOpen = () => dialog.open && dialog.shareSelection === selection;
  if (!link.value) {
    copy.disabled = true;
    status.textContent = 'Preparando enlace…';
    try {
      if (activeCourtText) finishCourtText(false);
      const { folder, plays } = selection;
      const snapshot = folder ? { name: String(folder.name || 'Carpeta'), plays: plays.map(snapshotSharedPlay) } : snapshotSharedPlay(plays[0]);
      const url = await createSharedPlayLink(snapshot);
      if (!stillOpen()) return;
      link.value = url;
      link.hidden = false;
    } catch (error) {
      if (stillOpen()) status.textContent = error.message;
      return;
    } finally {
      if (stillOpen()) copy.disabled = false;
    }
  }
  try {
    await navigator.clipboard.writeText(link.value);
    if (stillOpen()) status.textContent = 'Enlace del video copiado. Ya puedes pegarlo en el chat.';
  } catch (error) {
    if (!stillOpen()) return;
    link.focus();
    link.select();
    status.textContent = 'Enlace seleccionado. Cópialo con Ctrl + C o con el menú del navegador.';
  }
}

function printTeamSettings(team = state.printTeam) {
  return {
    name: typeof team?.name === 'string' ? team.name.slice(0, 80) : '',
    logo: typeof team?.logo === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(team.logo) ? team.logo : ''
  };
}

function renderPrintTeamSettings() {
  const team = printTeamSettings();
  $('pdf-team-name').value = team.name;
  $('pdf-team-logo').value = '';
  $('pdf-remove-logo').hidden = !team.logo;
  $('pdf-logo-status').textContent = team.logo ? 'Escudo guardado.' : '';
}

function savePrintTeamName() {
  state.printTeam = { ...printTeamSettings(), name: $('pdf-team-name').value.slice(0, 80) };
  save();
}

function removePrintTeamLogo() {
  state.printTeam = { ...printTeamSettings(), logo: '' };
  save();
  renderPrintTeamSettings();
}

async function loadPrintTeamLogo(input) {
  const file = input.files[0];
  const status = $('pdf-logo-status');
  const generate = $('generate-pdf');
  if (!file) return;
  input.value = '';
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    status.textContent = 'Elige un PNG, JPG o WebP de hasta 8 MB.';
    return;
  }
  input.disabled = true;
  generate.disabled = true;
  $('pdf-remove-logo').disabled = true;
  status.textContent = 'Cargando escudo…';
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 256 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const logo = canvas.toDataURL('image/png');
    state.printTeam = { ...printTeamSettings(), logo };
    save();
    renderPrintTeamSettings();
  } catch (error) {
    status.textContent = 'No se pudo abrir esa imagen.';
  } finally {
    bitmap?.close();
    input.disabled = false;
    generate.disabled = false;
    $('pdf-remove-logo').disabled = false;
  }
}

function printCourtViewport(steps, full) {
  const { w, h } = projection(full);
  let left = 14;
  let right = w - 14;
  let top = full ? 14 : 34;
  let bottom = h - (full ? 14 : 34);
  for (const st of steps) {
    for (const element of projectSceneElements(st, full)) {
      let radiusX = element.size || 20;
      let radiusY = radiusX;
      if (isLineTool(element.type)) radiusX = radiusY = 16 + (element.width || 3);
      if (element.type === 'highlight') {
        radiusX = element.rx || 40;
        radiusY = element.ry || 40;
      }
      if (element.type === 'text') radiusX = Math.max(radiusX, String(element.n || '').length * radiusX);
      const xs = [element.x, element.ex, element.cx].filter(Number.isFinite);
      const ys = [element.y, element.ey, element.cy].filter(Number.isFinite);
      left = Math.max(0, Math.min(left, ...xs.map(x => x - radiusX - 2)));
      right = Math.min(w, Math.max(right, ...xs.map(x => x + radiusX + 2)));
      top = Math.max(0, Math.min(top, ...ys.map(y => y - radiusY - 2)));
      bottom = Math.min(h, Math.max(bottom, ...ys.map(y => y + radiusY + 2)));
    }
  }
  return { left, top, width: right - left, height: bottom - top };
}

function printNoteReference(p, offset, columns, rows) {
  const space = document.querySelector('.court-space');
  const style = getComputedStyle(space);
  const sample = space.querySelector('[data-edit-court-note]');
  const font = sample ? getComputedStyle(sample) : null;
  const width = space.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const height = space.clientHeight;
  const current = play().id === p.id && (p.full ? play().steps.indexOf(step()) : courtSheetPage(p).start) === offset;
  const chrome = (parseFloat(style.getPropertyValue('--court-title-height')) || 30) + (parseFloat(style.getPropertyValue('--court-note-height')) || 64);
  const multi = !p.full && p.steps.length > 1;
  const navigation = multi && p.steps.length > COURTS_PER_SHEET ? 28 : 0;
  const cell = multi ? Math.min(width / columns, (height - navigation) / rows - chrome) : Math.min(width, height);
  return {
    width: Math.max(60, current && sample?.clientWidth ? sample.clientWidth : cell || 300),
    font: font?.font || "14px/1.25 'Segoe UI',Arial,sans-serif",
    family: font?.fontFamily || "'Segoe UI',Arial,sans-serif",
    size: parseFloat(font?.fontSize) || 14,
    lineHeight: parseFloat(font?.lineHeight) || 17.5
  };
}

function printNoteLines(text, reference) {
  const probe = document.createElement('div');
  Object.assign(probe.style, {
    position: 'fixed',
    left: '-10000px',
    top: '0',
    visibility: 'hidden',
    width: reference.width + 'px',
    font: reference.font,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
    margin: '0',
    padding: '0',
    border: '0'
  });
  probe.textContent = text;
  document.body.append(probe);
  try {
    const range = document.createRange();
    const node = probe.firstChild;
    const rows = [];
    if (!node) return rows;
    let offset = 0;
    let top = null;
    let line = '';
    for (const char of text) {
      if (char === '\n') {
        rows.push(line);
        line = '';
        top = null;
        offset++;
        continue;
      }
      range.setStart(node, offset);
      offset += char.length;
      range.setEnd(node, offset);
      const y = range.getBoundingClientRect().top;
      if (top !== null && Math.abs(y - top) > 1) {
        rows.push(line);
        line = '';
      }
      top = y;
      line += char;
    }
    return [...rows, line];
  } finally {
    probe.remove();
  }
}

function printNoteMarkup(text, reference) {
  if (!text.trim()) return '<p></p>';
  const lines = printNoteLines(text.replace(/\r\n?/g, '\n'), reference);
  const height = Math.max(3, lines.length) * reference.lineHeight;
  const spans = lines.map((line, index) => '<text x="' + reference.width / 2 + '" y="' + (reference.size + index * reference.lineHeight) + '">' + esc(line) + '</text>').join('');
  return (
    '<p><svg aria-label="Nota de la secuencia" viewBox="0 0 ' + reference.width + ' ' + height +
    '" preserveAspectRatio="xMidYMin meet" text-anchor="middle" xml:space="preserve" font-family="' +
    esc(reference.family) + '" font-size="' + reference.size + '" fill="#0c1d32">' + spans + '</svg></p>'
  );
}

function buildPrintDocument(plays, orientation = 'portrait') {
  const landscape = orientation === 'landscape';
  const team = printTeamSettings();
  const hasTeam = !!(team.name.trim() || team.logo);
  const teamHeading = hasTeam
    ? '<div class="print-team">' + (team.logo ? '<img alt="" src="' + team.logo + '">' : '') +
      (team.name.trim() ? '<span>' + esc(team.name.trim()) + '</span>' : '') + '</div>'
    : '';
  const topMargin = 7;
  const sideMargin = 4;
  const bottomMargin = 7;
  const paperWidth = (landscape ? 297 : 210) - 2 * sideMargin;
  const paperHeight = (landscape ? 210 : 297) - topMargin - bottomMargin;
  const pages = plays.flatMap(p => {
    const folder = state.folders.find(f => f.id === p.folder);
    const chunks = [];
    const pageSize = p.full ? 1 : COURTS_PER_SHEET;
    const t = printCourtViewport(p.steps, p.full);
    for (let offset = 0; offset < p.steps.length; offset += pageSize) {
      const steps = p.steps.slice(offset, offset + pageSize);
      const { columns, rows: editorRows } = courtSheetDimensions(steps.length);
      const rows = columns === 2 ? 2 : 1;
      const notesHeight = steps.some(st => st.notes?.trim()) ? '12mm' : '0mm';
      const fillPage = !landscape && rows > 1;
      const notesClass = notesHeight === '0mm' ? '' : ' has-notes';
      const noteReference = notesClass ? printNoteReference(p, offset, columns, editorRows) : null;
      const viewBox = [t.left, t.top, t.width, t.height].join(' ');
      const slots = Array.from({ length: columns * rows }, (_, index) => steps[index]);
      const cells = slots
        .map(st => {
          const title = st ? esc(courtTitle(p, st)) : '';
          const drawing = st ? sceneSVG(st, p.full) : '';
          const notes = noteReference ? (st ? printNoteMarkup(String(st.notes || ''), noteReference) : '<p></p>') : '';
          return (
            '<section class="print-sequence' + (st ? '' : ' print-empty-court') + '"><div class="print-diagram"><div class="print-court-title">' +
            title + '</div><div class="print-court"><svg viewBox="' + viewBox + '" preserveAspectRatio="xMidYMid meet">' + drawing +
            '</svg></div></div>' + notes + '</section>'
          );
        })
        .join('');
      const title = [folder?.name, p.name].filter(Boolean).join(' · ');
      chunks.push(
        '<article class="print-page' + (fillPage ? ' compact-grid' : '') + '" style="--columns:' + columns + ';--rows:' + rows +
          ';--court-ratio:' + t.width / t.height + ';--notes-height:' + notesHeight + '"><header><div class="print-heading">' +
          teamHeading + '<div class="print-play-title">' + esc(title) + '</div></div></header><div class="print-grid' +
          notesClass + '">' + cells + '</div></article>'
      );
    }
    return chunks;
  });

  return `<!doctype html><html lang="es"><meta charset="utf-8"><title>Design Play · PDF</title><style>
@page{size:A4 ${landscape ? 'landscape' : 'portrait'};margin:${topMargin}mm ${sideMargin}mm ${bottomMargin}mm}
*{box-sizing:border-box}
body{font:12px Arial,sans-serif;color:#0c1d32;margin:0;background:#fff}
.print-page{
 --page-height:${paperHeight}mm;--page-width:${paperWidth}mm;--page-top-margin:${topMargin}mm;--preview-inset:0mm;--header-height:${hasTeam ? 46 : 32}mm;
 --gap:1mm;--row-gap:var(--gap);--court-title-height:11mm;--lower-title-height:var(--court-title-height);--court-title-line:24.2px;--court-title-padding:1.9mm;
 --grid-height:calc(var(--page-height) - var(--preview-inset) - var(--header-height));
 --row-height:calc((var(--grid-height) - (var(--rows) - 1)*var(--row-gap))/var(--rows));
 --court-height:calc(var(--row-height) - var(--notes-height) - var(--court-title-height));
 --column-width:calc((var(--page-width) - var(--preview-inset) - (var(--columns) - 1)*var(--gap))/var(--columns));
 --cell-width:min(var(--column-width),calc(var(--court-height)*var(--court-ratio)));
 --grid-footprint:calc(var(--rows)*(var(--cell-width)/var(--court-ratio) + var(--notes-height)) + var(--court-title-height) + (var(--rows) - 1)*(var(--lower-title-height) + var(--row-gap)));
 --first-title-top:calc(var(--preview-inset)/2 + var(--header-height) + (var(--grid-height) - var(--grid-footprint))/2 + var(--court-title-height) - var(--court-title-line) - var(--court-title-padding) + 1mm);
 --heading-center:calc((var(--first-title-top) - var(--page-top-margin))/2);
 position:relative;width:var(--page-width);height:var(--page-height);display:flex;flex-direction:column;break-after:page;overflow:hidden
}
.print-page.compact-grid{--row-gap:0.6mm;--lower-title-height:8.5mm;--row-height:min(123mm,calc((var(--grid-height) - (var(--rows) - 1)*var(--row-gap))/var(--rows)))}
.print-page:last-child{break-after:auto}
.print-page>header{flex:0 0 var(--header-height);text-align:center}
.print-heading{position:absolute;inset-inline:0;top:var(--heading-center);transform:translateY(-50%)}
.print-play-title{padding:0 4mm;font-size:27px;font-weight:700;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.print-team{position:absolute;inset-inline:0;bottom:100%;display:flex;justify-content:center;align-items:center;gap:2mm;height:13mm;margin-bottom:1mm;font-size:15px;font-weight:bold}
.print-team img{width:12mm;height:12mm;object-fit:contain}
.print-team span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.print-grid{display:grid;grid-template-columns:repeat(var(--columns),minmax(0,var(--cell-width)));justify-content:center;gap:var(--row-gap) var(--gap);margin-block:auto}
.print-empty-court{visibility:hidden}
.print-sequence{min-width:0;min-height:0;display:flex;flex-direction:column;overflow:hidden;break-inside:avoid}
.print-diagram{min-height:0;flex:1 1 auto;display:flex;flex-direction:column;justify-content:flex-end}
.print-court-title{height:var(--court-title-height);flex:none;align-content:end;padding:0 2mm var(--court-title-padding);line-height:var(--court-title-line);text-align:center;font-size:22px;font-weight:bold;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.print-sequence:nth-child(n+3) .print-court-title{height:var(--lower-title-height)}
.print-court{min-height:0;flex:0 0 auto;display:grid;place-items:center}
.print-court svg{display:block;width:100%;height:auto;max-height:100%}
.print-sequence p{height:var(--notes-height);flex:none;margin:0;padding:0.5mm 1mm;overflow:hidden}.print-sequence p svg{width:100%;height:100%;display:block}
button{padding:12px;background:#007AAD;color:white;border:0;cursor:pointer;margin:10px}
@media print{button{display:none}}
@media screen{body{background:#D9E2E9;padding:16px}.print-page{--preview-inset:10mm;margin:0 auto 20px;background:white;box-shadow:0 2px 14px #0C1D3233;padding:5mm}}
</style><button onclick="window.print()">Imprimir / Guardar como PDF</button>${pages.join('')}</html>`;
}

function exportDialog(shareSelection = null) {
  const panel = $('export');
  if (!shareSelection && !panel.hidden && !panel.shareSelection) {
    panel.close();
    return;
  }
  renderPrintTeamSettings();
  panel.shareSelection = shareSelection;
  if (shareSelection) {
    const { folder, plays } = shareSelection;
    $('exportInfo').textContent = folder ? folder.name + ' · ' + plays.length + (plays.length === 1 ? ' jugada' : ' jugadas') : plays[0].name;
  } else {
    syncExportSelection();
    $('exportInfo').textContent = libraryPicked.size
      ? selected.size
        ? selected.size + ' jugadas seleccionadas.'
        : 'Las carpetas seleccionadas están vacías.'
      : 'Se exportará la jugada actual.';
  }
  panel.hidden = false;
}

$('export').close = () => {
  const panel = $('export');
  panel.hidden = true;
  panel.shareSelection = null;
};

function printPDF() {
  if (activeCourtText) finishCourtText(false);
  const scope = $('export').shareSelection;
  let plays = scope?.plays;
  if (!plays) {
    syncExportSelection();
    if (!state.plays.length) return alert('No hay jugadas para exportar.');
    if (libraryPicked.size && !selected.size) return alert('Las carpetas seleccionadas no contienen jugadas.');
    plays = selected.size ? state.plays.filter(p => selected.has(p.id)) : [play()];
  }
  if (!plays.some(p => p.steps.length)) return alert('Agrega una cancha para exportar.');
  const win = window.open('', '_blank');
  if (!win) return alert('Permite abrir la ventana de impresión en tu navegador.');
  win.document.write(buildPrintDocument(plays, $('print-orientation').value));
  win.document.close();
  $('export').close();
  setTimeout(() => win.print(), 350);
}
