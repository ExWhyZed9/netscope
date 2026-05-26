let requests = {};
let isRecording = true;
let currentTabId = null;
let broadcastTimeout = null;
const MAX_REQUESTS = 1000;

// Restore from storage on startup
chrome.storage.local.get(['requests', 'isRecording'], (data) => {
  if (data.requests) {
    data.requests.forEach(req => {
      requests[req.id] = req;
    });
  }
  if (typeof data.isRecording === 'boolean') {
    isRecording = data.isRecording;
  }
});

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (!isRecording || (currentTabId && details.tabId !== currentTabId)) return;

    const requestBody = parseRequestBody(details.requestBody);
    
    requests[details.requestId] = {
      id: details.requestId,
      url: details.url,
      method: details.method,
      type: details.type,
      timestamp: details.timeStamp,
      startTime: Date.now(),
      status: 'pending',
      requestHeaders: details.requestHeaders || [],
      responseHeaders: [],
      responseSize: 0,
      duration: 0,
      statusCode: 0,
      requestBody: requestBody,
      requestFormData: requestBody ? null : formatFormData(details.requestBody),
      responseBody: '',
    };

    throttleBroadcast();
  },
  { urls: ['<all_urls>'] },
  ['requestBody', 'extraHeaders']
);

chrome.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    if (!isRecording || (currentTabId && details.tabId !== currentTabId)) return;
    if (requests[details.requestId]) {
      requests[details.requestId].requestHeaders = details.requestHeaders || [];
    }
    throttleBroadcast();
  },
  { urls: ['<all_urls>'] },
  ['requestHeaders', 'extraHeaders']
);

chrome.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (!isRecording || (currentTabId && details.tabId !== currentTabId)) return;
    if (requests[details.requestId]) {
      requests[details.requestId].statusCode = details.statusCode;
      requests[details.requestId].status = details.statusCode >= 400 ? 'error' : 'success';
      requests[details.requestId].responseHeaders = details.responseHeaders || [];
      requests[details.requestId].duration = Date.now() - requests[details.requestId].startTime;
    }
    throttleBroadcast();
  },
  { urls: ['<all_urls>'] },
  ['responseHeaders', 'extraHeaders']
);

chrome.webRequest.onResponseStarted.addListener(
  (details) => {
    if (!isRecording || (currentTabId && details.tabId !== currentTabId)) return;
    if (requests[details.requestId]) {
      requests[details.requestId].responseSize = details.fromCache ? 0 : (details.responseHeaders?.find(h => h.name.toLowerCase() === 'content-length')?.value || 0);
    }
    throttleBroadcast();
  },
  { urls: ['<all_urls>'] },
  ['responseHeaders', 'extraHeaders']
);

chrome.webRequest.onCompleted.addListener(
  (details) => {
    if (!isRecording || (currentTabId && details.tabId !== currentTabId)) return;
    if (requests[details.requestId]) {
      requests[details.requestId].status = 'success';
      requests[details.requestId].duration = Date.now() - requests[details.requestId].startTime;
    }
    throttleBroadcast();
  },
  { urls: ['<all_urls>'] }
);

chrome.webRequest.onErrorOccurred.addListener(
  (details) => {
    if (!isRecording || (currentTabId && details.tabId !== currentTabId)) return;
    if (requests[details.requestId]) {
      requests[details.requestId].status = 'error';
      requests[details.requestId].error = details.error;
      requests[details.requestId].duration = Date.now() - requests[details.requestId].startTime;
    }
    throttleBroadcast();
  },
  { urls: ['<all_urls>'] }
);

function parseRequestBody(body) {
  if (!body) return null;
  if (body.raw) {
    return body.raw.map(chunk => String.fromCharCode.apply(null, new Uint8Array(chunk.bytes))).join('');
  }
  if (body.formData) {
    return Object.entries(body.formData).map(([k, v]) => `${k}=${v.join(', ')}`).join('\n');
  }
  return null;
}

function formatFormData(body) {
  if (!body || !body.formData) return null;
  return Object.entries(body.formData).map(([k, v]) => `${k}: ${v.join(', ')}`).join('\n');
}

function throttleBroadcast() {
  if (broadcastTimeout) return;
  broadcastTimeout = setTimeout(() => {
    broadcastTimeout = null;
    broadcast();
  }, 300);
}

function broadcast() {
  const sorted = Object.values(requests).sort((a, b) => a.startTime - b.startTime);
  
  // Trim oldest requests if over limit
  if (sorted.length > MAX_REQUESTS) {
    const trimmed = sorted.slice(sorted.length - MAX_REQUESTS);
    requests = {};
    trimmed.forEach(req => {
      requests[req.id] = req;
    });
  }
  
  const toStore = Object.values(requests).sort((a, b) => a.startTime - b.startTime);
  
  chrome.storage.local.set({ requests: toStore, isRecording }, () => {
    if (chrome.runtime.lastError) {
      console.error('Storage error:', chrome.runtime.lastError);
      // If storage is full, trim more aggressively
      if (chrome.runtime.lastError.message.includes('QUOTA_BYTES')) {
        const sorted = Object.values(requests).sort((a, b) => a.startTime - b.startTime);
        const trimmed = sorted.slice(sorted.length - 500);
        requests = {};
        trimmed.forEach(req => {
          requests[req.id] = req;
        });
        chrome.storage.local.set({ requests: Object.values(requests), isRecording });
      }
    }
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.__netscope) {
    if (!isRecording) return;
    const id = `cs_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const headers = message.requestHeaders || {};
    const responseHeaders = message.responseHeaders || {};

    requests[id] = {
      id,
      url: message.url,
      method: message.method,
      type: message.type === 'fetch' ? 'fetch' : 'xmlhttprequest',
      timestamp: message.startTime,
      startTime: message.startTime,
      status: message.status,
      statusCode: message.statusCode,
      duration: message.duration,
      requestHeaders: Object.entries(headers).map(([name, value]) => ({ name, value })),
      responseHeaders: Array.isArray(responseHeaders) ? responseHeaders : Object.entries(responseHeaders).map(([name, value]) => ({ name, value })),
      responseSize: message.responseSize || 0,
      requestBody: message.requestBody || '',
      responseBody: message.responseBody || '',
      error: message.error || null,
    };

    throttleBroadcast();
    return;
  }

  if (message.action === 'getRequests') {
    sendResponse(Object.values(requests).sort((a, b) => a.startTime - b.startTime));
  } else if (message.action === 'clearRequests') {
    requests = {};
    chrome.storage.local.remove('requests');
    sendResponse({ success: true });
  } else if (message.action === 'toggleRecording') {
    isRecording = !isRecording;
    broadcast();
    sendResponse({ isRecording });
  } else if (message.action === 'getRecordingStatus') {
    sendResponse({ isRecording });
  }
  return true;
});

chrome.tabs.onActivated.addListener((activeInfo) => {
  currentTabId = activeInfo.tabId;
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'loading') {
    if (!currentTabId || currentTabId === tabId) {
      currentTabId = tabId;
    }
    chrome.scripting.executeScript({
      target: { tabId },
      files: ['src/content.js']
    }).catch(() => {});
  }
});
