import {
  confirmImage,
  createWorkspace,
  editNode,
  getConfig,
  getPlan,
  getSources,
  getWorkspace,
  getWorkspaces,
  getVersions,
  createVersion,
  getCommunityIdeas,
  publishCommunityIdea,
  toggleFavorite,
  forkCommunityIdea,
  getProfile,
  updateProfile,
  getSettings,
  updateSettings,
  moveChain,
  sendTurn
} from './api.mjs';
import {
  centerGraphCanvas,
  renderChain,
  renderConversation,
  renderGraph,
  renderLibrary,
  renderCommunity,
  renderProfile,
  renderSettings,
  renderSources,
  renderPlan,
  renderVersions
} from './render.mjs';

const iconPaths = {
  search: '<circle cx="10.8" cy="10.8" r="6.7"/><path d="m16 16 4.3 4.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="m15 18-6-6 6-6M9 12h10"/>',
  chat: '<path d="M20 11.4a7.9 7.9 0 0 1-8 7.6 8.6 8.6 0 0 1-3.5-.7L4 20l1.1-3.2A7.2 7.2 0 0 1 4 12a7.9 7.9 0 0 1 8-7 7.9 7.9 0 0 1 8 6.4Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6M8 13h8M8 17h8"/>',
  history: '<path d="M3.3 11A9 9 0 1 1 5 17.5"/><path d="M3 5v6h6M12 7v5l3 2"/>',
  settings: '<path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m19.4 13.5 1.1 1.8-1.7 2.9-2.1-.2a7.4 7.4 0 0 1-1.7 1l-.9 1.9h-3.4l-.9-1.9a7.4 7.4 0 0 1-1.7-1l-2.1.2-1.7-2.9 1.1-1.8a7.2 7.2 0 0 1 0-2l-1.1-1.8L6 6.8l2.1.2a7.4 7.4 0 0 1 1.7-1l.9-1.9h3.4l.9 1.9a7.4 7.4 0 0 1 1.7 1l2.1-.2 1.7 2.9-1.1 1.8a7.2 7.2 0 0 1 0 2Z"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  map: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/>',
  chain: '<path d="m9.5 14.5 5-5m-6 7-1 1a3.5 3.5 0 1 1-5-5l4-4a3.5 3.5 0 0 1 5 0m1 7a3.5 3.5 0 0 0 5 0l4-4a3.5 3.5 0 1 0-5-5l-1 1"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5"/><path d="M5 17v4h14v-4"/>',
  cloud: '<path d="M7.5 18.5a5.5 5.5 0 1 1 1-10.9 7 7 0 0 1 13 3.2 4 4 0 0 1-1.5 7.7Z"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>',
  send: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  down: '<path d="m6 10 6 6 6-6"/>',
  spark: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1 2.5 2 1-2 1-1 2.5-1-2.5-2-1 2-1 1-2.5Z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  filter: '<path d="M4 6h16M7 12h10m-7 6h4"/><circle cx="8" cy="6" r="1.5"/><circle cx="15" cy="12" r="1.5"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4Z"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.8 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.2-3"/>',
  quote: '<path d="M10 11H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5v7Zm11 0h-5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5v7ZM3 11v2a5 5 0 0 0 5 5m8-7v2a5 5 0 0 0 5 5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2-2.4 3.7m0 3h.01"/>'
};

const workspaceStorageKey = 'ideamind.backend.workspace';
const sidebar = document.getElementById('sidebar');
const workbench = document.getElementById('workbench');
const graphPane = document.getElementById('graphPane');
const chatForm = document.getElementById('chatForm');
const generatePlanButton = document.getElementById('generatePlanButton');
const chatInput = document.getElementById('chatInput');
const createForm = document.getElementById('newIdeaForm');
const createDialog = document.getElementById('newIdeaDialog');
const sourceDialog = document.getElementById('sourceDialog');
const nodeEditDialog = document.getElementById('nodeEditDialog');
const nodeEditForm = document.getElementById('nodeEditForm');
const profileDialog = document.getElementById('profileDialog');
const profileForm = document.getElementById('profileForm');
const communityDialog = document.getElementById('communityDialog');
const communityForm = document.getElementById('communityForm');
const toastElement = document.getElementById('toast');
const state = {
  config: null,
  workspaces: [],
  workspace: null,
  activePage: 'workspace',
  selectedQuestionId: null,
  selectedChoices: new Set(),
  selectedNodeId: null,
  plan: null,
  versions: [],
  libraryFilter: 'all',
  libraryQuery: '',
  community: { ideas: [], topic: '全部', query: '', sort: 'recent' },
  profile: null,
  settings: null,
  busy: false
};

let toastTimer;
let graphZoom = 100;
let chainSortables = [];
let editingNodeId = null;

function showToast(message) {
  toastElement.textContent = message;
  toastElement.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastElement.classList.remove('show'), 2400);
}

function storedWorkspaceId() {
  try {
    return localStorage.getItem(workspaceStorageKey);
  } catch {
    return null;
  }
}

function persistWorkspaceId(workspaceId) {
  try {
    localStorage.setItem(workspaceStorageKey, workspaceId);
  } catch {
    showToast('浏览器无法保存工作区 ID，刷新后可能需要重新选择创意。');
  }
}

function displayRelativeTime(value) {
  if (!value) return '';
  const updatedAt = new Date(value);
  if (Number.isNaN(updatedAt.getTime())) return '';

  const now = new Date();
  const minutes = Math.floor((now.getTime() - updatedAt.getTime()) / 60_000);
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;

  const midnight = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysAgo = Math.round((midnight(now) - midnight(updatedAt)) / 86_400_000);
  if (daysAgo === 1) return '昨天';
  if (daysAgo > 1 && daysAgo < 7) {
    return `周${['日', '一', '二', '三', '四', '五', '六'][updatedAt.getDay()]}`;
  }
  return `${updatedAt.getMonth() + 1}月${updatedAt.getDate()}日`;
}

function renderRecentWorkspaces() {
  const container = document.getElementById('recentProjects');
  container.replaceChildren();

  const workspaces = [...state.workspaces];
  if (state.workspace && !workspaces.some(workspace => workspace.id === state.workspace.id)) {
    workspaces.unshift({
      id: state.workspace.id,
      title: state.workspace.title,
      updatedAt: null
    });
  }

  if (!workspaces.length) {
    const message = document.createElement('div');
    message.className = 'message-meta';
    message.textContent = '当前还没有工作区。';
    container.appendChild(message);
    return;
  }

  for (const workspace of workspaces) {
    const item = document.createElement('button');
    item.className = 'recent-item';
    item.classList.toggle('current', state.workspace?.id === workspace.id);
    item.type = 'button';
    item.dataset.workspaceId = workspace.id;

    const icon = document.createElement('span');
    icon.className = 'recent-icon';
    icon.textContent = (workspace.title || '').trim().slice(0, 1) || '创';

    const name = document.createElement('span');
    name.className = 'recent-name';
    name.textContent = workspace.title;
    name.title = workspace.title;

    const time = document.createElement('span');
    time.className = 'recent-time';
    time.textContent = displayRelativeTime(workspace.updatedAt);

    item.append(icon, name, time);
    container.appendChild(item);
  }
}

function renderConnectionState() {
  const text = state.config === null
    ? '连接状态未知'
    : state.config.online
      ? '在线模型'
      : '离线规则';
  document.getElementById('modelConnectionState').textContent = text;
  document.getElementById('settingsModelState').textContent = text;
}

function updateWorkspaceHeader() {
  const workspace = state.workspace;
  if (!workspace) return;

  document.getElementById('threadTitle').textContent = workspace.title;
  document.getElementById('versionBreadcrumb').textContent = workspace.title;
  generatePlanButton.textContent = workspace.automationReady ? '查看方案' : '确认并生成方案';
  generatePlanButton.disabled = state.busy;
  const status = workspace.automationReady
    ? '理解已确认'
    : workspace.pendingProposal
      ? '有待确认理解'
      : '探索中';
  document.getElementById('threadStatus').textContent = status;
}

function updateSelectedChoices(questionId, choiceId) {
  if (state.selectedQuestionId !== questionId) {
    state.selectedQuestionId = questionId;
    state.selectedChoices.clear();
  }
  if (state.selectedChoices.has(choiceId)) state.selectedChoices.delete(choiceId);
  else state.selectedChoices.add(choiceId);
  renderConversation(state.workspace, {
    questionId: state.selectedQuestionId,
    ids: state.selectedChoices
  }, handleChoice);
}

function renderWorkspaceViews() {
  if (!state.workspace) return;
  renderGraph(state.workspace, state.selectedNodeId, selectGraphNode, graphZoom);
  renderChain(state.workspace, openNodeEditDialog, toggleNodeLock);
  initializeChainSortables();
  if (workbench.classList.contains('graph-open')) {
    window.requestAnimationFrame(centerGraphCanvas);
  }
}

function selectedChoiceView() {
  return {
    questionId: state.selectedQuestionId,
    ids: state.selectedChoices
  };
}

function applyWorkspace(workspace) {
  state.workspace = workspace;
  state.plan = null;
  state.selectedQuestionId = null;
  state.selectedChoices.clear();
  persistWorkspaceId(workspace.id);
  updateWorkspaceHeader();
  renderRecentWorkspaces();
  renderConversation(workspace, selectedChoiceView(), handleChoice);
  state.selectedNodeId = null;
  renderWorkspaceViews();
  setPage('workspace');
}

function setPage(page) {
  const screen = document.getElementById(`screen-${page}`);
  if (!screen) return;
  state.activePage = page;
  document.querySelectorAll('.screen').forEach(item => {
    item.classList.toggle('active', item === screen);
  });
  document.querySelectorAll('.nav-item[data-page]').forEach(item => {
    item.classList.toggle('active', item.dataset.page === page);
  });
  if (page !== 'workspace') setGraphOpen(false);
  sidebar.classList.remove('mobile-open');
  void loadPageData(page);
}

async function loadPageData(page) {
  if (!state.workspace) return;
  if (page === 'library') {
    await reloadWorkspaceList();
    renderLibrary(state.workspaces, state.libraryFilter, state.libraryQuery);
  } else if (page === 'deliverable') {
    await loadPlan();
  } else if (page === 'versions') {
    await loadVersions();
  } else if (page === 'community') {
    await loadCommunity();
  } else if (page === 'profile') {
    await loadProfile();
  } else if (page === 'settings') {
    await loadSettings();
  }
}

async function loadCommunity() {
  try {
    state.community.ideas = await getCommunityIdeas(state.community);
    renderCommunity(state.community.ideas, handleFavorite, handleFork);
  } catch (error) {
    showToast(error.message || '社区内容暂时无法读取。');
  }
}

async function handleFavorite(idea) {
  try {
    await toggleFavorite(idea.id);
    await loadCommunity();
  } catch (error) {
    showToast(error.message || '收藏状态保存失败。');
  }
}

async function handleFork(idea) {
  if (state.busy) return;
  setBusy(true);
  try {
    const workspace = await forkCommunityIdea(idea.id);
    applyWorkspace(workspace);
    showToast('已将社区点子带回新的工作区。');
    try { await reloadWorkspaceList(); } catch { showToast('工作区已创建，列表稍后刷新。'); }
  } catch (error) {
    showToast(error.message || 'Fork 失败，请重试。');
  } finally {
    setBusy(false);
  }
}

async function loadProfile() {
  try {
    const [profile, workspaces] = await Promise.all([getProfile(), getWorkspaces()]);
    state.profile = profile;
    state.workspaces = workspaces;
    renderRecentWorkspaces();
    renderProfile(profile, workspaces);
  } catch (error) {
    showToast(error.message || '个人资料暂时无法读取。');
  }
}

async function loadSettings() {
  try {
    state.settings = await getSettings();
    renderSettings(state.settings);
  } catch (error) {
    showToast(error.message || '设置暂时无法读取。');
  }
}

function openProfileDialog() {
  if (!profileDialog) return;
  document.getElementById('profileNameInput').value = state.profile?.name || '';
  document.getElementById('profileBioInput').value = state.profile?.bio || '';
  profileDialog.classList.add('open');
  window.setTimeout(() => document.getElementById('profileNameInput').focus(), 30);
}

async function saveProfile(event) {
  event.preventDefault();
  try {
    state.profile = await updateProfile({
      name: document.getElementById('profileNameInput').value.trim(),
      bio: document.getElementById('profileBioInput').value.trim()
    });
    renderProfile(state.profile, state.workspaces);
    closeDialog(profileDialog);
    showToast('个人资料已保存。');
  } catch (error) {
    showToast(error.message || '个人资料保存失败。');
  }
}

async function saveSettingsChange() {
  if (!state.settings) return;
  try {
    state.settings = await updateSettings({
      tone: document.getElementById('toneSetting').value,
      style: document.getElementById('styleSetting').value,
      defaultView: document.getElementById('defaultViewSetting').value,
      visibility: document.getElementById('visibilitySetting').value,
      showSource: document.getElementById('showSourceSetting').value === 'true',
      precheck: document.getElementById('precheckSetting').value === 'true'
    });
    renderSettings(state.settings);
    showToast('设置已保存。');
  } catch (error) {
    showToast(error.message || '设置保存失败。');
    await loadSettings();
  }
}

function openCommunityDialog() {
  if (!communityDialog) return;
  communityForm.reset();
  document.getElementById('communityTitleInput').value = state.workspace?.title || '';
  communityDialog.classList.add('open');
  window.setTimeout(() => document.getElementById('communityTitleInput').focus(), 30);
}

async function publishIdea(event) {
  event.preventDefault();
  if (!state.workspace) return;
  try {
    await publishCommunityIdea({
      workspaceId: state.workspace.id,
      title: document.getElementById('communityTitleInput').value.trim(),
      summary: document.getElementById('communitySummaryInput').value.trim(),
      topic: document.getElementById('communityTopicInput').value,
      tags: document.getElementById('communityTagsInput').value.split(/[，,]/).map(item => item.trim()).filter(Boolean)
    });
    closeDialog(communityDialog);
    showToast('点子已发布到社区。');
    if (state.activePage === 'community') await loadCommunity();
  } catch (error) {
    showToast(error.message || '点子发布失败。');
  }
}

async function loadPlan() {
  if (!state.workspace) return;
  try {
    state.plan = await getPlan(state.workspace.id);
  } catch (error) {
    if (error.status !== 409) showToast(error.message || '方案暂时无法读取。');
    state.plan = null;
  }
  renderPlan(state.plan, state.workspace);
}

async function loadVersions() {
  if (!state.workspace) return;
  try {
    state.versions = await getVersions(state.workspace.id);
    renderVersions(state.versions, createVersionSnapshot);
  } catch (error) {
    showToast(error.message || '版本记录暂时无法读取。');
  }
}

async function createVersionSnapshot() {
  if (state.busy || !state.workspace) return;
  setBusy(true);
  try {
    const version = await createVersion(state.workspace.id);
    await loadVersions();
    showToast(`已保存版本 ${version.versionNo}。`);
  } catch (error) {
    showToast(error.message || '版本快照保存失败。');
  } finally {
    setBusy(false);
  }
}

function setGraphOpen(open) {
  workbench.classList.toggle('graph-open', open);
  graphPane.setAttribute('aria-hidden', String(!open));
  document.querySelectorAll('[data-action="toggle-map"]').forEach(button => {
    button.classList.toggle('active', open);
    button.setAttribute('aria-expanded', String(open));
  });
  if (open) window.setTimeout(centerGraphCanvas, 290);
}

function setBusy(busy) {
  state.busy = busy;
  chatInput.disabled = busy;
  generatePlanButton.disabled = busy || !state.workspace;
  chatForm.querySelector('[type="submit"]').disabled = busy;
  createForm.querySelector('[type="submit"]').disabled = busy;
  for (const sortable of chainSortables) sortable.option('disabled', busy);
  document.getElementById('threadStatus').textContent = busy
    ? '正在整理这部分内容…'
    : state.workspace?.automationReady
      ? '理解已确认'
      : state.workspace?.pendingProposal
        ? '有待确认理解'
        : '探索中';
}

function selectGraphNode(node) {
  state.selectedNodeId = node.id;
  renderGraph(state.workspace, state.selectedNodeId, selectGraphNode, graphZoom);
}

function openNodeEditDialog(node, chainItem) {
  if (state.busy) return;
  editingNodeId = node.id;
  document.getElementById('nodeEditTitle').value = node.title || '';
  document.getElementById('nodeEditStatus').value = node.status || 'pending';
  document.getElementById('nodeEditBand').value = chainItem.band;
  document.getElementById('nodeEditNote').value = chainItem.userNote || '';
  nodeEditDialog.classList.add('open');
  window.setTimeout(() => document.getElementById('nodeEditTitle').focus(), 30);
}

async function reloadAfterGraphWrite(message, error) {
  showToast(error.message || message);
  if (!state.workspace) return;
  try {
    await loadWorkspace(state.workspace.id);
  } catch {
    showToast('图谱刷新失败，请重新载入当前创意。');
  }
}

async function submitNodeEdit(event) {
  event.preventDefault();
  if (state.busy || !editingNodeId || !state.workspace) return;
  const title = document.getElementById('nodeEditTitle').value.trim();
  const status = document.getElementById('nodeEditStatus').value;
  const band = document.getElementById('nodeEditBand').value;
  const userNote = document.getElementById('nodeEditNote').value.trim();
  if (!title) {
    document.getElementById('nodeEditTitle').focus();
    showToast('节点名称不能为空。');
    return;
  }

  const workspaceId = state.workspace.id;
  setBusy(true);
  try {
    const updated = await editNode(workspaceId, editingNodeId, { title, status, band, userNote });
    closeDialog(nodeEditDialog);
    applyWorkspace(updated);
    editingNodeId = null;
    try {
      await reloadWorkspaceList();
    } catch {
      showToast('节点已保存，最近创意列表暂时无法更新。');
    }
  } catch (error) {
    await reloadAfterGraphWrite('节点修改失败，请重试。', error);
  } finally {
    setBusy(false);
  }
}

async function toggleNodeLock(nodeId, locked) {
  if (state.busy || !state.workspace) return;
  const workspaceId = state.workspace.id;
  setBusy(true);
  try {
    const updated = await moveChain(workspaceId, nodeId, { locked });
    applyWorkspace(updated);
    try {
      await reloadWorkspaceList();
    } catch {
      showToast('节点锁定状态已保存，最近创意列表暂时无法更新。');
    }
  } catch (error) {
    await reloadAfterGraphWrite('节点锁定状态修改失败。', error);
  } finally {
    setBusy(false);
  }
}

async function persistChainMove(event) {
  if (!state.workspace || state.busy) return;
  const cards = [...event.to.querySelectorAll('.chain-card')];
  const movedIndex = cards.indexOf(event.item);
  const next = cards[movedIndex + 1];
  const previous = cards[movedIndex - 1];
  const anchor = next || previous;
  const payload = {
    band: event.to.dataset.band,
    anchorNodeId: anchor?.dataset.nodeId || null,
    position: next ? 'before' : 'after'
  };
  const workspaceId = state.workspace.id;
  setBusy(true);
  try {
    const updated = await moveChain(workspaceId, event.item.dataset.nodeId, payload);
    applyWorkspace(updated);
    try {
      await reloadWorkspaceList();
    } catch {
      showToast('链路顺序已保存，最近创意列表暂时无法更新。');
    }
  } catch (error) {
    await reloadAfterGraphWrite('链路顺序保存失败，已重新载入当前创意。', error);
  } finally {
    setBusy(false);
  }
}

function initializeChainSortables() {
  for (const sortable of chainSortables) sortable.destroy();
  chainSortables = [];
  if (!globalThis.Sortable) {
    showToast('链路排序组件未能载入，拖动排序不可用。');
    return;
  }

  for (const list of document.querySelectorAll('.band-list')) {
    chainSortables.push(globalThis.Sortable.create(list, {
      group: 'chain',
      handle: '.handle',
      draggable: '.chain-card:not(.locked)',
      animation: 130,
      disabled: state.busy,
      onEnd: event => void persistChainMove(event)
    }));
  }
}

function updateGraphZoom(delta) {
  graphZoom = Math.max(65, Math.min(130, graphZoom + delta));
  document.getElementById('zoomLabel').textContent = `${graphZoom}%`;
  renderWorkspaceViews();
  if (workbench.classList.contains('graph-open')) centerGraphCanvas();
}

async function reloadWorkspaceList() {
  state.workspaces = await getWorkspaces();
  renderRecentWorkspaces();
  renderLibrary(state.workspaces, state.libraryFilter, state.libraryQuery);
}

async function loadWorkspace(workspaceId) {
  const workspace = await getWorkspace(workspaceId);
  applyWorkspace(workspace);
}

async function bootstrap() {
  try {
    state.config = await getConfig();
  } catch (error) {
    showToast(error.message || '无法读取模型连接状态。');
  }
  renderConnectionState();

  try {
    state.workspaces = await getWorkspaces();
    const savedId = storedWorkspaceId();
    const savedWorkspace = state.workspaces.find(workspace => workspace.id === savedId);
    const workspace = savedWorkspace || state.workspaces[0];
    if (workspace) {
      await loadWorkspace(workspace.id);
    } else {
      const created = await createWorkspace();
      state.workspaces = await getWorkspaces();
      applyWorkspace(created);
    }
  } catch (error) {
    document.getElementById('threadStatus').textContent = '工作区暂时无法读取';
    showToast(error.message || '无法载入工作区。');
  }
}

async function submitTurn({ text = chatInput.value, selectedChoices = [], questionId = null } = {}) {
  if (state.busy || !state.workspace || (!text.trim() && !selectedChoices.length)) return;

  setBusy(true);
  try {
    const updated = await sendTurn(state.workspace.id, {
      text,
      selectedChoices,
      questionId
    });
    chatInput.value = '';
    chatInput.style.height = '';
    applyWorkspace(updated);
    try {
      await reloadWorkspaceList();
    } catch {
      showToast('对话已保存，最近创意列表暂时无法更新。');
    }
  } catch (error) {
    showToast(error.message || '消息发送失败，请重试。');
    updateWorkspaceHeader();
  } finally {
    setBusy(false);
  }
}

async function generateCurrentPlan() {
  const workspace = state.workspace;
  if (state.busy || !workspace) return;
  if (workspace.automationReady) {
    setPage('deliverable');
    return;
  }
  if (workspace.pendingProposal) {
    showToast('请先处理对话中的待确认提案，再生成方案。');
    return;
  }
  if (!workspace.nodes.some(node => node.active)) {
    showToast('请先通过对话补充创意，形成理解节点后再生成方案。');
    return;
  }
  await confirmWholeImage(true);
}

async function confirmWholeImage(openPlan = false) {
  const workspace = state.workspace;
  if (state.busy || !workspace) return;
  setBusy(true);
  try {
    const updated = await confirmImage(workspace.id);
    if (state.workspace === workspace) {
      const page = state.activePage;
      applyWorkspace(updated);
      if (openPlan && page === 'workspace') setPage('deliverable');
      else if (page !== 'workspace') setPage(page);
    }
    showToast('当前画像已确认。');
    try {
      await reloadWorkspaceList();
    } catch {
      showToast('画像已确认，最近创意列表暂时无法更新。');
    }
  } catch (error) {
    showToast(error.message || '画像暂时无法确认。');
    updateWorkspaceHeader();
  } finally {
    setBusy(false);
  }
}

async function handleChoice(message, choice) {
  if (state.busy) return;
  if (message.finalConfirmation) {
    if (choice.id === 'confirm-image') await confirmWholeImage();
    else await submitTurn({ text: '我想继续修改当前理解。' });
    return;
  }

  if (message.multi) {
    updateSelectedChoices(message.id, choice.id);
    return;
  }

  await submitTurn({
    text: chatInput.value,
    selectedChoices: [choice.id],
    questionId: message.id
  });
}

function openCreateDialog() {
  createDialog.classList.add('open');
  sidebar.classList.remove('mobile-open');
  window.setTimeout(() => document.getElementById('newIdeaName').focus(), 30);
}

async function createNewWorkspace(event) {
  event.preventDefault();
  if (state.busy) return;
  const titleInput = document.getElementById('newIdeaName');
  const title = titleInput.value.trim();
  const firstThought = document.getElementById('newIdeaFirst').value.trim();
  if (!title) {
    titleInput.focus();
    showToast('请先填写创意名称。');
    return;
  }

  setBusy(true);
  try {
    const created = await createWorkspace({ title, firstThought });
    createForm.reset();
    createDialog.classList.remove('open');
    applyWorkspace(created);
    try {
      await reloadWorkspaceList();
    } catch {
      showToast('创意已创建，最近创意列表暂时无法更新。');
    }
  } catch (error) {
    showToast(error.message || '工作区创建失败，请重试。');
  } finally {
    setBusy(false);
  }
}

async function openSourceDialog() {
  if (!state.workspace) return;
  sourceDialog.classList.add('open');
  const sourceList = document.getElementById('sourceList');
  sourceList.replaceChildren();
  const loading = document.createElement('p');
  loading.className = 'message-meta';
  loading.textContent = '正在读取对话依据…';
  sourceList.appendChild(loading);
  try {
    const sources = await getSources(state.workspace.id);
    state.workspace.sources = sources;
    renderSources(sourceList, sources, state.workspace);
  } catch (error) {
    renderSources(sourceList, [], state.workspace);
    showToast(error.message || '无法读取对话依据。');
  }
}

function closeDialog(dialog) {
  dialog.classList.remove('open');
}

document.addEventListener('click', async event => {
  const workspaceButton = event.target.closest('[data-workspace-id]');
  if (workspaceButton) {
    try {
      await loadWorkspace(workspaceButton.dataset.workspaceId);
    } catch (error) {
      showToast(error.message || '无法切换工作区。');
    }
    return;
  }

  const navigation = event.target.closest('[data-page]');
  if (navigation) {
    setPage(navigation.dataset.page);
    return;
  }

  const libraryFilter = event.target.closest('[data-filter]');
  if (libraryFilter) {
    state.libraryFilter = libraryFilter.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach(item =>
      item.classList.toggle('active', item === libraryFilter));
    renderLibrary(state.workspaces, state.libraryFilter, state.libraryQuery);
    return;
  }

  const communityTopic = event.target.closest('[data-topic]');
  if (communityTopic) {
    state.community.topic = communityTopic.dataset.topic;
    document.querySelectorAll('[data-topic]').forEach(item =>
      item.classList.toggle('active', item === communityTopic));
    void loadCommunity();
    return;
  }

  const graphTab = event.target.closest('[data-graph-view]');
  if (graphTab) {
    document.querySelectorAll('[data-graph-view]').forEach(item => {
      const active = item === graphTab;
      item.classList.toggle('active', active);
      item.setAttribute('aria-selected', String(active));
    });
    document.getElementById('graphViewport').hidden = graphTab.dataset.graphView !== 'map';
    document.getElementById('graphViewport').style.display = graphTab.dataset.graphView === 'map' ? 'flex' : 'none';
    document.getElementById('graphChain').classList.toggle('active', graphTab.dataset.graphView === 'chain');
    return;
  }

  const actionButton = event.target.closest('[data-action]');
  if (!actionButton) {
    if (event.target === createDialog) closeDialog(createDialog);
    if (event.target === sourceDialog) closeDialog(sourceDialog);
    if (event.target === nodeEditDialog) closeDialog(nodeEditDialog);
    if (event.target === profileDialog) closeDialog(profileDialog);
    if (event.target === communityDialog) closeDialog(communityDialog);
    if (window.innerWidth <= 800 && !event.target.closest('.sidebar')) sidebar.classList.remove('mobile-open');
    return;
  }

  const action = actionButton.dataset.action;
  if (action === 'search') {
    setPage('library');
    window.setTimeout(() => document.getElementById('librarySearch').focus(), 30);
  } else if (action === 'new-idea') {
    openCreateDialog();
  } else if (action === 'close-dialog') {
    closeDialog(createDialog);
  } else if (action === 'close-source') {
    closeDialog(sourceDialog);
  } else if (action === 'close-node-edit') {
    closeDialog(nodeEditDialog);
  } else if (action === 'close-profile') {
    closeDialog(profileDialog);
  } else if (action === 'close-community') {
    closeDialog(communityDialog);
  } else if (action === 'mobile-menu') {
    sidebar.classList.toggle('mobile-open');
  } else if (action === 'toggle-map') {
    if (state.activePage !== 'workspace') setPage('workspace');
    setGraphOpen(!workbench.classList.contains('graph-open'));
  } else if (action === 'source') {
    await openSourceDialog();
  } else if (action === 'thinking') {
    const details = actionButton.nextElementSibling;
    details.hidden = !details.hidden;
    actionButton.textContent = details.hidden ? '展开依据' : '收起依据';
  } else if (action === 'attach') {
    showToast('此工作区暂不提供文件上传。');
  } else if (action === 'help') {
    showToast('点击右侧图谱按钮可展开或收起理解视图。');
  } else if (action === 'thread-menu') {
    showToast('工作区保存在本机数据库中。');
  } else if (action === 'toast') {
    showToast(actionButton.dataset.message || '');
  } else if (action === 'edit-profile') {
    openProfileDialog();
  } else if (action === 'share-idea') {
    openCommunityDialog();
  } else if (action === 'sort') {
    state.community.sort = state.community.sort === 'recent' ? 'favorites' : 'recent';
    document.getElementById('sortLabel').textContent = state.community.sort === 'recent' ? '最近更新' : '最多收藏';
    await loadCommunity();
  } else if (action === 'refresh-plan') {
    await loadPlan();
    showToast('方案预览已更新。');
  } else if (action === 'generate-plan') {
    await generateCurrentPlan();
  } else if (action === 'snapshot') {
    await createVersionSnapshot();
  } else if (action === 'zoom-in' || action === 'zoom-out') {
    updateGraphZoom(action === 'zoom-in' ? 10 : -10);
  } else if (action === 'export') {
    if (!state.workspace) return;
    try {
      const isPlanExport = state.activePage === 'deliverable';
      if (isPlanExport && !state.plan) await loadPlan();
      const content = isPlanExport && state.plan
        ? state.plan.markdown
        : JSON.stringify(await getWorkspace(state.workspace.id), null, 2);
      const blob = new Blob([content], {
        type: isPlanExport ? 'text/markdown;charset=utf-8' : 'application/json;charset=utf-8'
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const filename = (state.workspace.title || 'IdeaMind-创意')
        .replace(/[\\/:*?"<>|]/g, '_')
        .trim() || 'IdeaMind-创意';
      link.download = `${filename}.${isPlanExport ? 'md' : 'json'}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      showToast(error.message || '图谱数据导出失败。');
    }
  }
});

chatForm.addEventListener('submit', event => {
  event.preventDefault();
  const selectedChoices = state.selectedQuestionId
    ? [...state.selectedChoices]
    : [];
  const questionId = selectedChoices.length ? state.selectedQuestionId : null;
  void submitTurn({
    text: chatInput.value,
    selectedChoices,
    questionId
  });
});

chatInput.addEventListener('input', () => {
  chatInput.style.height = 'auto';
  chatInput.style.height = `${Math.min(chatInput.scrollHeight, 140)}px`;
});
chatInput.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});

createForm.addEventListener('submit', event => {
  void createNewWorkspace(event);
});
nodeEditForm.addEventListener('submit', event => {
  void submitNodeEdit(event);
});
document.getElementById('librarySearch').addEventListener('input', event => {
  state.libraryQuery = event.target.value;
  renderLibrary(state.workspaces, state.libraryFilter, state.libraryQuery);
});
document.getElementById('communitySearch').addEventListener('input', event => {
  state.community.query = event.target.value;
  void loadCommunity();
});
profileForm?.addEventListener('submit', event => void saveProfile(event));
communityForm?.addEventListener('submit', event => void publishIdea(event));
['toneSetting', 'styleSetting', 'defaultViewSetting', 'visibilitySetting', 'showSourceSetting', 'precheckSetting']
  .forEach(id => document.getElementById(id)?.addEventListener('change', () => void saveSettingsChange()));
document.getElementById('scrollLatest').addEventListener('click', () => {
  const thread = document.getElementById('threadScroll');
  thread.scrollTo({ top: thread.scrollHeight, behavior: 'smooth' });
});

document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'n') {
    event.preventDefault();
    openCreateDialog();
  }
  if (event.key === 'Escape') {
    closeDialog(createDialog);
    closeDialog(sourceDialog);
    closeDialog(nodeEditDialog);
    closeDialog(profileDialog);
    closeDialog(communityDialog);
    sidebar.classList.remove('mobile-open');
  }
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 800) sidebar.classList.remove('mobile-open');
  if (workbench.classList.contains('graph-open')) renderWorkspaceViews();
});

for (const element of document.querySelectorAll('[data-icon]')) {
  const path = iconPaths[element.dataset.icon];
  element.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`);
}

void bootstrap();
