'use strict';

var SKIP_DIR = { 'node_modules': true, '.git': true, 'dist': true, 'vendor': true };
var INTENT_ORDER = [
  'Draft', 'Ready', 'In Elaboration', 'Elaborated', 'In Progress',
  'Implemented', 'Deferred', 'Cancelled'
];

function field(text, name) {
  var match = text.match(new RegExp('^\\*\\*' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ':\\*\\*\\s*(.+)$', 'im'));
  return match ? match[1].trim() : '';
}

function heading(text) {
  var match = text.match(/^#\s+(.+)$/m);
  return match ? match[1].replace(/^(Intent|Unit|Bolt|Skill):\s*/i, '').trim() : '';
}

function sectionParagraph(text, title) {
  var match = text.match(new RegExp('(?:^|\\n)## ' + title + '\\r?\\n([\\s\\S]*?)(?=\\n## |$)', 'i'));
  if (!match) return '';
  var para = (match[1].trim().split(/\n\s*\n/)[0] || '');
  return para.replace(/\s+/g, ' ').trim();
}

function linkText(cell) {
  var match = String(cell || '').match(/\[([^\]]+)\]/);
  var raw = (match ? match[1] : String(cell || '')).trim();
  if (raw.indexOf('/') === -1) return raw;
  return raw.split('/').pop().replace(/\.md$/i, '');
}

function tableRows(text, header) {
  var lines = text.split(/\r?\n/);
  var start = -1;
  for (var i = 0; i < lines.length; i++) {
    if (lines[i].toLowerCase().indexOf(header.toLowerCase()) !== -1 && lines[i].indexOf('|') !== -1) {
      start = i;
      break;
    }
  }
  if (start === -1) return [];
  var rows = [];
  for (var j = start + 2; j < lines.length; j++) {
    var line = lines[j].trim();
    if (!line.startsWith('|')) break;
    var cells = line.split('|').slice(1, -1).map(function (cell) { return cell.trim(); });
    if (cells.length) rows.push(cells);
  }
  return rows;
}

function isPlaceholder(value) {
  var v = (value || '').trim();
  if (!v) return true;
  if (v === '—' || v === '-' || v === 'YYYY-MM-DD') return true;
  if (v.indexOf('[') !== -1 || v.indexOf(']') !== -1) return true;
  return false;
}

function showEstimate(value) {
  if (isPlaceholder(value) || /^not estimated$/i.test(value.trim())) return 'Not estimated';
  return value.trim();
}

function showDate(value) {
  if (isPlaceholder(value)) return '—';
  return value.trim();
}

function statusKind(status) {
  var s = (status || '').toLowerCase();
  if (/implement|done/.test(s)) return 'done';
  if (/progress|elaborat/.test(s)) return 'active';
  if (/block|cancel|fail/.test(s)) return 'bad';
  return 'wait';
}

function norm(path) {
  return String(path || '').replace(/\\/g, '/').replace(/^\/+/, '');
}

function ignored(path) {
  return norm(path).split('/').some(function (part) { return SKIP_DIR[part]; });
}

function frameworkRoots(files) {
  var roots = {};
  files.forEach(function (file) {
    var path = norm(file.path);
    if (ignored(path)) return;
    var marker = '/ops/inception/intents/';
    var padded = '/' + path;
    var at = padded.indexOf(marker);
    if (at === -1) return;
    var root = padded.slice(1, at);
    roots[root] = true;
  });
  return Object.keys(roots);
}

function under(path, root, rest) {
  var full = root ? root + '/' + rest : rest;
  return norm(path) === full || norm(path).indexOf(full) === 0;
}

function artifactName(path) {
  var base = norm(path).split('/').pop();
  return base.replace(/\.md$/i, '');
}

function included(path) {
  var base = norm(path).split('/').pop().toLowerCase();
  return base !== '_template.md' && base !== 'readme.md' && /\.md$/i.test(base);
}

function parseBoard(files, root) {
  var skills = [];
  var intents = [];
  var units = [];
  var bolts = [];

  files.forEach(function (file) {
    var path = norm(file.path);
    if (ignored(path) || !included(path)) return;
    var text = file.text || '';

    if (under(path, root, 'skills/') && path.split('/').length === (root ? root.split('/').length + 2 : 2)) {
      skills.push({
        name: heading(text) || artifactName(path),
        purpose: (text.match(/^\*\*Purpose:\*\*\s*(.+)$/im) || [])[1] || sectionParagraph(text, 'Purpose') || '',
        file: path
      });
      return;
    }

    if (under(path, root, 'ops/inception/intents/')) {
      intents.push({
        name: heading(text) || artifactName(path),
        status: field(text, 'Status').split('|')[0].trim(),
        date: field(text, 'Date'),
        owner: field(text, 'Owner'),
        estimate: showEstimate(field(text, 'Estimate')),
        completion: showDate(field(text, 'Completion date')),
        risk: field(text, 'AI Risk').split('|')[0].trim(),
        what: sectionParagraph(text, 'What'),
        units: tableRows(text, '| Unit |').map(function (cells) {
          return { name: linkText(cells[0]), status: cells[1] || '', bolt: linkText(cells[2] || '') };
        }),
        file: path
      });
      return;
    }

    if (under(path, root, 'ops/build/units/')) {
      units.push({
        name: heading(text) || artifactName(path),
        status: field(text, 'Status').split('|')[0].trim(),
        intent: linkText(field(text, 'Intent')),
        bolt: linkText(field(text, 'Bolt')),
        priority: field(text, 'Priority').split('|')[0].trim(),
        context: sectionParagraph(text, 'Context'),
        file: path
      });
      return;
    }

    if (under(path, root, 'ops/build/bolts/')) {
      bolts.push({
        name: heading(text) || artifactName(path),
        status: field(text, 'Status').split('|')[0].trim(),
        type: field(text, 'Bolt Type').split('|')[0].trim(),
        goal: field(text, 'Goal'),
        start: showDate(field(text, 'Start date')),
        target: showDate(field(text, 'Target date')),
        completed: showDate(field(text, 'Completed date')),
        units: tableRows(text, '| # |').map(function (cells) {
          return { name: linkText(cells[1] || cells[0]), status: cells[2] || '', priority: cells[3] || '' };
        }),
        file: path
      });
    }
  });

  skills.sort(byName);
  intents.sort(byName);
  units.sort(byName);
  bolts.sort(byName);
  return { root: root || '(framework root)', skills: skills, intents: intents, units: units, bolts: bolts };
}

function byName(a, b) { return a.name.localeCompare(b.name); }

function el(tag, attrs, children) {
  var node = document.createElement(tag);
  Object.keys(attrs || {}).forEach(function (key) {
    if (key === 'class') node.className = attrs[key];
    else if (key === 'text') node.textContent = attrs[key];
    else node.setAttribute(key, attrs[key]);
  });
  (children || []).forEach(function (child) { if (child) node.appendChild(child); });
  return node;
}

function statusPill(status) {
  return el('span', { class: 'status ' + statusKind(status), text: status || 'Unset' });
}

function matches(item, query) {
  if (!query) return true;
  return JSON.stringify(item).toLowerCase().indexOf(query) !== -1;
}

function renderSkills(board, query) {
  var items = board.skills.filter(function (item) { return matches(item, query); });
  if (!items.length) return el('p', { class: 'empty', text: 'No skills found under skills/.' });
  return el('div', { class: 'stack' }, items.map(function (skill) {
    return el('article', { class: 'card' }, [
      el('h3', { text: skill.name }),
      skill.purpose ? el('p', { class: 'purpose', text: skill.purpose }) : null,
      el('p', { class: 'file', text: skill.file })
    ]);
  }));
}

function renderIntents(board, query) {
  var items = board.intents.filter(function (item) { return matches(item, query); });
  if (!items.length) return el('p', { class: 'empty', text: 'No intents found under ops/inception/intents/.' });
  var groups = {};
  items.forEach(function (intent) {
    var key = intent.status || 'Unset';
    (groups[key] = groups[key] || []).push(intent);
  });
  var keys = Object.keys(groups).sort(function (a, b) {
    var ia = INTENT_ORDER.indexOf(a);
    var ib = INTENT_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  return el('div', {}, keys.map(function (key) {
    return el('section', { class: 'group' }, [
      el('h2', { text: key }),
      el('div', { class: 'stack' }, groups[key].map(intentCard))
    ]);
  }));
}

function intentCard(intent) {
  return el('article', { class: 'card' }, [
    el('div', { class: 'card-head' }, [
      el('h3', { text: intent.name }),
      statusPill(intent.status)
    ]),
    el('div', { class: 'facts' }, [
      fact('Estimate', intent.estimate),
      fact('Completion', intent.completion)
    ]),
    intent.what ? el('p', { class: 'what', text: intent.what }) : null,
    intent.units.length ? el('div', { class: 'chips' }, intent.units.map(function (unit) {
      return el('span', { class: 'chip', text: unit.name + (unit.status ? ' · ' + unit.status : '') });
    })) : null,
    el('p', { class: 'file', text: intent.file })
  ]);
}

function fact(label, value) {
  return el('div', { class: 'fact' }, [
    el('span', { text: label }),
    el('b', { text: value || '—' })
  ]);
}

function renderUnits(board, query) {
  var items = board.units.filter(function (item) { return matches(item, query); });
  if (!items.length) return el('p', { class: 'empty', text: 'No units found under ops/build/units/.' });
  var groups = {};
  items.forEach(function (unit) {
    var key = unit.intent || 'No intent';
    (groups[key] = groups[key] || []).push(unit);
  });
  return el('div', {}, Object.keys(groups).sort().map(function (key) {
    return el('section', { class: 'group' }, [
      el('h2', { text: key }),
      el('div', { class: 'stack' }, groups[key].map(function (unit) {
        return el('article', { class: 'card' }, [
          el('div', { class: 'card-head' }, [
            el('h3', { text: unit.name }),
            statusPill(unit.status)
          ]),
          el('p', { class: 'purpose', text: [unit.priority, unit.bolt].filter(Boolean).join(' · ') }),
          unit.context ? el('p', { class: 'what', text: unit.context }) : null,
          el('p', { class: 'file', text: unit.file })
        ]);
      }))
    ]);
  }));
}

function renderBolts(board, query) {
  var items = board.bolts.filter(function (item) { return matches(item, query); });
  if (!items.length) return el('p', { class: 'empty', text: 'No bolts found under ops/build/bolts/.' });
  return el('div', { class: 'stack' }, items.map(function (bolt) {
    return el('article', { class: 'card' }, [
      el('div', { class: 'card-head' }, [
        el('h3', { text: bolt.name }),
        statusPill(bolt.status)
      ]),
      el('div', { class: 'facts' }, [
        fact('Start', bolt.start),
        fact('Target', bolt.target),
        fact('Completed', bolt.completed)
      ]),
      bolt.goal ? el('p', { class: 'goal', text: bolt.goal }) : null,
      bolt.units.length ? el('div', { class: 'chips' }, bolt.units.map(function (unit) {
        return el('span', { class: 'chip', text: unit.name + (unit.status ? ' · ' + unit.status : '') });
      })) : null,
      el('p', { class: 'file', text: bolt.file })
    ]);
  }));
}

var state = { board: null, view: 'intents', query: '' };

function paint() {
  var board = document.getElementById('board');
  var summary = document.getElementById('summary');
  var switcher = document.getElementById('switcher');
  board.textContent = '';
  if (!state.board) {
    summary.hidden = true;
    switcher.hidden = true;
    return;
  }
  summary.hidden = false;
  switcher.hidden = false;
  summary.textContent = '';
  [
    [state.board.skills.length, 'Skills installed'],
    [state.board.intents.length, 'Intents written'],
    [state.board.units.length, 'Units broken down'],
    [state.board.bolts.length, 'Bolts planned']
  ].forEach(function (pair) {
    summary.appendChild(el('div', { class: 'stat' }, [
      el('b', { text: String(pair[0]) }),
      el('span', { text: pair[1] })
    ]));
  });
  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.setAttribute('aria-selected', tab.getAttribute('data-view') === state.view ? 'true' : 'false');
  });
  var views = { skills: renderSkills, intents: renderIntents, units: renderUnits, bolts: renderBolts };
  board.appendChild(views[state.view](state.board, state.query));
}

function useRoot(files, root, label) {
  state.board = parseBoard(files, root);
  var source = document.getElementById('source');
  source.textContent = 'Reading ' + (label || state.board.root) + '. Choose the folder again after the files change.';
  paint();
}

function loadFiles(files) {
  var list = files.filter(function (file) { return !ignored(file.path); });
  var roots = frameworkRoots(list);
  var source = document.getElementById('source');
  if (!roots.length) {
    state.board = null;
    paint();
    source.textContent = 'That folder has no installed framework. Expected ops/inception/intents/ and skills/.';
    return;
  }
  if (roots.length === 1) {
    useRoot(list, roots[0], roots[0] || 'the selected framework folder');
    return;
  }
  state.board = null;
  paint();
  source.textContent = 'More than one framework folder is in this directory. Choose one.';
  var chooser = el('div', { class: 'roots' }, roots.map(function (root) {
    var button = el('button', { type: 'button', text: root });
    button.addEventListener('click', function () { useRoot(list, root, root); });
    return button;
  }));
  source.appendChild(chooser);
}

function readFileList(fileList) {
  var files = Array.prototype.slice.call(fileList);
  return Promise.all(files.map(function (file) {
    var path = file.webkitRelativePath || file.name;
    return file.text().then(function (text) { return { path: path, text: text }; });
  }));
}

function boot() {
  document.getElementById('picker').addEventListener('change', function (event) {
    readFileList(event.target.files).then(loadFiles);
  });
  document.querySelectorAll('.tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      state.view = tab.getAttribute('data-view');
      paint();
    });
  });
  document.getElementById('filter').addEventListener('input', function (event) {
    state.query = event.target.value.trim().toLowerCase();
    paint();
  });
}

var api = {
  field: field,
  parseBoard: parseBoard,
  frameworkRoots: frameworkRoots,
  showEstimate: showEstimate,
  showDate: showDate
};

if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') {
  window.IDFVisualize = api;
  window.IDFVisualize.loadFiles = loadFiles;
  document.addEventListener('DOMContentLoaded', boot);
}
