const $ = id => document.getElementById(id);
const uid = () => crypto.randomUUID();
const clone = x => JSON.parse(JSON.stringify(x));
const esc = s => String(s).replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const DEFAULT_ELEMENT_COLOR = '#0066ff';
const DEFAULT_ELEMENT_SIZE = 26;
const DEFAULT_LINE_WIDTH = 4;
const DEFAULT_TEXT_LABEL = 'Texto';
const COURTS_PER_SHEET = 4;
const LIBRARY_RECENT_COLOR_KEY = 'design-play-library-recent-colors-v1';

const seedPlayers = [
  { type: 'player', x: 300, y: 435, n: '1' },
  { type: 'player', x: 480, y: 350, n: '2' },
  { type: 'player', x: 500, y: 180, n: '3' },
  { type: 'player', x: 100, y: 180, n: '4' },
  { type: 'player', x: 330, y: 300, n: '5' }
].map(e => ({ ...e, id: uid(), color: '#1971ff', size: 20, width: 3 }));

let state = {
  folders: [
    { id: uid(), name: 'Mi equipo · Ofensivas', color: '#1971ff' },
    { id: uid(), name: 'Rival · Defensivas', color: '#ef5350' }
  ],
  plays: [],
  theme: 'light'
};

state.plays = [{
  id: uid(),
  folder: state.folders[0].id,
  name: 'Pick and Roll',
  full: false,
  steps: [
    {
      id: uid(),
      name: 'Inicio',
      notes: 'El 5 se prepara para bloquear al defensor del 1.',
      elements: clone(seedPlayers)
    },
    {
      id: uid(),
      name: 'Bloqueo',
      notes: 'El 1 utiliza el bloqueo.',
      elements: clone(seedPlayers).concat([
        { id: uid(), type: 'screen', x: 330, y: 300, ex: 320, ey: 385, color: '#17263d', width: 3, size: 20 },
        { id: uid(), type: 'move', x: 300, y: 435, ex: 410, ey: 260, color: '#17263d', width: 3, size: 20 }
      ])
    },
    {
      id: uid(),
      name: 'Continuación',
      notes: 'El 5 continúa hacia el aro.',
      elements: clone(seedPlayers).map(e => (e.n === '5' ? { ...e, y: 150 } : e))
    }
  ]
}];

try {
  const saved = JSON.parse(localStorage.getItem('hoops-playbook-v1'));
  if (saved && Array.isArray(saved.folders) && Array.isArray(saved.plays) && saved.plays.every(p => Array.isArray(p.steps))) {
    state = saved;
  }
} catch (e) {}

if (!state.referenceExampleVersion) {
  const folder = { id: uid(), name: 'Ofensivas · Ejemplo', color: '#0066ff' };
  state.folders.push(folder);
  const pts = [
    ['1', 283, 478],
    ['2', 506, 368],
    ['3', 562, 147],
    ['4', 55, 147],
    ['5', 294, 358]
  ].map(([n, x, y]) => ({ id: uid(), type: 'player', n, x, y, color: '#0066ff', size: 20, width: 4 }));
  const lines = [
    { id: uid(), type: 'ball', x: 310, y: 484, color: '#f59328', size: 20, width: 3 },
    { id: uid(), type: 'screen', x: 319, y: 366, ex: 370, ey: 366, color: '#111111', width: 4 },
    { id: uid(), type: 'move', x: 316, y: 455, ex: 354, ey: 282, color: '#111111', width: 4 },
    { id: uid(), type: 'move', x: 333, y: 356, ex: 324, ey: 93, color: '#111111', width: 4 },
    { id: uid(), type: 'pass', x: 317, y: 480, ex: 485, ey: 380, color: '#111111', width: 4 }
  ];
  const scenes = [
    { id: uid(), name: 'Inicio', notes: 'El 5 bloquea y continúa hacia el aro.', elements: pts.concat(lines) },
    { id: uid(), name: 'Bloqueo', notes: 'El 1 utiliza el bloqueo.', elements: clone(pts.concat(lines)) },
    { id: uid(), name: 'Continuación', notes: 'El 5 continúa hacia el aro.', elements: clone(pts).map(e => (e.n === '5' ? { ...e, y: 170 } : e)) }
  ];
  state.plays.unshift({ id: uid(), folder: folder.id, name: 'Pick and Roll · Ejemplo', full: false, steps: scenes });
  state.referenceExampleVersion = 1;
}

if (state.uiPaletteVersion !== 1) {
  state.theme = 'light';
  state.uiPaletteVersion = 1;
}

if (state.playerSizingVersion !== 1) {
  state.plays.forEach(p =>
    p.steps.forEach(st =>
      st.elements.forEach(e => {
        if (e.type === 'player' || e.type === 'defender') e.size = 22;
      })
    )
  );
  state.playerSizingVersion = 1;
}

const emptyEditorStep = { id: null, name: '', notes: '', elements: [] };
const emptyEditorPlay = { id: null, folder: null, name: 'Sin jugada seleccionada', full: false, steps: [] };

let pid = state.plays[0]?.id || null;
let sid = state.plays[0]?.steps[0]?.id || null;
let tool = 'select';
let focus = null;
let selected = new Set();
let history = [];
let future = [];
let drag = null;

var editorSelection = new Set();
var lineDraft = null;
var marquee = null;
var collapsedFolders = new Set();
var workspaceZoom = 1;
var workspacePan = { x: 0, y: 0 };
var workspaceViewKey = null;
var courtSheetKey = '';

var libraryFolder = null;
var libraryDraft = null;
var libraryPicked = new Set();
var libraryAnchor = null;
var libraryDrag = null;
var suppressLibraryClick = false;
var libraryBox = null;
var activeLibraryRename = null;
var folderDraft = null;
var deleteContext = 'court';
var libraryPaletteTarget = null;
var librarySortDrag = null;
var suppressLibrarySortClick = false;

var stepClipboard = null;
var renameClickTimer = 0;

var annotationColor = '#E45454';
var annotationKind = 'circle';
var courtTextColor = '#0C1D32';
var courtTextSize = 20;
var courtTextBold = false;
var activeCourtText = null;
var courtTextFormatOpen = false;
var lastCourtTextClick = null;
var shapePaletteVisibleId = null;
var lastCourtShapeClick = null;

const play = () => state.plays.find(p => p.id === pid) || emptyEditorPlay;
const step = () => play().steps.find(s => s.id === sid) || emptyEditorStep;

function save() {
  try {
    localStorage.setItem('hoops-playbook-v1', JSON.stringify(state));
    $('save').textContent = 'Guardado';
  } catch (e) {
    $('save').textContent = 'Error al guardar: descarga un respaldo';
  }
}

function checkpoint() {
  history.push(JSON.stringify(state));
  if (history.length > 80) history.shift();
  future = [];
}

function restore(s) {
  state = JSON.parse(s);
  if (!state.plays.some(p => p.id === pid)) pid = state.plays[0]?.id || null;
  if (!play().steps.some(st => st.id === sid)) sid = play().steps[0]?.id || null;
  focus = null;
  editorSelection.clear();
  lineDraft = null;
  marquee = null;
  drag = null;
  libraryPicked.clear();
  selected.clear();
  libraryAnchor = null;
  libraryFolder = null;
  libraryDraft = null;
  folderDraft = null;
  render();
  save();
}

function undo() {
  if (history.length) {
    future.push(JSON.stringify(state));
    restore(history.pop());
  }
}

function redo() {
  if (future.length) {
    history.push(JSON.stringify(state));
    restore(future.pop());
  }
}

function theme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  render();
}

function selectAll() {
  state.plays.forEach(p => selected.add(p.id));
  library();
}

function backup() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ format: 'hoops-playbook', version: 1, ...state }, null, 2)], { type: 'application/json' })
  );
  a.download = 'Hoops-Playbook-respaldo.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$('file').onchange = async ev => {
  try {
    const data = JSON.parse(await ev.target.files[0].text());
    if (
      !Array.isArray(data.folders) ||
      !Array.isArray(data.plays) ||
      data.plays.some(
        p =>
          !data.folders.some(f => f.id === p.folder) ||
          !Array.isArray(p.steps) ||
          p.steps.some(
            s => !Array.isArray(s.elements) || s.elements.some(e => !Number.isFinite(e.x) || !Number.isFinite(e.y))
          )
      )
    ) {
      throw Error('Formato de respaldo no válido');
    }
    if (confirm('¿Reemplazar la biblioteca actual? Descarga antes un respaldo si quieres conservarla.')) {
      checkpoint();
      state = {
        folders: data.folders,
        plays: data.plays,
        theme: data.theme === 'light' ? 'light' : 'dark',
        referenceExampleVersion: 1,
        uiPaletteVersion: 1,
        playerSizingVersion: 1,
        printTeam: printTeamSettings(data.printTeam ?? null),
        libraryTags: normalizePlayTags(Array.isArray(data.libraryTags) ? data.libraryTags : [], Infinity)
      };
      libraryPicked.clear();
      libraryAnchor = null;
      libraryFolder = null;
      pid = state.plays[0]?.id || null;
      sid = play().steps[0]?.id || null;
      focus = null;
      selected.clear();
      render();
    }
  } catch (e) {
    alert('No se pudo importar: ' + e.message);
  }
  ev.target.value = '';
};
