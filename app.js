const nodeContainer = document.querySelector("#mindmap-nodes");
const appElement = document.querySelector(".app");
const mindmapElement = document.querySelector(".mindmap");
const orbitElement = document.querySelector(".orbit");
const pointDropTarget = document.querySelector("#point-drop-target");
const pointDropConfirmation = document.querySelector("#point-drop-confirmation");
const pointDropCount = document.querySelector("#point-drop-count");
const confirmPointRemoval = document.querySelector("#confirm-point-removal");
const cancelPointRemoval = document.querySelector("#cancel-point-removal");
const notice = document.querySelector("#notice");
const navigation = document.querySelector("#map-navigation");
const breadcrumb = document.querySelector("#breadcrumb");
const appTitleText = document.querySelector("#app-title-text");
const homeGrainCanvas = document.querySelector("#home-grain-canvas");
const homeGrainContext = homeGrainCanvas.getContext("2d");
const reducedMotionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const homeButton = document.querySelector("#go-home");
const editTitleTrigger = document.querySelector("#edit-title-trigger");
const mapHome = document.querySelector("#map-home");
const addMapButton = document.querySelector("#add-map");
const mapList = document.querySelector("#map-list");
const mapListEmpty = document.querySelector("#map-list-empty");
const mindmapStage = document.querySelector("#mindmap-stage");
const backupMenu = document.querySelector("#backup-menu");
const backupMenuTrigger = document.querySelector("#backup-menu-trigger");
const backupMenuItems = document.querySelector("#backup-menu-items");
const backupSaveButton = document.querySelector("#backup-save");
const backupRestoreButton = document.querySelector("#backup-restore");
const backupFileInput = document.querySelector("#backup-file-input");
const nodeEditor = document.querySelector("#node-editor");
const nodeEditorForm = document.querySelector("#node-editor-form");
const nodeTextInput = document.querySelector("#node-text-input");
const colorOptionsContainer = document.querySelector("#color-options");
const activePath = [];
const legacyStorageKey = "mindmappy-map";
const mapsStorageKey = "mindmappy-maps";
const mindMapDateFormatter = new Intl.DateTimeFormat("de-DE", {
  dateStyle: "short",
  timeStyle: "short",
});
const nodeColors = [
  { value: "#ffd6d6", name: "Rosa", textColor: "#222222" },
  { value: "#f9fddc", name: "Cremegrün", textColor: "#222222" },
  { value: "#d3ffd1", name: "Pastellgrün", textColor: "#222222" },
  { value: "#ccfbff", name: "Pastellblau", textColor: "#222222" },
  { value: "#ded0ff", name: "Lavendel", textColor: "#222222" },
  { value: "#ffe4c7", name: "Apricot", textColor: "#222222" },
  { value: "#ffd6ee", name: "Hellrosa", textColor: "#222222" },
  { value: "#d6e4ff", name: "Himmelblau", textColor: "#222222" },
  { value: "#fff1b8", name: "Hellgelb", textColor: "#222222" },
  { value: "#eadfd3", name: "Sand", textColor: "#222222" },
];
const mindMapGrainColors = [
  { red: 255, green: 214, blue: 214 },
  { red: 249, green: 253, blue: 220 },
  { red: 211, green: 255, blue: 209 },
  { red: 204, green: 251, blue: 255 },
  { red: 222, green: 208, blue: 255 },
];
const textMeasureCanvas = document.createElement("canvas");
const textMeasureContext = textMeasureCanvas.getContext("2d");
let editingNode = null;
let selectedNodeColor = null;
let orbitLayout = null;
let orbitGesture = null;
let pointReturnAnimation = 0;
let pendingNodeCreation = null;
let pendingMindMapCreation = false;
let pendingPointRemoval = null;
let currentMindMapId = null;
let prefersReducedMotion = reducedMotionPreference.matches;
let homeBackgroundActive = false;
let homeGrainFrameId = null;
let homeGrainPauseTimer = null;
let homeGrainCycleStartedAt = 0;
let homeGrainWidth = 0;
let homeGrainHeight = 0;
let homeGrainPixelRatio = 0;
let homeGrains = [];
const suppressedPointClicks = new WeakSet();

function resizeHomeGrainCanvas() {
  if (!homeGrainContext) {
    return false;
  }

  const bounds = homeGrainCanvas.getBoundingClientRect();
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  const pixelWidth = Math.max(1, Math.round(width * pixelRatio));
  const pixelHeight = Math.max(1, Math.round(height * pixelRatio));
  const sizeChanged =
    width !== homeGrainWidth ||
    height !== homeGrainHeight ||
    pixelRatio !== homeGrainPixelRatio;

  if (
    sizeChanged ||
    homeGrainCanvas.width !== pixelWidth ||
    homeGrainCanvas.height !== pixelHeight
  ) {
    homeGrainCanvas.width = pixelWidth;
    homeGrainCanvas.height = pixelHeight;
    homeGrainWidth = width;
    homeGrainHeight = height;
    homeGrainPixelRatio = pixelRatio;
    const grainCount = Math.min(2500, Math.ceil((width * height) / 160));
    const columns = Math.max(1, Math.round(Math.sqrt((grainCount * width) / height)));
    const rows = Math.max(1, Math.floor(grainCount / columns));
    const cellWidth = width / columns;
    const cellHeight = height / rows;
    homeGrains = Array.from(
      { length: Math.min(grainCount, columns * rows) },
      (_, index) => {
        const column = index % columns;
        const row = Math.floor(index / columns);
        const x = (column + Math.random()) * cellWidth;
        const y = (row + Math.random()) * cellHeight;
        const isLight = Math.random() < 0.65;
        const size = 1 + Math.random();
        return {
          x,
          y,
          diagonal: (x / width + y / height) / 2,
          size,
          red: isLight ? 255 : 164 + Math.round(Math.random() * 30),
          green: isLight
            ? 249 + Math.round(Math.random() * 6)
            : 143 + Math.round(Math.random() * 28),
          blue: isLight
            ? 237 + Math.round(Math.random() * 18)
            : 123 + Math.round(Math.random() * 30),
          alpha: isLight ? 0.3 : 0.18,
          mindMapColor:
            mindMapGrainColors[
              Math.floor((size - 1) * mindMapGrainColors.length)
            ],
        };
      },
    );
  }

  homeGrainContext.setTransform(
    homeGrainCanvas.width / width,
    0,
    0,
    homeGrainCanvas.height / height,
    0,
    0,
  );
  return true;
}

function drawHomeGrains(progress, moveWave) {
  if (!resizeHomeGrainCanvas()) {
    return;
  }

  homeGrainContext.clearRect(0, 0, homeGrainWidth, homeGrainHeight);
  const waveCenter = -0.4 + progress * 1.8;
  const waveSigma = 0.25 / 2.355;
  const isMindMapView = !document.body.classList.contains("is-home");

  homeGrains.forEach((grain) => {
    const distance = grain.diagonal - waveCenter;
    const influence =
      moveWave && Math.abs(distance) < 0.45
        ? Math.exp(-0.5 * (distance / waveSigma) ** 2)
        : 0;
    const size = grain.size * (1 + influence * 0.55);
    const lift = influence * 10;
    const baseColor = isMindMapView ? grain.mindMapColor : grain;
    const red = isMindMapView
      ? baseColor.red
      : Math.round(baseColor.red + (255 - baseColor.red) * influence);
    const green = isMindMapView
      ? baseColor.green
      : Math.round(baseColor.green + (255 - baseColor.green) * influence);
    const blue = isMindMapView
      ? baseColor.blue
      : Math.round(baseColor.blue + (255 - baseColor.blue) * influence);
    const alpha = isMindMapView
      ? 1
      : grain.alpha + (0.88 - grain.alpha) * influence;

    homeGrainContext.fillStyle = `rgba(${red}, ${green}, ${blue}, ${alpha})`;
    homeGrainContext.shadowColor =
      influence > 0.04 ? `rgba(94, 78, 105, ${influence * 0.18})` : "transparent";
    homeGrainContext.shadowBlur = influence * 2.5;
    homeGrainContext.shadowOffsetY = influence * 1.2;
    homeGrainContext.fillRect(
      grain.x - size / 2,
      grain.y - lift - size / 2,
      size,
      size,
    );
  });

  homeGrainContext.shadowColor = "transparent";
  homeGrainContext.shadowBlur = 0;
  homeGrainContext.shadowOffsetY = 0;
}

function stopHomeGrainCycle() {
  if (homeGrainFrameId !== null) {
    window.cancelAnimationFrame(homeGrainFrameId);
    homeGrainFrameId = null;
  }
  if (homeGrainPauseTimer !== null) {
    window.clearTimeout(homeGrainPauseTimer);
    homeGrainPauseTimer = null;
  }
}

function startHomeGrainCycle() {
  if (!homeBackgroundActive || prefersReducedMotion || !homeGrainContext) {
    return;
  }

  resizeHomeGrainCanvas();
  homeGrainCycleStartedAt = performance.now();
  homeGrainFrameId = window.requestAnimationFrame(renderHomeGrainFrame);
}

function renderHomeGrainFrame(timestamp) {
  homeGrainFrameId = null;
  if (!homeBackgroundActive || prefersReducedMotion) {
    return;
  }

  const progress = Math.min((timestamp - homeGrainCycleStartedAt) / 5000, 1);
  drawHomeGrains(progress, true);
  if (progress < 1) {
    homeGrainFrameId = window.requestAnimationFrame(renderHomeGrainFrame);
    return;
  }

  homeGrainPauseTimer = window.setTimeout(() => {
    homeGrainPauseTimer = null;
    startHomeGrainCycle();
  }, 2500);
}

function setHomeBackgroundActive(isActive) {
  if (homeBackgroundActive === isActive) {
    return;
  }
  homeBackgroundActive = isActive;
  if (!isActive) {
    stopHomeGrainCycle();
    return;
  }
  if (!homeGrainContext) {
    console.error("Canvas 2D context is unavailable for the home background.");
    return;
  }
  if (prefersReducedMotion) {
    drawHomeGrains(0, false);
    return;
  }
  startHomeGrainCycle();
}

function updateHomeGrainMotionPreference(event) {
  prefersReducedMotion = event.matches;
  if (!homeBackgroundActive) {
    return;
  }
  stopHomeGrainCycle();
  if (prefersReducedMotion) {
    drawHomeGrains(0, false);
  } else {
    startHomeGrainCycle();
  }
}

function redrawStaticHomeGrainsOnResize() {
  if (homeBackgroundActive && prefersReducedMotion) {
    drawHomeGrains(0, false);
  }
}

function createExampleMindMap() {
  return {
    text: "Start",
    children: [
      { text: "Ideen", children: [] },
      { text: "Planung", children: [] },
      { text: "Lernen", children: [] },
      { text: "Ziele", children: [] },
    ],
  };
}

function isValidNode(node) {
  const pendingNodes = [node];
  while (pendingNodes.length) {
    const current = pendingNodes.pop();
    if (
      current === null ||
      typeof current !== "object" ||
      Array.isArray(current) ||
      typeof current.text !== "string" ||
      current.text.trim().length === 0 ||
      !Array.isArray(current.children) ||
      current.children.length > 8 ||
      (current.rotation !== undefined && !Number.isFinite(current.rotation)) ||
      (current.color !== undefined &&
        (typeof current.color !== "string" ||
          !/^#[0-9a-f]{6}$/i.test(current.color)))
    ) {
      return false;
    }
    pendingNodes.push(...current.children);
  }
  return true;
}

function getClosestNodeColor(color) {
  const red = Number.parseInt(color.slice(1, 3), 16);
  const green = Number.parseInt(color.slice(3, 5), 16);
  const blue = Number.parseInt(color.slice(5, 7), 16);
  let closestColor = nodeColors[0].value;
  let shortestDistance = Infinity;

  nodeColors.forEach(({ value }) => {
    const candidateRed = Number.parseInt(value.slice(1, 3), 16);
    const candidateGreen = Number.parseInt(value.slice(3, 5), 16);
    const candidateBlue = Number.parseInt(value.slice(5, 7), 16);
    const distance =
      (red - candidateRed) ** 2 +
      (green - candidateGreen) ** 2 +
      (blue - candidateBlue) ** 2;
    if (distance < shortestDistance) {
      closestColor = value;
      shortestDistance = distance;
    }
  });

  return closestColor;
}

function normalizeNodeColors(node) {
  let changed = false;
  const pendingNodes = [node];
  while (pendingNodes.length) {
    const current = pendingNodes.pop();
    if (current.color !== undefined) {
      const closestColor = getClosestNodeColor(current.color);
      if (current.color !== closestColor) {
        current.color = closestColor;
        changed = true;
      }
    }
    pendingNodes.push(...current.children);
  }
  return changed;
}

function normalizeMindMapColors(entries) {
  let changed = false;
  entries.forEach((entry) => {
    changed = normalizeNodeColors(entry.inhalt) || changed;
  });
  return changed;
}

function isValidMindMapEntry(entry) {
  return (
    entry !== null &&
    typeof entry === "object" &&
    !Array.isArray(entry) &&
    typeof entry.id === "string" &&
    entry.id.trim().length > 0 &&
    typeof entry.erstellt === "string" &&
    Number.isFinite(Date.parse(entry.erstellt)) &&
    typeof entry["geändert"] === "string" &&
    Number.isFinite(Date.parse(entry["geändert"])) &&
    isValidNode(entry.inhalt)
  );
}

function isValidMindMaps(value) {
  if (!Array.isArray(value)) {
    return false;
  }
  const ids = new Set();
  for (const entry of value) {
    if (!isValidMindMapEntry(entry) || ids.has(entry.id)) {
      return false;
    }
    ids.add(entry.id);
  }
  return true;
}

function createMindMapId() {
  if (typeof window.crypto?.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function createMindMapEntry(content, timestamp = new Date().toISOString()) {
  return {
    id: createMindMapId(),
    erstellt: timestamp,
    "geändert": timestamp,
    inhalt: content,
  };
}

function loadLegacyMindMap() {
  try {
    const savedMindMap = window.localStorage.getItem(legacyStorageKey);
    if (savedMindMap === null) {
      return createExampleMindMap();
    }

    const parsedMindMap = JSON.parse(savedMindMap);
    if (isValidNode(parsedMindMap)) {
      normalizeNodeColors(parsedMindMap);
      return parsedMindMap;
    }
  } catch {
    notice.textContent =
      "Gespeicherte Daten sind fehlerhaft oder nicht verfügbar. Beispielpunkte werden angezeigt; vorhandene Daten bleiben unverändert.";
    return createExampleMindMap();
  }

  notice.textContent =
    "Gespeicherte Daten sind fehlerhaft. Beispielpunkte werden angezeigt; vorhandene Daten bleiben unverändert.";
  return createExampleMindMap();
}

function loadMindMaps() {
  let savedMindMaps;
  try {
    savedMindMaps = window.localStorage.getItem(mapsStorageKey);
  } catch {
    const fallback = [createMindMapEntry(loadLegacyMindMap())];
    notice.textContent =
      "Gespeicherte Mindmaps sind nicht verfügbar. Änderungen können möglicherweise nicht gespeichert werden.";
    return fallback;
  }

  if (savedMindMaps !== null) {
    let parsedMindMaps;
    try {
      parsedMindMaps = JSON.parse(savedMindMaps);
    } catch {
      parsedMindMaps = null;
    }
    if (isValidMindMaps(parsedMindMaps)) {
      if (normalizeMindMapColors(parsedMindMaps)) {
        try {
          window.localStorage.setItem(
            mapsStorageKey,
            JSON.stringify(parsedMindMaps),
          );
        } catch {
          notice.textContent =
            "Die angepassten Punktfarben konnten nicht im Browser gespeichert werden.";
        }
      }
      return parsedMindMaps;
    }

    const fallback = [createMindMapEntry(loadLegacyMindMap())];
    notice.textContent =
      "Gespeicherte Mindmaps sind fehlerhaft. Beispiel- oder Altdaten werden angezeigt; vorhandene Daten bleiben unverändert.";
    return fallback;
  }

  const initialMindMaps = [createMindMapEntry(loadLegacyMindMap())];
  try {
    window.localStorage.setItem(mapsStorageKey, JSON.stringify(initialMindMaps));
  } catch {
    notice.textContent =
      "Die Mindmaps wurden übernommen, konnten aber nicht im Browser gespeichert werden.";
  }
  return initialMindMaps;
}

let mindMaps = loadMindMaps();

function getCurrentMindMapRecord() {
  return mindMaps.find((entry) => entry.id === currentMindMapId) ?? null;
}

function saveMindMaps() {
  try {
    window.localStorage.setItem(mapsStorageKey, JSON.stringify(mindMaps));
    notice.textContent = "";
    return true;
  } catch {
    notice.textContent =
      "Die Änderung ist vorhanden, konnte aber nicht im Browser gespeichert werden.";
    return false;
  }
}

function saveMindMap() {
  const currentRecord = getCurrentMindMapRecord();
  if (currentRecord) {
    currentRecord["geändert"] = new Date().toISOString();
  }
  saveMindMaps();
  renderMindMapList();
}

function getBackupFilename() {
  const date = new Date();
  const dateParts = [
    `${date.getFullYear()}`.padStart(4, "0"),
    `${date.getMonth() + 1}`.padStart(2, "0"),
    `${date.getDate()}`.padStart(2, "0"),
  ];
  return `mindmappy-sicherung-${dateParts.join("-")}.json`;
}

function downloadBackupFile(file) {
  try {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notice.textContent = "";
  } catch {
    notice.textContent = "Die Sicherung konnte nicht heruntergeladen werden.";
  }
}

async function exportMindMapBackup() {
  const filename = getBackupFilename();
  let file;
  try {
    file = new File([JSON.stringify(mindMaps, null, 2)], filename, {
      type: "application/json",
    });
  } catch {
    notice.textContent = "Die Sicherungsdatei konnte nicht erstellt werden.";
    return;
  }

  const isAppleMobile =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let canShareFile = false;
  if (isAppleMobile && typeof navigator.share === "function") {
    try {
      canShareFile =
        typeof navigator.canShare !== "function" ||
        navigator.canShare({ files: [file] });
    } catch {
      canShareFile = false;
    }
  }
  if (isAppleMobile && canShareFile) {
    try {
      await navigator.share({ files: [file], title: "Mindmap-Sicherung" });
      notice.textContent = "";
    } catch (error) {
      if (error?.name !== "AbortError") {
        notice.textContent = "Die Sicherung konnte nicht geteilt werden.";
      }
    }
    return;
  }

  downloadBackupFile(file);
}

async function restoreMindMapFromFile(file) {
  notice.textContent = "";
  let fileContents;
  try {
    fileContents = await file.text();
  } catch {
    notice.textContent = "Die ausgewählte Datei konnte nicht gelesen werden.";
    return;
  }

  let restoredData;
  try {
    restoredData = JSON.parse(fileContents);
  } catch {
    notice.textContent = "Die ausgewählte Datei ist keine gültige Mindmap-Sicherung.";
    return;
  }

  let restoredMindMaps;
  if (Array.isArray(restoredData)) {
    if (!isValidMindMaps(restoredData)) {
      notice.textContent = "Die ausgewählte Datei ist keine gültige Mindmap-Sicherung.";
      return;
    }
    restoredMindMaps = restoredData;
  } else if (isValidNode(restoredData)) {
    restoredMindMaps = [createMindMapEntry(restoredData)];
  } else {
    notice.textContent = "Die ausgewählte Datei ist keine gültige Mindmap-Sicherung.";
    return;
  }
  normalizeMindMapColors(restoredMindMaps);
  if (!window.confirm("Aktuelle Mindmaps ersetzen?")) {
    return;
  }

  mindMaps = restoredMindMaps;
  currentMindMapId = null;
  activePath.length = 0;
  updateNavigation();
  saveMindMaps();
  renderMindMapList();
}

function setBackupMenuOpen(isOpen) {
  backupMenuItems.hidden = !isOpen;
  backupMenuTrigger.setAttribute("aria-expanded", `${isOpen}`);
}

function getActiveCenter() {
  const currentRecord = getCurrentMindMapRecord();
  if (!currentRecord) {
    return null;
  }
  return activePath.length
    ? activePath[activePath.length - 1]
    : currentRecord.inhalt;
}

function countDescendants(node) {
  const pendingNodes = [...node.children];
  let count = 0;
  while (pendingNodes.length) {
    const current = pendingNodes.pop();
    count += 1;
    pendingNodes.push(...current.children);
  }
  return count;
}

function formatMindMapDate(value) {
  return mindMapDateFormatter.format(new Date(value));
}

function renderMindMapList() {
  const sortedMindMaps = [...mindMaps].sort(
    (first, second) =>
      Date.parse(second["geändert"]) - Date.parse(first["geändert"]),
  );
  const fragment = document.createDocumentFragment();
  sortedMindMaps.forEach((entry) => {
    const changedAt = formatMindMapDate(entry["geändert"]);
    const createdAt = formatMindMapDate(entry.erstellt);
    const listItem = document.createElement("li");
    const button = document.createElement("button");
    const centerBadge = document.createElement("span");
    const details = document.createElement("span");
    const name = document.createElement("span");
    const changed = document.createElement("span");
    const created = document.createElement("span");
    const centerColor = entry.inhalt.color ?? nodeColors[0].value;

    button.type = "button";
    button.className = "map-list-entry";
    button.dataset.mapId = entry.id;
    button.setAttribute(
      "aria-label",
      `${entry.inhalt.text}, geändert ${changedAt}, erstellt ${createdAt}`,
    );

    centerBadge.className = "map-center-badge";
    centerBadge.setAttribute("aria-hidden", "true");
    centerBadge.style.backgroundColor = centerColor;

    details.className = "map-list-details";
    name.className = "map-list-name";
    name.textContent = entry.inhalt.text;
    changed.className = "map-list-date";
    changed.textContent = `Geändert: ${changedAt}`;
    created.className = "map-list-date";
    created.textContent = `Erstellt: ${createdAt}`;
    details.append(name, changed, created);
    button.append(centerBadge, details);
    listItem.append(button);
    fragment.append(listItem);
  });
  mapList.replaceChildren(fragment);
  mapListEmpty.hidden = mindMaps.length > 0;
}

function openMindMap(id) {
  const entry = mindMaps.find((candidate) => candidate.id === id);
  if (!entry) {
    notice.textContent = "Diese Mindmap wurde nicht gefunden.";
    return;
  }
  currentMindMapId = entry.id;
  activePath.length = 0;
  notice.textContent = "";
  updateNavigation();
  renderMindMap();
}

function showMindMapHome() {
  currentMindMapId = null;
  activePath.length = 0;
  notice.textContent = "";
  updateNavigation();
  renderMindMapList();
}

function openNewMindMapEditor() {
  pendingMindMapCreation = true;
  pendingNodeCreation = null;
  const color =
    nodeColors[Math.floor(Math.random() * nodeColors.length)].value;
  openNodeEditor({ text: "", children: [], color }, true);
}

function isPointerOverDropTarget(clientX, clientY) {
  const bounds = pointDropTarget.getBoundingClientRect();
  return (
    clientX >= bounds.left &&
    clientX <= bounds.right &&
    clientY >= bounds.top &&
    clientY <= bounds.bottom
  );
}

function updateDropTargetHover(clientX, clientY) {
  pointDropTarget.classList.toggle(
    "is-hovering",
    isPointerOverDropTarget(clientX, clientY),
  );
}

function hideDropTarget() {
  pointDropTarget.hidden = true;
  pointDropTarget.classList.remove("is-hovering");
}

function showPointRemovalConfirmation(gesture) {
  const descendantCount = countDescendants(gesture.point);
  pointDropCount.hidden = descendantCount === 0;
  pointDropCount.textContent = `Enthält ${descendantCount} Unterpunkte`;
  pendingPointRemoval = {
    point: gesture.point,
    parent: getActiveCenter(),
    node: gesture.pointNode,
    gesture,
  };
  gesture.pointNode.classList.add("mindmap-node--pending-removal");
  appElement.inert = true;
  pointDropConfirmation.hidden = false;
  cancelPointRemoval.focus({ preventScroll: true });
}

function updateNavigation() {
  const isMapView = getCurrentMindMapRecord() !== null;
  const wasHome = document.body.classList.contains("is-home");
  const isHome = !isMapView;
  const isNested = activePath.length > 0;
  document.body.classList.toggle("is-home", isHome);
  setHomeBackgroundActive(true);
  if (wasHome !== isHome) {
    const animateWave = !prefersReducedMotion && homeGrainPauseTimer === null;
    const progress = prefersReducedMotion
      ? 0
      : animateWave
        ? Math.min((performance.now() - homeGrainCycleStartedAt) / 5000, 1)
        : 1;
    drawHomeGrains(progress, animateWave);
  }
  mapHome.hidden = isMapView;
  mindmapStage.hidden = !isMapView;
  backupMenu.hidden = isMapView;
  homeButton.hidden = !isMapView;
  navigation.hidden = !isMapView || !isNested;
  appTitleText.hidden = false;
  editTitleTrigger.hidden = !isMapView || !isNested;
  const currentRecord = getCurrentMindMapRecord();
  breadcrumb.textContent = currentRecord
    ? [currentRecord.inhalt, ...activePath]
        .map((node) => node.text)
        .join(" \u203a ")
    : "";
}

function openNewNodeEditorAt(insertionIndex) {
  notice.textContent = "";
  if (getActiveCenter().children.length >= 8) {
    notice.textContent = "Maximal 8 Stichwörter pro Zentrum.";
    return;
  }

  pendingNodeCreation = {
    parent: getActiveCenter(),
    insertionIndex,
  };
  openNodeEditor({ text: "", children: [] }, true);
}

function updateColorSelection() {
  colorOptionsContainer.querySelectorAll(".color-choice").forEach((choice) => {
    choice.setAttribute("aria-pressed", `${choice.dataset.color === selectedNodeColor}`);
  });
}

function measureTextWidth(text, element, fontSize) {
  const styles = window.getComputedStyle(element);
  textMeasureContext.font = `${styles.fontWeight} ${fontSize}px ${styles.fontFamily}`;
  return textMeasureContext.measureText(text).width;
}

function getTextWidthWithinCircle(element, fontSize, lineIndex, lineCount) {
  const styles = window.getComputedStyle(element);
  const bounds = element.getBoundingClientRect();
  const width = bounds.width || Number.parseFloat(element.style.width);
  const height = bounds.height || Number.parseFloat(element.style.height);
  const padding = Math.max(
    Number.parseFloat(styles.paddingTop),
    Number.parseFloat(styles.paddingRight),
    Number.parseFloat(styles.paddingBottom),
    Number.parseFloat(styles.paddingLeft),
  );
  const border = Math.max(
    Number.parseFloat(styles.borderTopWidth),
    Number.parseFloat(styles.borderRightWidth),
    Number.parseFloat(styles.borderBottomWidth),
    Number.parseFloat(styles.borderLeftWidth),
  );
  const radius = Math.min(width, height) / 2 - padding - border;
  const lineHeight = fontSize * 1.1;
  const verticalOffset =
    Math.abs(lineIndex - (lineCount - 1) / 2) * lineHeight + fontSize * 0.4;
  return 2 * Math.sqrt(Math.max(0, radius ** 2 - verticalOffset ** 2));
}

function getFittingFontSize(element, lines, maximumFontSize) {
  for (let fontSize = maximumFontSize; fontSize >= 10; fontSize -= 0.25) {
    const fits = lines.every(
      (line, index) =>
        measureTextWidth(line, element, fontSize) <=
        getTextWidthWithinCircle(element, fontSize, index, lines.length),
    );
    if (fits) {
      return fontSize;
    }
  }
  return null;
}

function splitTextAtBestWordBoundary(text, element) {
  const words = text.trim().split(/\s+/);
  if (words.length < 2) {
    return null;
  }

  let bestSplit = null;
  let bestWidth = Infinity;
  for (let index = 1; index < words.length; index += 1) {
    const lines = [words.slice(0, index).join(" "), words.slice(index).join(" ")];
    const width = Math.max(
      measureTextWidth(lines[0], element, 13),
      measureTextWidth(lines[1], element, 13),
    );
    if (width < bestWidth) {
      bestSplit = lines;
      bestWidth = width;
    }
  }
  return bestSplit;
}

function truncateLineToFit(line, element, fontSize, maxWidth) {
  const words = line.trim().split(/\s+/).filter(Boolean);
  let visibleText = "";
  for (const word of words) {
    const candidate = visibleText ? `${visibleText} ${word}` : word;
    if (measureTextWidth(`${candidate}…`, element, fontSize) > maxWidth) {
      break;
    }
    visibleText = candidate;
  }

  if (visibleText) {
    return `${visibleText}…`;
  }

  const firstWord = words[0] ?? "";
  let shortenedWord = "";
  for (const character of firstWord) {
    const candidate = `${shortenedWord}${character}`;
    if (measureTextWidth(`${candidate}…`, element, fontSize) > maxWidth) {
      break;
    }
    shortenedWord = candidate;
  }
  return `${shortenedWord}…`;
}

function fitNodeText(element, text, maximumFontSize) {
  const originalLines = text.split(/\r?\n/);
  let lines = originalLines.slice(0, 2);
  if (originalLines.length > 2) {
    lines[1] = `${lines[1]}…`;
  }
  let fontSize = getFittingFontSize(element, lines, maximumFontSize);
  if (lines.length === 1 && (fontSize === null || fontSize < 13)) {
    lines = splitTextAtBestWordBoundary(lines[0], element) ?? lines;
    fontSize = getFittingFontSize(element, lines, maximumFontSize);
  }
  fontSize ??= 10;

  element.style.fontSize = `${fontSize}px`;
  element.textContent = lines
    .map((line, index) => {
      const maxWidth = getTextWidthWithinCircle(element, fontSize, index, lines.length);
      return measureTextWidth(line, element, fontSize) <= maxWidth
        ? line
        : truncateLineToFit(line, element, fontSize, maxWidth);
    })
    .join("\n");
}

function openNodeEditor(node, focusText = false) {
  editingNode = node;
  selectedNodeColor = node.color ?? null;
  nodeTextInput.value = node.text;
  nodeTextInput.setCustomValidity("");
  updateColorSelection();
  nodeEditor.showModal();
  if (focusText) {
    nodeTextInput.focus();
  }
}

function addLongPressEditor(element, point, onTap) {
  let gesture = null;
  let suppressClick = false;

  element.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }

    suppressClick = false;
    if (gesture?.timer) {
      window.clearTimeout(gesture.timer);
    }

    gesture = {
      pointerId: event.pointerId,
      startedAt: Date.now(),
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      longPressed: false,
      timer: null,
    };
    const currentGesture = gesture;
    currentGesture.timer = window.setTimeout(() => {
      currentGesture.timer = null;
      currentGesture.longPressed = true;
      suppressClick = true;
      openNodeEditor(point);
    }, 500);
    element.setPointerCapture(event.pointerId);
  });

  element.addEventListener("pointermove", (event) => {
    if (!gesture || gesture.pointerId !== event.pointerId || gesture.longPressed) {
      return;
    }
    if (Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) > 10) {
      gesture.moved = true;
      window.clearTimeout(gesture.timer);
      gesture.timer = null;
      suppressClick = true;
    }
  });

  const endGesture = (event) => {
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return;
    }
    if (
      event.type === "pointerup" &&
      !gesture.moved &&
      !gesture.longPressed &&
      Date.now() - gesture.startedAt >= 500
    ) {
      gesture.longPressed = true;
      openNodeEditor(point);
    }
    if (gesture.timer) {
      window.clearTimeout(gesture.timer);
    }
    if (gesture.moved || gesture.longPressed || event.type === "pointercancel") {
      suppressClick = true;
    }
    gesture = null;
  };

  element.addEventListener("pointerup", endGesture);
  element.addEventListener("pointercancel", endGesture);
  element.addEventListener("click", (event) => {
    if (event.detail === 0) {
      suppressClick = false;
    }
    if (suppressClick) {
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
      return;
    }
    onTap(event);
  });
  element.addEventListener("contextmenu", (event) => event.preventDefault());
}

function addOrbitPointInteraction(element, onTap) {
  element.addEventListener("click", (event) => {
    if (suppressedPointClicks.has(element)) {
      suppressedPointClicks.delete(element);
      if (event.detail !== 0) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
    }
    onTap(event);
  });
  element.addEventListener("contextmenu", (event) => event.preventDefault());
}

function updateOrbitLayout(rotation, draggedPoint = null) {
  if (!orbitLayout) {
    return;
  }

  const { center, radius, points, addButtons } = orbitLayout;
  const rotationRadians = (rotation * Math.PI) / 180;
  points.forEach(({ node }, index) => {
    const angle =
      -Math.PI / 2 +
      (2 * Math.PI * index) / points.length +
      rotationRadians;
    const defaultDirection = { x: Math.cos(angle), y: Math.sin(angle) };
    const point =
      draggedPoint?.node === node
        ? draggedPoint.position
        : {
            x: center.x + radius * defaultDirection.x,
            y: center.y + radius * defaultDirection.y,
          };
    node.style.left = `${(point.x / orbitLayout.width) * 100}%`;
    node.style.top = `${(point.y / orbitLayout.height) * 100}%`;
  });
  addButtons.forEach(({ button, angle }) => {
    const position = {
      x: center.x + radius * Math.cos(angle + rotationRadians),
      y: center.y + radius * Math.sin(angle + rotationRadians),
    };
    button.style.left = `${(position.x / orbitLayout.width) * 100}%`;
    button.style.top = `${(position.y / orbitLayout.height) * 100}%`;
  });
}

function renderMindMap() {
  const currentRecord = getCurrentMindMapRecord();
  if (!currentRecord) {
    return;
  }
  const { width, height } = mindmapElement.getBoundingClientRect();
  const mapSize = Math.min(width, height);
  const baseNodeSize = Math.min(84, mapSize * 0.26);
  const centerSize = Math.min(104, mapSize * 0.33);
  const radius = mapSize / 2 - baseNodeSize / 2 - 8;
  const center = { x: width / 2, y: height / 2 };
  const activeCenter = getActiveCenter();
  const childCount = activeCenter.children.length;
  const previousNodeSizes = new Map(
    (orbitLayout?.points ?? []).map(({ node, point }) => {
      const bounds = node.getBoundingClientRect();
      return [
        point,
        {
          width: bounds.width,
          height: bounds.height,
          fontSize: window.getComputedStyle(node).fontSize,
        },
      ];
    }),
  );
  const scale =
    childCount <= 3 ? 1 : 1 - ((childCount - 3) * 0.3) / 5;
  const neighborLimit =
    childCount > 1
      ? 2 * radius * Math.sin(Math.PI / childCount) - 8
      : Infinity;
  const edgeDistance = Math.min(
    center.x,
    width - center.x,
    center.y,
    height - center.y,
  );
  const screenLimit = 2 * (edgeDistance - radius);
  const sizeLimit = Math.min(neighborLimit, screenLimit);
  const nodeSize = Math.max(
    0,
    Math.min(baseNodeSize * scale, sizeLimit),
  );
  const rotation = activeCenter.rotation ?? 0;
  mindmapElement.setAttribute("aria-label", `Mindmap mit dem Zentrum ${activeCenter.text}`);

  nodeContainer.replaceChildren();
  orbitElement.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const orbitTrack = orbitElement.querySelector(".orbit-track");
  orbitTrack.setAttribute("cx", `${center.x}`);
  orbitTrack.setAttribute("cy", `${center.y}`);
  orbitTrack.setAttribute("r", `${radius}`);
  orbitLayout = { width, height, center, radius, points: [], addButtons: [] };

  const centerNode = document.createElement("button");
  centerNode.type = "button";
  centerNode.className = "mindmap-node mindmap-node--center";
  centerNode.setAttribute(
    "aria-label",
    `${activeCenter.text}, lange drücken zum Bearbeiten`,
  );
  centerNode.style.width = `${centerSize}px`;
  centerNode.style.height = `${centerSize}px`;
  nodeContainer.append(centerNode);
  fitNodeText(centerNode, activeCenter.text, 16.8);
  if (activeCenter.color) {
    centerNode.style.backgroundColor = activeCenter.color;
    centerNode.style.color =
      nodeColors.find(({ value }) => value === activeCenter.color)?.textColor ??
      "#222222";
  }
  addLongPressEditor(centerNode, activeCenter, (event) => {
    if (event.detail === 0) {
      openNodeEditor(activeCenter);
    }
  });

  activeCenter.children.forEach((child) => {
    const node = document.createElement("button");
    node.type = "button";
    node.className = "mindmap-node mindmap-node--child";
    node.style.width = `${nodeSize}px`;
    node.style.height = `${nodeSize}px`;
    nodeContainer.append(node);
    fitNodeText(node, child.text, 14.4);
    const previousSize = previousNodeSizes.get(child);
    if (
      previousSize &&
      Math.max(previousSize.width, previousSize.height) <= sizeLimit &&
      (previousSize.width !== nodeSize ||
        previousSize.height !== nodeSize ||
        previousSize.fontSize !== node.style.fontSize)
    ) {
      node.animate(
        [
          {
            width: `${previousSize.width}px`,
            height: `${previousSize.height}px`,
            fontSize: previousSize.fontSize,
          },
          {
            width: `${nodeSize}px`,
            height: `${nodeSize}px`,
            fontSize: node.style.fontSize,
          },
        ],
        { duration: 180, easing: "ease-out" },
      );
    }
    if (child.color) {
      node.style.backgroundColor = child.color;
      node.style.color =
        nodeColors.find(({ value }) => value === child.color)?.textColor ??
        "#222222";
    }
    node.setAttribute("aria-label", `${child.text} öffnen; lange drücken zum Bearbeiten`);
    addOrbitPointInteraction(node, () => {
      activePath.push(child);
      notice.textContent = "";
      updateNavigation();
      renderMindMap();
    });
    orbitLayout.points.push({ node, point: child });
  });

  const baseAngle = -Math.PI / 2;
  const addPointSlots = [];
  if (childCount === 0) {
    addPointSlots.push({
      angle: baseAngle,
      insertionIndex: 0,
      label: "Stichwort oben auf der Umlaufbahn hinzufügen",
    });
  } else if (childCount === 1) {
    addPointSlots.push({
      angle: baseAngle + Math.PI,
      insertionIndex: 1,
      label: `Stichwort gegenüber ${activeCenter.children[0].text} hinzufügen`,
    });
  } else if (childCount < 8) {
    activeCenter.children.forEach((child, index) => {
      const nextChild = activeCenter.children[(index + 1) % childCount];
      addPointSlots.push({
        angle: baseAngle + (2 * Math.PI * (index + 0.5)) / childCount,
        insertionIndex: index + 1,
        label: `Stichwort zwischen ${child.text} und ${nextChild.text} hinzufügen`,
      });
    });
  }

  addPointSlots.forEach(({ angle, insertionIndex, label }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mindmap-add-point";
    button.setAttribute("aria-label", label);
    button.addEventListener("click", () => openNewNodeEditorAt(insertionIndex));
    nodeContainer.append(button);
    orbitLayout.addButtons.push({ button, angle });
  });
  updateOrbitLayout(rotation);
}

mindmapElement.addEventListener("pointerdown", (event) => {
  if (
    !event.isPrimary ||
    (event.pointerType === "mouse" && event.button !== 0) ||
    orbitGesture
  ) {
    return;
  }

  if (pointReturnAnimation) {
    window.cancelAnimationFrame(pointReturnAnimation);
    pointReturnAnimation = 0;
    updateOrbitLayout(getActiveCenter().rotation ?? 0);
  }

  const pointNode =
    event.target instanceof Element
      ? event.target.closest(".mindmap-node--child")
      : null;
  const pointReference = pointNode
    ? orbitLayout?.points.find(({ node }) => node === pointNode)
    : null;
  if (pointNode) {
    suppressedPointClicks.delete(pointNode);
  }

  const bounds = mindmapElement.getBoundingClientRect();
  const centerX = bounds.left + bounds.width / 2;
  const centerY = bounds.top + bounds.height / 2;
  const startRadius = Math.hypot(event.clientX - centerX, event.clientY - centerY);
  const pointBounds = pointNode?.getBoundingClientRect();
  const pointCenterX = pointBounds ? pointBounds.left + pointBounds.width / 2 : 0;
  const pointCenterY = pointBounds ? pointBounds.top + pointBounds.height / 2 : 0;
  const nodeTarget =
    event.target instanceof Element
      ? event.target.closest(".mindmap-node")
      : null;
  const addPointTarget =
    event.target instanceof Element
      ? event.target.closest(".mindmap-add-point")
      : null;
  if (pointNode) {
    pointNode.setPointerCapture(event.pointerId);
  } else if (!nodeTarget && !addPointTarget && event.target !== mindmapElement) {
    mindmapElement.setPointerCapture(event.pointerId);
  }

  orbitGesture = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    startAngle: Math.atan2(event.clientY - centerY, event.clientX - centerX),
    startRotation: getActiveCenter().rotation ?? 0,
    startedAt: performance.now(),
    point: pointReference?.point ?? null,
    pointNode,
    pointOffsetX: event.clientX - pointCenterX,
    pointOffsetY: event.clientY - pointCenterY,
    startRadius,
    moved: false,
    mode: null,
    rotated: false,
  };
});

window.addEventListener("pointermove", (event) => {
  if (!orbitGesture || orbitGesture.pointerId !== event.pointerId) {
    return;
  }

  const distance = Math.hypot(
    event.clientX - orbitGesture.startX,
    event.clientY - orbitGesture.startY,
  );
  if (distance < 10) {
    return;
  }

  orbitGesture.moved = true;
  const bounds = mindmapElement.getBoundingClientRect();
  const centerX = bounds.left + bounds.width / 2;
  const centerY = bounds.top + bounds.height / 2;
  const currentRadius = Math.hypot(event.clientX - centerX, event.clientY - centerY);

  if (
    orbitGesture.mode !== "point" &&
    orbitGesture.point &&
    Math.abs(currentRadius - orbitGesture.startRadius) >= 10 &&
    Math.abs(currentRadius - orbitLayout.radius) > 40
  ) {
    orbitGesture.mode = "point";
  }

  if (orbitGesture.mode === "point") {
    const pointPosition = {
      x: event.clientX - bounds.left - orbitGesture.pointOffsetX,
      y: event.clientY - bounds.top - orbitGesture.pointOffsetY,
    };
    orbitGesture.pointPosition = pointPosition;
    pointDropTarget.hidden = false;
    updateDropTargetHover(event.clientX, event.clientY);
    updateOrbitLayout(getActiveCenter().rotation ?? 0, {
      node: orbitGesture.pointNode,
      position: pointPosition,
    });
  } else {
    orbitGesture.mode = "rotation";
    orbitGesture.rotated = true;
    const currentAngle = Math.atan2(event.clientY - centerY, event.clientX - centerX);
    let delta = currentAngle - orbitGesture.startAngle;
    if (delta > Math.PI) {
      delta -= 2 * Math.PI;
    } else if (delta < -Math.PI) {
      delta += 2 * Math.PI;
    }

    const rotation =
      ((orbitGesture.startRotation + (delta * 180) / Math.PI) % 360 + 360) % 360;
    getActiveCenter().rotation = rotation;
    updateOrbitLayout(rotation);
  }
  event.preventDefault();
});

function finishOrbitGesture(event) {
  if (!orbitGesture || orbitGesture.pointerId !== event.pointerId) {
    return;
  }
  const gesture = orbitGesture;
  orbitGesture = null;

  if (gesture.pointNode) {
    if (
      event.type === "pointerup" &&
      !gesture.moved &&
      performance.now() - gesture.startedAt >= 500
    ) {
      suppressedPointClicks.add(gesture.pointNode);
      openNodeEditor(gesture.point);
    } else if (gesture.moved) {
      suppressedPointClicks.add(gesture.pointNode);
    }
  }

  if (gesture.rotated) {
    saveMindMap();
  }
  if (gesture.mode === "point" && gesture.pointPosition) {
    const bounds = mindmapElement.getBoundingClientRect();
    gesture.pointPosition = {
      x: event.clientX - bounds.left - gesture.pointOffsetX,
      y: event.clientY - bounds.top - gesture.pointOffsetY,
    };
    updateOrbitLayout(getActiveCenter().rotation ?? 0, {
      node: gesture.pointNode,
      position: gesture.pointPosition,
    });
    const droppedOnTarget =
      event.type === "pointerup" &&
      isPointerOverDropTarget(event.clientX, event.clientY);
    hideDropTarget();
    if (droppedOnTarget) {
      showPointRemovalConfirmation(gesture);
    } else {
      animatePointReturn(gesture);
    }
  } else {
    hideDropTarget();
  }
}

function animatePointReturn(gesture) {
  const pointReference = orbitLayout?.points.find(({ point }) => point === gesture.point);
  if (!pointReference) {
    return;
  }

  const index = orbitLayout.points.indexOf(pointReference);
  const angle =
    -Math.PI / 2 +
    (2 * Math.PI * index) / orbitLayout.points.length +
    ((getActiveCenter().rotation ?? 0) * Math.PI) / 180;
  const targetPosition = {
    x: orbitLayout.center.x + orbitLayout.radius * Math.cos(angle),
    y: orbitLayout.center.y + orbitLayout.radius * Math.sin(angle),
  };
  const startPosition = gesture.pointPosition;
  let startedAt = null;
  const duration = 180;

  const animate = (timestamp) => {
    startedAt ??= timestamp;
    const progress = Math.min((timestamp - startedAt) / duration, 1);
    const easedProgress = 1 - (1 - progress) ** 3;
    const position = {
      x: startPosition.x + (targetPosition.x - startPosition.x) * easedProgress,
      y: startPosition.y + (targetPosition.y - startPosition.y) * easedProgress,
    };
    updateOrbitLayout(getActiveCenter().rotation ?? 0, {
      node: pointReference.node,
      position,
    });

    if (progress < 1) {
      pointReturnAnimation = window.requestAnimationFrame(animate);
    } else {
      pointReturnAnimation = 0;
      updateOrbitLayout(getActiveCenter().rotation ?? 0);
    }
  };

  pointReturnAnimation = window.requestAnimationFrame(animate);
}

function cancelPendingPointRemoval() {
  if (!pendingPointRemoval) {
    return;
  }

  const pending = pendingPointRemoval;
  pendingPointRemoval = null;
  appElement.inert = false;
  pointDropConfirmation.hidden = true;
  pointDropCount.hidden = true;
  pointDropCount.textContent = "";
  pending.node.classList.remove("mindmap-node--pending-removal");
  pending.node.focus({ preventScroll: true });
  animatePointReturn(pending.gesture);
}

function deleteMindMapPoint(point, parent) {
  if (!point || point === getCurrentMindMapRecord()?.inhalt || !parent) {
    notice.textContent = "Der Startpunkt kann nicht gelöscht werden.";
    return false;
  }

  const pointIndex = parent.children.indexOf(point);
  if (pointIndex === -1) {
    notice.textContent = "Der Punkt konnte nicht gefunden werden.";
    return false;
  }

  const wasActiveCenter = point === getActiveCenter();
  parent.children.splice(pointIndex, 1);
  if (wasActiveCenter && activePath.length > 0) {
    activePath.pop();
  }
  updateNavigation();
  saveMindMap();
  renderMindMap();
  return true;
}

cancelPointRemoval.addEventListener("click", cancelPendingPointRemoval);

confirmPointRemoval.addEventListener("click", () => {
  if (!pendingPointRemoval) {
    return;
  }

  const pending = pendingPointRemoval;
  pendingPointRemoval = null;
  appElement.inert = false;
  pointDropConfirmation.hidden = true;
  pointDropCount.hidden = true;
  pointDropCount.textContent = "";
  pending.node.classList.remove("mindmap-node--pending-removal");
  if (!deleteMindMapPoint(pending.point, pending.parent)) {
    animatePointReturn(pending.gesture);
  }
});

window.addEventListener("pointerup", finishOrbitGesture);
window.addEventListener("pointercancel", finishOrbitGesture);
mindmapElement.addEventListener("contextmenu", (event) => {
  if (orbitGesture) {
    event.preventDefault();
  }
});

editTitleTrigger.addEventListener("click", () => {
  openNodeEditor(getActiveCenter());
});

homeButton.addEventListener("click", showMindMapHome);

addMapButton.addEventListener("click", openNewMindMapEditor);

mapList.addEventListener("click", (event) => {
  const button =
    event.target instanceof Element
      ? event.target.closest(".map-list-entry")
      : null;
  if (button && mapList.contains(button)) {
    openMindMap(button.dataset.mapId);
  }
});

backupMenuTrigger.addEventListener("click", () => {
  const isOpen = backupMenuItems.hidden;
  setBackupMenuOpen(isOpen);
  if (isOpen) {
    backupSaveButton.focus();
  }
});

document.addEventListener("click", (event) => {
  if (!backupMenu.contains(event.target)) {
    setBackupMenuOpen(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !backupMenuItems.hidden) {
    setBackupMenuOpen(false);
    backupMenuTrigger.focus();
  }
});

backupSaveButton.addEventListener("click", async () => {
  setBackupMenuOpen(false);
  await exportMindMapBackup();
});

backupRestoreButton.addEventListener("click", () => {
  setBackupMenuOpen(false);
  backupFileInput.click();
});

backupFileInput.addEventListener("change", async () => {
  const file = backupFileInput.files?.[0];
  if (!file) {
    return;
  }

  try {
    await restoreMindMapFromFile(file);
  } finally {
    backupFileInput.value = "";
  }
});

nodeColors.forEach(({ value, name }) => {
  const choice = document.createElement("button");
  choice.type = "button";
  choice.className = "color-choice";
  choice.dataset.color = value;
  choice.style.backgroundColor = value;
  choice.setAttribute("aria-label", name);
  choice.setAttribute("aria-pressed", "false");
  choice.addEventListener("click", () => {
    selectedNodeColor = value;
    updateColorSelection();
  });
  colorOptionsContainer.append(choice);
});

nodeTextInput.addEventListener("keydown", (event) => {
  if (
    event.key === "Enter" &&
    nodeTextInput.value.split(/\r?\n/).length >= 2 &&
    nodeTextInput.selectionStart === nodeTextInput.selectionEnd
  ) {
    event.preventDefault();
  }
});

nodeTextInput.addEventListener("input", () => {
  const lines = nodeTextInput.value.split(/\r?\n/);
  if (lines.length > 2) {
    nodeTextInput.value = lines.slice(0, 2).join("\n");
  }
  nodeTextInput.setCustomValidity("");
});

nodeEditorForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = nodeTextInput.value.trim();
  if (!text) {
    nodeTextInput.setCustomValidity("Der Punkttext darf nicht leer sein.");
    nodeTextInput.reportValidity();
    return;
  }

  if (!editingNode) {
    notice.textContent = "Es ist kein Punkt zum Bearbeiten ausgewählt.";
    return;
  }
  editingNode.text = text;
  if (selectedNodeColor) {
    editingNode.color = selectedNodeColor;
  }
  if (pendingMindMapCreation) {
    const newEntry = createMindMapEntry(editingNode);
    mindMaps.push(newEntry);
    currentMindMapId = newEntry.id;
    pendingMindMapCreation = false;
  } else if (pendingNodeCreation) {
    const { parent, insertionIndex } = pendingNodeCreation;
    if (parent.children.length >= 8) {
      notice.textContent = "Maximal 8 Stichwörter pro Zentrum.";
      return;
    }
    parent.children.splice(
      Math.min(insertionIndex, parent.children.length),
      0,
      editingNode,
    );
    pendingNodeCreation = null;
  }
  nodeEditor.close();
  updateNavigation();
  saveMindMap();
  renderMindMap();
});

document.querySelector("#cancel-node-edit").addEventListener("click", () => {
  nodeEditor.close();
});

document.querySelector("#go-back").addEventListener("click", () => {
  activePath.pop();
  notice.textContent = "";
  updateNavigation();
  renderMindMap();
});

nodeEditor.addEventListener("close", () => {
  editingNode = null;
  selectedNodeColor = null;
  pendingNodeCreation = null;
  pendingMindMapCreation = false;
});

reducedMotionPreference.addEventListener("change", updateHomeGrainMotionPreference);
window.addEventListener("resize", redrawStaticHomeGrainsOnResize);

const resizeObserver = new ResizeObserver(renderMindMap);
resizeObserver.observe(mindmapElement);
updateNavigation();
renderMindMapList();
