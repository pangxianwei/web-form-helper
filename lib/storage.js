const STORAGE_KEY = 'formHelperTemplates';

function generateId() {
  return `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

async function getAllTemplates() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return Array.isArray(result[STORAGE_KEY]) ? result[STORAGE_KEY] : [];
}

async function saveAllTemplates(templates) {
  await chrome.storage.local.set({ [STORAGE_KEY]: templates });
}

async function getTemplatesByScope(scopeKey) {
  const templates = await getAllTemplates();
  return templates
    .filter((template) => template.scopeKey === scopeKey)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

async function createTemplate(templateInput) {
  const templates = await getAllTemplates();
  const now = new Date().toISOString();
  const template = {
    id: generateId(),
    createdAt: now,
    updatedAt: now,
    ...templateInput
  };
  templates.push(template);
  await saveAllTemplates(templates);
  return template;
}

async function updateTemplate(templateId, updater) {
  const templates = await getAllTemplates();
  const nextTemplates = templates.map((template) => {
    if (template.id !== templateId) {
      return template;
    }

    const updated = typeof updater === 'function' ? updater(template) : { ...template, ...updater };
    return {
      ...updated,
      id: template.id,
      createdAt: template.createdAt,
      updatedAt: new Date().toISOString()
    };
  });

  await saveAllTemplates(nextTemplates);
  return nextTemplates.find((template) => template.id === templateId) || null;
}

async function renameTemplate(templateId, name) {
  return updateTemplate(templateId, (template) => ({ ...template, name }));
}

async function deleteTemplate(templateId) {
  const templates = await getAllTemplates();
  const nextTemplates = templates.filter((template) => template.id !== templateId);
  await saveAllTemplates(nextTemplates);
}

window.FormHelperStorage = {
  getAllTemplates,
  getTemplatesByScope,
  createTemplate,
  renameTemplate,
  deleteTemplate
};
