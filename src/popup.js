let allRequests = [];
let selectedRequest = null;
let activeTab = 'headers';

const requestList = document.getElementById('requestList');
const filterInput = document.getElementById('filterInput');
const typeFilter = document.getElementById('typeFilter');
const recordBtn = document.getElementById('recordBtn');
const clearBtn = document.getElementById('clearBtn');
const detailPanel = document.getElementById('detailPanel');
const detailContent = document.getElementById('detailContent');
const detailTitle = document.getElementById('detailTitle');
const detailClose = document.getElementById('detailClose');
const requestCount = document.getElementById('requestCount');
const transferSize = document.getElementById('transferSize');
const errorCount = document.getElementById('errorCount');

function formatTime(ms) {
  if (!ms) return '-';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function formatTimestamp(epochMs) {
  if (!epochMs) return '-';
  const d = new Date(epochMs);
  return d.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 });
}

function formatSize(bytes) {
  if (!bytes || bytes === 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getStatusText(status, statusCode) {
  if (status === 'pending') return '...';
  if (status === 'error') return 'Err';
  return statusCode || '200';
}

function createCopyBtn(value) {
  const btn = document.createElement('button');
  btn.className = 'copy-btn';
  btn.type = 'button';
  btn.dataset.value = value == null ? '' : String(value);
  btn.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    copyToClipboard(btn.dataset.value, btn);
  });
  return btn;
}

function createRow(label, valueText, copyValue) {
  const tr = document.createElement('tr');
  const labelCell = document.createElement('td');
  labelCell.textContent = label;
  const valueCell = document.createElement('td');
  const span = document.createElement('span');
  span.className = 'value-cell';
  span.textContent = valueText == null ? '' : String(valueText);
  valueCell.appendChild(span);
  if (copyValue !== undefined && copyValue !== null && copyValue !== '') {
    valueCell.appendChild(createCopyBtn(copyValue));
  }
  tr.append(labelCell, valueCell);
  return tr;
}

function createSectionHeader(text) {
  const tr = document.createElement('tr');
  tr.className = 'section-header';
  const td = document.createElement('td');
  td.colSpan = 2;
  td.textContent = text;
  tr.appendChild(td);
  return tr;
}

function createPre(text) {
  const pre = document.createElement('pre');
  pre.style.whiteSpace = 'pre-wrap';
  pre.style.wordBreak = 'break-all';
  pre.style.color = 'var(--text-primary)';
  pre.style.fontFamily = "'JetBrains Mono', monospace";
  pre.style.fontSize = '10px';
  pre.style.lineHeight = '1.6';
  pre.textContent = text == null ? '' : String(text);
  return pre;
}

function createMutedNote(text) {
  const div = document.createElement('div');
  div.style.color = 'var(--text-muted)';
  div.style.fontStyle = 'italic';
  div.textContent = text;
  return div;
}

function copyToClipboard(text, btn) {
  navigator.clipboard.writeText(text).then(() => {
    btn.classList.add('copied');
    btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    setTimeout(() => {
      btn.classList.remove('copied');
      btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`;
    }, 1500);
  });
}

function renderRequests() {
  const filter = filterInput.value.toLowerCase();
  const type = typeFilter.value;

  const filtered = allRequests.filter(req => {
    const matchFilter = !filter || req.url.toLowerCase().includes(filter);
    const matchType = type === 'all' || req.type.toLowerCase() === type.toLowerCase();
    return matchFilter && matchType;
  });

  requestList.replaceChildren();

  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"></path></svg>';
    const p = document.createElement('p');
    p.textContent = allRequests.length === 0 ? 'No requests captured' : 'No matching requests';
    const span = document.createElement('span');
    span.textContent = allRequests.length === 0 ? 'Network activity will appear here' : 'Try adjusting your filters';
    empty.append(p, span);
    requestList.appendChild(empty);
  } else {
    filtered.forEach(req => {
      const item = document.createElement('div');
      item.className = `request-item${selectedRequest && selectedRequest.id === req.id ? ' selected' : ''}`;
      item.dataset.id = req.id;

      const status = document.createElement('span');
      status.className = `status-badge ${req.status}`;
      status.textContent = getStatusText(req.status, req.statusCode);

      const method = document.createElement('span');
      method.className = 'method';
      method.textContent = req.method;

      const url = document.createElement('span');
      url.className = 'url';
      url.title = req.url;
      url.textContent = req.url;

      const timestamp = document.createElement('span');
      timestamp.className = 'timestamp';
      timestamp.textContent = formatTimestamp(req.startTime);

      const time = document.createElement('span');
      time.className = 'time';
      time.textContent = req.duration ? formatTime(req.duration) : '-';

      const size = document.createElement('span');
      size.className = 'size';
      size.textContent = formatSize(req.responseSize);

      item.append(status, method, url, timestamp, time, size);
      item.addEventListener('click', () => selectRequest(item.dataset.id));
      requestList.appendChild(item);
    });
  }

  const totalSize = allRequests.reduce((sum, req) => sum + (req.responseSize || 0), 0);
  const errors = allRequests.filter(r => r.status === 'error').length;
  
  requestCount.textContent = allRequests.length;
  transferSize.textContent = formatSize(totalSize);
  errorCount.textContent = errors;
}

function selectRequest(id) {
  selectedRequest = allRequests.find(r => r.id === id);
  detailPanel.classList.remove('hidden');
  detailTitle.textContent = selectedRequest ? selectedRequest.url.split('/').pop() || selectedRequest.url : 'Request Details';
  renderDetail();
  renderRequests();
}

function closeDetail() {
  selectedRequest = null;
  detailPanel.classList.add('hidden');
  renderRequests();
}

detailClose.addEventListener('click', closeDetail);

function renderDetail() {
  if (!selectedRequest) return;

  const req = selectedRequest;
  detailContent.replaceChildren();

  if (activeTab === 'headers') {
    const table = document.createElement('table');
    table.appendChild(createRow('URL', req.url, req.url));
    table.appendChild(createRow('Method', req.method, req.method));
    table.appendChild(createRow('Status', req.statusCode || '-', req.statusCode ? String(req.statusCode) : null));
    table.appendChild(createRow('Type', req.type, req.type));
    table.appendChild(createSectionHeader('Request Headers'));
    req.requestHeaders.forEach(h => table.appendChild(createRow(h.name, h.value, h.value)));
    table.appendChild(createSectionHeader('Response Headers'));
    req.responseHeaders.forEach(h => table.appendChild(createRow(h.name, h.value, h.value)));
    detailContent.appendChild(table);
  } else if (activeTab === 'preview') {
    const contentType = req.responseHeaders.find(h => h.name.toLowerCase() === 'content-type');
    const type = contentType ? contentType.value.toLowerCase() : '';
    let body;
    if (type.includes('json')) {
      try {
        body = req.responseBody ? JSON.stringify(JSON.parse(req.responseBody), null, 2) : '(empty)';
      } catch {
        body = req.responseBody || '(empty)';
      }
    } else if (type.includes('image')) {
      detailContent.appendChild(createMutedNote('Image preview coming soon'));
      return;
    } else {
      body = req.responseBody || '(empty)';
    }
    detailContent.appendChild(createPre(body));
  } else if (activeTab === 'request') {
    const requestBody = req.requestBody;
    if (requestBody) {
      let body;
      try {
        body = typeof requestBody === 'string' ? JSON.stringify(JSON.parse(requestBody), null, 2) : requestBody;
      } catch {
        body = requestBody;
      }
      detailContent.appendChild(createPre(body));
    } else if (req.requestFormData) {
      detailContent.appendChild(createPre(req.requestFormData));
    } else {
      detailContent.appendChild(createMutedNote('No request body'));
    }
  } else if (activeTab === 'response') {
    const responseBody = req.responseBody;
    if (responseBody) {
      const contentType = req.responseHeaders.find(h => h.name.toLowerCase() === 'content-type');
      const type = contentType ? contentType.value.toLowerCase() : '';
      let body;
      if (type.includes('json')) {
        try {
          body = JSON.stringify(JSON.parse(responseBody), null, 2);
        } catch {
          body = responseBody;
        }
      } else {
        body = responseBody;
      }
      detailContent.appendChild(createPre(body));
    } else {
      detailContent.appendChild(createMutedNote('No response body captured'));
    }
  } else if (activeTab === 'timing') {
    const startTime = new Date(req.startTime).toLocaleTimeString();
    const duration = req.duration ? formatTime(req.duration) : 'Pending';
    const status = req.status === 'success' ? 'Completed' : req.status === 'error' ? 'Failed' : 'In Progress';
    const table = document.createElement('table');
    table.appendChild(createRow('Start Time', startTime, startTime));
    table.appendChild(createRow('Duration', duration, duration !== 'Pending' ? duration : null));
    table.appendChild(createRow('Status', status, status));
    if (req.error) {
      const errorRow = createRow('Error', req.error, req.error);
      errorRow.querySelector('td:last-child').style.color = 'var(--error)';
      table.appendChild(errorRow);
    }
    detailContent.appendChild(table);
  }
}

document.querySelectorAll('.detail-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.detail-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    activeTab = tab.dataset.tab;
    renderDetail();
  });
});

filterInput.addEventListener('input', renderRequests);
typeFilter.addEventListener('change', renderRequests);

recordBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ action: 'toggleRecording' }, (response) => {
    if (response) {
      updateRecordBtn(response.isRecording);
    }
  });
});

function updateRecordBtn(isRecording) {
  recordBtn.classList.toggle('paused', !isRecording);
  recordBtn.replaceChildren();
  const dot = document.createElement('span');
  dot.className = 'dot';
  recordBtn.appendChild(dot);
  recordBtn.appendChild(document.createTextNode(isRecording ? ' Recording' : ' Paused'));
}

clearBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ action: 'clearRequests' });
  allRequests = [];
  selectedRequest = null;
  detailPanel.classList.add('hidden');
  renderRequests();
});

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.requests) {
    allRequests = changes.requests.newValue || [];
    if (selectedRequest) {
      selectedRequest = allRequests.find(r => r.id === selectedRequest.id);
      if (!selectedRequest) {
        detailPanel.classList.add('hidden');
      } else {
        renderDetail();
      }
    }
    renderRequests();
  }
});

chrome.storage.local.get(['requests'], (data) => {
  allRequests = data.requests || [];
  renderRequests();
});

chrome.runtime.sendMessage({ action: 'getRecordingStatus' }, (response) => {
  if (response) {
    updateRecordBtn(response.isRecording);
  }
});
