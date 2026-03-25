chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!window.FormHelperUtils) {
    sendResponse({ ok: false, error: 'Form helper utilities unavailable.' });
    return false;
  }

  if (message.type === 'SCAN_FIELDS') {
    const fields = window.FormHelperUtils.collectFields();
    sendResponse({
      ok: true,
      fields,
      scope: {
        title: document.title,
        origin: window.location.origin,
        pathname: window.location.pathname,
        scopeKey: `${window.location.origin}${window.location.pathname}`
      }
    });
    return false;
  }

  if (message.type === 'APPLY_TEMPLATE') {
    const fields = Array.isArray(message.fields) ? message.fields : [];
    let matchedCount = 0;
    let skippedCount = 0;

    fields.forEach((field) => {
      const element = window.FormHelperUtils.findFieldElement(field);
      if (!element) {
        skippedCount += 1;
        return;
      }

      const applied = window.FormHelperUtils.applyFieldValue(element, field);
      if (applied) {
        matchedCount += 1;
      } else {
        skippedCount += 1;
      }
    });

    sendResponse({ ok: true, matchedCount, skippedCount });
    return false;
  }

  sendResponse({ ok: false, error: 'Unknown message type.' });
  return false;
});
