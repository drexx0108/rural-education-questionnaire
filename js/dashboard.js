/**
 * dashboard.js
 * Controls live synchronization between the dashboard UI, homepage preview,
 * and the Google Apps Script aggregated statistics endpoint.
 * - Auto-refreshes every 60 seconds without overlapping requests
 * - Manual refresh button
 * - Last updated timestamp
 * - Honest empty, unconfigured, loading, and error states (zero fake data)
 */

(function (global) {
  'use strict';

  var isFetching = false;
  var autoRefreshTimer = null;

  function formatTimestamp(isoString) {
    try {
      var d = isoString ? new Date(isoString) : new Date();
      return d.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (err) {
      return 'Just now';
    }
  }

  function setSyncState(state, label) {
    var badge = document.getElementById('sync-status-badge');
    var labelEl = document.getElementById('sync-status-label');
    if (badge) {
      badge.classList.remove('live', 'warning', 'error');
      if (state) badge.classList.add(state);
    }
    if (labelEl) labelEl.textContent = label;
  }

  function showBanner(type, title, message) {
    var banner = document.getElementById('dashboard-banner');
    var titleEl = document.getElementById('dashboard-banner-title');
    var msgEl = document.getElementById('dashboard-banner-message');
    if (!banner || !titleEl || !msgEl) return;

    banner.classList.remove('hidden', 'is-error');
    if (type === 'error') banner.classList.add('is-error');
    titleEl.textContent = title;
    msgEl.textContent = message;
  }

  function hideBanner() {
    var banner = document.getElementById('dashboard-banner');
    if (banner) banner.classList.add('hidden');
  }

  function setLoadingUI(loading) {
    var loadingBar = document.getElementById('dashboard-loading-bar');
    var refreshBtn = document.getElementById('manual-refresh-btn');
    var refreshIcon = document.getElementById('refresh-icon');

    if (loadingBar) loadingBar.classList.toggle('hidden', !loading);
    if (refreshBtn) refreshBtn.disabled = loading;
    if (refreshIcon) refreshIcon.classList.toggle('is-spinning', loading);
  }

  function updateSummaryUI(data) {
    var summary = (data && data.summary) || {};
    var total = Number(data && data.totalResponses ? data.totalResponses : 0);

    var exp = summary.mostCommonExperience || { label: 'No data yet', count: 0, percentage: 0 };
    var loc = summary.mostCommonLocation || { label: 'No data yet', count: 0, percentage: 0 };
    var chal = summary.mostReportedChallenge || { label: 'No data yet', count: 0, percentage: 0 };

    // Dashboard KPI cards
    var kpiTotal = document.getElementById('kpi-total-responses');
    var kpiExp = document.getElementById('kpi-common-experience');
    var kpiExpSub = document.getElementById('kpi-experience-sub');
    var kpiLoc = document.getElementById('kpi-common-location');
    var kpiLocSub = document.getElementById('kpi-location-sub');
    var kpiChal = document.getElementById('kpi-common-challenge');
    var kpiChalSub = document.getElementById('kpi-challenge-sub');

    if (kpiTotal) kpiTotal.textContent = String(total);
    if (kpiExp) kpiExp.textContent = exp.label;
    if (kpiExpSub) {
      kpiExpSub.textContent = exp.count > 0 ? exp.count + ' response(s) • ' + exp.percentage + '%' : 'Question 1';
    }
    if (kpiLoc) kpiLoc.textContent = loc.label;
    if (kpiLocSub) {
      kpiLocSub.textContent = loc.count > 0 ? loc.count + ' response(s) • ' + loc.percentage + '%' : 'Question 3';
    }
    if (kpiChal) kpiChal.textContent = chal.label;
    if (kpiChalSub) {
      kpiChalSub.textContent = chal.count > 0 ? chal.count + ' selection(s) • ' + chal.percentage + '%' : 'Question 5';
    }

    // Homepage preview card
    var pTotal = document.getElementById('preview-total');
    var pExp = document.getElementById('preview-experience');
    var pLoc = document.getElementById('preview-location');
    var pChal = document.getElementById('preview-challenge');
    var pNote = document.getElementById('preview-status-note');

    if (pTotal) pTotal.textContent = String(total);
    if (pExp) pExp.textContent = exp.label;
    if (pLoc) pLoc.textContent = loc.label;
    if (pChal) pChal.textContent = chal.label;
    if (pNote) {
      pNote.textContent = '';
    }
  }

  function applyUnconfiguredState() {
    setSyncState('warning', 'Setup required');
    showBanner(
      'warning',
      'Live Google Sheets connection is ready to configure',
      'No fabricated statistics are displayed. Deploy the Apps Script files in /backend/, link your existing Google Form and Sheets IDs, and paste the Web App URL into js/api.js to activate live data.'
    );

    var pNote = document.getElementById('preview-status-note');
    if (pNote) {
      pNote.textContent =
        'Live feed not yet configured — real statistics appear once APPS_SCRIPT_URL is set in js/api.js.';
    }

    var lastEl = document.getElementById('last-updated-text');
    if (lastEl) lastEl.textContent = 'Last updated: awaiting configuration';

    global.RuralEduCharts.renderAll(
      { totalResponses: 0, questions: {} },
      'Connect the Google Apps Script backend to display live results.'
    );
  }

  function refresh(forceManual) {
    if (isFetching) return;

    if (!global.RuralEduAPI.isConfigured()) {
      applyUnconfiguredState();
      return;
    }

    isFetching = true;
    setLoadingUI(true);
    if (forceManual) {
      setSyncState('', 'Refreshing…');
    }

    global.RuralEduAPI.fetchDashboardStatistics()
      .then(function (data) {
        if (!data || data.configured === false) {
          applyUnconfiguredState();
          return;
        }
        if (data.ok === false) {
          throw new Error(data.message || 'Backend reported an error.');
        }

        hideBanner();
        updateSummaryUI(data);
        global.RuralEduCharts.renderAll(
          data,
          'No responses recorded yet. Be the first teacher to complete the questionnaire.'
        );

        var lastEl = document.getElementById('last-updated-text');
        if (lastEl) {
          lastEl.textContent = 'Last updated: ' + formatTimestamp(data.lastUpdated);
        }
        setSyncState('live', 'Live • Auto-refresh 60s');
      })
      .catch(function (err) {
        if (err && err.message === 'BACKEND_NOT_CONFIGURED') {
          applyUnconfiguredState();
          return;
        }
        setSyncState('error', 'Connection issue');
        showBanner(
          'error',
          'Unable to reach the live analytics backend',
          'Could not retrieve the latest aggregated statistics. Please check your internet connection and try again.'
        );
        var pNote = document.getElementById('preview-status-note');
        if (pNote) {
          pNote.textContent = 'Unable to connect to the live Google Sheets feed right now.';
        }
      })
      .finally(function () {
        isFetching = false;
        setLoadingUI(false);
      });
  }

  function init() {
    global.RuralEduCharts.buildCardsSkeleton();

    var refreshBtn = document.getElementById('manual-refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () {
        refresh(true);
      });
    }

    // Initial load
    refresh(false);

    // Automatic refresh every 60 seconds (never overlaps because of isFetching guard)
    if (autoRefreshTimer) clearInterval(autoRefreshTimer);
    autoRefreshTimer = setInterval(function () {
      refresh(false);
    }, global.RuralEduAPI.config.AUTO_REFRESH_MS);
  }

  global.RuralEduDashboard = {
    init: init,
    refresh: refresh
  };
})(window);
