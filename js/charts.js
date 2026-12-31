/**
 * charts.js
 * Chart.js v4 visualization builder for all 13 questionnaire questions.
 * - 8 Doughnut charts: Q1, Q3, Q6, Q7, Q8, Q9, Q10, Q11, Q12 (9 total! Wait:
 *   Q1, Q3, Q6, Q7, Q8, Q9, Q10, Q11, Q12 = 9 doughnut charts;
 *   Q2, Q4, Q5, Q13 = 4 horizontal bar charts. Total = 13 charts!)
 * - Palette-harmonized colors, responsive containers, interactive tooltips
 *   showing exact counts and percentages, accessible legends, and clean empty states.
 */

(function (global) {
  'use strict';

  var PALETTE = [
    '#245C45', // Forest Green
    '#C98B68', // Terracotta
    '#78B9D0', // Sky Blue
    '#F4D58D', // Soft Yellow
    '#B7A5D6', // Lavender
    '#A8BDA2', // Sage Green
    '#3F7D63'  // Deep Meadow Green
  ];

  var CHART_SPECS = [
    { key: 'q1', num: 1, chartType: 'doughnut', title: 'Teaching Experience', fullTitle: 'What is your teaching experience?', wide: false },
    { key: 'q2', num: 2, chartType: 'bar', title: 'Subjects Taught', fullTitle: 'What subject do you teach?', wide: false },
    { key: 'q3', num: 3, chartType: 'doughnut', title: 'School Location', fullTitle: 'Where is your school located?', wide: false },
    { key: 'q4', num: 4, chartType: 'bar', title: 'Grades Taught', fullTitle: 'What grade do you teach?', wide: false, multi: true },
    { key: 'q5', num: 5, chartType: 'bar', title: 'Main Teaching Difficulties', fullTitle: 'What are the main difficulties you face when teaching in rural areas?', wide: true, tall: true, multi: true },
    { key: 'q6', num: 6, chartType: 'doughnut', title: 'Access to Teaching Materials', fullTitle: 'Do you have access to enough teaching materials?', wide: false },
    { key: 'q7', num: 7, chartType: 'doughnut', title: "Pupils' Learning Difficulties", fullTitle: 'Do pupils face difficulties understanding lessons?', wide: false },
    { key: 'q8', num: 8, chartType: 'doughnut', title: 'Rural Environment and Academic Performance', fullTitle: "Does the rural environment affect pupils' academic performance?", wide: false },
    { key: 'q9', num: 9, chartType: 'doughnut', title: 'Internet Connection', fullTitle: 'Does your school have a stable internet connection?', wide: false },
    { key: 'q10', num: 10, chartType: 'doughnut', title: 'Classroom Equipment', fullTitle: 'Are classrooms adequately equipped?', wide: false },
    { key: 'q11', num: 11, chartType: 'doughnut', title: 'Access to Technological Tools', fullTitle: 'Do you have access to technological tools such as computers and projectors?', wide: false },
    { key: 'q12', num: 12, chartType: 'doughnut', title: 'Working Conditions', fullTitle: 'How would you describe your working conditions?', wide: true },
    { key: 'q13', num: 13, chartType: 'bar', title: 'Suggested Improvements', fullTitle: 'What improvements would make teaching in rural schools easier?', wide: true, tall: true, multi: true }
  ];

  var chartInstances = {};

  function escapeHtml(text) {
    return String(text || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildCardsSkeleton() {
    var grid = document.getElementById('charts-grid');
    if (!grid) return;

    grid.innerHTML = CHART_SPECS.map(function (spec) {
      var typeTag = spec.multi
        ? '<span class="chart-tag chart-tag-multi">Multiple selection</span>'
        : spec.num === 2
        ? '<span class="chart-tag">Open response</span>'
        : '<span class="chart-tag">Single choice</span>';

      var multiNote = '';

      return (
        '<article class="chart-card ' + (spec.wide ? 'chart-card-wide' : '') + '" id="chart-card-' + spec.key + '">' +
        '  <div class="chart-card-header">' +
        '    <div class="chart-meta-row">' +
        '      <span class="chart-q-badge">Question ' + spec.num + '</span>' +
        '      <div class="chart-tags">' +
        '        ' + typeTag +
        '        <span class="chart-tag" id="chart-valid-' + spec.key + '">n = 0</span>' +
        '      </div>' +
        '    </div>' +
        '    <h3 class="chart-card-title">' + escapeHtml(spec.title) + ' — ' + escapeHtml(spec.fullTitle) + '</h3>' +
        '    ' + multiNote +
        '  </div>' +
        '  <div class="chart-body" id="chart-body-' + spec.key + '">' +
        '    <div class="chart-empty">' +
        '      <img src="assets/illustrations/empty-dashboard.svg" alt="" width="150" height="100" loading="lazy" />' +
        '      <strong>No responses available yet</strong>' +
        '      <span>Charts populate automatically once real responses are loaded.</span>' +
        '    </div>' +
        '  </div>' +
        '</article>'
      );
    }).join('');
  }

  function destroyChart(key) {
    if (chartInstances[key]) {
      chartInstances[key].destroy();
      delete chartInstances[key];
    }
  }

  function renderEmptyState(spec, subtitle) {
    destroyChart(spec.key);
    var body = document.getElementById('chart-body-' + spec.key);
    if (!body) return;
    body.innerHTML =
      '<div class="chart-empty">' +
      '  <img src="assets/illustrations/empty-dashboard.svg" alt="" width="150" height="100" loading="lazy" />' +
      '  <strong>No responses yet</strong>' +
      '  <span>' + escapeHtml(subtitle || 'Submit the questionnaire to see live analytics for this question.') + '</span>' +
      '</div>';
  }

  function renderDoughnut(spec, items, validResponses) {
    var body = document.getElementById('chart-body-' + spec.key);
    if (!body) return;

    var canvasId = 'chart-canvas-' + spec.key;
    var labels = items.map(function (it) { return it.label; });
    var counts = items.map(function (it) { return it.count; });
    var pcts = items.map(function (it) { return it.percentage; });
    var colors = items.map(function (_, idx) { return PALETTE[idx % PALETTE.length]; });

    var legendHtml =
      '<ul class="chart-legend-list">' +
      items.map(function (it, idx) {
        return (
          '<li class="chart-legend-item">' +
          '  <span class="legend-left">' +
          '    <span class="legend-swatch" style="background:' + colors[idx] + '"></span>' +
          '    <span class="legend-name">' + escapeHtml(it.label) + '</span>' +
          '  </span>' +
          '  <span class="legend-stats">' + it.count + '<span class="legend-pct">(' + it.percentage.toFixed(1) + '%)</span></span>' +
          '</li>'
        );
      }).join('') +
      '</ul>';

    if (!chartInstances[spec.key] || !document.getElementById(canvasId)) {
      destroyChart(spec.key);
      body.innerHTML =
        '<div class="chart-body-doughnut">' +
        '  <div class="canvas-wrap"><canvas id="' + canvasId + '" aria-label="' + escapeHtml(spec.title) + ' doughnut chart" role="img"></canvas></div>' +
        '  ' + legendHtml +
        '</div>';

      var ctx = document.getElementById(canvasId).getContext('2d');
      chartInstances[spec.key] = new global.Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: labels,
          datasets: [{
            data: counts,
            backgroundColor: colors,
            borderColor: '#FFFFFF',
            borderWidth: 3,
            hoverOffset: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '58%',
          animation: { duration: 550 },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#26332C',
              titleFont: { family: 'Poppins, sans-serif', size: 13, weight: '600' },
              bodyFont: { family: 'Nunito, sans-serif', size: 13, weight: '700' },
              padding: 12,
              cornerRadius: 10,
              callbacks: {
                label: function (context) {
                  var idx = context.dataIndex;
                  var count = context.parsed || 0;
                  var pct = validResponses > 0 ? ((count / validResponses) * 100).toFixed(1) : '0.0';
                  return ' ' + count + ' response(s) — ' + pct + '%';
                }
              }
            }
          }
        }
      });
    } else {
      var chart = chartInstances[spec.key];
      chart.data.labels = labels;
      chart.data.datasets[0].data = counts;
      chart.data.datasets[0].backgroundColor = colors;
      chart.options.plugins.tooltip.callbacks.label = function (context) {
        var count = context.parsed || 0;
        var pct = validResponses > 0 ? ((count / validResponses) * 100).toFixed(1) : '0.0';
        return ' ' + count + ' response(s) — ' + pct + '%';
      };
      chart.update();
      var legendEl = body.querySelector('.chart-legend-list');
      if (legendEl) legendEl.outerHTML = legendHtml;
    }
  }

  function renderHorizontalBar(spec, items, validResponses) {
    var body = document.getElementById('chart-body-' + spec.key);
    if (!body) return;

    var canvasId = 'chart-canvas-' + spec.key;
    var labels = items.map(function (it) { return it.label; });
    var counts = items.map(function (it) { return it.count; });
    var pcts = items.map(function (it) { return it.percentage; });
    var colors = items.map(function (_, idx) { return PALETTE[idx % PALETTE.length]; });

    var dynamicHeight = Math.max(spec.tall ? 310 : 250, items.length * 42 + 48);

    if (!chartInstances[spec.key] || !document.getElementById(canvasId)) {
      destroyChart(spec.key);
      body.innerHTML =
        '<div class="canvas-wrap canvas-wrap-bar" style="height:' + dynamicHeight + 'px">' +
        '  <canvas id="' + canvasId + '" aria-label="' + escapeHtml(spec.title) + ' horizontal bar chart" role="img"></canvas>' +
        '</div>';

      var ctx = document.getElementById(canvasId).getContext('2d');
      chartInstances[spec.key] = new global.Chart(ctx, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{
            label: 'Responses',
            data: counts,
            backgroundColor: colors,
            borderRadius: 8,
            borderSkipped: false,
            maxBarThickness: 34
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 550 },
          layout: {
            padding: { right: 16 }
          },
          scales: {
            x: {
              beginAtZero: true,
              ticks: {
                precision: 0,
                color: '#55665D',
                font: { family: 'Nunito, sans-serif', size: 12, weight: '700' }
              },
              grid: {
                color: 'rgba(38, 51, 44, 0.08)'
              }
            },
            y: {
              ticks: {
                color: '#26332C',
                font: { family: 'Nunito, sans-serif', size: 12, weight: '700' },
                autoSkip: false
              },
              grid: {
                display: false
              }
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#26332C',
              titleFont: { family: 'Poppins, sans-serif', size: 13, weight: '600' },
              bodyFont: { family: 'Nunito, sans-serif', size: 13, weight: '700' },
              padding: 12,
              cornerRadius: 10,
              callbacks: {
                label: function (context) {
                  var idx = context.dataIndex;
                  var count = context.parsed.x || 0;
                  var pct = pcts[idx] !== undefined
                    ? pcts[idx].toFixed(1)
                    : (validResponses > 0 ? ((count / validResponses) * 100).toFixed(1) : '0.0');
                  return ' ' + count + ' teacher(s) — ' + pct + '%' + (spec.multi ? ' of respondents' : '');
                }
              }
            }
          }
        }
      });
    } else {
      var wrap = body.querySelector('.canvas-wrap');
      if (wrap) wrap.style.height = dynamicHeight + 'px';
      var chart = chartInstances[spec.key];
      chart.data.labels = labels;
      chart.data.datasets[0].data = counts;
      chart.data.datasets[0].backgroundColor = colors;
      chart.options.plugins.tooltip.callbacks.label = function (context) {
        var idx = context.dataIndex;
        var count = context.parsed.x || 0;
        var pct = pcts[idx] !== undefined
          ? pcts[idx].toFixed(1)
          : (validResponses > 0 ? ((count / validResponses) * 100).toFixed(1) : '0.0');
        return ' ' + count + ' teacher(s) — ' + pct + '%' + (spec.multi ? ' of respondents' : '');
      };
      chart.update();
    }
  }

  function renderAll(statsData, emptyReason) {
    if (!global.Chart) return;

    var questions = (statsData && statsData.questions) || {};
    var hasAnyResponses = statsData && Number(statsData.totalResponses) > 0;

    CHART_SPECS.forEach(function (spec) {
      var qData = questions[spec.key];
      var validResponses = qData ? Number(qData.validResponses || 0) : 0;
      var badge = document.getElementById('chart-valid-' + spec.key);
      if (badge) badge.textContent = 'n = ' + validResponses;

      if (!hasAnyResponses || !qData || !Array.isArray(qData.items) || validResponses === 0) {
        renderEmptyState(spec, emptyReason);
        return;
      }

      if (spec.chartType === 'doughnut') {
        renderDoughnut(spec, qData.items, validResponses);
      } else {
        renderHorizontalBar(spec, qData.items, validResponses);
      }
    });
  }

  global.RuralEduCharts = {
    CHART_SPECS: CHART_SPECS,
    buildCardsSkeleton: buildCardsSkeleton,
    renderAll: renderAll
  };
})(window);
