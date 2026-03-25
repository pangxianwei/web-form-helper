(() => {
  const SUPPORTED_INPUT_TYPES = new Set([
    'text',
    'email',
    'number',
    'tel',
    'url',
    'search',
    'date',
    'datetime-local',
    'month',
    'time',
    'week',
    'checkbox',
    'radio'
  ]);

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') {
      return window.CSS.escape(value);
    }
    return String(value).replace(/([ #;?%&,.+*~\\':\"!^$\[\]()=>|/@])/g, '\\$1');
  }

  function isSupportedField(element) {
    if (!element || element.disabled || element.readOnly) {
      return false;
    }

    if (element.tagName === 'TEXTAREA' || element.tagName === 'SELECT') {
      return true;
    }

    if (element.tagName !== 'INPUT') {
      return false;
    }

    const type = (element.type || 'text').toLowerCase();
    if (type === 'password' || type === 'hidden' || type === 'file') {
      return false;
    }

    return SUPPORTED_INPUT_TYPES.has(type);
  }

  function getFieldType(element) {
    if (element.tagName === 'TEXTAREA') {
      return 'textarea';
    }
    if (element.tagName === 'SELECT') {
      return 'select';
    }
    return (element.type || 'text').toLowerCase();
  }

  function getFieldKey(element) {
    const selector = buildSelector(element);
    if (element.name) {
      return `name:${element.name}|selector:${selector}`;
    }
    if (element.id) {
      return `id:${element.id}|selector:${selector}`;
    }
    return `selector:${selector}`;
  }

  function buildSelector(element) {
    if (element.id) {
      return `#${cssEscape(element.id)}`;
    }

    const segments = [];
    let current = element;

    while (current && current.nodeType === Node.ELEMENT_NODE && current !== document.body) {
      let segment = current.tagName.toLowerCase();
      if (current.name) {
        segment += `[name="${String(current.name).replace(/"/g, '\\"')}"]`;
        segments.unshift(segment);
        break;
      }

      const siblings = Array.from(current.parentElement ? current.parentElement.children : []).filter(
        (child) => child.tagName === current.tagName
      );
      if (siblings.length > 1) {
        segment += `:nth-of-type(${siblings.indexOf(current) + 1})`;
      }
      segments.unshift(segment);
      current = current.parentElement;
    }

    return segments.join(' > ');
  }

  function getLabelText(element) {
    const ariaLabel = element.getAttribute('aria-label');
    if (ariaLabel) {
      return ariaLabel.trim();
    }

    if (element.id) {
      const directLabel = document.querySelector(`label[for="${cssEscape(element.id)}"]`);
      if (directLabel && directLabel.textContent) {
        return directLabel.textContent.trim();
      }
    }

    const wrapperLabel = element.closest('label');
    if (wrapperLabel && wrapperLabel.textContent) {
      return wrapperLabel.textContent.trim();
    }

    const placeholder = element.getAttribute('placeholder');
    if (placeholder) {
      return placeholder.trim();
    }

    return element.name || element.id || element.tagName.toLowerCase();
  }

  function getFieldValue(element) {
    const type = getFieldType(element);

    if (type === 'checkbox') {
      if (element.name) {
        const checkedValues = Array.from(
          document.querySelectorAll(`input[type="checkbox"][name="${cssEscape(element.name)}"]:checked`)
        ).map((input) => input.value);
        return checkedValues.length > 1 ? checkedValues : element.checked;
      }
      return element.checked;
    }

    if (type === 'radio') {
      if (!element.name) {
        return element.checked ? element.value : null;
      }
      const checked = document.querySelector(`input[type="radio"][name="${cssEscape(element.name)}"]:checked`);
      return checked ? checked.value : null;
    }

    return element.value;
  }

  function setNativeValue(element, value) {
    const prototype = Object.getPrototypeOf(element);
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value');
    if (descriptor && typeof descriptor.set === 'function') {
      descriptor.set.call(element, value);
      return;
    }
    element.value = value;
  }

  function dispatchFieldEvents(element) {
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function applyFieldValue(element, field) {
    const type = getFieldType(element);

    if (type === 'checkbox') {
      if (Array.isArray(field.value) && element.name) {
        const group = document.querySelectorAll(`input[type="checkbox"][name="${cssEscape(element.name)}"]`);
        let matched = false;
        Array.from(group).forEach((checkbox) => {
          const shouldCheck = field.value.includes(checkbox.value);
          checkbox.checked = shouldCheck;
          if (shouldCheck) {
            matched = true;
          }
          dispatchFieldEvents(checkbox);
        });
        return matched;
      }

      element.checked = Boolean(field.value);
      dispatchFieldEvents(element);
      return true;
    }

    if (type === 'radio') {
      const group = element.name
        ? document.querySelectorAll(`input[type="radio"][name="${cssEscape(element.name)}"]`)
        : [element];
      let matched = false;
      Array.from(group).forEach((radio) => {
        const shouldCheck = radio.value === field.value;
        radio.checked = shouldCheck;
        if (shouldCheck) {
          dispatchFieldEvents(radio);
          matched = true;
        }
      });
      return matched;
    }

    setNativeValue(element, field.value ?? '');
    dispatchFieldEvents(element);
    return true;
  }

  function collectFields() {
    const elements = Array.from(document.querySelectorAll('input, textarea, select')).filter(isSupportedField);
    const radioGroups = new Set();

    return elements.reduce((fields, element) => {
      const type = getFieldType(element);
      if (type === 'radio' && element.name) {
        if (radioGroups.has(element.name)) {
          return fields;
        }
        radioGroups.add(element.name);
      }

      fields.push({
        key: getFieldKey(element),
        selector: buildSelector(element),
        name: element.name || '',
        id: element.id || '',
        label: getLabelText(element),
        type,
        value: getFieldValue(element)
      });
      return fields;
    }, []);
  }

  function findFieldElement(field) {
    if (field.id) {
      const byId = document.getElementById(field.id);
      if (byId && isSupportedField(byId)) {
        return byId;
      }
    }

    if (field.selector) {
      try {
        const bySelector = document.querySelector(field.selector);
        if (bySelector && isSupportedField(bySelector)) {
          return bySelector;
        }
      } catch (error) {
        return null;
      }
    }

    if (field.name) {
      const byName = document.querySelector(`[name="${cssEscape(field.name)}"]`);
      if (byName && isSupportedField(byName)) {
        return byName;
      }
    }

    return null;
  }

  window.FormHelperUtils = {
    collectFields,
    findFieldElement,
    applyFieldValue
  };
})();
