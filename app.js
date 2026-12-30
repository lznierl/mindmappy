const nodeContainer = document.querySelector("#mindmap-nodes");
const appElement = document.querySelector(".app");
const mindmapElement = document.querySelector(".mindmap");
const orbitElement = document.querySelector(".orbit");
const pointDropTarget = document.querySelector("#point-drop-target");
const pointDropConfirmation = document.querySelector("#point-drop-confirmation");
const pointDropCount = document.querySelector("#point-drop-count");
const confirmPointRemoval = document.querySelector("#confirm-point-removal");
const cancelPointRemoval = document.querySelector("#cancel-point-removal");
const addForm = document.querySelector("#add-form");
const keywordInput = document.querySelector("#keyword-input");
const notice = document.querySelector("#notice");
const navigation = document.querySelector("#map-navigation");
const breadcrumb = document.querySelector("#breadcrumb");
const appEyebrow = document.querySelector("#app-eyebrow");
const appTitleText = document.querySelector("#app-title-text");
const editTitleTrigger = document.querySelector("#edit-title-trigger");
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
let selectedNodeColor = null;
let orbitLayout = null;
let orbitGesture = null;
let pointReturnAnimation = 0;
let pendingInsertionIndex = null;
let pendingPointRemoval = null;
const suppressedPointClicks = new WeakSet();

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
  pendingInsertionIndex = null;
}

function openAddFormAt(insertionIndex) {
  notice.textContent = "";
  if (getActiveCenter().children.length >= 8) {
    notice.textContent = "Maximal 8 Stichwörter pro Zentrum.";
    return;
  }
  pendingInsertionIndex = insertionIndex;
  addForm.hidden = false;
  keywordInput.focus();
}

function updateColorSelection() {
  colorOptionsContainer.querySelectorAll(".color-choice").forEach((choice) => {
    choice.setAttribute("aria-pressed", `${choice.dataset.color === selectedNodeColor}`);
  });
}

function openNodeEditor(node) {
  editingNode = node;
  selectedNodeColor = node.color ?? null;
  nodeTextInput.value = node.text;
  nodeTextInput.setCustomValidity("");
  updateColorSelection();
  nodeEditor.showModal();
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
  const { width, height } = mindmapElement.getBoundingClientRect();
  const mapSize = Math.min(width, height);
  const nodeSize = Math.min(84, mapSize * 0.26);
  const centerSize = Math.min(104, mapSize * 0.33);
  const radius = mapSize / 2 - nodeSize / 2 - 8;
  const center = { x: width / 2, y: height / 2 };
  const activeCenter = getActiveCenter();
  const childCount = activeCenter.children.length;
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
  centerNode.textContent = activeCenter.text;
  centerNode.setAttribute(
    "aria-label",
    `${activeCenter.text}, lange drücken zum Bearbeiten`,
  );
  centerNode.style.width = `${centerSize}px`;
  centerNode.style.height = `${centerSize}px`;
  if (activeCenter.color) {
    centerNode.style.backgroundColor = activeCenter.color;
  }
  addLongPressEditor(centerNode, activeCenter, (event) => {
    if (event.detail === 0) {
      openNodeEditor(activeCenter);
    }
  });
  nodeContainer.append(centerNode);

  activeCenter.children.forEach((child) => {
    const node = document.createElement("button");
    node.type = "button";
    node.className = "mindmap-node mindmap-node--child";
    node.textContent = child.text;
    node.style.width = `${nodeSize}px`;
    node.style.height = `${nodeSize}px`;
    if (child.color) {
      node.style.backgroundColor = child.color;
      node.style.borderColor = child.color;
      node.style.color = "#fff";
    }
    node.setAttribute("aria-label", `${child.text} öffnen; lange drücken zum Bearbeiten`);
    addOrbitPointInteraction(node, () => {
      activePath.push(child);
      closeAddForm();
      notice.textContent = "";
      updateNavigation();
      renderMindMap();
    });
    nodeContainer.append(node);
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
    button.addEventListener("click", () => openAddFormAt(insertionIndex));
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
  if (!point || point === mindMap || !parent) {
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

document.querySelector("#cancel-add").addEventListener("click", () => {
  closeAddForm();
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
    closeAddForm();
    return;
  }

  const insertionIndex = Math.min(
    pendingInsertionIndex ?? activeCenter.children.length,
    activeCenter.children.length,
  );
  activeCenter.children.splice(insertionIndex, 0, { text, children: [] });
  pendingInsertionIndex = null;
  addForm.reset();
  addForm.hidden = true;
  saveMindMap();
  renderMindMap();
});

editTitleTrigger.addEventListener("click", () => {
  openNodeEditor(getActiveCenter());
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

document.querySelector("#go-back").addEventListener("click", () => {
  activePath.pop();
  closeAddForm();
  notice.textContent = "";
  updateNavigation();
  renderMindMap();
});

nodeEditor.addEventListener("close", () => {
  editingNode = null;
  selectedNodeColor = null;
});

const resizeObserver = new ResizeObserver(renderMindMap);
resizeObserver.observe(mindmapElement);
updateNavigation();
renderMindMap();
