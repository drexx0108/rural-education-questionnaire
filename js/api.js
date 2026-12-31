/**
 * api.js
 * Unified cross-origin communication client between GitHub Pages and the
 * Google Apps Script Web App backend for BOTH surveys ('survey01' and 'survey02').
 *
 * Strategy:
 * - Reads (statistics, status, config): JSONP via <script> tag
 * - Writes (submissions): hidden <iframe> + form-encoded POST + verified
 *   requestId status polling via JSONP
 * - Never fabricates statistics and never claims success without backend confirmation.
 */

(function (global) {
  'use strict';

  var API_CONFIG = {
    // Live deployed Google Apps Script Web App URL (ends in /exec)
    APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbyWuG_JmeIRcwmulMxqCAgmXQfBQi8VESNnRctBR8enL9oot3h1w3Ip5cxYQZ3r6OQW/exec',
    JSONP_TIMEOUT_MS: 16000,
    POLL_INTERVAL_MS: 1800,
    POLL_MAX_ATTEMPTS: 20,
    AUTO_REFRESH_MS: 60000
  };

  var jsonpCounter = 0;

  function getEndpointUrl() {
    if (global.RURAL_EDU_CONFIG && global.RURAL_EDU_CONFIG.APPS_SCRIPT_URL) {
      return String(global.RURAL_EDU_CONFIG.APPS_SCRIPT_URL).trim();
    }
    return String(API_CONFIG.APPS_SCRIPT_URL || '').trim();
  }

  function isConfigured() {
    var url = getEndpointUrl();
    return /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(?:\?.*)?$/i.test(url) ||
           /^http:\/\/localhost:\d+\//i.test(url) ||
           /^http:\/\/127\.0\.0\.1:\d+\//i.test(url);
  }

  function generateRequestId(surveyId) {
    var prefix = (surveyId || 's1') + '_';
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return 'req_' + prefix + global.crypto.randomUUID().replace(/-/g, '');
    }
    return 'req_' + prefix + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12);
  }

  function jsonpRequest(params) {
    return new Promise(function (resolve, reject) {
      var baseUrl = getEndpointUrl();
      if (!isConfigured()) {
        reject(new Error('BACKEND_NOT_CONFIGURED'));
        return;
      }

      var cbName = '__surveyPortalCb_' + Date.now() + '_' + (++jsonpCounter);
      var script = document.createElement('script');
      var settled = false;
      var timer = null;

      function cleanup() {
        if (timer) clearTimeout(timer);
        if (script.parentNode) script.parentNode.removeChild(script);
        try {
          delete global[cbName];
        } catch (err) {
          global[cbName] = undefined;
        }
      }

      global[cbName] = function (data) {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(data);
      };

      script.onerror = function () {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('NETWORK_ERROR'));
      };

      var queryParts = ['callback=' + encodeURIComponent(cbName), '_ts=' + Date.now()];
      Object.keys(params || {}).forEach(function (key) {
        if (params[key] !== undefined && params[key] !== null) {
          queryParts.push(encodeURIComponent(key) + '=' + encodeURIComponent(params[key]));
        }
      });

      var separator = baseUrl.indexOf('?') === -1 ? '?' : '&';
      script.src = baseUrl + separator + queryParts.join('&');
      script.async = true;

      timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('REQUEST_TIMEOUT'));
      }, API_CONFIG.JSONP_TIMEOUT_MS);

      document.head.appendChild(script);
    });
  }

  function fetchDashboardStatistics(surveyId) {
    return jsonpRequest({ action: 'stats', surveyId: surveyId || 'survey01' });
  }

  function fetchSubmissionStatus(requestId) {
    return jsonpRequest({ action: 'status', requestId: requestId });
  }

  /**
   * Submits either survey01 or survey02 via hidden-iframe form-encoded POST
   * and verifies completion via requestId status polling.
   */
  function submitQuestionnaire(surveyId, respondentName, answers, honeypot, onProgress) {
    if (!isConfigured()) {
      return Promise.reject(new Error('The backend URL is not configured.'));
    }

    var sid = surveyId || 'survey01';
    var endpoint = getEndpointUrl();
    var requestId = generateRequestId(sid);
    var payload = JSON.stringify({
      surveyId: sid,
      respondentName: String(respondentName || '').trim(),
      requestId: requestId,
      answers: answers,
      website_url: honeypot || ''
    });

    if (typeof onProgress === 'function') {
      onProgress('Sending your responses securely…');
    }

    var oldFrame = document.getElementById('survey-submit-frame');
    var oldForm = document.getElementById('survey-submit-form');
    if (oldFrame && oldFrame.parentNode) oldFrame.parentNode.removeChild(oldFrame);
    if (oldForm && oldForm.parentNode) oldForm.parentNode.removeChild(oldForm);

    var iframe = document.createElement('iframe');
    iframe.name = 'survey-submit-frame';
    iframe.id = 'survey-submit-frame';
    iframe.title = 'Survey submission transport';
    iframe.style.display = 'none';
    document.body.appendChild(iframe);

    var hiddenForm = document.createElement('form');
    hiddenForm.id = 'survey-submit-form';
    hiddenForm.method = 'POST';
    hiddenForm.action = endpoint;
    hiddenForm.target = iframe.name;
    hiddenForm.enctype = 'application/x-www-form-urlencoded';
    hiddenForm.style.display = 'none';

    var input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'payload';
    input.value = payload;
    hiddenForm.appendChild(input);
    document.body.appendChild(hiddenForm);

    return new Promise(function (resolve, reject) {
      var done = false;
      var pollTimer = null;
      var attempts = 0;

      function finish(isSuccess, value) {
        if (done) return;
        done = true;
        if (pollTimer) clearTimeout(pollTimer);
        global.removeEventListener('message', handlePostMessage);
        setTimeout(function () {
          if (hiddenForm.parentNode) hiddenForm.parentNode.removeChild(hiddenForm);
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 500);
        if (isSuccess) resolve(value);
        else reject(value);
      }

      function handlePostMessage(event) {
        var msg = event && event.data;
        if (!msg || msg.source !== 'rural-edu-gas' || !msg.result) return;
        var res = msg.result;
        if (res.requestId && res.requestId !== requestId) return;

        if (res.status === 'success' && res.ok === true) {
          finish(true, res);
        } else if (res.status === 'error') {
          finish(false, new Error(res.message || 'Submission rejected by the server.'));
        }
      }

      global.addEventListener('message', handlePostMessage);

      function pollStatus() {
        if (done) return;
        attempts++;

        if (typeof onProgress === 'function' && attempts > 1) {
          onProgress('Waiting for confirmation…');
        }

        fetchSubmissionStatus(requestId)
          .then(function (statusRes) {
            if (done) return;
            if (statusRes && statusRes.status === 'success' && statusRes.ok === true) {
              finish(true, statusRes);
              return;
            }
            if (statusRes && statusRes.status === 'error') {
              finish(false, new Error(statusRes.message || 'Unable to record your response.'));
              return;
            }
            if (attempts >= API_CONFIG.POLL_MAX_ATTEMPTS) {
              finish(false, new Error('We could not confirm your submission in time. Your answers are preserved — please try again.'));
              return;
            }
            pollTimer = setTimeout(pollStatus, API_CONFIG.POLL_INTERVAL_MS);
          })
          .catch(function () {
            if (done) return;
            if (attempts >= API_CONFIG.POLL_MAX_ATTEMPTS) {
              finish(false, new Error('Unable to reach the backend to verify your submission. Your answers are preserved — please try again.'));
              return;
            }
            pollTimer = setTimeout(pollStatus, API_CONFIG.POLL_INTERVAL_MS);
          });
      }

      try {
        hiddenForm.submit();
      } catch (err) {
        finish(false, new Error('Failed to send submission request from your browser.'));
        return;
      }

      pollTimer = setTimeout(pollStatus, 1400);
    });
  }

  global.SurveyPortalAPI = {
    config: API_CONFIG,
    getEndpointUrl: getEndpointUrl,
    isConfigured: isConfigured,
    fetchDashboardStatistics: fetchDashboardStatistics,
    fetchSubmissionStatus: fetchSubmissionStatus,
    submitQuestionnaire: submitQuestionnaire
  };
})(window);
