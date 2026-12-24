export const bands = ['基础', '能力', '决策', '实现', '验证与交付'];
export const statuses = {
  confirmed: '已确认',
  guess: 'AI 猜测',
  pending: '待确认',
  conflict: '有冲突'
};

const typeMeta = {
  '核心目标': ['基础', 0],
  '用户场景': ['基础', 1],
  '期望结果': ['能力', 0],
  '能力': ['能力', 1],
  '关键取舍': ['决策', 0],
  '信息来源': ['实现', 0],
  '实现路径': ['实现', 1],
  '约束': ['实现', 2],
  '风险': ['实现', 3],
  '验证标准': ['验证与交付', 0],
  '交付物': ['验证与交付', 1],
  '冲突': ['决策', 1]
};

const id = () => globalThis.crypto.randomUUID();
const trim = (value, max = 500) => String(value ?? '').trim().slice(0, max);
const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const confirmPattern = /^(是的?[，, ]?这表达的就是我的想法|是的?[。！!]?|对|没错|正确|确认|可以|同意|就是|这表达的就是我的想法|这就是我的想法)[。！!]?$/u;
const rejectPattern = /^(不对|不是|不完全是|有点不对|不准确|取消|推翻|换一个|都不选)/u;
const uncertainPattern = /还没决定|还未决定|还没想好|待确认|不确定|不知道|未定|说不清|没想好/u;

function metaFor(type, text = '') {
  if (typeMeta[type]) return { band: typeMeta[type][0], layer: typeMeta[type][1] };
  if (/目标|问题|原因|动机|痛点/.test(type + text)) return { band: '基础', layer: 0 };
  if (/用户|场景|结果|功能|能力/.test(type + text)) return { band: '能力', layer: 1 };
  if (/取舍|优先|选择|策略/.test(type + text)) return { band: '决策', layer: 0 };
  if (/来源|数据|实现|技术|约束|风险/.test(type + text)) return { band: '实现', layer: 1 };
  if (/验证|标准|交付|产出/.test(type + text)) return { band: '验证与交付', layer: 0 };
  return { band: '能力', layer: 1 };
}
function normalize(value) {
  return trim(value, 180).toLowerCase().replace(/[“”「」《》\s，。！？、,.!?；;:：()（）]/g, '');
}

function similar(a, b) {
  const left = normalize(a);
  const right = normalize(b);
  if (!left || !right) return false;
  if (left === right || left.includes(right) || right.includes(left)) return true;
  const words = [...new Set(left.match(/[\u4e00-\u9fff]{2,}|[a-z]{3,}/g) || [])];
  return words.filter(word => right.includes(word)).length >= 2;
}

function projectTitle(text) {
  const source = trim(text).replace(/^(?:我)?(?:想|打算|希望|准备|计划)(?:做|开发|构建|实现)(?:一个|一款|个)?/u, '');
  const phrase = source.split(/[，。！？\n]/u)[0].trim();
  return trim(phrase || '新创意', 34);
}

function contextText(state) {
  return state.messages.filter(message => message.role === 'user').map(message => message.text).join('；');
}

function choice(idValue, label, detail = '') {
  return { id: idValue, label, detail };
}

function directionChoices(state) {
  const text = contextText(state);
  if (/会议|纪要|开会|会后/u.test(text)) {
    return [
      choice('action', '让会后任务和负责人更清楚', '散会后每个人都知道自己接下来要做什么。'),
      choice('time', '减少整理纪要的时间', '把记录、归纳和分发的工作压缩到更短。'),
      choice('recall', '快速回顾讨论结论', '之后能找到决定、依据和未解决的问题。')
    ];
  }
  if (/旅行|行程|旅游|自由行/u.test(text)) {
    return [
      choice('plan', '更快生成可以调整的行程', '用户先拿到一份能继续修改的每日计划。'),
      choice('research', '减少查攻略和排路线的时间', '把分散的信息整理成一条可执行路线。'),
      choice('budget', '控制预算和移动耗时', '在花费、距离和体验之间做更合适的取舍。')
    ];
  }
  return [
    choice('time', '减少处理这件事的时间', '把重复查找、整理或沟通的工作变短。'),
    choice('clarity', '让关键判断更清楚', '帮助用户看懂选择、依据和下一步。'),
    choice('followup', '避免遗漏后续行动', '让重要承诺、任务或风险有人跟进。')
  ];
}

function questionFor(key, state) {
  if (key === 'direction') {
    return {
      key,
      multi: true,
      text: '如果只能先解决一个结果，哪一个更接近你真正想做的事？你可以多选、组合，也可以完全不选，直接描述。',
      example: '例如，会议助手可以更在意「让负责人和截止时间清楚」，也可以更在意「省下整理纪要的时间」。',
      choices: directionChoices(state)
    };
  }
  if (key === 'scenario') {
    return {
      key,
      multi: false,
      text: '我把这个方向换成一个具体场景来核对。下面这句话表达的是你的意思吗？',
      example: '你可以确认、改写，或者补充自己的场景。',
      choices: [choice('confirm', '是的，这表达的就是我的想法'), choice('adjust', '不完全是，我来补充')]
    };
  }
  if (key === 'audience') {
    return {
      key,
      multi: true,
      text: '这个方向最先是为谁解决的？',
      example: '例如，会议助手可以先服务每天开项目会的项目经理，也可以先服务需要整理访谈的研究员。',
      choices: [
        choice('self', '先解决我自己的问题'),
        choice('team', '给一个固定团队使用'),
        choice('public', '给一类公开用户使用')
      ]
    };
  }
  if (key === 'tradeoff') {
    return {
      key,
      multi: true,
      text: '当几个目标发生取舍时，你希望它优先保护什么？这是会影响产品方向的选择，我会先用具体场景和你确认。',
      example: '例如，会议助手可以优先保证「任务不能漏掉」，也可以优先保证「纪要生成得足够快」。',
      choices: [
        choice('accuracy', '优先保证内容准确'),
        choice('speed', '优先保证响应速度'),
        choice('control', '优先让用户可以修改和掌控')
      ]
    };
  }
  if (key === 'conflict') {
    return {
      key,
      multi: false,
      text: '这两种说法发生了冲突，你希望画像采用哪一种？',
      example: '可以按你的实际经验，也可以按参考资料，或者保留为两个不同条件下的结论。',
      choices: [
        choice('user', '按我的实际说法'),
        choice('reference', '按参考资料'),
        choice('both', '保留两种情况，之后再区分')
      ]
    };
  }
  if (key === 'source') {
    return {
      key,
      multi: true,
      text: '为了完成这个结果，AI 应该从哪里获取必要信息？',
      example: '可以来自用户主动填写、已有文档、系统日志、公开资料或第三方 API。暂时没决定也可以直接说。',
      choices: [
        choice('user', '先让用户主动提供'),
        choice('existing', '读取已有文档或历史记录'),
        choice('public', '使用公开资料或第三方接口')
      ]
    };
  }
  if (key === 'validation') {
    return {
      key,
      multi: true,
      text: '你准备通过什么现象判断这个结果真的有用？',
      example: '例如，用户少花 20 分钟整理，或者会后任务的遗漏明显减少。没有现成指标时，可以先写一个可观察的信号。',
      choices: [
        choice('time', '比较完成同一件事所需的时间'),
        choice('quality', '检查结果质量或遗漏数量'),
        choice('adoption', '观察用户是否持续使用')
      ]
    }
  }
  return {
    key: 'final',
    multi: false,
    text: '现在这张画像表达的就是你的想法吗？',
    example: '确认后，我才会开始生成方案或执行后续自动化。你也可以指出需要改动的地方。',
    choices: [choice('confirm', '是的，这表达的就是我的想法'), choice('adjust', '还需要调整')]
  };
}

function nextQuestionKey(state) {
  if (state.pendingConfirmation) return 'scenario';
  if (state.mergeSuggestion) return 'merge';
  if (state.conflictPending) return 'conflict';
  const active = state.nodes.filter(node => node.active);
  const has = types => active.some(node => types.includes(node.type) && node.status === 'confirmed');
  if (!active.some(node => node.type === '项目')) return null;
  if (!has(['核心目标', '期望结果'])) return 'direction';
  if (!has(['用户场景'])) return 'audience';
  if (!has(['关键取舍'])) return 'tradeoff';
  if (!active.some(node => node.type === '信息来源')) return 'source';
  if (!active.some(node => node.type === '验证标准')) return 'validation';
  return 'final';
}

export function nextQuestion(state) {
  const key = nextQuestionKey(state);
  if (!key) return { key: null, text: '先说说你现在想到的模糊概念就好。', example: '', choices: [] };
  if (key === 'merge') {
    return {
      key,
      multi: false,
      text: '我发现这条信息和画像里的内容很接近，先怎么处理？',
      example: '合并会保留两处对话来源，保留两条则让它们分别表达不同角度。',
      choices: [choice('merge', '合并，并保留两处来源'), choice('keep', '先保留为两条'), choice('edit', '我来说明区别')]
    };
  }
  return questionFor(key, state);
}

function candidateFromText(state, text, forcedKey = state.focus) {
  const clean = trim(text).replace(/^(我选择|我选|选择|我更在意|我希望|我想要|其实|不对[，, ]?)/u, '').trim();
  const key = forcedKey === 'tradeoff' ? 'tradeoff' : 'direction';
  const type = key === 'tradeoff' ? '关键取舍' : '核心目标';
  const title = trim(clean.replace(/[。！？]$/u, ''), 44) || (key === 'tradeoff' ? '待确认的优先级' : '待确认的核心方向');
  const scenario = key === 'tradeoff'
    ? '当速度、准确性和可控性发生冲突时，优先保护「' + title + '」。'
    : '用户遇到这个问题时，先通过「' + title + '」得到更清楚的下一步。';
  return { type, title, detail: trim(text), scenario, core: true };
}

function chosenText(text) {
  return trim(text).replace(/^我选择[：: ]?/u, '').replace(/^我选[：: ]?/u, '').trim();
}

function aiGuess(state, key) {
  const source = contextText(state);
  if (key === 'direction') {
    if (/任务|负责人|截止|跟进/u.test(source)) return '让后续行动有人负责并被跟进';
    if (/时间|整理|重复/u.test(source)) return '减少处理这件事的时间';
    return '让用户更快得到清楚的下一步';
  }
  if (key === 'tradeoff') {
    if (/准确|错误|漏掉/u.test(source)) return '优先保证结果准确';
    if (/快|及时|响应/u.test(source)) return '优先保证响应速度';
    return '优先让用户保留修改和掌控权';
  }
  return '根据目前对话暂时保留一个可调整的判断';
}

function inferType(text, focus) {
  if (focus === 'source' || /来源|数据|资料|文档|日志|API|接口|访谈|记录/u.test(text)) return '信息来源';
  if (focus === 'validation' || /验证|成功标准|指标|用时|时间|质量|遗漏|满意度|持续使用/u.test(text)) return '验证标准';
  if (focus === 'audience' || /用户|团队|项目经理|研究员|场景|给谁|服务/u.test(text)) return '用户场景';
  if (focus === 'tradeoff' || /优先|取舍|权衡|更在意|保证|速度|准确|可控/u.test(text)) return '关键取舍';
  if (/功能|能力|可以|支持|生成|自动/u.test(text)) return '能力';
  if (/风险|失败|失效|隐患/u.test(text)) return '风险';
  return '期望结果';
}

function operationForAnswer(state, text, focus) {
  const uncertain = uncertainPattern.test(text);
  if (/参考资料|参考文档|文档显示|资料显示|和资料冲突|有冲突|矛盾/u.test(text)) {
    return {
      operations: [{
        action: 'add',
        type: '冲突',
        title: '用户说法与参考资料的差异',
        detail: trim(text),
        status: 'conflict',
        sourceKind: 'reference'
      }],
      conflictPending: true,
      summary: '我把用户说法和参考资料的差异单独列出来，请你判断哪一条适用于这个想法。'
    };
  }
  if (uncertain) {
    if (focus === 'direction' || focus === 'tradeoff') {
      return { pendingConfirmation: candidateFromText(state, aiGuess(state, focus), focus), summary: '你暂时没有偏好，我先根据前面的信息判断为「' + aiGuess(state, focus) + '」。' };
    }
    const type = inferType(text, focus);
    return { operations: [{ action: 'add', type, title: '待补充的' + type, detail: '用户暂时没有决定，先保留为空缺。', status: 'pending' }], summary: '这个细节暂时没有定下来，我先把它标为待确认。' };
  }
  if (focus === 'direction' || focus === 'tradeoff') {
    return { pendingConfirmation: candidateFromText(state, chosenText(text), focus), summary: '我先把你的选择翻译成一个具体场景，等你确认后再正式画进画像。' };
  }
  const type = inferType(text, focus);
  const title = trim(chosenText(text).split(/[。！？\n]/u)[0], 44) || '新的' + type;
  const pending = state.nodes.find(node => node.active && node.type === type && node.status === 'pending');
  if (pending) {
    return {
      operations: [{ action: 'update', id: pending.id, title, detail: trim(text), status: 'confirmed' }],
      summary: '我把你这次补充用来明确了之前待确认的「' + type + '」。'
    };
  }
  return { operations: [{ action: 'add', type, title, detail: trim(text), status: 'confirmed' }], summary: '我把「' + title + '」先记录为' + type + '。' };
}

function findSimilarNode(state, incoming) {
  return state.nodes.find(node => node.active && node.type !== '项目' && similar(node.title, incoming.title));
}

export function ruleTurn(state, input) {
  const text = trim(input, 2000);
  const proposal = { operations: [], summary: '', local: false };
  const focus = state.focus || nextQuestionKey(state) || 'direction';

  if (state.mergeSuggestion) {
    if (/合并/u.test(text)) {
      proposal.resolveMerge = 'merge';
      proposal.summary = '我会合并这两条内容，并保留它们各自的对话来源。';
      return proposal;
    }
    if (/保留|两条|分开/u.test(text)) {
      proposal.resolveMerge = 'keep';
      proposal.summary = '我会先保留两条内容，让它们分别表达不同角度。';
      return proposal;
    }
    proposal.resolveMerge = 'edit';
    proposal.summary = '我先保留你的补充，等你说明它和原内容的区别。';
    proposal.operations.push({ action: 'add', type: inferType(text, focus), title: trim(text, 44), detail: text, status: 'confirmed' });
    return proposal;
  }

  if (state.conflictPending) {
    if (/我的说法|用户说法|按我|实际/u.test(text)) {
      proposal.resolveConflict = 'user';
      proposal.summary = '我会按你的实际说法保留这条内容，并把资料差异留在来源记录里。';
      return proposal;
    }
    if (/参考|文档|资料/u.test(text)) {
      proposal.resolveConflict = 'reference';
      proposal.summary = '我会按参考资料保留这条内容，并把你的原说法留在来源记录里。';
      return proposal;
    }
    proposal.resolveConflict = 'both';
    proposal.summary = '我先保留两种情况，后面需要用不同条件区分它们。';
    return proposal;
  }

  if (state.pendingConfirmation) {
    if (confirmPattern.test(text)) {
      proposal.confirmPending = true;
      proposal.summary = '已确认「' + state.pendingConfirmation.title + '」，我把它正式加入画像。';
      return proposal;
    }
    const revised = rejectPattern.test(text) || /更在意|其实|我想表达/u.test(text);
    if (revised) {
      proposal.pendingConfirmation = candidateFromText(state, text, state.pendingConfirmation.type === '关键取舍' ? 'tradeoff' : 'direction');
      proposal.summary = '我按你的补充改写了理解，再用一个具体场景请你核对。';
      return proposal;
    }
    proposal.pendingConfirmation = { ...state.pendingConfirmation, detail: trim(state.pendingConfirmation.detail + '；' + text), scenario: text };
    proposal.summary = '我把这点补进具体场景了，再请你确认一次。';
    return proposal;
  }

  if (!state.nodes.some(node => node.active && node.type === '项目')) {
    proposal.operations.push({ action: 'add', type: '项目', title: projectTitle(text), detail: text, status: 'confirmed' });
    proposal.summary = '我先保留你对项目的原始描述，不急着替你定义目标。';
    return proposal;
  }

  if (focus === 'final' && confirmPattern.test(text)) {
    proposal.finalize = true;
    proposal.summary = '你确认这张画像表达了自己的想法，接下来可以进入方案生成或后续自动化。';
    return proposal;
  }

  Object.assign(proposal, operationForAnswer(state, text, focus));
  return proposal;
}

function insertChain(state, record, operation = {}) {
  const anchorIndex = state.chain.findIndex(item => item.id === operation.anchor && item.band === record.band);
  if (anchorIndex >= 0 && ['before', 'after'].includes(operation.position)) {
    state.chain.splice(anchorIndex + (operation.position === 'after' ? 1 : 0), 0, record);
    return;
  }
  const index = state.chain.findIndex(item => bands.indexOf(item.band) > bands.indexOf(record.band) ||
    (item.band === record.band && !item.edited && item.layer > record.layer));
  state.chain.splice(index < 0 ? state.chain.length : index, 0, record);
}

function addNode(state, operation, source) {
  const type = operation.type === '项目' && !state.nodes.length ? '项目' : trim(operation.type, 40) || '期望结果';
  const title = trim(operation.title, 60);
  if (!title || state.nodes.some(node => node.active && node.title === title && node.type === type)) return null;
  const fresh = {
    id: id(), type, title, detail: trim(operation.detail),
    status: hasOwn(statuses, operation.status) ? operation.status : 'pending',
    source, sourceKind: operation.sourceKind || 'user', active: true, edited: false
  };
  state.nodes.push(fresh);
  if (type === '项目') {
    state.title = title;
    return fresh;
  }
  const { band, layer } = metaFor(type, fresh.detail);
  const anchor = state.nodes.find(node => node.type === '项目' && node.active) || state.nodes[0];
  if (anchor && anchor.id !== fresh.id) {
    state.edges.push({ from: anchor.id, to: fresh.id, relation: ['依赖', '属于', '矛盾', '支撑'].includes(operation.relation) ? operation.relation : '属于' });
  }
  insertChain(state, { id: fresh.id, band, layer, locked: false, edited: false, note: '', reason: trim(operation.reason, 120) || '随对话逐步形成' }, operation);
  return fresh;
}

function addOrSuggest(state, operation, source) {
  const incoming = { title: trim(operation.title, 60), detail: trim(operation.detail), type: trim(operation.type, 40) || '期望结果' };
  const existing = findSimilarNode(state, incoming);
  if (existing && existing.type === incoming.type) {
    state.mergeSuggestion = { existingId: existing.id, incoming: { ...incoming, status: operation.status || 'confirmed', source }, createdAt: source };
    return { suggestion: true, existing };
  }
  return { node: addNode(state, operation, source) };
}

function resolveMerge(state, decision, source) {
  const suggestion = state.mergeSuggestion;
  if (!suggestion) return null;
  const existing = state.nodes.find(node => node.id === suggestion.existingId && node.active);
  const incoming = suggestion.incoming;
  state.mergeSuggestion = null;
  if (!existing) return addNode(state, { action: 'add', ...incoming }, source);
  if (decision === 'merge') {
    existing.detail = trim([existing.detail, incoming.detail].filter(Boolean).join('；'));
    existing.source = source;
    if (existing.status === 'guess' && incoming.status === 'confirmed') existing.status = 'confirmed';
    return existing;
  }
  return addNode(state, { action: 'add', ...incoming, title: incoming.title + '（另一角度）' }, source);
}

export function applyTurn(state, proposal, source) {
  const changes = [];
  if (proposal.resolveConflict && state.conflictPending) {
    const conflict = state.nodes.find(node => node.id === state.conflictPending && node.active);
    if (conflict) {
      conflict.status = proposal.resolveConflict === 'both' ? 'pending' : 'confirmed';
      conflict.detail = trim(conflict.detail + '；用户判断：' + proposal.resolveConflict);
      conflict.source = source;
      changes.push(proposal.resolveConflict === 'both' ? '保留了两种冲突情况' : '按用户判断处理了冲突');
    }
    state.conflictPending = null;
  }
  if (proposal.resolveMerge) {
    const node = resolveMerge(state, proposal.resolveMerge, source);
    if (node) changes.push(proposal.resolveMerge === 'merge' ? '合并了「' + node.title + '」的补充' : '保留了「' + node.title + '」');
  }
  for (const operation of (Array.isArray(proposal.operations) ? proposal.operations.slice(0, 12) : [])) {
    if (!operation || typeof operation !== 'object') continue;
    const node = state.nodes.find(item => item.id === operation.id && item.active);
    const record = state.chain.find(item => item.id === operation.id);
    if (operation.action === 'move' && record && !record.locked) {
      if (moveNode(state, record.id, operation.anchor, operation.position)) changes.push('调整了「' + (node?.title || record.id) + '」的位置');
    } else if (operation.action === 'add') {
      const result = addOrSuggest(state, operation, source);
      if (result.suggestion) changes.push('发现「' + result.existing.title + '」和这次补充很接近');
      else if (result.node) {
        changes.push('加入了「' + result.node.title + '」');
        if (proposal.conflictPending && result.node.status === 'conflict') state.conflictPending = result.node.id;
      }
    } else if (node && operation.action === 'remove' && node.type !== '项目') {
      node.active = false;
      state.chain = state.chain.filter(item => item.id !== node.id);
      changes.push('将「' + node.title + '」移至未采用区');
    } else if (node && operation.action === 'update') {
      if (record?.locked || record?.edited || node.edited) {
        changes.push('「' + node.title + '」已有手动修改或锁定，可在节点详情中调整');
        continue;
      }
      node.title = trim(operation.title, 60) || node.title;
      node.detail = trim(operation.detail) || node.detail;
      node.status = hasOwn(statuses, operation.status) ? operation.status : node.status;
      node.source = source;
      changes.push('更新了「' + node.title + '」');
    }
  }
  if (proposal.confirmPending && state.pendingConfirmation) {
    const pending = state.pendingConfirmation;
    const node = addNode(state, {
      type: pending.type, title: pending.title,
      detail: pending.detail || pending.scenario, status: 'confirmed',
      reason: '用户确认了具体场景'
    }, source);
    state.pendingConfirmation = null;
    if (node) changes.push('确认并加入了「' + node.title + '」');
  } else if (proposal.pendingConfirmation) {
    state.pendingConfirmation = proposal.pendingConfirmation;
    changes.push('等待确认「' + proposal.pendingConfirmation.title + '」');
  }
  if (proposal.finalize) state.automationReady = true;

  const question = nextQuestion(state);
  state.focus = question.key;
  let summary = trim(proposal.summary, 300).replace(/[？?]/g, '。');
  if (!summary) summary = changes.length ? changes.slice(0, 3).join('，') + '。' : '我记录了这轮补充。';
  if (proposal.finalize) {
    state.focus = 'done';
    return { text: summary, choices: [], multi: false, questionKey: 'done' };
  }
  if (state.mergeSuggestion) {
    const existing = state.nodes.find(node => node.id === state.mergeSuggestion.existingId);
    summary += '\n\n我发现「' + (existing?.title || '这条内容') + '」和刚才的补充很接近，先合并还是保留为两条？';
  } else if (state.pendingConfirmation) {
    summary += '\n\n' + state.pendingConfirmation.scenario + '\n' + question.text;
  } else if (question.key) {
    summary += '\n\n' + question.text + (question.example ? '\n' + question.example : '');
  }
  return { text: summary, choices: question.choices || [], multi: question.multi === true, questionKey: question.key };
}

export function moveNode(state, nodeId, referenceId, position, destinationBand) {
  const record = state.chain.find(item => item.id === nodeId);
  const anchor = state.chain.find(item => item.id === referenceId && item.id !== nodeId);
  if (!record || record.locked || referenceId === nodeId || (referenceId && !anchor)) return false;
  const band = anchor?.band || destinationBand || record.band;
  if (!bands.includes(band)) return false;
  state.chain = state.chain.filter(item => item.id !== nodeId);
  record.band = band;
  record.edited = true;
  if (anchor) state.chain.splice(state.chain.indexOf(anchor) + (position === 'before' ? 0 : 1), 0, record);
  else {
    const index = state.chain.findIndex(item => bands.indexOf(item.band) > bands.indexOf(band));
    state.chain.splice(index < 0 ? state.chain.length : index, 0, record);
  }
  return true;
}

export function includeNode(state, node) {
  if (!node || node.type === '项目' || state.chain.some(item => item.id === node.id)) return;
  node.active = true;
  const { band, layer } = metaFor(node.type, node.detail);
  insertChain(state, { id: node.id, band, layer, locked: false, edited: false, note: '', reason: '由用户放回画像' }, {});
}

export function gaps(state) {
  if (!state.nodes.some(node => node.active)) return [];
  const nodes = state.chain.map(item => state.nodes.find(node => node.id === item.id)).filter(Boolean);
  const has = types => nodes.some(node => types.includes(node.type) && node.status === 'confirmed');
  if (!has(['项目', '核心目标', '期望结果'])) return [];
  const result = [
    !has(['用户场景']) && { id: 'audience', band: '能力', text: '还没有确认最先服务的用户和场景。' },
    !nodes.some(node => node.type === '信息来源') && { id: 'source', band: '实现', text: '还没有记录必要信息从哪里来。' },
    !nodes.some(node => node.type === '验证标准') && { id: 'validation', band: '验证与交付', text: '还没有写出可以观察的成功信号。' }
  ].filter(Boolean);
  if (nodes.some(node => node.status === 'conflict')) result.push({ id: 'conflict', band: '决策', text: '还有参考资料或需求之间的冲突需要判断。' });
  return result.map(item => ({ ...item, ignored: state.ignored.includes(item.id) }));
}

export function makePlan(state) {
  const overview = state.nodes.find(node => node.active && node.type === '项目')?.detail || '';
  const sections = bands.map(band => ({
    band,
    nodes: state.chain.filter(item => item.band === band).map(item => {
      const node = state.nodes.find(entry => entry.id === item.id);
      return { title: node.title, detail: node.detail, status: statuses[node.status], note: item.note };
    })
  })).filter(section => section.nodes.length);
  const remaining = state.nodes.filter(node => node.active && node.status !== 'confirmed').map(node => statuses[node.status] + ' · ' + node.title);
  for (const gap of gaps(state)) remaining.push((gap.ignored ? '已忽略 · ' : '缺口 · ') + gap.text);
  if (!state.automationReady) remaining.unshift('尚未得到用户对整张画像的最终确认');
  const label = value => value.replace(/["<>&]/g, '').replace(/[\\r\\n]/g, ' ');
  const diagram = ['flowchart LR', ...sections.flatMap((section, i) => section.nodes.map((node, j) => '  n' + i + '_' + j + '["' + label(node.title + ' · ' + node.status) + '"]'))];
  const path = sections.flatMap((section, i) => section.nodes.map((_, j) => 'n' + i + '_' + j));
  if (path.length > 1) diagram.push('  ' + path.join(' --> '));
  const fence = String.fromCharCode(96).repeat(3);
  const markdown = ['# ' + state.title, ...(overview ? ['', overview] : []), ...sections.flatMap(({ band, nodes }) => ['', '## ' + band, ...nodes.map(node => '- **' + node.title + '**（' + node.status + '）：' + (node.detail || '待补充') + (node.note ? '  \\n  备注：' + node.note : ''))]), '', '## 未决清单', ...(remaining.length ? remaining.map(item => '- ' + item) : ['- 暂无']), '', '## 总链路图', '', fence + 'mermaid', ...diagram, fence].join('\\n');
  return { overview, sections, remaining, markdown };
}

export function normalizeWorkspace(raw) {
  const base = emptyWorkspace();
  const state = { ...base, ...(raw && typeof raw === 'object' ? raw : {}) };
  state.messages = Array.isArray(state.messages) ? state.messages : base.messages;
  state.nodes = Array.isArray(state.nodes) ? state.nodes.map(node => ({ active: true, edited: false, sourceKind: 'user', ...node })) : [];
  state.edges = Array.isArray(state.edges) ? state.edges : [];
  state.chain = Array.isArray(state.chain) ? state.chain : [];
  state.ignored = Array.isArray(state.ignored) ? state.ignored : [];
  state.pendingConfirmation = state.pendingConfirmation || null;
  state.mergeSuggestion = state.mergeSuggestion || null;
  state.conflictPending = state.conflictPending || null;
  state.references = Array.isArray(state.references) ? state.references : [];
  state.automationReady = Boolean(state.automationReady);
  return state;
}

export function emptyWorkspace() {
  return {
    title: '未命名创意',
    messages: [{ id: id(), role: 'assistant', text: '从一个模糊念头开始就好。你现在想到的是什么？我会先听你描述，再用几个具体选择帮你找到真正想解决的结果。', choices: [] }],
    nodes: [], edges: [], chain: [], ignored: [], focus: null,
    pendingConfirmation: null, mergeSuggestion: null, conflictPending: null, references: [], automationReady: false
  };
}

export function sampleWorkspace() {
  const state = emptyWorkspace();
  state.title = 'AI 智能旅行规划助手';
  state.messages = [
    { id: 's1', role: 'user', text: '我想做一个 AI 旅行规划工具，给自由行用户自动生成可以编辑的个性化行程。' },
    { id: 's2', role: 'assistant', text: '我先不替你把目标定死。下面几个结果，哪个更接近你真正想做的事？可以多选、组合，也可以自己描述。', choices: directionChoices({ messages: [{ role: 'user', text: '旅行规划' }] }), multi: true },
    { id: 's3', role: 'user', text: '我选择：更快生成可以调整的行程。' },
    { id: 's4', role: 'assistant', text: '我把它换成一个具体场景来核对：用户输入目的地和天数后，先拿到一份可以继续修改的每日计划。这个表达的是你的意思吗？', choices: [choice('confirm', '是的，这表达的就是我的想法'), choice('adjust', '不完全是，我来补充')] },
    { id: 's5', role: 'user', text: '是的，这表达的就是我的想法。' },
    { id: 's6', role: 'assistant', text: '已确认这个核心方向。接下来我会继续问最影响方案的用户场景、关键取舍、信息来源和验证方式。' }
  ];
  for (const [key, type, title, detail, status, source] of [
    ['root', '项目', state.title, '让自由行用户更快拿到一份个性化、可编辑的旅行计划。', 'confirmed', 's1'],
    ['goal', '核心目标', '更快生成可以调整的行程', '用户输入目的地和天数后，先拿到一份可以继续修改的每日计划。', 'confirmed', 's5'],
    ['audience', '用户场景', '自由行用户', '先服务希望自行安排旅行的人。', 'confirmed', 's1'],
    ['cap', '能力', '个性化行程生成', '输入目的地和天数，生成可编辑的每日计划。', 'confirmed', 's1'],
    ['strategy', '关键取舍', '时间与预算优先', '推测用户更在意每日耗时和总预算，优先级有待确认。', 'guess', 's6'],
    ['data', '信息来源', '景点数据来源', '需要确认景点、营业时间与交通信息的数据来源。', 'pending', 's6'],
    ['check', '验证标准', '规划耗时验证', '比较用户使用工具前后的行程规划耗时。', 'guess', 's6']
  ]) {
    state.nodes.push({ id: key, type, title, detail, status, source, sourceKind: 'user', active: true, edited: false });
    if (key === 'root') continue;
    const { band, layer } = metaFor(type, detail);
    state.chain.push({ id: key, band, layer, locked: false, edited: false, note: '', reason: '随对话逐步形成' });
    state.edges.push({ from: 'root', to: key, relation: '属于' });
  }
  state.focus = 'final';
  state.automationReady = true;
  return state;
}
