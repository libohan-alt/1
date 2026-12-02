'use strict';

var fs = require('fs');
var path = require('path');

var directory = __dirname;
var output = path.resolve(directory, '..', 'index.html');
var startMarker = '<!-- BUNDLE_SCRIPTS_START -->';
var endMarker = '<!-- BUNDLE_SCRIPTS_END -->';
var stylesheets = ['game.css', 'quiz.css', 'bundle-extra.css'];
var files = [
  'engine.js',
  'data.js',
  'data-c1.js',
  'data-c2.js',
  'data-c3.js',
  'game-renderer.js',
  'game-input.js',
  'game.js',
  'quiz-ui.js',
  'quiz-mini.js'
];

function createStylesheet() {
  return stylesheets.map(function (file) {
    return fs.readFileSync(path.join(directory, file), 'utf8').trim();
  }).join('\n\n');
}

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
  var styleMatches = html.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi) || [];
  if (styleMatches.length !== 1) {
    throw new Error('Outer index must contain exactly one inline stylesheet');
  }
  var start = html.indexOf(startMarker);
  var end = html.indexOf(endMarker);
  if (start < 0 || end < 0 || end <= start) {
    throw new Error('Outer index is missing the bundle script markers');
  }

  var generated = createBundleBlock();
  var current = html.slice(start + startMarker.length, end).trim();
  var generatedStyles = createStylesheet();
  var currentStyle = styleMatches[0].replace(/^<style\b[^>]*>/i, '').replace(/<\/style>$/i, '').trim();
  if (checkOnly) {
    if (current !== generated) {
      throw new Error('Outer index bundle is out of sync. Run node .\\build-bundle.js');
    }
    if (currentStyle !== generatedStyles) {
      throw new Error('Outer index stylesheet is out of sync. Run node .\\build-bundle.js');
    }
    return false;
  }

  var result = html.slice(0, start + startMarker.length) + '\n' +
    generated + '\n' + html.slice(end);
  result = result.replace(styleMatches[0], '<style>\n' + generatedStyles + '\n</style>');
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
