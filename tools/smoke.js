'use strict';

/* Headless end-to-end smoke run for the game page.

   Usage:
     node tools/smoke.js --out trace.json      # record a trace
     node tools/smoke.js --expect trace.json   # record and compare with a saved trace

   The runner serves the project over HTTP, injects tools/smoke-seed.js and
   tools/smoke-driver.js into 1/index.html, loads it in headless Edge/Chrome and
   waits for the driver to post its trace back. Exit code 1 means the page threw
   or the trace no longer matches the expected one. */

var fs = require('fs');
var http = require('http');
var os = require('os');
var path = require('path');
var childProcess = require('child_process');

var toolsDir = __dirname;
var projectDir = path.resolve(readArgument('--project') || path.dirname(toolsDir));
var rootDir = path.dirname(projectDir);
var projectName = path.basename(projectDir);

var MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};

function readArgument(name) {
  var index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

function findBrowser() {
  var candidates = [process.env.EDGE_PATH, process.env.CHROME_PATH];
  candidates.push(
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
  );
  for (var index = 0; index < candidates.length; index++) {
    if (candidates[index] && fs.existsSync(candidates[index])) return candidates[index];
  }
  throw new Error('未找到 Edge 或 Chrome，请用 EDGE_PATH 环境变量指定浏览器路径。');
}

function createSmokePage() {
  var html = fs.readFileSync(path.join(projectDir, 'index.html'), 'utf8');
  var seed = fs.readFileSync(path.join(toolsDir, 'smoke-seed.js'), 'utf8');
  var driver = fs.readFileSync(path.join(toolsDir, 'smoke-driver.js'), 'utf8');
  html = html.replace('</head>', '<script>\n' + seed + '\n</script>\n</head>');
  html = html.replace('</body>', '<script>\n' + driver + '\n</script>\n</body>');
  if (html.indexOf('__smokeErrors') < 0) throw new Error('无法把冒烟脚本注入 index.html');
  return html;
}

function killTree(child) {
  if (!child || child.killed) return;
  try {
    childProcess.spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true
    });
  } catch (error) {
    // The browser already exited; nothing left to clean up.
  }
}

function describeEntry(entry, index) {
  return '#' + index + ' [' + entry.tag + '] mode=' + entry.mode +
    ' title=' + entry.title + ' overlay=' + entry.overlay;
}

function compareTraces(expected, actual) {
  var differences = [];
  var total = Math.max(expected.length, actual.length);
  for (var index = 0; index < total; index++) {
    var left = expected[index];
    var right = actual[index];
    if (!left || !right) {
      differences.push('trace length differs at ' + describeEntry(left || right, index));
      continue;
    }
    var keys = Object.keys(left);
    for (var keyIndex = 0; keyIndex < keys.length; keyIndex++) {
      var key = keys[keyIndex];
      if (left[key] !== right[key]) {
        differences.push(describeEntry(left, index) + ' field ' + key +
          ': expected ' + JSON.stringify(left[key]) + ', got ' + JSON.stringify(right[key]));
      }
    }
  }
  return differences;
}

function main() {
  var outFile = readArgument('--out');
  var expectFile = readArgument('--expect');
  var browser = findBrowser();
  var smokeHtml = createSmokePage();
  var resolveTrace = null;
  var rejectTrace = null;

  var server = http.createServer(function (request, response) {
    if (request.method === 'POST' && request.url === '/__smoke') {
      var chunks = [];
      request.on('data', function (chunk) { chunks.push(chunk); });
      request.on('end', function () {
        response.writeHead(204);
        response.end();
        try {
          var result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          if (resolveTrace) resolveTrace(result);
        } catch (error) {
          if (rejectTrace) rejectTrace(new Error('无法解析冒烟结果：' + error.message));
        }
      });
      return;
    }
    var urlPath;
    try {
      urlPath = decodeURIComponent((request.url || '/').split('?')[0]);
    } catch (error) {
      response.writeHead(400);
      response.end('bad request');
      return;
    }
    if (urlPath === '/' || urlPath === '/' + projectName + '/') {
      response.writeHead(302, { Location: '/' + projectName + '/index.html' });
      response.end();
      return;
    }
    if (urlPath === '/' + projectName + '/smoke.html') {
      response.writeHead(200, { 'Content-Type': MIME_TYPES['.html'], 'Cache-Control': 'no-store' });
      response.end(smokeHtml);
      return;
    }
    var filePath = path.join(rootDir, urlPath);
    if (filePath.indexOf(rootDir) !== 0 || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      response.writeHead(404);
      response.end('not found');
      return;
    }
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    fs.createReadStream(filePath).pipe(response);
  });

  server.listen(0, '127.0.0.1', function () {
    var port = server.address().port;
    var url = 'http://127.0.0.1:' + port + '/' + projectName + '/smoke.html';
    var profile = fs.mkdtempSync(path.join(os.tmpdir(), 'fogbound-smoke-'));
    var exitCode = 0;
    var tracePromise = new Promise(function (resolve, reject) {
      resolveTrace = resolve;
      rejectTrace = reject;
    });
    var child = childProcess.spawn(browser, [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-sync',
      '--mute-audio',
      '--window-size=1000,800',
      '--user-data-dir=' + profile,
      url
    ], { stdio: 'ignore', windowsHide: true });

    child.on('error', function (error) {
      if (rejectTrace) rejectTrace(error);
    });
    child.on('exit', function (code) {
      setTimeout(function () {
        if (rejectTrace) rejectTrace(new Error('浏览器提前退出（code=' + code + '）'));
      }, 500);
    });

    var timeout = new Promise(function (resolve, reject) {
      setTimeout(function () { reject(new Error('冒烟运行超时')); }, 180000);
    });

    Promise.race([tracePromise, timeout]).then(function (result) {
      killTree(child);
      console.log('smoke tags: ' + result.trace.map(function (entry) {
        return entry.tag;
      }).join(' -> '));
      if (result.errors.length) {
        exitCode = 1;
        console.error('runtime errors:');
        result.errors.forEach(function (error) { console.error('  ' + error); });
      }
      if (outFile) {
        fs.writeFileSync(path.resolve(process.cwd(), outFile),
          JSON.stringify(result, null, 2) + '\n', 'utf8');
        console.log('trace written to ' + outFile);
      }
      if (expectFile) {
        var expected = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), expectFile), 'utf8'));
        var differences = compareTraces(expected.trace, result.trace);
        if (differences.length) {
          exitCode = 1;
          console.error('trace differs from ' + expectFile + ':');
          differences.slice(0, 20).forEach(function (difference) { console.error('  ' + difference); });
          if (differences.length > 20) console.error('  ... ' + (differences.length - 20) + ' more');
        } else {
          console.log('trace matches ' + expectFile);
        }
      }
      if (exitCode === 0) console.log('smoke run passed.');
      return null;
    }, function (error) {
      killTree(child);
      exitCode = 1;
      console.error(error.message);
      return null;
    }).then(function () {
      server.close(function () {
        fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
        process.exit(exitCode);
      });
    });
  });
}

main();
