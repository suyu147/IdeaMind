async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error || `请求失败（${response.status}）`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function jsonBody(value) {
  return JSON.stringify(value);
}

export function getConfig() {
  return request('/api/config');
}

export function getWorkspaces() {
  return request('/api/workspaces');
}

export function getWorkspace(workspaceId) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}`);
}

export function createWorkspace({ title, firstThought } = {}) {
  return request('/api/workspaces', {
    method: 'POST',
    body: jsonBody({ title, firstThought })
  });
}

export function renameWorkspace(workspaceId, title) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}`, {
    method: 'PATCH',
    body: jsonBody({ title })
  });
}

export function sendTurn(workspaceId, { text = '', selectedChoices = [], questionId = null }) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/turns`, {
    method: 'POST',
    body: jsonBody({ text, selectedChoices, questionId })
  });
}

export function confirmImage(workspaceId) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/confirm-image`, {
    method: 'POST',
    body: jsonBody({
      decision: '这表达的就是我的想法',
      text: '这表达的就是我的想法'
    })
  });
}

export function getSources(workspaceId) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/sources`);
}

export function getVersions(workspaceId) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/versions`);
}

export function createVersion(workspaceId) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/versions`, {
    method: 'POST',
    body: jsonBody({})
  });
}

export function getPlan(workspaceId) {
  return request(`/api/workspaces/${encodeURIComponent(workspaceId)}/plan`);
}

export function getCommunityIdeas({ topic = '', query = '', sort = 'recent' } = {}) {
  const params = new URLSearchParams();
  if (topic && topic !== '全部') params.set('topic', topic);
  if (query) params.set('query', query);
  if (sort) params.set('sort', sort);
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return request(`/api/community/ideas${suffix}`);
}

export function publishCommunityIdea(payload) {
  return request('/api/community/ideas', {
    method: 'POST',
    body: jsonBody(payload)
  });
}

export function toggleFavorite(ideaId) {
  return request(`/api/community/ideas/${encodeURIComponent(ideaId)}/favorite`, {
    method: 'POST',
    body: jsonBody({})
  });
}

export function forkCommunityIdea(ideaId) {
  return request(`/api/community/ideas/${encodeURIComponent(ideaId)}/fork`, {
    method: 'POST',
    body: jsonBody({})
  });
}

export function getProfile() {
  return request('/api/profile');
}

export function updateProfile(payload) {
  return request('/api/profile', {
    method: 'PATCH',
    body: jsonBody(payload)
  });
}

export function getSettings() {
  return request('/api/settings');
}

export function updateSettings(payload) {
  return request('/api/settings', {
    method: 'PATCH',
    body: jsonBody(payload)
  });
}

export function editNode(workspaceId, nodeId, changes) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/nodes/${encodeURIComponent(nodeId)}`,
    {
      method: 'PATCH',
      body: jsonBody(changes)
    }
  );
}

export function moveChain(workspaceId, nodeId, position) {
  return request(
    `/api/workspaces/${encodeURIComponent(workspaceId)}/chain/${encodeURIComponent(nodeId)}`,
    {
      method: 'PUT',
      body: jsonBody(position)
    }
  );
}
