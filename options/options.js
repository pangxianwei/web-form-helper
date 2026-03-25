const groupsElement = document.getElementById('template-groups');
const emptyStateElement = document.getElementById('empty-state');

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function groupTemplatesByScope(templates) {
  return templates.reduce((groups, template) => {
    if (!groups[template.scopeKey]) {
      groups[template.scopeKey] = [];
    }
    groups[template.scopeKey].push(template);
    return groups;
  }, {});
}

async function renderTemplates() {
  const templates = await window.FormHelperStorage.getAllTemplates();
  const groups = groupTemplatesByScope(templates);
  const scopeKeys = Object.keys(groups);

  emptyStateElement.style.display = scopeKeys.length ? 'none' : 'block';
  groupsElement.innerHTML = scopeKeys
    .map((scopeKey) => {
      const items = groups[scopeKey]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .map(
          (template) => `
            <div class="template" data-template-id="${escapeHtml(template.id)}">
              <div>
                <strong>${escapeHtml(template.name)}</strong>
                <span>${template.fields.length} 个字段 · 更新于 ${new Date(template.updatedAt).toLocaleString()}</span>
              </div>
              <div class="actions">
                <button type="button" class="secondary" data-action="rename">重命名</button>
                <button type="button" class="secondary" data-action="delete">删除</button>
              </div>
            </div>
          `
        )
        .join('');

      return `
        <section class="group">
          <h2>${escapeHtml(scopeKey)}</h2>
          ${items}
        </section>
      `;
    })
    .join('');

  groupsElement.querySelectorAll('.template').forEach((item) => {
    item.addEventListener('click', handleAction);
  });
}

async function handleAction(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) {
    return;
  }

  const templateId = event.currentTarget.getAttribute('data-template-id');
  const action = button.getAttribute('data-action');
  const templates = await window.FormHelperStorage.getAllTemplates();
  const template = templates.find((item) => item.id === templateId);
  if (!template) {
    return;
  }

  if (action === 'rename') {
    const nextName = window.prompt('输入新的模板名称', template.name);
    if (!nextName) {
      return;
    }
    const trimmedName = nextName.trim();
    if (!trimmedName) {
      return;
    }
    await window.FormHelperStorage.renameTemplate(templateId, trimmedName);
    await renderTemplates();
    return;
  }

  if (action === 'delete') {
    const confirmed = window.confirm(`确定删除模板“${template.name}”吗？`);
    if (!confirmed) {
      return;
    }
    await window.FormHelperStorage.deleteTemplate(templateId);
    await renderTemplates();
  }
}

renderTemplates();
