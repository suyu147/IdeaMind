import { bands, statuses, emptyWorkspace, gaps } from './engine.mjs';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const shapes = {
  logo: '<path d="M6 17V7l6 5 6-5v10M6 7h.01M12 12h.01M18 7h.01"/><circle cx="6" cy="17" r="1"/><circle cx="18" cy="17" r="1"/>',
  chat: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 10h8"/>',
  map: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/>',
  chain: '<path d="M9.5 14.5l5-5m-6 7-1 1a3.5 3.5 0 1 1-5-5l4-4a3.5 3.5 0 0 1 5 0m1 7a3.5 3.5 0 0 0 5 0l4-4a3.5 3.5 0 1 0-5-5l-1 1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m10 3-1 3-3 1-3 3 2 2-1 3 3 3 3-1 2 2 3-1 1-3 3-1 1-3-2-2V6l-3-2-3 1-2-2Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  sparkle: '<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  'arrow-up': '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  expand: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  person: '<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
  device: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
  grip: '<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" stroke-width="3"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  unlock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7-2m-3 9v3"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>'
};

function icon(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + shapes[name] + '</svg>';
}
for (const item of all('[data-icon]')) item.innerHTML = icon(item.dataset.icon);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const statusPill = status => '<span class="status ' + status + '">' + statuses[status] + '</span>';
const backendStorageKey = 'ideamind.backend.workspace';
const byId = id => state.nodes.find(node => node.id === id);
const chainOf = id => state.chain.find(item => item.id === id);
let state = emptyWorkspace();
let workspaceId;
let backendReady = false;
let selectedChoices = new Set();
try { workspaceId = localStorage.getItem(backendStorageKey); } catch {}
let selected = null;
let currentView = 'map';
let busy = false;
let online = false;
let sortables = [];
let toastTimer;
let mapBounds = { width: 0, height: 0 };
let camera = { scale: 1, x: 0, y: 0 };
let hasCamera = false;

function stateFromRemote(view) {
  const next = {
    ...view,
    ignored: [],
    workspaceId: view.id,
    pendingConfirmation: view.pendingProposal ? {
      type: view.pendingProposal.type,
      title: view.pendingProposal.title,
      detail: view.pendingProposal.detail,
      scenario: view.pendingProposal.scenario
    } : null
  };
  next.messages = (view.messages || []).map(message => ({
    id: message.id,
    role: message.role,
    text: message.text,
    choices: message.choices || [],
    multi: message.multi === true
  }));
  next.nodes = (view.nodes || []).map(node => ({
    ...node,
    source: node.source || node.sourceMessageId
  }));
  next.edges = (view.edges || []).map(edge => ({
    ...edge,
    from: edge.from || edge.fromNodeId,
    to: edge.to || edge.toNodeId
  }));
  next.chain = (view.chain || []).map(item => ({
    ...item,
    id: item.nodeId || item.id,
    edited: item.userEdited ?? item.edited ?? false,
    note: item.userNote ?? item.note ?? ''
  }));
  next.automationReady = view.automationReady === true;
  next.focus = view.focus || null;
  return next;
}

async function apiRequest(path, options = {}) {
  const url = path.startsWith('/api') ? path : '/api/workspaces/' + workspaceId + path;
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || '请求失败'), { status: response.status });
  return data;
}

function adoptWorkspace(view) {
  workspaceId = view.id;
  state = stateFromRemote(view);
  try { localStorage.setItem(backendStorageKey, workspaceId); } catch {}
}

async function bootstrapRemote() {
  backendReady = false;
  try {
    if (workspaceId) {
      try {
        adoptWorkspace(await apiRequest('/api/workspaces/' + encodeURIComponent(workspaceId)));
      } catch (error) {
        if (error.status !== 404) throw error;
        workspaceId = null;
      }
    }
    if (!workspaceId) adoptWorkspace(await apiRequest('/api/workspaces', { method: 'POST' }));
    backendReady = true;
  } catch {
    toast('无法读取工作区，请检查服务后刷新。');
  }
  render(true);
}

async function updateWorkspace(path, method, data, scroll = false) {
  if (busy || !backendReady) return false;
  busy = true;
  render();
  try {
    adoptWorkspace(await apiRequest(path, { method, body: JSON.stringify(data) }));
    if (scroll) selectedChoices.clear();
    return true;
  } catch (error) {
    toast(error.message);
    return false;
  } finally {
    busy = false;
    render(scroll);
  }
}

function toast(message) {
  const status = $('#toast');
  status.textContent = message;
  status.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { status.hidden = true; }, 4000);
}

function renderMessages(scrollEnd = false) {
  const messages = $('#messages');
  messages.innerHTML = state.messages.map(message => {
    const active = message === state.messages.at(-1) && !busy;
    const choices = active && message.choices?.length ?
      '<div class="message-choices' + (message.multi ? ' multi' : '') + '" data-choice-set="' + escapeHTML(message.id) + '">' +
      message.choices.map(choice => '<button type="button" class="choice' + (selectedChoices.has(choice.id) ? ' selected' : '') +
        '" data-choice="' + escapeHTML(choice.id) + '"' + (message.multi ? ' aria-pressed="' + selectedChoices.has(choice.id) + '"' : '') +
        '><strong>' + escapeHTML(choice.label) + '</strong>' +
        (choice.detail ? '<small>' + escapeHTML(choice.detail) + '</small>' : '') + '</button>').join('') +
      (message.multi ? '<button type="button" class="choice-submit" data-choice-submit>使用选中的选项继续</button>' : '') +
      '</div>' : '';
    return '<article id="turn-' + escapeHTML(message.id) + '" class="message ' + message.role + '">' +
      '<span class="avatar">' + icon(message.role === 'user' ? 'person' : 'sparkle') + '</span>' +
      '<div class="message-content"><div class="bubble">' + escapeHTML(message.text) + '</div>' + choices + '</div></article>';
  }).join('') +
    (busy ? '<article class="message assistant"><span class="avatar">' + icon('sparkle') +
      '</span><div class="bubble">正在整理这一轮的内容…</div></article>' : '');
  if (scrollEnd) messages.scrollTop = messages.scrollHeight;
}

function positionNodes(nodes) {
  const root = nodes.find(node => node.type === '项目');
  const children = nodes.filter(node => !root || node.id !== root.id).sort((a, b) => {
    const index = node => {
      const i = state.chain.findIndex(item => item.id === node.id);
      return i < 0 ? state.chain.length : i;
    };
    return index(a) - index(b);
  });
  const leftCount = Math.ceil(children.length / 2);
  const rightCount = children.length - leftCount;
  const height = Math.max(300, Math.max(leftCount, rightCount) * 101 + 26);
  const positions = new Map();
  if (root) positions.set(root.id, { x: 252, y: height / 2 - 36, width: 202, root: true });
  for (const [column, entries] of [children.slice(0, leftCount), children.slice(leftCount)].entries()) {
    entries.forEach((node, i) => {
      positions.set(node.id, { x: column ? 513 : 28, y: height / 2 + (i - (entries.length - 1) / 2) * 101 - 34, width: 164 });
    });
  }
  return { positions, height };
}

function applyCamera() {
  $('#map-stage').style.transform = 'translate(' + camera.x + 'px,' + camera.y + 'px) scale(' + camera.scale + ')';
  $('#zoom-level').textContent = Math.round(camera.scale * 100) + '%';
}

function fitMap() {
  const { clientWidth: width, clientHeight: height } = $('#map-viewport');
  if (!width || !height || !mapBounds.width) return;
  const scale = Math.max(.18, Math.min(1.15, (width - 24) / mapBounds.width, (height - 94) / mapBounds.height));
  camera = { scale, x: (width - mapBounds.width * scale) / 2, y: (height - mapBounds.height * scale) / 2 };
  hasCamera = true;
  applyCamera();
}

function zoomTo(scale) {
  const { clientWidth: width, clientHeight: height } = $('#map-viewport');
  const ratio = Math.min(2, Math.max(.18, scale)) / camera.scale;
  camera = {
    scale: camera.scale * ratio,
    x: width / 2 - (width / 2 - camera.x) * ratio,
    y: height / 2 - (height / 2 - camera.y) * ratio
  };
  applyCamera();
}

function renderMap() {
  const nodes = state.nodes.filter(node => node.active);
  const stage = $('#map-stage');
  $('#legend').innerHTML = Object.keys(statuses).map(statusPill).join('');
  $('#map-tools').hidden = !nodes.length;
  if (!nodes.length) {
    stage.innerHTML = '';
    let empty = $('#map-viewport .empty');
    if (!empty) {
      empty = document.createElement('div');
      empty.className = 'empty';
      empty.innerHTML = '<i>' + icon('map') + '</i><strong>从第一个想法开始</strong><span>发送一条消息，理解图谱会随对话更新。</span>';
      $('#map-viewport').append(empty);
    }
    mapBounds = { width: 0, height: 0 };
    renderDetail();
    return;
  }
  $('#map-viewport .empty')?.remove();
  const { positions, height } = positionNodes(nodes);
  const width = 705;
  const resize = mapBounds.height !== height || mapBounds.width !== width;
  mapBounds = { width, height };
  stage.style.width = width + 'px';
  stage.style.height = height + 'px';
  const paths = state.edges.map(edge => {
    const a = positions.get(edge.from);
    const b = positions.get(edge.to);
    if (!a || !b) return '';
    const right = a.x <= b.x;
    const [x1, y1, x2, y2] = [right ? a.x + a.width : a.x, a.y + 34, right ? b.x : b.x + b.width, b.y + 34];
    const mid = (x1 + x2) / 2;
    const color = edge.relation === '矛盾' ? '#d3808d' : '#aca3df';
    const dashed = byId(edge.to).status !== 'confirmed' ? ' stroke-dasharray="4 4"' : '';
    return '<path d="M' + x1 + ' ' + y1 + ' C' + mid + ' ' + y1 + ' ' + mid + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" fill="none" stroke="' + color + '" stroke-width="1.8"' + dashed + '><title>' + edge.relation + '</title></path>';
  }).join('');
  stage.innerHTML = '<svg class="edges" aria-hidden="true">' + paths + '</svg>' + nodes.map(node => {
    const pos = positions.get(node.id);
    return '<button class="map-node ' + (pos.root ? 'root' : node.status) + '" style="left:' + pos.x +
      'px;top:' + pos.y + 'px" data-select="' + node.id + '" aria-pressed="' + (selected === node.id) +
      '"><span class="node-meta">' + (pos.root ? icon('sparkle') + '<span>核心创意</span>' :
        '<small>' + node.type + '</small>' + statusPill(node.status)) + '</span><strong>' + escapeHTML(node.title) + '</strong></button>';
  }).join('');
  if (resize || !hasCamera) fitMap();
  renderDetail();
}

function renderDetail() {
  const node = byId(selected);
  const detail = $('#map-detail');
  detail.hidden = !node?.active;
  if (detail.hidden) return;
  const record = chainOf(node.id);
  detail.innerHTML = '<div class="detail-top"><h3>' + escapeHTML(node.title) +
    '</h3><button class="icon-btn" data-action="close-detail" aria-label="关闭详情">' + icon('close') + '</button></div>' +
    statusPill(node.status) + '<p class="detail-copy">' + escapeHTML(node.detail) + '</p>' +
    (record ? '<p class="detail-copy">' + escapeHTML(record.band + ' · ' + record.reason) + '</p>' : '') +
    '<div class="detail-actions"><button class="text-btn" data-edit="' + node.id + '">编辑节点</button>' +
    (state.messages.some(message => message.id === node.source) ?
      '<button class="text-btn" data-source="' + escapeHTML(node.source) + '">查看对话来源</button>' : '') + '</div>';
}

function actionIcon(label, name, action, id, disabled = false) {
  return '<button type="button" class="icon-btn" data-action="' + action + '" data-id="' + id + '" title="' +
    label + '" aria-label="' + label + '"' + (disabled ? ' disabled' : '') + '>' + icon(name) + '</button>';
}

function renderChain() {
  for (const sortable of sortables) sortable.destroy();
  sortables = [];
  const container = $('#chain-view');
  const scroll = container.scrollLeft;
  if (!state.chain.length && !state.nodes.some(node => !node.active)) {
    container.innerHTML = '<div class="empty"><i>' + icon('chain') + '</i><strong>逻辑链路等待补充</strong><span>聊到目标、能力或实现时，对应节点会进入链路。</span></div>';
    return;
  }
  const breaks = gaps(state);
  container.innerHTML = '<p class="chain-intro">拖动节点调整顺序，点击名称编辑内容。锁定的节点保留在当前位置。</p>' +
    '<div class="band-grid">' + bands.map(band => {
      const entries = state.chain.filter(item => item.band === band);
      return '<section class="band"><h3>' + band + '<span>' + entries.length + '</span></h3>' +
        '<div class="band-list" data-band="' + band + '">' + entries.map((item, index) => {
          const node = byId(item.id);
          return '<article class="chain-card' + (item.locked ? ' locked' : '') + '" data-node="' + node.id + '">' +
            '<div class="chain-card-top"><span class="handle" title="拖拽重排">' + icon('grip') +
            '</span><button class="card-name" data-edit="' + node.id + '">' + escapeHTML(node.title) + '</button></div>' +
            statusPill(node.status) + '<div class="chain-controls">' +
            actionIcon('上移', 'up', 'up', node.id, item.locked || index === 0) +
            actionIcon('下移', 'down', 'down', node.id, item.locked || index === entries.length - 1) +
            actionIcon(item.locked ? '解除锁定' : '锁定节点', item.locked ? 'lock' : 'unlock', 'lock', node.id) +
            actionIcon('移至未采用区', 'close', 'archive', node.id, item.locked) + '</div></article>';
        }).join('') + '</div>' + breaks.filter(item => item.band === band).map(item =>
          '<div class="gap' + (item.ignored ? ' ignored' : '') + '">' + escapeHTML(item.text) +
          ' <button class="text-btn" data-ignore="' + item.id + '">' + (item.ignored ? '恢复提醒' : '暂时忽略') +
        '</button></div>').join('') + '</section>';
    }).join('') + '</div>' +
    (state.nodes.some(node => !node.active) ? '<div class="archive">未采用区 ' + state.nodes.filter(node => !node.active).map(node =>
      '<button class="text-btn" title="放回链路" data-restore="' + node.id + '">＋ ' + escapeHTML(node.title) + '</button>').join('') + '</div>' : '');
  container.scrollLeft = scroll;
  if (globalThis.Sortable && currentView === 'chain') {
    for (const list of all('.band-list')) {
      sortables.push(globalThis.Sortable.create(list, {
        group: 'chain', handle: '.handle', draggable: '.chain-card:not(.locked)', animation: 130, disabled: busy,
        onEnd(event) {
          if (event.from === event.to && event.oldIndex === event.newIndex) return;
          const nodeId = event.item.dataset.node;
          const anchor = event.item.nextElementSibling?.dataset.node;
          updateWorkspace('/chain/' + nodeId, 'PUT', {
            anchorNodeId: anchor, position: 'before', band: event.to.dataset.band
          });
        }
      }));
    }
  }
}

function render(scroll = false) {
  $('#title').textContent = state.title;
  $('#generate').disabled = busy || !backendReady || !state.nodes.length || Boolean(state.pendingProposal);
  $('#generate').lastChild.textContent = state.automationReady ? '生成完整方案' : '确认画像';
  $('#send').disabled = busy || !backendReady;
  $('#new-project').disabled = busy;
  $('#mode').innerHTML = '<span></span> ' + (online ? '模型已配置' : '规则访谈');
  renderMessages(scroll);
  renderMap();
  renderChain();
  const active = state.nodes.filter(node => node.active);
  $('#view-footer').innerHTML = '<div class="footer-meta"><span>' + active.length + ' 个节点</span><span>' +
    active.filter(node => node.status === 'confirmed').length + ' 项已确认</span></div><span>' +
    (currentView === 'map' ? '点击节点查看理解与来源' : state.chain.length + ' 个节点已纳入链路') + '</span>';
}

function showView(view) {
  currentView = view;
  for (const tab of all('.tab')) tab.setAttribute('aria-selected', String(tab.dataset.view === view));
  $('#map-view').hidden = view !== 'map';
  $('#chain-view').hidden = view !== 'chain';
  render();
  if (view === 'map') fitMap();
}

async function send(text, choices = [...selectedChoices]) {
  text = text.trim();
  if (!text && !choices.length) return;
  if (!choices.length && /^(请)?(生成|输出)(完整)?方案[。！]?$/u.test(text)) {
    showPlan();
    return;
  }
  const saved = await updateWorkspace('/turns', 'POST', {
    text, selectedChoices: choices, questionId: state.messages.at(-1)?.id
  }, true);
  if (saved) $('#message').value = '';
  $('#message').focus();
}

const dialog = $('#dialog');
function openDialog(title, body, actions) {
  if (dialog.open) dialog.close();
  dialog.innerHTML = '<div class="detail-top"><h2 id="dialog-title">' + title +
    '</h2><button class="icon-btn" data-close aria-label="关闭">' + icon('close') + '</button></div>' +
    '<div class="dialog-body">' + body + '</div><div class="dialog-actions">' + actions + '</div>';
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.showModal();
}

function editNode(node) {
  const item = chainOf(node.id);
  openDialog('编辑节点',
    '<form class="dialog-body" id="node-form"><label>名称<input name="title" required maxlength="40" value="' +
    escapeHTML(node.title) + '"></label><label>内容<textarea name="detail" maxlength="500" rows="3">' +
    escapeHTML(node.detail) + '</textarea></label><label>理解状态<select name="status">' +
    Object.entries(statuses).map(([key, label]) => '<option value="' + key + '"' +
      (node.status === key ? ' selected' : '') + '>' + label + '</option>').join('') + '</select></label>' +
    (item ? '<label>所属阶段<select name="band"' + (item.locked ? ' disabled' : '') + '>' +
      bands.map(band => '<option' + (band === item.band ? ' selected' : '') + '>' + band + '</option>').join('') +
      '</select></label><label>方案备注<textarea name="note" maxlength="400" rows="2">' + escapeHTML(item.note) + '</textarea></label>' : '') + '</form>' +
    (state.messages.some(turn => turn.id === node.source) ?
      '<button class="text-btn" data-source="' + escapeHTML(node.source) + '">查看来源对话</button>' : ''),
    '<button class="quiet" data-close>取消</button><button class="primary" form="node-form">保存修改</button>');
  $('#node-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title')).trim();
    if (!title) {
      event.currentTarget.elements.title.focus();
      return;
    }
    if (await updateWorkspace('/nodes/' + node.id, 'PATCH', {
      title,
      detail: String(form.get('detail')).trim(),
      status: form.get('status'),
      band: form.get('band'),
      userNote: form.get('note')
    })) {
      dialog.close();
      toast('节点已更新');
    }
  });
}

function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name.replace(/[<>:"/\\|?*]/g, '_');
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function showPlan() {
  if (busy || !backendReady || !state.nodes.length || state.pendingProposal) return;
  if (!state.automationReady) {
    openDialog('确认当前画像',
      '<p>请核对右侧图谱。确认后，方案将使用当前版本。</p><ul>' +
      state.nodes.filter(node => node.active).map(node => '<li>' + escapeHTML(node.title) + ' · ' +
        escapeHTML(statuses[node.status]) + '</li>').join('') + '</ul>',
      '<button class="quiet" data-close>继续编辑</button><button class="primary" id="confirm-portrait">这表达的就是我的想法</button>');
    $('#confirm-portrait').onclick = async () => {
      if (await updateWorkspace('/confirm-image', 'POST', { decision: '这表达的就是我的想法' }, true)) {
        dialog.close();
        showPlan();
      }
    };
    return;
  }
  let plan;
  busy = true;
  render();
  try {
    plan = await apiRequest('/plan');
  } catch (error) {
    toast(error.message);
    return;
  } finally {
    busy = false;
    render();
  }
  const brief = plan.sections.map(section => '<section class="plan-section"><h3>' + section.band + '</h3><ul>' +
    section.nodes.map(node => '<li><strong>' + escapeHTML(node.title) + '</strong> · ' + node.status +
      '<br>' + escapeHTML(node.detail || '待补充') + (node.note ? '<br>备注：' + escapeHTML(node.note) : '') + '</li>').join('') + '</ul></section>').join('');
  const path = plan.sections.flatMap(section => section.nodes.map(node => '<span>' +
    escapeHTML(node.title) + ' · ' + node.status + '</span>')).join('<b aria-hidden="true">→</b>');
  openDialog('完整方案预览', '<strong>' + escapeHTML(plan.title) + ' · 版本 ' + escapeHTML(plan.version) + '</strong>' +
    (plan.overview ? '<p>' + escapeHTML(plan.overview) + '</p>' : '') +
    (brief || '<p>当前只有核心创意。继续补充目标或能力，即可细化方案。</p>') +
    (path ? '<section class="plan-section"><h3>总链路图</h3><div class="plan-path">' + path + '</div></section>' : '') +
    '<section class="plan-section"><h3>未决清单</h3>' +
    (plan.remaining.length ? '<ul>' + plan.remaining.map(item => '<li>' + escapeHTML(item) + '</li>').join('') + '</ul>' : '<p>暂无</p>') + '</section>',
    '<button class="quiet" data-close>继续编辑</button><button class="primary" id="save-plan">' + icon('download') + '导出 Markdown</button>');
  $('#save-plan').onclick = () => download(plan.title + '.md', plan.markdown, 'text/markdown;charset=utf-8');
}

function replaceWorkspace() {
  openDialog('新建创意',
    '<p>新建后会打开一个空白工作区，当前创意仍保存在数据库中。</p>',
    '<button class="quiet" data-close>取消</button><button class="primary" id="replace-workspace">新建创意</button>');
  $('#replace-workspace').onclick = async () => {
    if (busy) return;
    busy = true;
    try {
      adoptWorkspace(await apiRequest('/api/workspaces', { method: 'POST' }));
      backendReady = true;
      selectedChoices.clear();
      selected = null;
      hasCamera = false;
      dialog.close();
      showView('map');
      $('#message').value = '';
      $('#message').focus();
    } catch (error) {
      toast(error.message);
    } finally {
      busy = false;
      render(true);
    }
  };
}

function showSettings() {
  openDialog('模型设置',
    '<p>当前对话使用<strong>' + (online ? '已配置的 OpenAI 兼容模型' : '本地规则') +
    '</strong>。离线模式会保留你的原话并支持图谱编辑，开放式念头探索需要配置真实模型。</p>' +
    '<p>如需接入真实模型，请参考 README 设置 <code>IDEAMIND_LLM_URL</code>、<code>IDEAMIND_LLM_MODEL</code> 与 <code>IDEAMIND_LLM_KEY</code> 后重启服务。</p>',
    '<button class="primary" data-close>完成</button>');
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { view, select, edit, source, action, id, restore, choice } = button.dataset;
  if (choice) {
    const set = button.closest('.message-choices');
    if (busy || set?.dataset.choiceSet !== state.messages.at(-1)?.id) return;
    if (choice === 'adjust' || choice === 'edit') {
      $('#message').focus();
    } else if (set.classList.contains('multi')) {
      if (selectedChoices.has(choice)) selectedChoices.delete(choice);
      else selectedChoices.add(choice);
      button.classList.toggle('selected', selectedChoices.has(choice));
      button.setAttribute('aria-pressed', String(selectedChoices.has(choice)));
    } else {
      send('', [choice]);
    }
    return;
  }
  if (button.hasAttribute('data-choice-submit')) {
    send($('#message').value);
    return;
  }
  if (button.hasAttribute('data-close')) dialog.close();
  if (view) showView(view);
  if (select) {
    selected = select;
    for (const item of all('.map-node')) item.setAttribute('aria-pressed', String(item.dataset.select === selected));
    renderDetail();
  }
  if (action === 'close-detail') {
    selected = null;
    for (const item of all('.map-node[aria-pressed="true"]')) item.setAttribute('aria-pressed', 'false');
    renderDetail();
  }
  if (edit) editNode(byId(edit));
  if (source) {
    dialog.close();
    for (const entry of all('.message.highlight')) entry.classList.remove('highlight');
    const turn = document.getElementById('turn-' + source);
    turn?.classList.add('highlight');
    turn?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  if (restore) {
    updateWorkspace('/nodes/' + restore, 'PATCH', { active: true });
  }
  if (id && action) {
    const item = chainOf(id);
    if (!item) return;
    if (action === 'lock') {
      updateWorkspace('/chain/' + id, 'PUT', { locked: !item.locked });
    } else if (action === 'archive' && !item.locked) {
      updateWorkspace('/nodes/' + id, 'PATCH', { active: false });
    } else if (action === 'up' || action === 'down') {
      const adjacent = state.chain.filter(record => record.band === item.band);
      const index = adjacent.indexOf(item) + (action === 'up' ? -1 : 1);
      if (adjacent[index]) updateWorkspace('/chain/' + id, 'PUT', {
        anchorNodeId: adjacent[index].id, position: action === 'up' ? 'before' : 'after', band: item.band
      });
    }
  }
});

$('#chat-form').addEventListener('submit', event => { event.preventDefault(); send($('#message').value); });
$('#message').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    $('#chat-form').requestSubmit();
  }
});
$('#generate').onclick = showPlan;
$('#settings').onclick = showSettings;
$('#mode').onclick = showSettings;
$('#new-project').onclick = replaceWorkspace;
$('#export').onclick = () => download(state.title + '.json', JSON.stringify(state, null, 2), 'application/json;charset=utf-8');
$('#zoom-out').onclick = () => zoomTo(camera.scale / 1.2);
$('#zoom-in').onclick = () => zoomTo(camera.scale * 1.2);
$('#fit-map').onclick = fitMap;
const viewport = $('#map-viewport');
let drag = null;
viewport.addEventListener('pointerdown', event => {
  if (event.button !== 0 || event.target.closest('button') || !mapBounds.width) return;
  drag = { x: event.clientX - camera.x, y: event.clientY - camera.y };
  viewport.setPointerCapture(event.pointerId);
  viewport.classList.add('panning');
});
viewport.addEventListener('pointermove', event => {
  if (!drag) return;
  camera.x = event.clientX - drag.x;
  camera.y = event.clientY - drag.y;
  applyCamera();
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  viewport.addEventListener(event, () => {
    drag = null;
    viewport.classList.remove('panning');
  });
}
new ResizeObserver(() => { if (currentView === 'map') fitMap(); }).observe(viewport);

render();
apiRequest('/api/config').then(config => {
  online = config.online === true;
  render();
}).catch(() => {});
bootstrapRemote();

