/**
 * api.js
 * Cross-origin communication client between GitHub Pages (static frontend)
 * and the Google Apps Script Web App backend.
 *
 * Strategy:
 * - Reads (statistics, submission status, config): JSONP via <script> tag
 *   (reliable across GitHub Pages -> script.google.com -> script.googleusercontent.com)
 * - Writes (questionnaire submit): hidden <iframe> + form-encoded POST
 *   followed by verified requestId status polling via JSONP.
 * - Never fabricates statistics and never claims success without backend confirmation.
 */

(function (global) {
  'use strict';

  var API_CONFIG = {
    // Paste your deployed Google Apps Script Web App URL here (ends in /exec).
    // Example: 'https://script.google.com/macros/s/AKfycb.../exec'
    APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbyWuG_JmeIRcwmulMxqCAgmXQfBQi8VESNnRctBR8enL9oot3h1w3Ip5cxYQZ3r6OQW/exec',

    // Optional runtime override (useful for staging/testing via window.RURAL_EDU_CONFIG)
    JSONP_TIMEOUT_MS: 15000,
    POLL_INTERVAL_MS: 1800,
    POLL_MAX_ATTEMPTS: 18, // ~32 seconds total confirmation window
    AUTO_REFRESH_MS: 60000 // 60 seconds live dashboard sync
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

  function generateRequestId() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return 'req_' + global.crypto.randomUUID().replace(/-/g, '');
    }
    return (
      'req_' +
      Date.now().toString(36) +
      '_' +
      Math.random().toString(36).slice(2, 12)
    );
  }

  /**
   * Executes a read-only JSONP request against the configured Apps Script endpoint.
   */
  function jsonpRequest(params) {
    return new Promise(function (resolve, reject) {
      var baseUrl = getEndpointUrl();
      if (!isConfigured()) {
        reject(new Error('BACKEND_NOT_CONFIGURED'));
        return;
      }

      var cbName = '__ruralEduCb_' + Date.now() + '_' + (++jsonpCounter);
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

  /**
   * Fetches aggregated public dashboard statistics from Google Sheets via Apps Script.
   */
  function fetchDashboardStatistics() {
    return jsonpRequest({ action: 'stats' });
  }

  /**
   * Polls backend confirmation status for a specific submission requestId.
   */
  function fetchSubmissionStatus(requestId) {
    return jsonpRequest({ action: 'status', requestId: requestId });
  }

  /**
   * Submits the questionnaire via hidden iframe form-encoded POST and polls
   * getSubmissionStatus(requestId) until the backend explicitly confirms
   * the Google Form submission succeeded or failed.
   *
   * @param {Object} answers Map of q1..q13 answers
   * @param {string} honeypot Value of hidden website_url anti-spam input
   * @param {Function} onProgress Optional status callback for UI feedback
   */
  function submitQuestionnaire(answers, honeypot, onProgress) {
    if (!isConfigured()) {
      return Promise.reject(
        new Error(
          'The Google Apps Script backend URL is not configured yet. Please set APPS_SCRIPT_URL in js/api.js after deploying the backend.'
        )
      );
    }

    var endpoint = getEndpointUrl();
    var requestId = generateRequestId();
    var payload = JSON.stringify({
      requestId: requestId,
      answers: answers,
      website_url: honeypot || ''
    });

    if (typeof onProgress === 'function') {
      onProgress('Sending your responses to the server…');
    }

    // Remove any previous transport nodes
    var oldFrame = document.getElementById('rural-edu-submit-frame');
    var oldForm = document.getElementById('rural-edu-submit-form');
    if (oldFrame && oldFrame.parentNode) oldFrame.parentNode.removeChild(oldFrame);
    if (oldForm && oldForm.parentNode) oldForm.parentNode.removeChild(oldForm);

    var iframe = document.createElement('iframe');
    iframe.name = 'rural-edu-submit-frame';
    iframe.id = 'rural-edu-submit-frame';
    iframe.title = 'Questionnaire submission transport';
    iframe.style.display = 'none';
    document.body.appendChild(iframe);

    var hiddenForm = document.createElement('form');
    hiddenForm.id = 'rural-edu-submit-form';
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

      // Secondary confirmation listener — still validates requestId match!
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

      // Authoritative polling against getSubmissionStatus(requestId)
      function pollStatus() {
        if (done) return;
        attempts++;

        if (typeof onProgress === 'function' && attempts > 1) {
          onProgress('Waiting for Google Forms confirmation…');
        }

        fetchSubmissionStatus(requestId)
          .then(function (statusRes) {
            if (done) return;
            if (statusRes && statusRes.status === 'success' && statusRes.ok === true) {
              finish(true, statusRes);
              return;
            }
            if (statusRes && statusRes.status === 'error') {
              finish(
                false,
                new Error(statusRes.message || 'Unable to record your response.')
              );
              return;
            }
            if (attempts >= API_CONFIG.POLL_MAX_ATTEMPTS) {
              finish(
                false,
                new Error(
                  'We could not confirm your submission with Google Forms in time. Please check your connection and try again.'
                )
              );
              return;
            }
            pollTimer = setTimeout(pollStatus, API_CONFIG.POLL_INTERVAL_MS);
          })
          .catch(function () {
            if (done) return;
            if (attempts >= API_CONFIG.POLL_MAX_ATTEMPTS) {
              finish(
                false,
                new Error(
                  'Unable to reach the backend to verify your submission. Please try again.'
                )
              );
              return;
            }
            pollTimer = setTimeout(pollStatus, API_CONFIG.POLL_INTERVAL_MS);
          });
      }

      // Dispatch the hidden form POST
      try {
        hiddenForm.submit();
      } catch (submitErr) {
        finish(false, new Error('Failed to send submission request from your browser.'));
        return;
      }

      // Begin polling backend status shortly after POST dispatch
      pollTimer = setTimeout(pollStatus, 1400);
    });
  }

  global.RuralEduAPI = {
    config: API_CONFIG,
    getEndpointUrl: getEndpointUrl,
    isConfigured: isConfigured,
    fetchDashboardStatistics: fetchDashboardStatistics,
    fetchSubmissionStatus: fetchSubmissionStatus,
    submitQuestionnaire: submitQuestionnaire
  };
})(window);
