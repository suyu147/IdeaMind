const STATUS_LABELS = {
  confirmed: '已确认',
  guess: 'AI 猜测',
  pending: '待确认',
  conflict: '有冲突'
};

const STATUS_CLASS_NAMES = new Set(Object.keys(STATUS_LABELS));
const CHAIN_BANDS = ['基础', '能力', '决策', '实现', '验证与交付'];
const GRAPH_NODE_WIDTH = 185;
const GRAPH_NODE_HEIGHT = 70;
const GRAPH_WIDTH = 680;
const GRAPH_HEIGHT = 540;
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

function formatTime(value) {
  if (!value) return '';
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) return '';
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(time);
}

function formatDay(value) {
  if (!value) return '';
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) return '';
  const today = new Date();
  const date = new Date(time.getFullYear(), time.getMonth(), time.getDate());
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysAgo = Math.round((todayStart - date) / 86_400_000);
  if (daysAgo === 0) return '今天';
  if (daysAgo === 1) return '昨天';
  if (daysAgo >= 2 && daysAgo < 7) {
    return `周${['日', '一', '二', '三', '四', '五', '六'][time.getDay()]}`;
  }
  return `${time.getMonth() + 1}月${time.getDate()}日`;
}

function messageDate(message) {
  return formatDay(message.createdAt);
}

function addMessageLabel(parent, message) {
  const label = document.createElement('div');
  label.className = 'message-label';
  label.textContent = message.role === 'user' ? '我' : '小意';
  if (message.role !== 'user') {
    const badge = document.createElement('span');
    badge.className = 'ai-badge';
    badge.textContent = 'AI';
    label.appendChild(badge);
  }
  parent.appendChild(label);
}

function evidenceFor(message, workspace, isLatestAssistant) {
  const evidence = [];
  const nodes = workspace.nodes || [];
  const sources = workspace.sources || [];

  for (const node of nodes) {
    if (node.source !== message.id && node.sourceMessageId !== message.id) continue;
    const label = node.sourceKind === 'user' ? '用户原话' : 'AI 推断';
    const detail = node.detail || node.title;
    if (detail) evidence.push(`${label} · ${detail}`);
  }

  for (const source of sources) {
    if (source.messageId !== message.id || !source.content) continue;
    const label = source.kind === 'user' ? '用户原话' : 'AI 推断';
    evidence.push(`${label} · ${source.content}`);
  }

  if (isLatestAssistant && workspace.pendingProposal) {
    const proposal = workspace.pendingProposal;
    if (proposal.detail) evidence.push(`待确认理解 · ${proposal.detail}`);
    if (proposal.scenario) evidence.push(proposal.scenario);
  }

  return [...new Set(evidence)];
}

function appendEvidence(parent, message, workspace, isLatestAssistant) {
  const lines = evidenceFor(message, workspace, isLatestAssistant);
  if (!lines.length) return;

  const link = document.createElement('button');
  link.className = 'thinking-link';
  link.type = 'button';
  link.textContent = '展开依据';

  const details = document.createElement('div');
  details.className = 'thinking-box';
  details.hidden = true;
  details.textContent = lines.join('\n');

  link.addEventListener('click', () => {
    details.hidden = !details.hidden;
    link.textContent = details.hidden ? '展开依据' : '收起依据';
  });
  parent.append(link, details);
}

function appendChoices(parent, message, selectedChoices, onChoice) {
  if (!message.choices?.length) return;

  const card = document.createElement('div');
  card.className = 'question-card';

  const heading = document.createElement('div');
  heading.className = 'question-heading';
  heading.textContent = message.multi
    ? '可以多选，选好后发送。'
    : '选择一个方向，或继续描述你的想法。';

  const list = document.createElement('div');
  list.className = 'choice-list';

  for (const choice of message.choices) {
    const button = document.createElement('button');
    button.className = 'choice';
    button.type = 'button';
    button.dataset.questionId = message.id;
    button.dataset.choiceId = choice.id;
    button.textContent = choice.label;
    button.classList.toggle('selected',
      selectedChoices.questionId === message.id && selectedChoices.ids.has(choice.id));
    button.setAttribute('aria-pressed', String(
      selectedChoices.questionId === message.id && selectedChoices.ids.has(choice.id)));
    button.addEventListener('click', () => onChoice(message, choice));
    list.appendChild(button);
  }

  card.append(heading, list);
  parent.appendChild(card);
}

function appendTimestamp(parent, message) {
  const time = formatTime(message.createdAt);
  if (!time) return;
  const meta = document.createElement('div');
  meta.className = 'message-meta';
  meta.textContent = time;
  parent.appendChild(meta);
}

function createMessage(message, workspace, selectedChoices, onChoice, isLatestAssistant) {
  const role = message.role === 'user' ? 'user' : 'assistant';
  const article = document.createElement('article');
  article.className = `message ${role}`;
  article.dataset.messageId = message.id;

  const avatar = document.createElement('span');
  if (role === 'user') {
    avatar.className = 'avatar-user icon';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.8 20a7.2 7.2 0 0 1 14.4 0"/></svg>';
  } else {
    avatar.className = 'avatar-ai';
    avatar.setAttribute('aria-hidden', 'true');
  }

  const body = document.createElement('div');
  body.className = 'message-body';
  addMessageLabel(body, message);

  const copy = document.createElement('div');
  copy.className = 'message-copy';
  copy.textContent = message.text || '';
  body.appendChild(copy);

  appendEvidence(body, message, workspace, isLatestAssistant);
  if (isLatestAssistant) appendChoices(body, message, selectedChoices, onChoice);
  appendTimestamp(body, message);

  article.append(avatar, body);
  return article;
}

function appendEmptyConversation(parent) {
  const empty = document.createElement('p');
  empty.className = 'message-meta';
  empty.textContent = '当前工作区还没有对话。';
  parent.appendChild(empty);
}

export function renderConversation(workspace, selectedChoices, onChoice) {
  const container = document.getElementById('chatMessages');
  if (!container) return;

  const previousScroll = document.getElementById('threadScroll');
  const shouldStickToBottom = !previousScroll ||
    previousScroll.scrollHeight - previousScroll.scrollTop - previousScroll.clientHeight < 80;
  container.replaceChildren();

  const summary = document.createElement('div');
  summary.className = 'date-mark';
  summary.textContent = '对话已整理为当前理解';
  container.appendChild(summary);

  const messages = workspace.messages || [];
  if (!messages.length) appendEmptyConversation(container);

  let previousDay = '';
  const lastAssistant = [...messages].reverse().find(message => message.role === 'assistant');

  for (const message of messages) {
    const day = messageDate(message);
    if (day && day !== previousDay) {
      const marker = document.createElement('div');
      marker.className = 'day-line';
      marker.textContent = day;
      container.appendChild(marker);
      previousDay = day;
    }

    container.appendChild(createMessage(
      message,
      workspace,
      selectedChoices,
      onChoice,
      message === lastAssistant
    ));
  }

  if (!workspace.automationReady && !workspace.pendingProposal && workspace.focus === 'final') {
    const finalConfirmation = {
      id: `final-confirmation-${workspace.id}`,
      role: 'assistant',
      text: '整张画像可以准确表达你目前的想法吗？',
      choices: [
        { id: 'confirm-image', label: '确认当前理解' },
        { id: 'continue-exploring', label: '继续修改' }
      ],
      multi: false,
      finalConfirmation: true
    };
    container.appendChild(createMessage(
      finalConfirmation,
      workspace,
      selectedChoices,
      onChoice,
      true
    ));
  }

  const spacer = document.createElement('div');
  spacer.className = 'chat-flex-space';
  container.appendChild(spacer);
  if (shouldStickToBottom) previousScroll.scrollTop = previousScroll.scrollHeight;
}

function appendSource(container, source, workspace) {
  const row = document.createElement('div');
  row.className = 'summary-item';

  const mark = document.createElement('i');
  mark.className = 'summary-mark';

  const details = document.createElement('span');
  const label = document.createElement('strong');
  label.textContent = source.kind === 'user' ? '用户原话' : 'AI 推断';
  details.appendChild(label);

  const relatedMessage = (workspace.messages || []).find(message => message.id === source.messageId);
  const text = source.content || relatedMessage?.text || source.label || '';
  const description = document.createElement('div');
  description.textContent = text;
  details.appendChild(description);

  row.append(mark, details);
  container.appendChild(row);
}

export function renderSources(container, sources, workspace) {
  container.replaceChildren();
  if (!sources.length) {
    const empty = document.createElement('p');
    empty.className = 'message-meta';
    empty.textContent = '当前工作区还没有记录的对话依据。';
    container.appendChild(empty);
    return;
  }
  for (const source of sources) appendSource(container, source, workspace);
}

export function displayNodeStatus(status) {
  return STATUS_CLASS_NAMES.has(status) ? STATUS_LABELS[status] : STATUS_LABELS.pending;
}

function createGripHandle() {
  const handle = document.createElement('span');
  handle.className = 'handle icon';
  handle.title = '拖动以调整顺序';
  handle.setAttribute('aria-label', '拖动以调整顺序');

  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const x of [8, 16]) {
    for (const y of [6, 12, 18]) {
      const circle = document.createElementNS(SVG_NAMESPACE, 'circle');
      circle.setAttribute('cx', String(x));
      circle.setAttribute('cy', String(y));
      circle.setAttribute('r', '1');
      circle.setAttribute('fill', 'currentColor');
      svg.appendChild(circle);
    }
  }
  handle.appendChild(svg);
  return handle;
}

function createLockButton(nodeId, locked, onToggleLock) {
  const button = document.createElement('button');
  button.className = 'icon-button';
  button.type = 'button';
  button.setAttribute('aria-label', locked ? '解锁逻辑节点' : '锁定逻辑节点');
  button.title = locked ? '解锁节点' : '锁定节点';
  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS(SVG_NAMESPACE, 'path');
  shape.setAttribute('d', locked
    ? 'M6 10h12v10H6zM8 10V7a4 4 0 0 1 8 0v3m-4 4v2'
    : 'M6 10h12v10H6zM8 10V7a4 4 0 0 1 7-3m-3 10v2');
  svg.appendChild(shape);
  button.appendChild(svg);
  button.addEventListener('click', () => onToggleLock(nodeId, !locked));
  return button;
}

function rootNodeFor(nodes) {
  return nodes.find(node => node.type === '项目') || nodes[0] || null;
}

function chainLookup(workspace) {
  return new Map((workspace.chain || []).map(item => [item.nodeId, item]));
}

function fixedGraphLayout(nodes, root) {
  const corners = [
    { x: 24, y: 74, className: 'top-left' },
    { x: 24, y: 388, className: 'bottom-left' },
    { x: 471, y: 74, className: 'top-right' },
    { x: 471, y: 388, className: 'bottom-right' }
  ];
  const positions = new Map();
  positions.set(root.id, {
    x: 264,
    y: 230,
    width: 153,
    height: 80,
    className: 'root'
  });

  nodes.filter(node => node.id !== root.id).forEach((node, index) => {
    positions.set(node.id, {
      ...corners[index],
      width: GRAPH_NODE_WIDTH,
      height: GRAPH_NODE_HEIGHT
    });
  });
  return { positions, width: GRAPH_WIDTH, height: GRAPH_HEIGHT };
}

function circularGraphLayout(nodes, root, chain) {
  const others = nodes.filter(node => node.id !== root.id);
  const bandGroups = new Map(CHAIN_BANDS.map(band => [band, []]));
  for (const node of others) {
    const item = chain.get(node.id);
    const band = CHAIN_BANDS.includes(item?.band) ? item.band : '能力';
    bandGroups.get(band).push({ node, item });
  }

  for (const group of bandGroups.values()) {
    group.sort((first, second) => (first.item?.orderIndex ?? 0) - (second.item?.orderIndex ?? 0));
  }

  const groupRadii = new Map();
  let previousRadius = 0;
  CHAIN_BANDS.forEach(band => {
    const count = bandGroups.get(band).length;
    if (!count) return;
    const minimumRadius = Math.max(210, (count * 205) / (2 * Math.PI));
    previousRadius = Math.max(previousRadius + 260, minimumRadius);
    groupRadii.set(band, previousRadius);
  });

  const maximumRadius = Math.max(210, ...groupRadii.values());
  const width = Math.max(GRAPH_WIDTH, Math.ceil(maximumRadius * 2 + 280));
  const height = Math.max(GRAPH_HEIGHT, Math.ceil(maximumRadius * 2 + 280));
  const centerX = width / 2;
  const centerY = height / 2;
  const positions = new Map();
  positions.set(root.id, {
    x: centerX - 76.5,
    y: centerY - 40,
    width: 153,
    height: 80,
    className: 'root'
  });

  CHAIN_BANDS.forEach(band => {
    const group = bandGroups.get(band);
    if (!group.length) return;
    const radius = groupRadii.get(band);
    group.forEach(({ node }, index) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * index) / group.length;
      positions.set(node.id, {
        x: centerX + Math.cos(angle) * radius - GRAPH_NODE_WIDTH / 2,
        y: centerY + Math.sin(angle) * radius - GRAPH_NODE_HEIGHT / 2,
        width: GRAPH_NODE_WIDTH,
        height: GRAPH_NODE_HEIGHT,
        className: ''
      });
    });
  });

  return { positions, width, height };
}

function createEdgePath(edge, positions, nodesById) {
  const source = positions.get(edge.from);
  const target = positions.get(edge.to);
  if (!source || !target) return null;

  const sourceX = source.x + source.width / 2;
  const sourceY = source.y + source.height / 2;
  const targetX = target.x + target.width / 2;
  const targetY = target.y + target.height / 2;
  const controlX = (sourceX + targetX) / 2;
  const element = document.createElementNS(SVG_NAMESPACE, 'path');
  element.setAttribute('d',
    `M ${sourceX} ${sourceY} C ${controlX} ${sourceY}, ${controlX} ${targetY}, ${targetX} ${targetY}`);
  const sourceNode = nodesById.get(edge.from);
  const targetNode = nodesById.get(edge.to);
  if (sourceNode?.status !== 'confirmed' || targetNode?.status !== 'confirmed') {
    element.classList.add('guess');
  }
  if (edge.relation === '矛盾' || targetNode?.status === 'conflict') element.classList.add('conflict');
  return element;
}

function updateNodeDetail(node, workspace) {
  const title = document.getElementById('nodeDetailTitle');
  const detail = document.getElementById('nodeDetailText');
  if (!node) {
    title.textContent = '来源与状态';
    detail.textContent = '点击任一图谱节点，查看理解状态与对话来源。';
    return;
  }

  const sourceId = node.source || node.sourceMessageId;
  const source = (workspace.sources || []).find(item =>
    item.messageId === sourceId || item.id === sourceId);
  const sourceMessage = (workspace.messages || []).find(message => message.id === sourceId);
  const sourceLabel = source?.kind === 'user' || node.sourceKind === 'user'
    ? '用户原话'
    : 'AI 推断';
  const sourceText = sourceMessage?.text || source?.content || node.detail || '该节点没有关联的来源内容。';
  title.textContent = `${node.type || '创意节点'} · ${displayNodeStatus(node.status)}`;
  detail.textContent = `${sourceLabel} · ${sourceText}`;
}

function createGraphNode(node, position, selectedNodeId, onSelectNode, workspace) {
  const card = document.createElement('button');
  const validStatus = STATUS_CLASS_NAMES.has(node.status) ? node.status : 'pending';
  card.className = `graph-node ${position.className || ''}`.trim();
  card.classList.toggle('selected', node.id === selectedNodeId);
  card.type = 'button';
  card.dataset.nodeId = node.id;
  card.setAttribute('aria-pressed', String(node.id === selectedNodeId));
  card.style.left = `${position.x}px`;
  card.style.top = `${position.y}px`;
  card.style.right = 'auto';

  const title = document.createElement('span');
  title.className = 'graph-node-title';
  title.textContent = node.title;

  const meta = document.createElement('span');
  meta.className = 'graph-node-meta';
  const status = document.createElement('i');
  status.className = `graph-node-status ${validStatus}`;
  const sourceMessage = (workspace.messages || []).find(message =>
    message.id === (node.source || node.sourceMessageId));
  const source = (workspace.sources || []).find(item =>
    item.messageId === node.source || item.messageId === node.sourceMessageId ||
    item.id === node.source || item.id === node.sourceMessageId);
  const label = source?.kind === 'user' || node.sourceKind === 'user' || sourceMessage?.role === 'user'
    ? '用户原话'
    : 'AI 推断';
  meta.append(status, document.createTextNode(`${label} · ${displayNodeStatus(validStatus)}`));

  card.append(title, meta);
  card.addEventListener('click', () => onSelectNode(node));
  return card;
}

function updateGraphLegend() {
  const legend = document.querySelector('.graph-legend');
  if (!legend || legend.querySelector('.legend-dot.conflict')) return;
  const item = document.createElement('span');
  item.className = 'legend-item';
  const dot = document.createElement('i');
  dot.className = 'legend-dot conflict';
  item.append(dot, document.createTextNode('有冲突'));
  legend.appendChild(item);
}

function responsiveGraphScale() {
  if (window.innerWidth <= 520) return 0.72;
  if (window.innerWidth <= 800) return 0.85;
  if (window.innerWidth <= 1100) return 0.88;
  return 1;
}

export function centerGraphCanvas() {
  const viewport = document.getElementById('graphViewport');
  if (!viewport) return;
  viewport.scrollLeft = Math.max(0, (viewport.scrollWidth - viewport.clientWidth) / 2);
  viewport.scrollTop = Math.max(0, (viewport.scrollHeight - viewport.clientHeight) / 2);
}

export function renderGraph(workspace, selectedNodeId, onSelectNode, zoomPercent = 100) {
  const viewport = document.getElementById('graphViewport');
  const stageWrap = document.getElementById('graphStageWrap');
  const detailPanel = document.getElementById('nodeDetail');
  const empty = document.getElementById('graphEmptyState');
  if (!viewport || !stageWrap) return;
  updateGraphLegend();

  const nodes = (workspace.nodes || []).filter(node => node.active !== false);
  if (!nodes.length) {
    document.getElementById('graphStage')?.remove();
    if (empty) empty.hidden = false;
    detailPanel.hidden = true;
    updateNodeDetail(null, workspace);
    return;
  }

  if (empty) empty.hidden = true;
  detailPanel.hidden = false;
  const root = rootNodeFor(nodes);
  const positions = nodes.length <= 5
    ? fixedGraphLayout(nodes, root)
    : circularGraphLayout(nodes, root, chainLookup(workspace));
  let stage = document.getElementById('graphStage');
  if (!stage) {
    stage = document.createElement('div');
    stage.id = 'graphStage';
    stage.className = 'graph-stage';
    stageWrap.appendChild(stage);
  }
  stage.style.width = `${positions.width}px`;
  stage.style.height = `${positions.height}px`;
  stage.style.transform = `scale(${responsiveGraphScale() * zoomPercent / 100})`;

  const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
  svg.classList.add('graph-edges');
  svg.setAttribute('viewBox', `0 0 ${positions.width} ${positions.height}`);
  svg.setAttribute('aria-hidden', 'true');
  const nodesById = new Map(nodes.map(node => [node.id, node]));
  for (const edge of workspace.edges || []) {
    const path = createEdgePath(edge, positions.positions, nodesById);
    if (path) svg.appendChild(path);
  }

  const nodeElements = nodes.map(node => {
    const position = positions.positions.get(node.id);
    return createGraphNode(node, position, selectedNodeId, onSelectNode, workspace);
  });
  stage.replaceChildren(svg, ...nodeElements);
  const selectedNode = nodes.find(node => node.id === selectedNodeId);
  updateNodeDetail(selectedNode || null, workspace);
}

function createChainCard(node, chainItem, onEditNode, onToggleLock) {
  const card = document.createElement('article');
  card.className = 'chain-card';
  if (chainItem.locked) card.classList.add('locked');
  card.dataset.nodeId = node.id;

  const dot = document.createElement('i');
  const validStatus = STATUS_CLASS_NAMES.has(node.status) ? node.status : 'pending';
  dot.className = `chain-dot ${validStatus}`;

  const copy = document.createElement('div');
  copy.className = 'chain-copy';
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.dataset.editNodeId = node.id;
  edit.style.border = '0';
  edit.style.padding = '0';
  edit.style.background = 'transparent';
  edit.style.color = 'inherit';
  edit.style.font = 'inherit';
  edit.style.textAlign = 'left';
  edit.style.cursor = 'pointer';
  const title = document.createElement('strong');
  title.textContent = node.title;
  edit.appendChild(title);
  const metadata = document.createElement('small');
  const note = chainItem.userNote?.trim();
  metadata.textContent = note
    ? `${displayNodeStatus(validStatus)} · ${note}`
    : displayNodeStatus(validStatus);
  copy.append(edit, metadata);
  edit.addEventListener('click', () => onEditNode(node, chainItem));
  card.append(dot, copy, createGripHandle(), createLockButton(node.id, chainItem.locked, onToggleLock));
  return card;
}

function appendEmptyBand(list) {
  const note = document.createElement('p');
  note.className = 'message-meta';
  note.textContent = '此阶段暂无节点。';
  list.appendChild(note);
}

export function renderChain(workspace, onEditNode, onToggleLock) {
  const container = document.getElementById('graphChain');
  if (!container) return;
  const chain = workspace.chain || [];
  const activeNodes = new Map((workspace.nodes || [])
    .filter(node => node.active !== false)
    .map(node => [node.id, node]));
  const note = document.createElement('p');
  note.className = 'chain-note';
  note.textContent = '按逻辑关系整理创意内容。点击节点名称编辑，拖动手柄调整顺序。';
  container.replaceChildren(note);

  CHAIN_BANDS.forEach((band, index) => {
    const section = document.createElement('section');
    section.className = 'chain-band';
    const heading = document.createElement('div');
    heading.className = 'chain-band-title';
    heading.textContent = `${String(index + 1).padStart(2, '0')} · ${band}`;

    const list = document.createElement('div');
    list.className = 'band-list';
    list.dataset.band = band;
    const entries = chain.filter(item => item.band === band && activeNodes.has(item.nodeId));
    if (!entries.length) appendEmptyBand(list);
    else {
      entries.forEach(item => {
        list.appendChild(createChainCard(activeNodes.get(item.nodeId), item, onEditNode, onToggleLock));
      });
    }

    section.append(heading, list);
    container.appendChild(section);
  });
}

function appendSummaryItem(container, text, amber = false) {
  const row = document.createElement('div');
  row.className = 'summary-item';
  const mark = document.createElement('i');
  mark.className = `summary-mark${amber ? ' amber' : ''}`;
  const copy = document.createElement('span');
  copy.textContent = text;
  row.append(mark, copy);
  container.appendChild(row);
}

function versionTime(value) {
  if (!value) return '';
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) return '';
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).format(time);
}

function versionStatus(status) {
  return status === 'CONFIRMED' ? '已确认' : '手动快照';
}

export function renderPlan(plan, workspace) {
  const meta = document.getElementById('planMeta');
  const title = document.getElementById('planTitle');
  const overview = document.getElementById('planOverview');
  const sections = document.getElementById('planSections');
  const confirmed = document.getElementById('confirmedSummary');
  const remaining = document.getElementById('remainingSummary');
  if (!meta || !title || !overview || !sections || !confirmed || !remaining) return;

  sections.replaceChildren();
  confirmed.replaceChildren();
  remaining.replaceChildren();
  if (!plan) {
    meta.textContent = '等待画像确认';
    title.textContent = workspace?.title || '';
    overview.textContent = '确认当前理解后，方案会从真实画像生成。';
    appendSummaryItem(remaining, '当前画像尚未确认', true);
    return;
  }

  meta.textContent = `版本 ${plan.version} · 基于当前已确认画像`;
  title.textContent = plan.title || workspace?.title || '';
  overview.textContent = plan.overview || '当前画像暂未填写总体说明。';
  const activeNodes = (workspace?.nodes || []).filter(node => node.active !== false);
  const confirmedNodes = activeNodes.filter(node => node.status === 'confirmed');
  if (!confirmedNodes.length) appendSummaryItem(confirmed, '暂无已确认节点');
  else confirmedNodes.forEach(node => appendSummaryItem(confirmed, node.title));

  const remainingItems = plan.remaining || [];
  if (!remainingItems.length) appendSummaryItem(remaining, '暂无');
  else remainingItems.forEach(item => appendSummaryItem(remaining, item, true));

  for (const section of plan.sections || []) {
    const heading = document.createElement('h3');
    heading.textContent = section.band;
    const list = document.createElement('ul');
    for (const node of section.nodes || []) {
      const item = document.createElement('li');
      const strong = document.createElement('strong');
      strong.textContent = `${node.title}（${node.status}）`;
      item.append(strong, document.createTextNode(`：${node.detail || '待补充'}`));
      if (node.note) {
        item.append(document.createElement('br'));
        const note = document.createElement('span');
        note.textContent = `备注：${node.note}`;
        item.append(note);
      }
      list.appendChild(item);
    }
    sections.append(heading, list);
  }
}

export function renderVersions(versions, onSnapshot) {
  const container = document.getElementById('versionsList');
  if (!container) return;
  container.replaceChildren();
  if (!versions.length) {
    const empty = document.createElement('p');
    empty.className = 'message-meta';
    empty.textContent = '当前工作区还没有版本记录。';
    container.appendChild(empty);
    return;
  }
  versions.forEach((version, index) => {
    const entry = document.createElement('article');
    entry.className = `version-entry${index === 0 ? ' latest' : ''}`;
    const row = document.createElement('div');
    row.className = 'version-row';
    const name = document.createElement('strong');
    name.className = 'version-name';
    name.textContent = `版本 ${version.versionNo}`;
    const time = document.createElement('time');
    time.className = 'version-time';
    time.textContent = versionTime(version.createdAt);
    row.append(name, time);
    const description = document.createElement('p');
    description.className = 'version-description';
    description.textContent = version.summary || '此版本记录了当时的理解节点。';
    const tags = document.createElement('div');
    tags.className = 'version-tags';
    [versionStatus(version.status), `${version.nodeCount} 个节点`, `${version.confirmedCount} 个已确认`]
      .forEach(label => {
        const tag = document.createElement('span');
        tag.className = 'version-tag';
        tag.textContent = label;
        tags.appendChild(tag);
      });
    entry.append(row, description, tags);
    container.appendChild(entry);
  });

  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'quiet-button';
  action.textContent = '保存当前节点快照';
  action.addEventListener('click', onSnapshot);
  container.appendChild(action);
}

function relativeWorkspaceTime(value) {
  if (!value) return '';
  const updatedAt = new Date(value);
  if (Number.isNaN(updatedAt.getTime())) return '';
  const minutes = Math.floor((Date.now() - updatedAt.getTime()) / 60_000);
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;
  const days = Math.floor(minutes / 1_440);
  if (days === 1) return '昨天';
  if (days < 7) return `${days} 天前`;
  return `${updatedAt.getMonth() + 1}月${updatedAt.getDate()}日`;
}

export function renderLibrary(workspaces, filter, query) {
  const total = document.getElementById('libraryTotalCount');
  const exploring = document.getElementById('libraryExploringCount');
  const ready = document.getElementById('libraryReadyCount');
  const container = document.getElementById('projectList');
  if (!total || !exploring || !ready || !container) return;

  total.textContent = String(workspaces.length);
  exploring.textContent = String(workspaces.filter(item => item.status === 'exploring').length);
  ready.textContent = String(workspaces.filter(item => item.status === 'ready').length);
  const normalizedQuery = (query || '').trim().toLowerCase();
  const visible = workspaces.filter(item => {
    if (filter !== 'all' && item.status !== filter) return false;
    if (!normalizedQuery) return true;
    return `${item.title || ''} ${item.summary || ''}`.toLowerCase().includes(normalizedQuery);
  });
  container.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement('p');
    empty.className = 'message-meta';
    empty.textContent = '没有匹配的创意。';
    container.appendChild(empty);
    return;
  }
  visible.forEach(workspace => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'project-card';
    card.dataset.workspaceId = workspace.id;
    const main = document.createElement('span');
    main.className = 'project-main';
    const symbol = document.createElement('span');
    symbol.className = 'project-symbol';
    symbol.textContent = (workspace.title || '').trim().slice(0, 1) || '创';
    const copy = document.createElement('span');
    copy.className = 'project-copy';
    const title = document.createElement('strong');
    title.className = 'project-title';
    title.textContent = workspace.title || '未命名创意';
    const summary = document.createElement('span');
    summary.className = 'project-summary';
    summary.textContent = workspace.summary || '还没有记录摘要';
    const state = document.createElement('span');
    state.className = `project-state${workspace.status === 'ready' ? '' : ' pending'}`;
    state.textContent = workspace.status === 'ready' ? '已有方案' : '正在探索';
    copy.append(title, summary, state);
    main.append(symbol, copy);
    const meta = document.createElement('span');
    meta.className = 'project-meta';
    meta.textContent = `${workspace.nodeCount || 0} 个节点 · ${workspace.pendingCount || 0} 个待确认 · ${relativeWorkspaceTime(workspace.updatedAt)}`;
    card.append(main, meta);
    container.appendChild(card);
  });
}

export function renderCommunity(ideas, onFavorite, onFork) {
  const container = document.getElementById('ideaGrid');
  if (!container) return;
  container.replaceChildren();
  if (!ideas.length) {
    const empty = document.createElement('p');
    empty.className = 'message-meta';
    empty.textContent = '还没有匹配的社区点子。';
    container.appendChild(empty);
    return;
  }
  ideas.forEach(idea => {
    const card = document.createElement('article');
    card.className = 'idea-card';
    const top = document.createElement('div');
    top.className = 'idea-card-top';
    const cover = document.createElement('span');
    cover.className = 'idea-cover';
    cover.textContent = (idea.title || '').trim().slice(0, 1) || '点';
    const heading = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = idea.title || '未命名点子';
    const author = document.createElement('span');
    author.className = 'idea-author';
    author.textContent = `${idea.author || '匿名'} · ${idea.topic || '生活'}`;
    heading.append(title, author);
    top.append(cover, heading);
    const summary = document.createElement('p');
    summary.textContent = idea.summary || '这个点子还没有摘要。';
    const tags = document.createElement('div');
    tags.className = 'idea-tags';
    (idea.tags || []).forEach(tagValue => {
      const tag = document.createElement('span');
      tag.className = 'idea-tag';
      tag.textContent = tagValue;
      tags.appendChild(tag);
    });
    const footer = document.createElement('div');
    footer.className = 'idea-card-footer';
    const stats = document.createElement('span');
    stats.textContent = `收藏 ${idea.favoriteCount || 0} · Fork ${idea.forkCount || 0}`;
    const actions = document.createElement('span');
    actions.style.display = 'inline-flex';
    actions.style.gap = '6px';
    const favorite = document.createElement('button');
    favorite.type = 'button';
    favorite.className = 'quiet-button';
    favorite.style.minHeight = '26px';
    favorite.style.padding = '0 8px';
    favorite.textContent = idea.favorited ? '已收藏' : '收藏';
    favorite.addEventListener('click', () => onFavorite(idea));
    const fork = document.createElement('button');
    fork.type = 'button';
    fork.className = 'quiet-button';
    fork.style.minHeight = '26px';
    fork.style.padding = '0 8px';
    fork.textContent = 'Fork';
    fork.addEventListener('click', () => onFork(idea));
    actions.append(favorite, fork);
    footer.append(stats, actions);
    card.append(top, summary, tags, footer);
    container.appendChild(card);
  });
}

export function renderProfile(profile, workspaces) {
  if (!profile) return;
  const name = document.getElementById('profileName');
  const bio = document.getElementById('profileBio');
  const avatar = document.getElementById('profilePageAvatar');
  const sideAvatar = document.getElementById('profileAvatar');
  if (name) name.textContent = profile.name;
  if (bio) bio.textContent = profile.bio;
  if (avatar) avatar.textContent = (profile.name || '我').slice(0, 1);
  if (sideAvatar) sideAvatar.textContent = (profile.name || '我').slice(0, 1);
  const ideaCount = document.getElementById('profileIdeaCount');
  const favoriteCount = document.getElementById('profileFavoriteCount');
  const forkCount = document.getElementById('profileForkCount');
  if (ideaCount) ideaCount.textContent = String(profile.ideaCount ?? workspaces.length);
  if (favoriteCount) favoriteCount.textContent = String(profile.favoriteCount ?? 0);
  if (forkCount) forkCount.textContent = String(profile.forkCount ?? 0);
  const recent = document.getElementById('recentlyUpdatedProjects');
  if (!recent) return;
  recent.replaceChildren();
  workspaces.slice(0, 2).forEach(workspace => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'project-card';
    item.dataset.workspaceId = workspace.id;
    const title = document.createElement('strong');
    title.className = 'project-title';
    title.textContent = workspace.title;
    const summary = document.createElement('span');
    summary.className = 'project-summary';
    summary.textContent = workspace.summary || '还没有摘要';
    item.append(title, summary);
    recent.appendChild(item);
  });
  if (!workspaces.length) {
    const empty = document.createElement('p');
    empty.className = 'message-meta';
    empty.textContent = '当前还没有整理中的创意。';
    recent.appendChild(empty);
  }
}

export function renderSettings(settings) {
  if (!settings) return;
  const values = [
    ['toneSetting', settings.tone],
    ['styleSetting', settings.style],
    ['defaultViewSetting', settings.defaultView],
    ['visibilitySetting', settings.visibility],
    ['showSourceSetting', String(settings.showSource)],
    ['precheckSetting', String(settings.precheck)]
  ];
  values.forEach(([id, value]) => {
    const select = document.getElementById(id);
    if (!select) return;
    select.disabled = false;
    const option = [...select.options].find(item => item.value === value || item.textContent === value);
    if (option) select.value = option.value;
  });
  const source = document.getElementById('sourceSettingState');
  const precheck = document.getElementById('precheckSettingState');
  if (source) source.textContent = settings.showSource ? '显示来源' : '隐藏来源';
  if (precheck) precheck.textContent = settings.precheck ? '分享前检查已开启' : '分享前检查已关闭';
}
