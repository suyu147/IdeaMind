export const bands = ['基础', '能力', '决策', '实现', '验证与交付'];
export const statuses = {
  confirmed: '已确认',
  guess: 'AI 猜测',
  pending: '待确认',
  conflict: '有冲突'
};

export function emptyWorkspace() {
  return { title: '未命名创意', messages: [], nodes: [], edges: [], chain: [] };
}

export function gaps(state) {
  const active = state.nodes.filter(node => node.active);
  if (!active.length) return [];
  const has = (type, status) => active.some(node => node.type === type && (!status || node.status === status));
  return [
    !has('核心目标', 'confirmed') && { band: '基础', text: '确认最先要解决的问题。' },
    !has('用户场景', 'confirmed') && { band: '基础', text: '明确最先服务的用户和场景。' },
    active.some(node => node.status === 'conflict') && { band: '决策', text: '还有冲突需要判断。' },
    !has('信息来源', 'confirmed') && { band: '实现', text: '明确需要的信息从哪里来。' },
    !has('验证标准', 'confirmed') && { band: '验证与交付', text: '确定可以观察的成功信号。' }
  ].filter(Boolean);
}
