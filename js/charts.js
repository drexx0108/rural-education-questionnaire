/**
 * charts.js
 * Chart.js v4 visualization builder for BOTH surveys with distinct colour identities:
 *   - Survey 01: Blue / Indigo palette (13 charts: 9 doughnut + 4 horizontal bar)
 *   - Survey 02: Teal / Green palette (Submission history + 10 charts + Q11/Q12 written cards)
 */

(function (global) {
  'use strict';

  var PALETTES = {
    survey01: ['#3B5BDB', '#5C7CFA', '#74C0FC', '#4C6EF5', '#91A7FF', '#2B44B3', '#A5D8FF'],
    survey02: ['#0F766E', '#14B8A6', '#34D399', '#2DD4BF', '#0D9488', '#6EE7B7', '#115E59', '#99F6E4']
  };

  var SPECS = {
    survey01: [
      { key: 'q1', num: 1, type: 'doughnut', title: 'Teaching Experience', fullTitle: 'What is your teaching experience?' },
      { key: 'q2', num: 2, type: 'hbar', title: 'Subjects Taught', fullTitle: 'What subject do you teach?' },
      { key: 'q3', num: 3, type: 'doughnut', title: 'School Location', fullTitle: 'Where is your school located?' },
      { key: 'q4', num: 4, type: 'hbar', title: 'Grades Taught', fullTitle: 'What grade do you teach?', multi: true },
      { key: 'q5', num: 5, type: 'hbar', title: 'Main Teaching Difficulties', fullTitle: 'What are the main difficulties you face when teaching in rural areas?', wide: true, tall: true, multi: true },
      { key: 'q6', num: 6, type: 'doughnut', title: 'Access to Teaching Materials', fullTitle: 'Do you have access to enough teaching materials?' },
      { key: 'q7', num: 7, type: 'doughnut', title: "Pupils' Learning Difficulties", fullTitle: 'Do pupils face difficulties understanding lessons?' },
      { key: 'q8', num: 8, type: 'doughnut', title: 'Rural Environment and Academic Performance', fullTitle: "Does the rural environment affect pupils' academic performance?" },
      { key: 'q9', num: 9, type: 'doughnut', title: 'Internet Connection', fullTitle: 'Does your school have a stable internet connection?' },
      { key: 'q10', num: 10, type: 'doughnut', title: 'Classroom Equipment', fullTitle: 'Are classrooms adequately equipped?' },
      { key: 'q11', num: 11, type: 'doughnut', title: 'Access to Technological Tools', fullTitle: 'Do you have access to technological tools such as computers and projectors?' },
      { key: 'q12', num: 12, type: 'doughnut', title: 'Working Conditions', fullTitle: 'How would you describe your working conditions?', wide: true },
      { key: 'q13', num: 13, type: 'hbar', title: 'Suggested Improvements', fullTitle: 'What improvements would make teaching in rural schools easier?', wide: true, tall: true, multi: true }
    ],
    survey02: [
      { key: 'q1', num: 1, type: 'hbar', title: 'Difficulties Using Technology', fullTitle: 'What are the main difficulties you face when using technological tools?', wide: true, tall: true, multi: true },
      { key: 'q2', num: 2, type: 'doughnut', title: 'Microsoft Excel Difficulty', fullTitle: 'Do you find Microsoft Excel difficult when recording marks and preparing tables?' },
      { key: 'q3', num: 3, type: 'doughnut', title: 'PowerPoint Presentations', fullTitle: 'Do you find it challenging to create effective and attractive presentations using PowerPoint?' },
      { key: 'q4', num: 4, type: 'vbar', title: 'Equipment Impact', fullTitle: 'Does the lack of technological equipment in your school affect your ability to use these tools?' },
      { key: 'q5', num: 5, type: 'vbar', title: 'Technical Problems Frequency', fullTitle: 'Have you ever faced technical problems that prevented you from completing an educational task?' },
      { key: 'q6', num: 6, type: 'doughnut', title: 'Sufficient Teacher Training', fullTitle: 'Do you think teachers receive sufficient training to use technological tools effectively?' },
      { key: 'q7', num: 7, type: 'doughnut', title: 'Time Saving & Performance', fullTitle: 'Do technological tools help you save time and improve your teaching performance?' },
      { key: 'q8', num: 8, type: 'doughnut', title: 'Administrative Tasks', fullTitle: "Do you think using technological tools makes teachers' administrative tasks easier?" },
      { key: 'q9', num: 9, type: 'hbar', title: 'Helpful Solutions', fullTitle: 'What would help you overcome the difficulties you face?', wide: true, tall: true, multi: true },
      { key: 'q10', num: 10, type: 'doughnut', title: 'Training Interest', fullTitle: 'Would you be interested in attending training sessions about Word, Excel, and PowerPoint?', wide: true },
      { key: 'q11', num: 11, type: 'written', title: 'Personal Challenges (Written Responses)', fullTitle: 'What is the biggest challenge you personally face when using Word, Excel, or PowerPoint in your professional tasks?', wide: true },
      { key: 'q12', num: 12, type: 'written', title: 'Suggestions for Improvement (Written Responses)', fullTitle: "What suggestions would you give to improve teachers' use of technological tools in schools?", wide: true }
    ]
  };

  var instances = {};

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function destroySurveyCharts(surveyId) {
    Object.keys(instances).forEach(function (k) {
      if (k.indexOf(surveyId + '_') === 0) {
        instances[k].destroy();
        delete instances[k];
      }
    });
  }

  function buildSkeleton(surveyId) {
    var grid = document.getElementById('charts-grid-' + surveyId);
    if (!grid) return;

    var cards = [];
    if (surveyId === 'survey02') {
      cards.push(
        '<article class="chart-card chart-card-wide chart-theme-survey02" id="card-' + surveyId + '-history">' +
        '  <div class="chart-card-header">' +
        '    <div class="chart-meta-row">' +
        '      <span class="chart-q-badge">Submission History</span>' +
        '      <span class="chart-tag" id="valid-' + surveyId + '-history">0 days</span>' +
        '    </div>' +
        '    <h3 class="chart-card-title">Responses Over Time</h3>' +
        '  </div>' +
        '  <div class="chart-body" id="body-' + surveyId + '-history">' +
        '    <div class="chart-empty"><img src="assets/illustrations/empty-dashboard.svg" alt="" width="140" height="94" loading="lazy" /><strong>No submissions yet</strong><span>Submission history will appear once responses arrive.</span></div>' +
        '  </div>' +
        '</article>'
      );
    }

    (SPECS[surveyId] || []).forEach(function (spec) {
      var tag = spec.multi
        ? '<span class="chart-tag chart-tag-multi">Multiple answers</span>'
        : spec.type === 'written'
        ? '<span class="chart-tag chart-tag-written">Anonymous written responses</span>'
        : spec.key === 'q2' && surveyId === 'survey01'
        ? '<span class="chart-tag">Open response</span>'
        : '<span class="chart-tag">Single choice</span>';

      cards.push(
        '<article class="chart-card ' + (spec.wide ? 'chart-card-wide ' : '') + 'chart-theme-' + surveyId + '" id="card-' + surveyId + '-' + spec.key + '">' +
        '  <div class="chart-card-header">' +
        '    <div class="chart-meta-row">' +
        '      <span class="chart-q-badge">Question ' + spec.num + '</span>' +
        '      <div class="chart-tags">' + tag + '<span class="chart-tag" id="valid-' + surveyId + '-' + spec.key + '">n = 0</span></div>' +
        '    </div>' +
        '    <h3 class="chart-card-title">' + escapeHtml(spec.title) + ' — ' + escapeHtml(spec.fullTitle) + '</h3>' +
        '  </div>' +
        '  <div class="chart-body" id="body-' + surveyId + '-' + spec.key + '">' +
        '    <div class="chart-empty"><img src="assets/illustrations/empty-dashboard.svg" alt="" width="140" height="94" loading="lazy" /><strong>No responses yet</strong><span>Real responses will appear here once submitted.</span></div>' +
        '  </div>' +
        '</article>'
      );
    });

    grid.innerHTML = cards.join('');
  }

  function renderEmpty(idKey, bodyEl, message) {
    if (instances[idKey]) {
      instances[idKey].destroy();
      delete instances[idKey];
    }
    if (!bodyEl) return;
    bodyEl.innerHTML =
      '<div class="chart-empty">' +
      '  <img src="assets/illustrations/empty-dashboard.svg" alt="" width="140" height="94" loading="lazy" />' +
      '  <strong>No responses yet</strong>' +
      '  <span>' + escapeHtml(message || 'Real data will appear here once responses are submitted.') + '</span>' +
      '</div>';
  }

  function renderDoughnut(surveyId, spec, items, validResponses) {
    var idKey = surveyId + '_' + spec.key;
    var body = document.getElementById('body-' + surveyId + '-' + spec.key);
    if (!body) return;

    var palette = PALETTES[surveyId];
    var labels = items.map(function (it) { return it.label; });
    var counts = items.map(function (it) { return it.count; });
    var colors = items.map(function (_, i) { return palette[i % palette.length]; });
    var canvasId = 'canvas-' + idKey;

    var legendHtml =
      '<ul class="chart-legend-list">' +
      items.map(function (it, i) {
        return (
          '<li class="chart-legend-item">' +
          '  <span class="legend-left"><span class="legend-swatch" style="background:' + colors[i] + '"></span><span class="legend-name">' + escapeHtml(it.label) + '</span></span>' +
          '  <span class="legend-stats">' + it.count + '<span class="legend-pct">(' + Number(it.percentage).toFixed(1) + '%)</span></span>' +
          '</li>'
        );
      }).join('') +
      '</ul>';

    if (!instances[idKey] || !document.getElementById(canvasId)) {
      if (instances[idKey]) instances[idKey].destroy();
      body.innerHTML =
        '<div class="chart-body-doughnut">' +
        '  <div class="canvas-wrap"><canvas id="' + canvasId + '" aria-label="' + escapeHtml(spec.title) + '" role="img"></canvas></div>' +
        '  ' + legendHtml +
        '</div>';

      instances[idKey] = new global.Chart(document.getElementById(canvasId).getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: labels,
          datasets: [{ data: counts, backgroundColor: colors, borderColor: '#FFFFFF', borderWidth: 3, hoverOffset: 8 }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '58%',
          animation: { duration: 480 },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#1E293B',
              padding: 12,
              cornerRadius: 10,
              callbacks: {
                label: function (ctx) {
                  var c = ctx.parsed || 0;
                  var pct = validResponses > 0 ? ((c / validResponses) * 100).toFixed(1) : '0.0';
                  return ' ' + c + ' response(s) — ' + pct + '%';
                }
              }
            }
          }
        }
      });
    } else {
      var chart = instances[idKey];
      chart.data.labels = labels;
      chart.data.datasets[0].data = counts;
      chart.data.datasets[0].backgroundColor = colors;
      chart.options.plugins.tooltip.callbacks.label = function (ctx) {
        var c = ctx.parsed || 0;
        var pct = validResponses > 0 ? ((c / validResponses) * 100).toFixed(1) : '0.0';
        return ' ' + c + ' response(s) — ' + pct + '%';
      };
      chart.update();
      var legendEl = body.querySelector('.chart-legend-list');
      if (legendEl) legendEl.outerHTML = legendHtml;
    }
  }

  function renderBar(surveyId, spec, items, validResponses, horizontal, otherResponses) {
    var idKey = surveyId + '_' + spec.key;
    var body = document.getElementById('body-' + surveyId + '-' + spec.key);
    if (!body) return;

    var palette = PALETTES[surveyId];
    var labels = items.map(function (it) { return it.label; });
    var counts = items.map(function (it) { return it.count; });
    var pcts = items.map(function (it) { return Number(it.percentage || 0); });
    var colors = items.map(function (_, i) { return palette[i % palette.length]; });
    var canvasId = 'canvas-' + idKey;
    var height = horizontal ? Math.max(spec.tall ? 310 : 240, items.length * 42 + 44) : 260;

    var otherHtml = '';
    if (Array.isArray(otherResponses) && otherResponses.length > 0) {
      otherHtml =
        '<div class="other-notes">' +
        '  <strong>Specified "Other" responses:</strong> ' +
        otherResponses.map(function (t) { return '<span class="other-chip">' + escapeHtml(t) + '</span>'; }).join(' ') +
        '</div>';
    }

    if (!instances[idKey] || !document.getElementById(canvasId)) {
      if (instances[idKey]) instances[idKey].destroy();
      body.innerHTML =
        '<div class="canvas-wrap canvas-wrap-bar" style="height:' + height + 'px">' +
        '  <canvas id="' + canvasId + '" aria-label="' + escapeHtml(spec.title) + '" role="img"></canvas>' +
        '</div>' + otherHtml;

      instances[idKey] = new global.Chart(document.getElementById(canvasId).getContext('2d'), {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{ label: 'Responses', data: counts, backgroundColor: colors, borderRadius: 8, borderSkipped: false, maxBarThickness: 36 }]
        },
        options: {
          indexAxis: horizontal ? 'y' : 'x',
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 480 },
          scales: horizontal ? {
            x: { beginAtZero: true, ticks: { precision: 0, color: '#526277' }, grid: { color: 'rgba(30,41,59,0.08)' } },
            y: { ticks: { color: '#1E293B', autoSkip: false }, grid: { display: false } }
          } : {
            y: { beginAtZero: true, ticks: { precision: 0, color: '#526277' }, grid: { color: 'rgba(30,41,59,0.08)' } },
            x: { ticks: { color: '#1E293B' }, grid: { display: false } }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#1E293B',
              padding: 12,
              cornerRadius: 10,
              callbacks: {
                label: function (ctx) {
                  var i = ctx.dataIndex;
                  var c = horizontal ? (ctx.parsed.x || 0) : (ctx.parsed.y || 0);
                  var pct = pcts[i] !== undefined ? pcts[i].toFixed(1) : (validResponses > 0 ? ((c / validResponses) * 100).toFixed(1) : '0.0');
                  return ' ' + c + ' response(s) — ' + pct + '%';
                }
              }
            }
          }
        }
      });
    } else {
      var wrap = body.querySelector('.canvas-wrap');
      if (wrap) wrap.style.height = height + 'px';
      var chart = instances[idKey];
      chart.data.labels = labels;
      chart.data.datasets[0].data = counts;
      chart.data.datasets[0].backgroundColor = colors;
      chart.options.plugins.tooltip.callbacks.label = function (ctx) {
        var i = ctx.dataIndex;
        var c = horizontal ? (ctx.parsed.x || 0) : (ctx.parsed.y || 0);
        var pct = pcts[i] !== undefined ? pcts[i].toFixed(1) : (validResponses > 0 ? ((c / validResponses) * 100).toFixed(1) : '0.0');
        return ' ' + c + ' response(s) — ' + pct + '%';
      };
      chart.update();
      var existingOther = body.querySelector('.other-notes');
      if (existingOther) existingOther.outerHTML = otherHtml;
      else if (otherHtml) body.insertAdjacentHTML('beforeend', otherHtml);
    }
  }

  function renderHistory(surveyId, history) {
    var idKey = surveyId + '_history';
    var badge = document.getElementById('valid-' + surveyId + '-history');
    var body = document.getElementById('body-' + surveyId + '-history');
    if (!body) return;

    var list = Array.isArray(history) ? history : [];
    if (badge) badge.textContent = list.length + (list.length === 1 ? ' day' : ' days');
    if (list.length === 0) {
      renderEmpty(idKey, body, 'Submission dates will appear once responses arrive.');
      return;
    }

    var canvasId = 'canvas-' + idKey;
    var labels = list.map(function (h) { return h.date; });
    var counts = list.map(function (h) { return h.count; });

    if (!instances[idKey] || !document.getElementById(canvasId)) {
      if (instances[idKey]) instances[idKey].destroy();
      body.innerHTML = '<div class="canvas-wrap" style="height:220px"><canvas id="' + canvasId + '" aria-label="Submission history chart" role="img"></canvas></div>';
      instances[idKey] = new global.Chart(document.getElementById(canvasId).getContext('2d'), {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{ label: 'Submissions', data: counts, backgroundColor: '#0F766E', borderRadius: 6, maxBarThickness: 42 }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, ticks: { precision: 0, color: '#526277' }, grid: { color: 'rgba(30,41,59,0.08)' } },
            x: { ticks: { color: '#1E293B' }, grid: { display: false } }
          },
          plugins: { legend: { display: false } }
        }
      });
    } else {
      var chart = instances[idKey];
      chart.data.labels = labels;
      chart.data.datasets[0].data = counts;
      chart.update();
    }
  }

  function renderWrittenResponses(surveyId, spec, responses) {
    var body = document.getElementById('body-' + surveyId + '-' + spec.key);
    if (!body) return;
    var list = Array.isArray(responses) ? responses : [];
    if (list.length === 0) {
      renderEmpty(surveyId + '_' + spec.key, body, 'No written responses submitted yet.');
      return;
    }

    body.innerHTML =
      '<div class="written-list">' +
      list.map(function (item, idx) {
        var dateTag = item.date ? '<span class="written-date">' + escapeHtml(item.date) + '</span>' : '';
        return (
          '<blockquote class="written-card">' +
          '  <div class="written-meta"><span class="written-index">Response #' + (list.length - idx) + '</span>' + dateTag + '</div>' +
          '  <p>' + escapeHtml(item.text).replace(/\n/g, '<br />') + '</p>' +
          '</blockquote>'
        );
      }).join('') +
      '</div>';
  }

  function renderSurvey(surveyId, statsData, emptyMessage) {
    if (!global.Chart) return;
    var questions = (statsData && statsData.questions) || {};
    var hasAny = statsData && Number(statsData.totalResponses) > 0;

    if (surveyId === 'survey02') {
      renderHistory(surveyId, statsData ? statsData.submissionHistory : []);
    }

    (SPECS[surveyId] || []).forEach(function (spec) {
      var qData = questions[spec.key];
      var valid = qData ? Number(qData.validResponses || 0) : 0;
      var badge = document.getElementById('valid-' + surveyId + '-' + spec.key);
      if (badge) badge.textContent = 'n = ' + valid;

      if (spec.type === 'written') {
        renderWrittenResponses(surveyId, spec, qData ? qData.responses : []);
        return;
      }

      if (!hasAny || !qData || !Array.isArray(qData.items) || valid === 0) {
        renderEmpty(surveyId + '_' + spec.key, document.getElementById('body-' + surveyId + '-' + spec.key), emptyMessage);
        return;
      }

      if (spec.type === 'doughnut') {
        renderDoughnut(surveyId, spec, qData.items, valid);
      } else if (spec.type === 'vbar') {
        renderBar(surveyId, spec, qData.items, valid, false, null);
      } else {
        renderBar(surveyId, spec, qData.items, valid, true, qData.otherResponses || null);
      }
    });
  }

  global.SurveyPortalCharts = {
    SPECS: SPECS,
    buildSkeleton: buildSkeleton,
    renderSurvey: renderSurvey,
    destroySurveyCharts: destroySurveyCharts
  };
})(window);
