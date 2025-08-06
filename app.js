const NODE_COUNT = 6;

const nodeSelect = document.getElementById("nodeSelect");
const requestBtn = document.getElementById("requestBtn");
const releaseBtn = document.getElementById("releaseBtn");
const tickBtn = document.getElementById("tickBtn");
const burstBtn = document.getElementById("burstBtn");
const autoBtn = document.getElementById("autoBtn");
const resetBtn = document.getElementById("resetBtn");

const clusterGrid = document.getElementById("clusterGrid");
const clockStat = document.getElementById("clockStat");
const queueStat = document.getElementById("queueStat");
const flightStat = document.getElementById("flightStat");
const ownerStat = document.getElementById("ownerStat");
const queueView = document.getElementById("queueView");
const logList = document.getElementById("logList");

const state = {
  globalClock: 0,
  nodes: [],
  lockOwner: null,
  requestQueue: [],
  inflight: [],
  log: [],
  autoTimer: null
};

function pushLog(msg) {
  state.log.unshift(`t${state.globalClock}: ${msg}`);
  state.log = state.log.slice(0, 42);
}

function init() {
  state.globalClock = 0;
  state.nodes = Array.from({ length: NODE_COUNT }, (_, i) => ({
    id: i + 1,
    clock: 0,
    holding: false,
    waiting: false,
    grants: 0
  }));
  state.lockOwner = null;
  state.requestQueue = [];
  state.inflight = [];
  state.log = [];

  nodeSelect.innerHTML = "";
  state.nodes.forEach((node) => {
    const opt = document.createElement("option");
    opt.value = String(node.id);
    opt.textContent = `node-${node.id}`;
    nodeSelect.appendChild(opt);
  });

  pushLog("system reset");
}

function nodeById(id) {
  return state.nodes.find((n) => n.id === id) || null;
}

function sortQueue() {
  state.requestQueue.sort((a, b) => a.ts - b.ts || a.nodeId - b.nodeId);
}

function issueRequest(nodeId) {
  const node = nodeById(nodeId);
  if (!node) return;

  if (node.holding || node.waiting) {
    pushLog(`node-${node.id} request ignored (already holding/waiting)`);
    return;
  }

  state.globalClock += 1;
  node.clock = Math.max(node.clock, state.globalClock) + 1;
  node.waiting = true;

  const req = {
    nodeId: node.id,
    ts: node.clock,
    msgId: `req-${node.id}-${node.clock}`
  };

  state.requestQueue.push(req);
  sortQueue();
  pushLog(`node-${node.id} requested lock @(${req.ts})`);

  // Simulate message travel time for grant.
  if (!state.lockOwner) {
    scheduleGrant();
  }
}

function releaseLock(nodeId) {
  const node = nodeById(nodeId);
  if (!node || !node.holding) {
    pushLog(`node-${nodeId} release ignored (not owner)`);
    return;
  }

  node.holding = false;
  state.lockOwner = null;
  state.globalClock += 1;
  node.clock = Math.max(node.clock, state.globalClock) + 1;
  pushLog(`node-${node.id} released lock`);

  scheduleGrant();
}

function scheduleGrant() {
  if (state.lockOwner || !state.requestQueue.length) return;

  const next = state.requestQueue[0];
  const delay = 1 + Math.floor(Math.random() * 4);
  state.inflight.push({
    kind: "grant",
    nodeId: next.nodeId,
    deliverAt: state.globalClock + delay,
    ts: next.ts
  });

  pushLog(`grant scheduled for node-${next.nodeId} in ${delay} ticks`);
}

function tickNetwork() {
  state.globalClock += 1;

  const due = state.inflight.filter((m) => m.deliverAt <= state.globalClock);
  state.inflight = state.inflight.filter((m) => m.deliverAt > state.globalClock);

  due.forEach((msg) => {
    if (msg.kind !== "grant") return;

    if (state.lockOwner) {
      // Reschedule if race happened.
      msg.deliverAt = state.globalClock + 1 + Math.floor(Math.random() * 2);
      state.inflight.push(msg);
      return;
    }

    const idx = state.requestQueue.findIndex((r) => r.nodeId === msg.nodeId && r.ts === msg.ts);
    if (idx < 0) return;

    const req = state.requestQueue.splice(idx, 1)[0];
    const node = nodeById(req.nodeId);
    if (!node) return;

    node.waiting = false;
    node.holding = true;
    node.grants += 1;
    state.lockOwner = node.id;
    pushLog(`node-${node.id} acquired lock`);
  });

  if (!state.lockOwner) {
    scheduleGrant();
  }
}

function randomBurst() {
  const count = 5 + Math.floor(Math.random() * 6);
  for (let i = 0; i < count; i += 1) {
    const nodeId = 1 + Math.floor(Math.random() * NODE_COUNT);
    const node = nodeById(nodeId);

    if (Math.random() < 0.62) {
      issueRequest(nodeId);
    } else if (node.holding) {
      releaseLock(nodeId);
    }

    if (Math.random() < 0.7) {
      tickNetwork();
    }
  }
}

function renderNodes() {
  clusterGrid.innerHTML = "";

  state.nodes.forEach((node) => {
    const card = document.createElement("article");
    card.className = "node-card";

    const role = node.holding ? "owner" : node.waiting ? "waiting" : "idle";

    card.innerHTML = `
      <div class="node-head">
        <strong>node-${node.id}</strong>
        <span class="badge">${role}</span>
      </div>
      <div class="node-state">clock=${node.clock} | grants=${node.grants}</div>
    `;

    clusterGrid.appendChild(card);
  });
}

function renderQueue() {
  if (!state.requestQueue.length) {
    queueView.textContent = "(empty)";
    return;
  }

  queueView.textContent = state.requestQueue
    .map((q, i) => `${i + 1}. node-${q.nodeId} @ ts=${q.ts}`)
    .join("\n");
}

function renderStats() {
  clockStat.textContent = String(state.globalClock);
  queueStat.textContent = String(state.requestQueue.length);
  flightStat.textContent = String(state.inflight.length);
  ownerStat.textContent = state.lockOwner ? `node-${state.lockOwner}` : "none";
}

function renderLog() {
  logList.innerHTML = "";
  state.log.forEach((entry) => {
    const li = document.createElement("li");
    li.textContent = entry;
    logList.appendChild(li);
  });
}

function render() {
  renderNodes();
  renderQueue();
  renderStats();
  renderLog();
}

requestBtn.addEventListener("click", () => {
  issueRequest(Number(nodeSelect.value));
  render();
});

releaseBtn.addEventListener("click", () => {
  releaseLock(Number(nodeSelect.value));
  render();
});

tickBtn.addEventListener("click", () => {
  tickNetwork();
  render();
});

burstBtn.addEventListener("click", () => {
  randomBurst();
  render();
});

autoBtn.addEventListener("click", () => {
  if (state.autoTimer) {
    clearInterval(state.autoTimer);
    state.autoTimer = null;
    autoBtn.textContent = "Start Auto";
  } else {
    state.autoTimer = setInterval(() => {
      if (Math.random() < 0.55) {
        issueRequest(1 + Math.floor(Math.random() * NODE_COUNT));
      }
      if (Math.random() < 0.25 && state.lockOwner) {
        releaseLock(state.lockOwner);
      }
      tickNetwork();
      render();
    }, 550);
    autoBtn.textContent = "Stop Auto";
  }
});

resetBtn.addEventListener("click", () => {
  if (state.autoTimer) {
    clearInterval(state.autoTimer);
    state.autoTimer = null;
    autoBtn.textContent = "Start Auto";
  }
  init();
  render();
});

init();
render();
