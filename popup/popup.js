const pageTitleElement = document.getElementById('page-title');
const pageScopeElement = document.getElementById('page-scope');
const fieldCountElement = document.getElementById('field-count');
const templateCountElement = document.getElementById('template-count');
const saveSectionElement = document.getElementById('save-section');
const fieldListElement = document.getElementById('field-list');
const templateListElement = document.getElementById('template-list');
const templateNameElement = document.getElementById('template-name');
const selectedCountElement = document.getElementById('selected-count');
const statusTextElement = document.getElementById('status-text');
const scanButton = document.getElementById('scan-button');
const saveTemplateButton = document.getElementById('save-template-button');
const openOptionsButton = document.getElementById('open-options-button');

let currentTabId = null;
let currentScope = null;
let scannedFields = [];

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

function setStatus(message, isError = false) {
  statusTextElement.textContent = message;
  statusTextElement.style.color = isError ? '#dc2626' : '#2563eb';
}

async function sendMessageToActiveTab(message) {
  const tab = await getActiveTab();
  if (!tab || !tab.id) {
    throw new Error('未找到当前标签页');
  }

  currentTabId = tab.id;
  return chrome.tabs.sendMessage(tab.id, message);
}

function formatFieldValue(field) {
  if (field.type === 'checkbox') {
    if (Array.isArray(field.value)) {
      return field.value.length ? field.value.join('、') : '未勾选';
    }
    return field.value ? '已勾选' : '未勾选';
  }
  if (field.type === 'radio') {
    return field.value || '未选择';
  }
  return field.value || '空值';
}

function escapeCss(value) {
  if (window.CSS && typeof window.CSS.escape === 'function') {
    return window.CSS.escape(value);
  }
  return String(value).replace(/([ #;?%&,.+*~\\':\"!^$\[\]()=>|/@])/g, '\\$1');
}

function getSelectedFields() {
  return scannedFields.filter((field) => {
    const checkbox = document.querySelector(`input[data-field-key="${escapeCss(field.key)}"]`);
    return checkbox && checkbox.checked;
  });
}

function renderFieldList() {
  if (!scannedFields.length) {
    fieldListElement.innerHTML = '<div class="empty">当前页面没有可保存的字段</div>';
    selectedCountElement.textContent = '已选 0 项';
    return;
  }

  fieldListElement.innerHTML = scannedFields
    .map(
      (field) => `
        <div class="field-item">
          <label>
            <input type="checkbox" data-field-key="${escapeHtml(field.key)}" checked />
            <span class="field-meta">
              <strong>${escapeHtml(field.label || field.name || field.id || field.type)}</strong>
              <span>${escapeHtml(field.type)} · ${escapeHtml(formatFieldValue(field))}</span>
            </span>
          </label>
        </div>
      `
    )
    .join('');

  fieldListElement.querySelectorAll('input[type="checkbox"]').forEach((input) => {
    input.addEventListener('change', updateSelectedCount);
  });

  updateSelectedCount();
}

function renderTemplateList(templates) {
  templateCountElement.textContent = `${templates.length} 个`;
  if (!templates.length) {
    templateListElement.className = 'template-list empty';
    templateListElement.textContent = '当前页面还没有模板';
    return;
  }

  templateListElement.className = 'template-list';
  templateListElement.innerHTML = templates
    .map(
      (template) => `
        <div class="template-item" data-template-id="${escapeHtml(template.id)}">
          <strong>${escapeHtml(template.name)}</strong>
          <span>${template.fields.length} 个字段 · 更新于 ${new Date(template.updatedAt).toLocaleString()}</span>
          <div class="template-actions">
            <button type="button" data-action="apply">应用模板</button>
            <button type="button" class="secondary" data-action="rename">重命名</button>
            <button type="button" class="secondary" data-action="delete">删除</button>
          </div>
        </div>
      `
    )
    .join('');

  templateListElement.querySelectorAll('.template-item').forEach((item) => {
    item.addEventListener('click', handleTemplateAction);
  });
}

function updateSelectedCount() {
  selectedCountElement.textContent = `已选 ${getSelectedFields().length} 项`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function refreshTemplates() {
  if (!currentScope) {
    renderTemplateList([]);
    return;
  }

  const templates = await window.FormHelperStorage.getTemplatesByScope(currentScope.scopeKey);
  renderTemplateList(templates);
}

async function scanFields() {
  setStatus('正在读取当前表单...');
  const response = await sendMessageToActiveTab({ type: 'SCAN_FIELDS' });
  if (!response || !response.ok) {
    throw new Error(response?.error || '读取表单失败');
  }

  currentScope = response.scope;
  scannedFields = response.fields || [];
  pageTitleElement.textContent = currentScope.title || '当前页面';
  pageScopeElement.textContent = currentScope.scopeKey;
  fieldCountElement.textContent = `${scannedFields.length} 个字段`;
  saveSectionElement.classList.toggle('hidden', !scannedFields.length);
  renderFieldList();
  await refreshTemplates();
  setStatus(scannedFields.length ? '已读取当前表单。' : '未发现可用表单字段。');
}

async function saveTemplate() {
  if (!currentScope) {
    throw new Error('请先读取当前表单');
  }

  const name = templateNameElement.value.trim();
  if (!name) {
    throw new Error('请先填写模板名称');
  }

  const fields = getSelectedFields();
  if (!fields.length) {
    throw new Error('请至少选择一个字段');
  }

  await window.FormHelperStorage.createTemplate({
    name,
    scopeKey: currentScope.scopeKey,
    origin: currentScope.origin,
    pathname: currentScope.pathname,
    fields
  });

  templateNameElement.value = '';
  await refreshTemplates();
  setStatus('模板已保存。');
}

async function applyTemplate(templateId) {
  const templates = await window.FormHelperStorage.getTemplatesByScope(currentScope.scopeKey);
  const template = templates.find((item) => item.id === templateId);
  if (!template) {
    throw new Error('未找到模板');
  }

  const response = await sendMessageToActiveTab({
    type: 'APPLY_TEMPLATE',
    fields: template.fields
  });

  if (!response || !response.ok) {
    throw new Error(response?.error || '应用模板失败');
  }

  setStatus(`已回填 ${response.matchedCount} 项，跳过 ${response.skippedCount} 项。`);
}

async function renameTemplateById(templateId) {
  const templates = await window.FormHelperStorage.getTemplatesByScope(currentScope.scopeKey);
  const template = templates.find((item) => item.id === templateId);
  if (!template) {
    throw new Error('未找到模板');
  }

  const nextName = window.prompt('输入新的模板名称', template.name);
  if (!nextName) {
    return;
  }

  const trimmedName = nextName.trim();
  if (!trimmedName) {
    throw new Error('模板名称不能为空');
  }

  await window.FormHelperStorage.renameTemplate(templateId, trimmedName);
  await refreshTemplates();
  setStatus('模板已重命名。');
}

async function deleteTemplateById(templateId) {
  const confirmed = window.confirm('确定要删除这个模板吗？');
  if (!confirmed) {
    return;
  }

  await window.FormHelperStorage.deleteTemplate(templateId);
  await refreshTemplates();
  setStatus('模板已删除。');
}

async function handleTemplateAction(event) {
  const actionButton = event.target.closest('button[data-action]');
  if (!actionButton) {
    return;
  }

  const templateItem = event.currentTarget;
  const templateId = templateItem.getAttribute('data-template-id');
  const action = actionButton.getAttribute('data-action');

  try {
    if (action === 'apply') {
      await applyTemplate(templateId);
    } else if (action === 'rename') {
      await renameTemplateById(templateId);
    } else if (action === 'delete') {
      await deleteTemplateById(templateId);
    }
  } catch (error) {
    setStatus(error.message || '操作失败', true);
  }
}

scanButton.addEventListener('click', async () => {
  try {
    await scanFields();
  } catch (error) {
    setStatus(error.message || '读取失败', true);
  }
});

saveTemplateButton.addEventListener('click', async () => {
  try {
    await saveTemplate();
  } catch (error) {
    setStatus(error.message || '保存失败', true);
  }
});

openOptionsButton.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

(async () => {
  try {
    await scanFields();
  } catch (error) {
    setStatus(error.message || '初始化失败', true);
  }
})();
