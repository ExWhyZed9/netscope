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

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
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

function renderCopyBtn(text) {
  return `<button class="copy-btn" data-value="${text.replace(/"/g, '&quot;')}"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg></button>`;
}

function renderRequests() {
  const filter = filterInput.value.toLowerCase();
  const type = typeFilter.value;

  const filtered = allRequests.filter(req => {
    const matchFilter = !filter || req.url.toLowerCase().includes(filter);
    const matchType = type === 'all' || req.type.toLowerCase() === type.toLowerCase();
    return matchFilter && matchType;
  });

  if (filtered.length === 0) {
    requestList.innerHTML = `
      <div class="empty-state">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 12h-4l-3 9L9 3l-3 9H2"></path>
        </svg>
        <p>${allRequests.length === 0 ? 'No requests captured' : 'No matching requests'}</p>
        <span>${allRequests.length === 0 ? 'Network activity will appear here' : 'Try adjusting your filters'}</span>
      </div>
    `;
  } else {
    requestList.innerHTML = filtered.map(req => `
      <div class="request-item ${selectedRequest && selectedRequest.id === req.id ? 'selected' : ''}" data-id="${req.id}">
        <span class="status-badge ${req.status}">${getStatusText(req.status, req.statusCode)}</span>
        <span class="method">${req.method}</span>
        <span class="url" title="${req.url}">${req.url}</span>
        <span class="timestamp">${formatTimestamp(req.startTime)}</span>
        <span class="time">${req.duration ? formatTime(req.duration) : '-'}</span>
        <span class="size">${formatSize(req.responseSize)}</span>
      </div>
    `).join('');

    requestList.querySelectorAll('.request-item').forEach(item => {
      item.addEventListener('click', () => selectRequest(item.dataset.id));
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
  let html = '';

  if (activeTab === 'headers') {
    html = `
      <table>
        <tr><td>URL</td><td><span class="value-cell">${req.url}</span>${renderCopyBtn(req.url)}</td></tr>
        <tr><td>Method</td><td><span class="value-cell">${req.method}</span>${renderCopyBtn(req.method)}</td></tr>
        <tr><td>Status</td><td><span class="value-cell">${req.statusCode || '-'}</span>${req.statusCode ? renderCopyBtn(String(req.statusCode)) : ''}</td></tr>
        <tr><td>Type</td><td><span class="value-cell">${req.type}</span>${renderCopyBtn(req.type)}</td></tr>
        <tr class="section-header"><td colspan="2">Request Headers</td></tr>
        ${req.requestHeaders.map(h => `<tr><td>${h.name}</td><td><span class="value-cell">${h.value}</span>${renderCopyBtn(h.value)}</td></tr>`).join('')}
        <tr class="section-header"><td colspan="2">Response Headers</td></tr>
        ${req.responseHeaders.map(h => `<tr><td>${h.name}</td><td><span class="value-cell">${h.value}</span>${renderCopyBtn(h.value)}</td></tr>`).join('')}
      </table>
    `;
  } else if (activeTab === 'preview') {
    const contentType = req.responseHeaders.find(h => h.name.toLowerCase() === 'content-type');
    const type = contentType ? contentType.value.toLowerCase() : '';
    
    if (type.includes('json')) {
      try {
        const body = req.responseBody ? JSON.stringify(JSON.parse(req.responseBody), null, 2) : '(empty)';
        html = `<pre style="white-space: pre-wrap; word-break: break-all; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; font-size: 10px; line-height: 1.6;">${escapeHtml(body)}</pre>`;
      } catch {
        html = `<pre style="white-space: pre-wrap; word-break: break-all; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; font-size: 10px; line-height: 1.6;">${escapeHtml(req.responseBody || '(empty)')}</pre>`;
      }
    } else if (type.includes('image')) {
      html = `<div style="color: var(--text-muted); font-style: italic;">Image preview coming soon</div>`;
    } else {
      html = `<pre style="white-space: pre-wrap; word-break: break-all; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; font-size: 10px; line-height: 1.6;">${escapeHtml(req.responseBody || '(empty)')}</pre>`;
    }
  } else if (activeTab === 'request') {
    const requestBody = req.requestBody;
    if (requestBody) {
      try {
        const formatted = typeof requestBody === 'string' ? JSON.stringify(JSON.parse(requestBody), null, 2) : requestBody;
        html = `<pre style="white-space: pre-wrap; word-break: break-all; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; font-size: 10px; line-height: 1.6;">${escapeHtml(formatted)}</pre>`;
      } catch {
        html = `<pre style="white-space: pre-wrap; word-break: break-all; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; font-size: 10px; line-height: 1.6;">${escapeHtml(requestBody)}</pre>`;
      }
    } else {
      const formData = req.requestFormData;
      if (formData) {
        html = `<pre style="white-space: pre-wrap; word-break: break-all; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; font-size: 10px; line-height: 1.6;">${escapeHtml(formData)}</pre>`;
      } else {
        html = `<div style="color: var(--text-muted); font-style: italic;">No request body</div>`;
      }
    }
  } else if (activeTab === 'response') {
    const responseBody = req.responseBody;
    if (responseBody) {
      const contentType = req.responseHeaders.find(h => h.name.toLowerCase() === 'content-type');
      const type = contentType ? contentType.value.toLowerCase() : '';
      if (type.includes('json')) {
        try {
          const formatted = JSON.stringify(JSON.parse(responseBody), null, 2);
          html = `<pre style="white-space: pre-wrap; word-break: break-all; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; font-size: 10px; line-height: 1.6;">${escapeHtml(formatted)}</pre>`;
        } catch {
          html = `<pre style="white-space: pre-wrap; word-break: break-all; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; font-size: 10px; line-height: 1.6;">${escapeHtml(responseBody)}</pre>`;
        }
      } else if (type.includes('html')) {
        html = `<pre style="white-space: pre-wrap; word-break: break-all; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; font-size: 10px; line-height: 1.6;">${escapeHtml(responseBody)}</pre>`;
      } else {
        html = `<pre style="white-space: pre-wrap; word-break: break-all; color: var(--text-primary); font-family: 'JetBrains Mono', monospace; font-size: 10px; line-height: 1.6;">${escapeHtml(responseBody)}</pre>`;
      }
    } else {
      html = `<div style="color: var(--text-muted); font-style: italic;">No response body captured</div>`;
    }
  } else if (activeTab === 'timing') {
    const startTime = new Date(req.startTime).toLocaleTimeString();
    const duration = req.duration ? formatTime(req.duration) : 'Pending';
    const status = req.status === 'success' ? 'Completed' : req.status === 'error' ? 'Failed' : 'In Progress';
    
    html = `
      <table>
        <tr><td>Start Time</td><td><span class="value-cell">${startTime}</span>${renderCopyBtn(startTime)}</td></tr>
        <tr><td>Duration</td><td><span class="value-cell">${duration}</span>${duration !== 'Pending' ? renderCopyBtn(duration) : ''}</td></tr>
        <tr><td>Status</td><td><span class="value-cell">${status}</span>${renderCopyBtn(status)}</td></tr>
        ${req.error ? `<tr><td>Error</td><td style="color: var(--error);"><span class="value-cell">${req.error}</span>${renderCopyBtn(req.error)}</td></tr>` : ''}
      </table>
    `;
  }

  detailContent.innerHTML = html;
  
  detailContent.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      copyToClipboard(btn.dataset.value, btn);
    });
  });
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
  recordBtn.innerHTML = isRecording ? '<span class="dot"></span> Recording' : '<span class="dot"></span> Paused';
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
