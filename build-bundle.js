'use strict';

var fs = require('fs');
var path = require('path');

var directory = __dirname;
var output = path.resolve(directory, '..', 'index.html');
var startMarker = '<!-- BUNDLE_SCRIPTS_START -->';
var endMarker = '<!-- BUNDLE_SCRIPTS_END -->';
var files = [
  'engine.js',
  'data.js',
  'data-c1.js',
  'data-c2.js',
  'data-c3.js',
  'game.js',
  'quiz-ui.js',
  'quiz-mini.js'
];

function createBundleBlock() {
  return files.map(function (file) {
    var source = fs.readFileSync(path.join(directory, file), 'utf8').trim();
    if (/<\/script/i.test(source)) {
      throw new Error(file + ' contains a script terminator and cannot be safely embedded');
    }
    return '<script data-bundle="' + file + '">\n' + source + '\n</script>';
  }).join('\n');
}

function buildBundle(checkOnly) {
  var html = fs.readFileSync(output, 'utf8');
  var start = html.indexOf(startMarker);
  var end = html.indexOf(endMarker);
  if (start < 0 || end < 0 || end <= start) {
    throw new Error('Outer index is missing the bundle script markers');
  }

  var generated = createBundleBlock();
  var current = html.slice(start + startMarker.length, end).trim();
  if (checkOnly) {
    if (current !== generated) {
      throw new Error('Outer index bundle is out of sync. Run node .\\build-bundle.js');
    }
    return false;
  }

  var result = html.slice(0, start + startMarker.length) + '\n' +
    generated + '\n' + html.slice(end);
  fs.writeFileSync(output, result, 'utf8');
  return true;
}

if (require.main === module) {
  try {
    var updated = buildBundle(process.argv.indexOf('--check') >= 0);
    console.log(updated ? 'Built standalone outer index.' : 'Standalone outer index is up to date.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = {
  buildBundle: buildBundle
};
