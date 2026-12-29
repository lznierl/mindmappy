const nodeContainer = document.querySelector("#mindmap-nodes");
const mindmapElement = document.querySelector(".mindmap");
const connections = document.querySelector(".connections");
const addForm = document.querySelector("#add-form");
const keywordInput = document.querySelector("#keyword-input");
const notice = document.querySelector("#notice");
const navigation = document.querySelector("#map-navigation");
const breadcrumb = document.querySelector("#breadcrumb");
const appEyebrow = document.querySelector("#app-eyebrow");
const appTitleText = document.querySelector("#app-title-text");
const editTitleTrigger = document.querySelector("#edit-title-trigger");
const editModeToggle = document.querySelector("#toggle-edit-mode");
const nodeEditor = document.querySelector("#node-editor");
const nodeEditorForm = document.querySelector("#node-editor-form");
const nodeTextInput = document.querySelector("#node-text-input");
const colorOptionsContainer = document.querySelector("#color-options");
const activePath = [];
const storageKey = "mindmappy-map";
const nodeColors = [
  { value: "#3155B7", name: "Blau" },
  { value: "#1F6B4F", name: "Grün" },
  { value: "#6B3FA0", name: "Violett" },
  { value: "#B13B32", name: "Rot" },
  { value: "#8A5700", name: "Ocker" },
  { value: "#3D4A5C", name: "Schiefergrau" },
];
let editingNode = null;
let editingParent = null;
let selectedNodeColor = null;
let editMode = false;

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
      (current.color !== undefined &&
        !nodeColors.some((color) => color.value === current.color))
    ) {
      return false;
    }
    pendingNodes.push(...current.children);
  }
  return true;
}

function loadMindMap() {
  try {
    const savedMindMap = window.localStorage.getItem(storageKey);
    if (savedMindMap === null) {
      return createExampleMindMap();
    }

    const parsedMindMap = JSON.parse(savedMindMap);
    if (isValidNode(parsedMindMap)) {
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

let mindMap = loadMindMap();

function saveMindMap() {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(mindMap));
    notice.textContent = "";
  } catch {
    notice.textContent =
      "Die Änderung ist vorhanden, konnte aber nicht im Browser gespeichert werden.";
  }
}

function getActiveCenter() {
  return activePath.length ? activePath[activePath.length - 1] : mindMap;
}

function updateNavigation() {
  navigation.hidden = activePath.length === 0;
  appEyebrow.hidden = activePath.length > 0;
  appTitleText.hidden = activePath.length > 0;
  editTitleTrigger.hidden = activePath.length === 0;
  if (activePath.length > 0) {
    editTitleTrigger.textContent = getActiveCenter().text;
  }
  breadcrumb.textContent = [mindMap, ...activePath]
    .map((node) => node.text)
    .join(" \u203a ");
}

function closeAddForm() {
  addForm.reset();
  addForm.hidden = true;
}

function updateColorSelection() {
  colorOptionsContainer.querySelectorAll(".color-choice").forEach((choice) => {
    choice.setAttribute("aria-pressed", `${choice.dataset.color === selectedNodeColor}`);
  });
}

function openNodeEditor(node, parent) {
  editingNode = node;
  editingParent = parent;
  selectedNodeColor = node.color ?? null;
  nodeTextInput.value = node.text;
  nodeTextInput.setCustomValidity("");
  document.querySelector("#delete-current-point").disabled = node === mindMap;
  updateColorSelection();
  nodeEditor.showModal();
}

function renderMindMap() {
  const { width, height } = mindmapElement.getBoundingClientRect();
  const mapSize = Math.min(width, height);
  const nodeSize = Math.min(84, mapSize * 0.26);
  const centerSize = Math.min(104, mapSize * 0.33);
  const radius = mapSize / 2 - nodeSize / 2 - 8;
  const center = { x: width / 2, y: height / 2 };
  const activeCenter = getActiveCenter();
  mindmapElement.setAttribute("aria-label", `Mindmap mit dem Zentrum ${activeCenter.text}`);

  nodeContainer.replaceChildren();
  connections.replaceChildren();
  connections.setAttribute("viewBox", `0 0 ${width} ${height}`);

  const centerNode = document.createElement("button");
  centerNode.type = "button";
  centerNode.className = "mindmap-node mindmap-node--center";
  centerNode.textContent = activeCenter.text;
  centerNode.disabled = !editMode;
  centerNode.setAttribute(
    "aria-label",
    editMode ? `${activeCenter.text} bearbeiten` : `${activeCenter.text}, aktuelles Zentrum`,
  );
  centerNode.style.width = `${centerSize}px`;
  centerNode.style.height = `${centerSize}px`;
  if (activeCenter.color) {
    centerNode.style.backgroundColor = activeCenter.color;
  }
  centerNode.addEventListener("click", () => {
    const parent = activePath[activePath.length - 2] ?? (activePath.length ? mindMap : null);
    openNodeEditor(activeCenter, parent);
  });
  nodeContainer.append(centerNode);

  activeCenter.children.forEach((child, index) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / activeCenter.children.length;
    const direction = { x: Math.cos(angle), y: Math.sin(angle) };
    const point = {
      x: center.x + radius * direction.x,
      y: center.y + radius * direction.y,
    };
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", `${center.x + (centerSize / 2) * direction.x}`);
    line.setAttribute("y1", `${center.y + (centerSize / 2) * direction.y}`);
    line.setAttribute("x2", `${point.x - (nodeSize / 2) * direction.x}`);
    line.setAttribute("y2", `${point.y - (nodeSize / 2) * direction.y}`);
    connections.append(line);

    const node = document.createElement("button");
    node.type = "button";
    node.className = "mindmap-node mindmap-node--child";
    node.textContent = child.text;
    node.setAttribute("aria-label", `${child.text} öffnen`);
    node.style.left = `${(point.x / width) * 100}%`;
    node.style.top = `${(point.y / height) * 100}%`;
    node.style.width = `${nodeSize}px`;
    node.style.height = `${nodeSize}px`;
    if (child.color) {
      node.style.backgroundColor = child.color;
      node.style.borderColor = child.color;
      node.style.color = "#fff";
    }
    node.addEventListener("click", () => {
      if (editMode) {
        openNodeEditor(child, activeCenter);
        return;
      }
      activePath.push(child);
      closeAddForm();
      notice.textContent = "";
      updateNavigation();
      renderMindMap();
    });
    nodeContainer.append(node);
  });
}

document.querySelector("#open-add-form").addEventListener("click", () => {
  notice.textContent = "";
  if (getActiveCenter().children.length >= 8) {
    notice.textContent = "Maximal 8 Stichwörter pro Zentrum.";
    return;
  }
  addForm.hidden = false;
  keywordInput.focus();
});

document.querySelector("#cancel-add").addEventListener("click", () => {
  addForm.reset();
  addForm.hidden = true;
  notice.textContent = "";
});

addForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = keywordInput.value.trim();
  if (!text) {
    keywordInput.focus();
    return;
  }
  const activeCenter = getActiveCenter();
  if (activeCenter.children.length >= 8) {
    notice.textContent = "Maximal 8 Stichwörter pro Zentrum.";
    addForm.hidden = true;
    return;
  }

  activeCenter.children.push({ text, children: [] });
  addForm.reset();
  addForm.hidden = true;
  saveMindMap();
  renderMindMap();
});

editTitleTrigger.addEventListener("click", () => {
  const parent = activePath[activePath.length - 2] ?? mindMap;
  openNodeEditor(getActiveCenter(), parent);
});

editModeToggle.addEventListener("click", () => {
  editMode = !editMode;
  editModeToggle.textContent = editMode ? "Fertig" : "Bearbeiten";
  editModeToggle.setAttribute("aria-pressed", `${editMode}`);
  editModeToggle.classList.toggle("is-active", editMode);
  notice.textContent = "";
  renderMindMap();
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

nodeTextInput.addEventListener("input", () => {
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
  nodeEditor.close();
  updateNavigation();
  saveMindMap();
  renderMindMap();
});

document.querySelector("#cancel-node-edit").addEventListener("click", () => {
  nodeEditor.close();
});

document.querySelector("#delete-current-point").addEventListener("click", () => {
  const point = editingNode;
  if (!point || point === mindMap || !editingParent) {
    notice.textContent = "Der Startpunkt kann nicht gelöscht werden.";
    return;
  }
  if (!window.confirm(`„${point.text}“ und alle Unterpunkte löschen?`)) {
    return;
  }

  const pointIndex = editingParent.children.indexOf(point);
  if (pointIndex === -1) {
    notice.textContent = "Der Punkt konnte nicht gefunden werden.";
    return;
  }

  const wasActiveCenter = point === getActiveCenter();
  editingParent.children.splice(pointIndex, 1);
  if (wasActiveCenter && activePath.length > 0) {
    activePath.pop();
  }
  nodeEditor.close();
  updateNavigation();
  saveMindMap();
  renderMindMap();
});

document.querySelector("#go-back").addEventListener("click", () => {
  activePath.pop();
  closeAddForm();
  notice.textContent = "";
  updateNavigation();
  renderMindMap();
});

nodeEditor.addEventListener("close", () => {
  editingNode = null;
  editingParent = null;
  selectedNodeColor = null;
});

const resizeObserver = new ResizeObserver(renderMindMap);
resizeObserver.observe(mindmapElement);
updateNavigation();
renderMindMap();
