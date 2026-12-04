'use strict';

/* 页面与源码结构检查入口。

   源码内容由 verify/support.js 按 sources.js 的真实加载顺序拼接，运行时的
   渲染器/输入/题库检查在 verify/runtime-checks.js 中。用法：
     node verify-pages.js                                  */

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var support = require('./verify/support.js');
var runtimeChecks = require('./verify/runtime-checks.js');
var unitChecks = require('./verify/unit-checks.js');

var sources = support.sources;
var bundleFiles = sources.bundleFiles;
var embeddedScripts = sources.embeddedScripts;
var rootHtml = sources.rootHtml;
var pageHtml = sources.pageHtml;
var game = sources.game;
var gameContent = sources.gameContent;
var gameWorld = sources.gameWorld;
var gameDialogue = sources.gameDialogue;
var gameHelp = sources.gameHelp;
var gameTutorial = sources.gameTutorial;
var gameVillageUi = sources.gameVillageUi;
var gameBattle = sources.gameBattle;
var gameQuestions = sources.gameQuestions;
var gameFirstPerson = sources.gameFirstPerson;
var gameInput = sources.gameInput;
var gameRenderer = sources.gameRenderer;
var gameCss = sources.gameCss;
var quizCss = sources.quizCss;
var bundleExtraCss = sources.bundleExtraCss;
var quizMini = sources.quizMini;
var quizCssFiles = sources.quizStyleFiles;

function collectAttribute(html, pattern) {
  return Array.from(html.matchAll(pattern)).map(function (match) { return match[1]; });
}

function staticChecks() {
  assert.strictEqual(require('./build-bundle.js').buildBundle(true), false,
    'root bundle should be generated from the current web sources');
  assert.strictEqual(embeddedScripts.length, bundleFiles.length + 1,
    'root page should contain the bundled sources and its inline startup script');
  bundleFiles.forEach(function (file, index) {
    var source = fs.readFileSync(path.join(sources.directory, file), 'utf8');
    assert.strictEqual(embeddedScripts[index][1].trim(), source.trim(),
      'root bundle is out of sync for ' + file);
    assert(rootHtml.includes('data-bundle="' + file + '"'),
      'root page should identify its bundled ' + file);
  });
  assert(!/<script\b[^>]*\bsrc\s*=/i.test(rootHtml),
    'root page should not load external scripts');
  assert(!/1\/data-c[123]\.js/.test(rootHtml),
    'root page should not request category files from the web version');
  assert(!rootHtml.includes("FOGBOUND_DATA_BASE = '1/'"),
    'root loader should not depend on the 1/ directory');

  assert.deepStrictEqual(collectAttribute(pageHtml, /<script\s+src="([^"]+)"><\/script>/g),
    sources.pageScripts, 'web page should load exactly the scripts listed in sources.js, in order');
  assert.deepStrictEqual(collectAttribute(pageHtml, /<link\s+rel="stylesheet"\s+href="([^"]+)">/g),
    sources.pageStyles, 'game page should load the game stylesheets listed in sources.js, in order');
  ['two.html', 'three.html', 'four.html', 'five.html'].forEach(function (file) {
    var html = fs.readFileSync(path.join(sources.directory, file), 'utf8');
    assert.deepStrictEqual(collectAttribute(html, /<link\s+rel="stylesheet"\s+href="([^"]+)">/g),
      quizCssFiles, file + ' should load the quiz stylesheets in order');
    assert(!/data-c[123]\.js/.test(html), file + ' should request categories through the lazy loader');
  });
  assert(sources.scripts.indexOf('game-first-person-art.js') <
    sources.scripts.indexOf('game-first-person.js'),
    'first-person art must load before the first-person renderer');
  assert(sources.scripts.indexOf('game-renderer-paint.js') <
    sources.scripts.indexOf('game-renderer.js'),
    'renderer paint helpers must load before the renderer');
  sources.scripts.concat(sources.styles).forEach(function (file) {
    var lines = support.read(file).split('\n').length;
    assert(lines <= 500, file + ' should stay under 500 lines, got ' + lines);
  });

  assert(/function dialogueEntries\(lines, title\)/.test(gameDialogue) &&
    /speaker: ''/.test(gameDialogue) &&
    !/speaker: '旁白'/.test(gameDialogue) &&
    /panel\.replaceChildren/.test(gameDialogue) &&
    /global\.FogboundDialogue\.create/.test(game),
    'dialogue should show narration without a label and update speaker panels');
  assert(gameCss.includes('@keyframes dialogue-exit') &&
    gameCss.includes('@keyframes dialogue-enter') &&
    rootHtml.includes('@keyframes dialogue-exit') &&
    rootHtml.includes('@keyframes dialogue-enter'),
    'both page variants should animate dialogue panels out and in');
  assert(pageHtml.includes('class="story-background"') &&
    rootHtml.includes('class="story-background"') &&
    !/class="story-background"\s+open/.test(pageHtml) &&
    !/class="story-background"\s+open/.test(rootHtml) &&
    /story-background\[open\] summary::after/.test(gameCss) &&
    game.includes('你是循着求救的灯火而来的旅人'),
    'both page variants should keep the story background collapsed behind its toggle');
  assert(/--ui-text-base:\s*clamp\([^;]*vmin/.test(gameCss) &&
    /--ui-control-height:\s*clamp\([^;]*vmin/.test(gameCss) &&
    /image-rendering:\s*auto/.test(gameCss) &&
    /--ui-text-base:\s*clamp\([^;]*vmin/.test(rootHtml),
    'non-grid interface sizing should respond to viewport dimensions in both page variants');
  assert(/function handleGameTouchMove\(event\)[\s\S]*closest\('\.overlay-card, \.help-card, \.quick-menu-panel'\)[\s\S]*event\.preventDefault\(\)/.test(gameInput) &&
    /addEventListener\('touchmove', handleGameTouchMove, \{ passive: false \}\)/.test(gameInput) &&
    /FogboundInput\.bind/.test(game) &&
    gameCss.includes('overscroll-behavior: contain'),
    'gameplay touch scrolling should be blocked while scrollable panels remain usable');
  assert(/event\.ctrlKey && event\.shiftKey/.test(game) &&
    /codeName === 'F2'[\s\S]*codeName === 'F3'[\s\S]*codeName === 'F4'[\s\S]*jumpToEnding\(\)/.test(game) &&
    /state\.save\.defeated = config\.bosses\.map/.test(game) &&
    /save\.comprehensiveDefeated = true/.test(game),
    'debug shortcuts should save post-boss progress and enter the completed ending');
  assert(/function hasClearedFog\(\)[\s\S]*config\.bosses\.every/.test(game) &&
    /function drawFog\(\) \{\s*if \(hasClearedFog\(\)\) return;/.test(gameRenderer) &&
    /迷雾已散/.test(game),
    'fog should be removed and its status updated after all three individual bosses are defeated');
  assert(pageHtml.includes('id="scene-dialogue"') &&
    rootHtml.includes('id="scene-dialogue"') &&
    /showSceneDialogue/.test(game) &&
    /function drawAtmosphericFog/.test(gameFirstPerson) &&
    /drawAtmosphericFog\(\)/.test(gameFirstPerson),
    'both variants should restore scene dialogue captions and black atmospheric fog');
  assert(/if \(memorialVisible\) walls\.add\(key\(2, 5\)\)/.test(gameWorld) &&
    /if \(hasClearedFog\(\)\) drawMemorialStone\(\)/.test(gameRenderer) &&
    /function drawMemorialStone\(\)/.test(gameRenderer) &&
    /if \(save\.comprehensiveDefeated\) \{\s*ctx\.fillStyle = '#e6dfc3'[\s\S]*save\.surname/.test(gameRenderer) &&
    /村庄出生点附近已立起纪念石碑/.test(game),
    'an uninscribed memorial should appear after individual bosses and receive the surname only after the final battle');
  assert(/global\.FogboundGameContent =/.test(gameContent) &&
    /global\.FogboundWorld = \{ create: createWorld \}/.test(gameWorld) &&
    /createVillageMap: createVillageMap/.test(gameWorld) &&
    /createArenaMap: createArenaMap/.test(gameWorld) &&
    /global\.FogboundHelp = \{ create: createHelp \}/.test(gameHelp) &&
    /app\.help = global\.FogboundHelp\.create/.test(game) &&
    /global\.FogboundTutorial = \{ create: createTutorial \}/.test(gameTutorial) &&
    /app\.tutorial = global\.FogboundTutorial\.create/.test(game) &&
    /global\.FogboundVillageUi = \{ create: createVillageUi \}/.test(gameVillageUi) &&
    /app\.villageUi = global\.FogboundVillageUi\.create/.test(game) &&
    /global\.FogboundBattleEngine = \{ create: createBattleEngine \}/.test(gameBattle) &&
    /global\.FogboundBattleEngine\.create/.test(game) &&
    /global\.FogboundQuestions = \{ create: createQuestionFlow \}/.test(gameQuestions) &&
    /global\.FogboundQuestions\.create/.test(game),
    'game content, map generation, and dialogue should be isolated and loaded before the controller');
  assert(/button\('回村看看', 'primary-button', returnToVillage\)/.test(game) &&
    /function returnToVillage\(\)[\s\S]*state\.player = \{ x: 2, y: 7/.test(game) &&
    /addBuilding\(walls, buildings, 8, 2, 2, 2, 'clocktower', null, '钟楼', 'clocktower'\)/.test(gameWorld) &&
    /addBuilding\(walls, buildings, 13, 2, 2, 2, 'hall', null, '祠堂', 'ancestralHall'\)/.test(gameWorld) &&
    /addBuilding\(walls, buildings, 18, 2, 2, 2, 'temple', null, '庙宇', 'temple'\)/.test(gameWorld) &&
    gameCss.includes('.epilogue-actions') && rootHtml.includes('.epilogue-actions'),
    'ending should offer a return-to-village action and landmarks should be visible in the village');
  assert(/function closestInteractionTarget\(\)[\s\S]*closestNpc\(\)[\s\S]*closestBuilding\(\)/.test(game) &&
    /function interactWithBuilding\(building\)/.test(game) &&
    /interaction === 'clocktower'[\s\S]*interaction === 'ancestralHall'[\s\S]*interaction === 'temple'[\s\S]*interaction === 'market'[\s\S]*interaction === 'school'/.test(gameVillageUi) &&
    /靠近村庄建筑按 E/.test(gameHelp) &&
    /靠近后按 E 或点触屏互动键即可自选功能，不影响主线/.test(fs.readFileSync(path.join(sources.directory, 'README.md'), 'utf8')),
    'village buildings should provide optional interactions through the same proximity target as villagers');
  assert(/function showSchoolTopics\(\)[\s\S]*不计分/.test(gameVillageUi) &&
    /function loadSchoolQuestion\(category\)[\s\S]*FogboundData\.loadCategory\(category\)/.test(gameVillageUi) &&
    /function answerSchoolQuestion\(index\)[\s\S]*练习不计分/.test(gameVillageUi) &&
    /templeTrapWard: data\.templeTrapWard === true/.test(game) &&
    /buildingBuffs\.trapWard[\s\S]*buildingBuffs\.trapWard = false/.test(game),
    'village school practice should load one topic without scoring and temple wards should persist and consume once');
  assert(gameCss.includes('linear-gradient(145deg, rgba(25, 39, 47, .98), rgba(11, 18, 23, .99))') &&
    gameCss.includes('.overlay-card') &&
    gameCss.includes('.masthead-actions .quiet-button') &&
    quizCss.includes('linear-gradient(145deg, rgba(25, 39, 47, .98), rgba(11, 18, 23, .99))') &&
    quizCss.includes('.quiz-active') &&
    rootHtml.includes('linear-gradient(145deg, rgba(25, 39, 47, .98), rgba(11, 18, 23, .99))'),
    'the game, village overlays, and practice pages should use the consistent cool dark theme in both bundles');
  assert(gameCss.includes('.overlay-card button') &&
    gameCss.includes('linear-gradient(145deg, #263941, #17242b)') &&
    gameCss.includes('.dialogue-panel,') &&
    gameCss.includes('rgba(6, 12, 16, .48)') &&
    quizCss.includes('.quiz-summary button') &&
    rootHtml.includes('.overlay-card button') &&
    rootHtml.includes('.quiz-summary button'),
    'buttons and nested popup content should share the cool dark palette in both bundles');
  assert((gameCss.match(/--body-font: "Microsoft YaHei UI"/g) || []).length === 2 &&
    /quiz-active \.quiz-sentence[\s\S]*font-family: system-ui/.test(quizCss) &&
    rootHtml.includes('--body-font: "Microsoft YaHei UI"'),
    'body and question text should use sharp system UI fonts while retaining decorative headings');
  assert(/FogboundRenderer\.create/.test(game) &&
    /global\.FogboundRenderer/.test(gameRenderer) &&
    /global\.FogboundInput = \{ bind: bindGameInput \}/.test(gameInput) &&
    /game-renderer\.js/.test(pageHtml) && /game-input\.js/.test(pageHtml),
    'canvas rendering and gameplay input bindings should be isolated in their own modules');
  assert(/function ensureStaticMap\(\)[\s\S]*JSON\.stringify\([\s\S]*Array\.from\(walls\)/.test(gameRenderer) &&
    /ensureStaticMap\(\)\) ctx\.drawImage\(staticCanvas, 0, 0\)/.test(gameRenderer),
    'unchanged map layers should be drawn from a cached offscreen canvas');
  var staticMapSource = gameRenderer.split('function ensureStaticMap()')[1]
    .split('function drawMemorialStone()')[0];
  var buildingLabelSource = gameRenderer.split('if (building.name) {')[1].split('ctx.restore();')[0];
  assert(/drawWorld\(\)[\s\S]*drawBuildings\(\)/.test(gameRenderer) &&
    !/drawBuildings\(\)/.test(staticMapSource) &&
    buildingLabelSource.includes("ctx.font = 'bold 12px system-ui") &&
    !buildingLabelSource.includes('shadowBlur'),
    'village buildings should render directly at screen resolution with crisp, readable labels');
  assert(/function shouldRunAnimation\(\)[\s\S]*!dom\.adventure\.hidden[\s\S]*visibilityState !== 'hidden'/.test(game) &&
    /function pauseAnimationForHiddenPage\(\)[\s\S]*stopAnimationLoop\(\)[\s\S]*startAnimationLoop\(\)/.test(game) &&
    /addEventListener\('visibilitychange', app\.loop\.pauseAnimationForHiddenPage\)/.test(game),
    'the animation loop should pause outside gameplay and while the document is hidden');
  assert(!/font-size:\s*(?:12|13|14)px/.test(gameCss),
    'small game interface text should use the readable responsive type scale');
  assert(bundleExtraCss.includes('.single-quiz-overlay') &&
    rootHtml.includes('.single-quiz-overlay'),
    'standalone quiz styles should remain available in the generated bundle');

  var gameIds = Array.from(game.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g))
    .map(function (match) { return match[1]; });
  [rootHtml, pageHtml].forEach(function (html, index) {
    var pageName = index ? '1/' : 'root ';
    var idList = Array.from(html.matchAll(/\bid=['"]([^'"]+)['"]/g))
      .map(function (match) { return match[1]; });
    var ids = new Set(idList);
    assert.strictEqual(ids.size, idList.length, pageName + 'page contains duplicate IDs');
    assert(html.includes('id="accessible-status" class="visually-hidden" aria-live="off"'),
      pageName + 'page should keep map status out of the continuous live region');
    gameIds.forEach(function (id) {
      assert(ids.has(id), pageName + 'page is missing #' + id);
    });
  });

  assert(/FogboundData\.loadCategory\('c1'\)/.test(gameTutorial),
    'the tutorial should request only its topic when it is reached');
  assert(/FogboundData\.loadCategory\(bossId\)/.test(gameQuestions),
    'the game should load a topic only when that boss is challenged');
  assert(/FogboundData\.loadCategories\(ids\)/.test(quizMini),
    'practice should load only the selected topic categories');
  assert(/difficulty: \['standard', 'easy', 'hard', '3d'\]\.includes\(data\.difficulty\)[\s\S]*\? data\.difficulty[\s\S]*: 'standard'/.test(game),
    'legacy saves should default to standard difficulty while retaining supported modes');
  assert(/function drawFirstPersonArms\(swinging, swingProgress\)/.test(gameFirstPerson) &&
    /drawFirstPersonArms\(swinging, swingProgress\)/.test(gameFirstPerson) &&
    /ctx\.rotate\(-\.28 - \.95 \* swing\)/.test(gameFirstPerson),
    'the first-person view should show the player arm and sword, with a swing animation');
  var battleSource = support.read('game-battle.js');
  var movementFunction = battleSource.split('function movePlayer(direction)')[1]
    .split('function adjustCamera(keyName)')[0];
  assert(/function touchDirectionTo3D\(direction\)[\s\S]*up: 'forward'[\s\S]*right: 'strafeRight'/.test(game) &&
    /var is3DMovementKey = app\.store\.is3DMode\(\)[\s\S]*if \(isInteractiveTarget && !is3DMovementKey\) return/.test(game) &&
    /movePlayer\(app\.store\.is3DMode\(\) \? app\.geometry\.touchDirectionTo3D\(direction\) : direction\)/.test(game) &&
    /^ {4}function adjustCamera\(keyName\)/m.test(battleSource) &&
    /if \(app\.store\.is3DMode\(\) && app\.battle\.adjustCamera\(keyName\)\)/.test(game) &&
    !movementFunction.includes('adjustCamera'),
    '3D keyboard movement should work with focused controls and touch directions should map outside movePlayer scope');
  assert(/keyName === 'w'\) state\.cameraPitch = Math\.min\(\.35, state\.cameraPitch \+ pitchStep\)[\s\S]*keyName === 's'\) state\.cameraPitch = Math\.max\(-\.35, state\.cameraPitch - pitchStep\)/.test(game),
    'W and S should adjust the 3D camera pitch in opposite, expected directions');
  assert(/function drawFirstPersonPerson\(/.test(gameFirstPerson) &&
    /firstPersonAccent\(actor, isMinion\)/.test(gameFirstPerson) &&
    /var aura = ctx\.createRadialGradient/.test(gameFirstPerson) &&
    /actorId === 'c3'/.test(gameFirstPerson) &&
    /drawCharacterInsignia\(/.test(gameFirstPerson),
    'first-person characters should have detailed, role-specific costumes and silhouettes');
  assert(/target\.hitEffect = \{ started: performance\.now\(\), duration: 230 \}/.test(gameBattle) &&
    /actor\.attackEffect/.test(gameFirstPerson) &&
    /enemy\.hitEffect\.started \+= pausedFor/.test(game + gameQuestions),
    '3D attack and hit reactions should use paused animation time without changing combat rules');
  assert(/name="difficulty" value="hard"/.test(pageHtml) &&
    /name="difficulty" value="3d"/.test(pageHtml) &&
    /hp: app\.store\.isHardMode\(\) \? 50/.test(game) &&
    /hp: options\.isHardMode\(\) \? 20/.test(gameBattle) &&
    /damage = options\.isHardMode\(\) \? 10 : 1/.test(gameBattle) &&
    /damage = options\.isEasyMode\(\) \? 10 : 20;/.test(gameBattle) &&
    /now \+ 60000/.test(gameBattle) &&
    /hardCorrectAnswers >= 2/.test(gameQuestions) &&
    /state\.mode === 'village' && app\.store\.isHardMode\(\)/.test(game) &&
    /body\[data-difficulty="hard"\]/.test(gameCss),
    'hard mode should provide its boss/minion stats, recruitment timer, village knowledge rules, and red theme');
  assert(/\[boss\.id, boss\.id, boss\.id, boss\.id, boss\.id\]/.test(game) &&
    /ids\.concat\(\[boss\.id, boss\.id, boss\.id, boss\.id, boss\.id\]\)/.test(game) &&
    /if \(options\.is3DMode\(\)\) knockBackEnemy\(target\)/.test(gameBattle) &&
    /function drawFirstPerson\(\)/.test(gameRenderer) &&
    /castRay\(rayAngle\)/.test(gameFirstPerson),
    'hard boss groups and first-person Canvas rendering with 3D knockback should be available');
  assert(/function continueTutorialAfterMove/.test(game) &&
    /引导练习 3\/3 · 不计分/.test(gameTutorial),
    'the interactive tutorial should include practical movement and an unscored question');
  assert(/recovery:/.test(gameContent), 'village characters should have post-victory story branches');
}

async function verify() {
  staticChecks();
  unitChecks();
  await runtimeChecks();
  console.log('Verified explicit units, split sources, page wiring, stylesheet order, ' +
    'isolated renderer/input modules, gameplay scrolling, deferred category generation, ' +
    'and balanced question banks.');
}

verify().catch(function (error) {
  console.error(error);
  process.exitCode = 1;
});
