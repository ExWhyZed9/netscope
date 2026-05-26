(function() {
  if (window.__netscope_injected) return;
  window.__netscope_injected = true;

  const origFetch = window.fetch;
  const origXHROpen = XMLHttpRequest.prototype.open;
  const origXHRSend = XMLHttpRequest.prototype.send;

  function sendToBackground(data) {
    try {
      chrome.runtime.sendMessage({ __netscope: true, ...data });
    } catch {
      try {
        window.postMessage({ __netscope: true, ...data }, '*');
      } catch {}
    }
  }

  // Intercept fetch
  window.fetch = async function(...args) {
    const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || String(args[0]);
    const method = args[1]?.method || 'GET';
    const body = args[1]?.body ? String(args[1].body) : null;
    const startTime = Date.now();

    try {
      const response = await origFetch.apply(this, args);
      const clone = response.clone();
      let responseBody = '';
      try {
        responseBody = await clone.text();
      } catch {}

      sendToBackground({
        type: 'fetch',
        url,
        method,
        status: response.status,
        statusCode: response.status,
        duration: Date.now() - startTime,
        requestHeaders: args[1]?.headers ? Object.fromEntries(new Headers(args[1].headers)) : {},
        requestBody: body,
        responseHeaders: Object.fromEntries(response.headers),
        responseBody: responseBody.substring(0, 50000),
        responseSize: responseBody.length,
        startTime,
      });

      return response;
    } catch (err) {
      sendToBackground({
        type: 'fetch',
        url,
        method,
        status: 'error',
        statusCode: 0,
        duration: Date.now() - startTime,
        requestBody: body,
        error: err.message,
        startTime,
      });
      throw err;
    }
  };

  // Intercept XHR
  XMLHttpRequest.prototype.open = function(method, url) {
    this.__netscope_method = method;
    this.__netscope_url = url;
    this.__netscope_startTime = Date.now();
    return origXHROpen.apply(this, arguments);
  };

  XMLHttpRequest.prototype.send = function(body) {
    const xhr = this;
    const method = xhr.__netscope_method || 'GET';
    const url = xhr.__netscope_url || '';
    const startTime = xhr.__netscope_startTime || Date.now();
    const requestBody = body ? String(body) : null;

    xhr.addEventListener('load', function() {
      sendToBackground({
        type: 'xhr',
        url,
        method,
        status: xhr.status >= 400 ? 'error' : 'success',
        statusCode: xhr.status,
        duration: Date.now() - startTime,
        requestBody: requestBody,
        responseHeaders: xhr.getAllResponseHeaders().split('\r\n').filter(Boolean).map(h => {
          const [name, ...rest] = h.split(': ');
          return { name, value: rest.join(': ') };
        }),
        responseBody: xhr.responseText?.substring(0, 50000) || '',
        responseSize: xhr.responseText?.length || 0,
        startTime,
      });
    });

    xhr.addEventListener('error', function() {
      sendToBackground({
        type: 'xhr',
        url,
        method,
        status: 'error',
        statusCode: 0,
        duration: Date.now() - startTime,
        requestBody: requestBody,
        error: 'Network error',
        startTime,
      });
    });

    return origXHRSend.apply(this, arguments);
  };
})();
