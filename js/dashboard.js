/**
 * dashboard.js
 * Dual-survey live dashboard manager with independent datasets:
 *   - Survey 01 Results (Blue/Indigo)
 *   - Survey 02 Results (Teal/Green)
 * Supports manual refresh button, loading indicator, 60s background sync,
 * and honest empty/setup states (zero fabricated statistics).
 */

(function (global) {
  'use strict';

  var activeSurvey = 'survey01';
  var fetching = { survey01: false, survey02: false };
  var autoTimer = null;

  function setLoading(loading) {
    var btn = document.getElementById('dashboard-refresh-btn');
    var icon = document.getElementById('dashboard-refresh-icon');
    var bar = document.getElementById('dashboard-loading-bar');
    if (btn) btn.disabled = loading;
    if (icon) icon.classList.toggle('is-spinning', loading);
    if (bar) bar.classList.toggle('hidden', !loading);
  }

  function showNotice(type, title, message) {
    var el = document.getElementById('dashboard-banner-' + activeSurvey);
    var tEl = document.getElementById('dashboard-banner-title-' + activeSurvey);
    var mEl = document.getElementById('dashboard-banner-msg-' + activeSurvey);
    if (!el || !tEl || !mEl) return;
    el.classList.remove('hidden', 'is-error');
    if (type === 'error') el.classList.add('is-error');
    tEl.textContent = title;
    mEl.textContent = message;
  }

  function hideNotice(surveyId) {
    var el = document.getElementById('dashboard-banner-' + surveyId);
    if (el) el.classList.add('hidden');
  }

  function updateKPIs(surveyId, data) {
    var s = (data && data.summary) || {};
    var total = Number((data && data.totalResponses) || 0);

    if (surveyId === 'survey01') {
      var exp = s.mostCommonExperience || { label: 'No data yet', count: 0, percentage: 0 };
      var loc = s.mostCommonLocation || { label: 'No data yet', count: 0, percentage: 0 };
      var chal = s.mostReportedChallenge || { label: 'No data yet', count: 0, percentage: 0 };

      setText('s1-kpi-total', String(total));
      setText('s1-kpi-exp', exp.label);
      setText('s1-kpi-exp-sub', exp.count > 0 ? exp.count + ' response(s) • ' + exp.percentage + '%' : 'Question 1');
      setText('s1-kpi-loc', loc.label);
      setText('s1-kpi-loc-sub', loc.count > 0 ? loc.count + ' response(s) • ' + loc.percentage + '%' : 'Question 3');
      setText('s1-kpi-chal', chal.label);
      setText('s1-kpi-chal-sub', chal.count > 0 ? chal.count + ' selection(s) • ' + chal.percentage + '%' : 'Question 5');
      setText('card-s1-count', total + (total === 1 ? ' response' : ' responses'));
    } else {
      var uniq = Number(s.uniqueRespondents || 0);
      var diff = s.mostCommonDifficulty || { label: 'No data yet', count: 0, percentage: 0 };
      var yes = s.trainingInterestYes || { count: 0, percentage: 0 };

      setText('s2-kpi-total', String(total));
      setText('s2-kpi-unique', String(uniq));
      setText('s2-kpi-diff', diff.label);
      setText('s2-kpi-diff-sub', diff.count > 0 ? diff.count + ' selection(s) • ' + diff.percentage + '%' : 'Question 1');
      setText('s2-kpi-training', yes.count > 0 ? yes.percentage + '%' : 'No data yet');
      setText('s2-kpi-training-sub', yes.count > 0 ? yes.count + ' answered "Yes"' : 'Question 10');
      setText('card-s2-count', total + (total === 1 ? ' response' : ' responses'));
    }
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function refresh(surveyId, showSpinner) {
    var sid = surveyId || activeSurvey;
    if (fetching[sid]) return;
    if (!global.SurveyPortalAPI.isConfigured()) {
      global.SurveyPortalCharts.renderSurvey(sid, { totalResponses: 0, questions: {} }, 'Backend URL is not configured yet.');
      return;
    }

    fetching[sid] = true;
    if (showSpinner && sid === activeSurvey) setLoading(true);

    global.SurveyPortalAPI.fetchDashboardStatistics(sid)
      .then(function (data) {
        if (!data || data.configured === false) {
          updateKPIs(sid, { totalResponses: 0, summary: {} });
          global.SurveyPortalCharts.renderSurvey(
            sid,
            { totalResponses: 0, questions: {} },
            'Complete Survey 02 setup in Google Apps Script to activate live data.'
          );
          if (sid === activeSurvey) {
            showNotice(
              'warning',
              'Survey not yet connected',
              (data && data.message) || 'Run setupSurvey02() in Google Apps Script to create and link the dedicated Form and Spreadsheet.'
            );
          }
          return;
        }
        if (data.ok === false) {
          throw new Error(data.message || 'Backend reported an error.');
        }

        hideNotice(sid);
        updateKPIs(sid, data);
        global.SurveyPortalCharts.renderSurvey(
          sid,
          data,
          'No responses recorded yet. Be the first to complete this survey.'
        );
      })
      .catch(function () {
        if (sid === activeSurvey) {
          showNotice(
            'error',
            'Unable to load latest statistics',
            'Please check your internet connection and click Refresh to try again.'
          );
        }
      })
      .finally(function () {
        fetching[sid] = false;
        if (sid === activeSurvey) setLoading(false);
      });
  }

  function selectSurvey(surveyId) {
    activeSurvey = surveyId === 'survey02' ? 'survey02' : 'survey01';

    document.querySelectorAll('.dashboard-tab-btn').forEach(function (btn) {
      var isActive = btn.getAttribute('data-dashboard-tab') === activeSurvey;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    var p1 = document.getElementById('dashboard-panel-survey01');
    var p2 = document.getElementById('dashboard-panel-survey02');
    if (p1) p1.classList.toggle('hidden', activeSurvey !== 'survey01');
    if (p2) p2.classList.toggle('hidden', activeSurvey !== 'survey02');

    refresh(activeSurvey, true);
  }

  function init() {
    global.SurveyPortalCharts.buildSkeleton('survey01');
    global.SurveyPortalCharts.buildSkeleton('survey02');

    document.querySelectorAll('.dashboard-tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectSurvey(btn.getAttribute('data-dashboard-tab'));
      });
    });

    var refreshBtn = document.getElementById('dashboard-refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () {
        refresh(activeSurvey, true);
      });
    }

    // Load both counts for homepage cards & active dashboard
    refresh('survey01', false);
    refresh('survey02', false);

    if (autoTimer) clearInterval(autoTimer);
    autoTimer = setInterval(function () {
      refresh(activeSurvey, false);
    }, global.SurveyPortalAPI.config.AUTO_REFRESH_MS);
  }

  global.SurveyPortalDashboard = {
    init: init,
    refresh: refresh,
    selectSurvey: selectSurvey
  };
})(window);
