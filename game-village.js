(function (global) {
  'use strict';

/* 雾村冒险 · 村庄与试炼选择

      负责村庄流程、地图切换、NPC/建筑邻近判定、交谈入口、地图机关、
      村学练习与试炼选择面板；战斗与结局通过 app.battle / app.ending 调用。 */

  function createVillage(app) {
    var state = app.store.state;
    var config = app.config;
    var dom = app.dom;

    function village() {
      state.scene = 'village';
      state.player = { x: 2, y: 7, facing: 'right' };
      if (app.store.is3DMode()) {
        state.cameraYaw = 0;
        state.cameraPitch = 0;
      }
      state.knowledge = app.store.isHardMode() ? state.save.villageKnowledge : app.store.isEasyMode() ? 5 : 0;
      state.buildingBuffs = { shield: 0, exposed: 0, trapWard: false };
      state.nextBattleShield = 0;
      state.villageBlessingClaimed = false;
      state.usedBuildingEffects.clear();
      state.battleBosses = [];
      state.battleIsFinal = false;
      state.enemies = [];
      state.traps = [];
      state.portals = [];
      state.runner = null;
      createVillageMap();
      app.hud.setMode('village');
      app.hud.updateSightLabel();
      dom.chapterTitle.textContent = '村口的低语';
      app.hud.updateHud();
      app.hud.showSceneDialogue(
        '雾村',
        app.store.hasClearedFog()
          ? '迷雾散尽，钟声与灯火重新落回街巷。'
          : '风停在屋檐下，只有灯火仍在等待旅人的脚步。',
        5200
      );
      app.loop.draw();
    }

    function activateBuildingEffect(x, y) {
      var building = state.buildings.filter(function (item) {
        return item.effect && item.effect.x === x && item.effect.y === y;
      })[0];
      if (!building) return;
      var effect = building.effect;
      if (effect.kind === 'blessing') {
        if (state.mode !== 'village' || state.villageBlessingClaimed) return;
        state.villageBlessingClaimed = true;
        state.nextBattleShield = 3;
      } else {
        if (state.mode !== 'battle' || state.usedBuildingEffects.has(effect.name)) return;
        state.usedBuildingEffects.add(effect.name);
        if (effect.kind === 'knowledge') state.knowledge += 2;
        else if (effect.kind === 'shield') state.buildingBuffs.shield = 3;
        else if (effect.kind === 'exposed') state.buildingBuffs.exposed = 2;
      }
      app.hud.announce(effect.name + '：' + effect.description);
      app.hud.updateHud();
    }

    function startVillageStory() {
      village();
      app.dialogueUi.show('村民的请求', [
        '「很久以前，雾村的人们用钟声和湖上的船，记住三件事：事情已经发生、刚刚发生，还是尚未发生；一段日子持续了多久，又从何时开始；远行的人是否已经归来。」',
        '「这些话语曾让记忆、等待与重逢各有归处。可如今迷雾吞没道路，三位知识之主重新现身，村民渐渐说不清自己的故事，连回家的路也一同失去了。」',
        '长夜垂落，雾村只剩几盏将熄的灯。你踏过霜草而来，三道叹息穿雾而至。伊芙的记忆、奥伦的钟声、米拉的归途，都被雾藏了起来。',
        '村口的老人阿砚提灯迎上前来：「三位知识之主又醒了。他们偷走的不只是路，也是村民说清心事的勇气。你是循着求救的灯火而来的旅人；请用学到的知识穿过迷宫，找回三段故事，再替雾村点亮回家的路。」',
        '「我会把路上的规矩一件件告诉你。若你已经熟悉，也可以跳过；往后想重听，村庄状态里还有一盏指引灯。」'
      ], function () {
        showTutorial();
      }, '序章 · 雾从长夜来');
    }

    function showTutorial() {
      app.tutorial.show();
    }

    function continueTutorialAfterMove() {
      app.tutorial.continueAfterMove();
    }

    function startTutorialQuestion() {
      app.tutorial.startQuestion();
    }

    function finishTutorialQuestion(index) {
      app.tutorial.finishQuestion(index);
    }

    function finishTutorial() {
      app.tutorial.finish();
    }

    function createVillageMap() {
      var map = app.world.createVillageMap(app.store.hasClearedFog());
      state.walls = map.walls;
      state.buildings = map.buildings;
    }

    function createArenaMap() {
      var map = app.world.createArenaMap();
      state.walls = map.walls;
      state.buildings = map.buildings;
    }

    function closestNpc() {
      var nearest = null;
      var distance = Infinity;
      config.npcs.forEach(function (npc, index) {
        var d = Math.abs(npc.x - state.player.x) + Math.abs(npc.y - state.player.y);
        if (d < distance) {
          distance = d;
          nearest = { npc: npc, index: index, distance: d };
        }
      });
      return nearest && nearest.distance <= 2 ? nearest : null;
    }

    function closestBuilding() {
      var candidates = state.buildings.filter(function (building) {
        return building.interaction;
      }).map(function (building) {
        var right = building.x + building.width - 1;
        var bottom = building.y + building.height - 1;
        var dx = state.player.x < building.x ? building.x - state.player.x :
          state.player.x > right ? state.player.x - right : 0;
        var dy = state.player.y < building.y ? building.y - state.player.y :
          state.player.y > bottom ? state.player.y - bottom : 0;
        return { building: building, distance: dx + dy };
      });

      if (app.store.hasClearedFog()) {
        var memorialDx = Math.max(2 - state.player.x, 0, state.player.x - 2);
        var memorialDy = Math.max(5 - state.player.y, 0, state.player.y - 5);
        candidates.push({
          building: {
            x: 2,
            y: 5,
            width: 1,
            height: 1,
            name: '纪念石碑',
            interaction: 'memorial'
          },
          distance: memorialDx + memorialDy
        });
      }

      candidates.sort(function (a, b) { return a.distance - b.distance; });
      return candidates.length && candidates[0].distance <= 2 ? candidates[0] : null;
    }

    function closestInteractionTarget() {
      var npc = closestNpc();
      var building = closestBuilding();
      if (npc && (!building || npc.distance <= building.distance)) {
        return { type: 'npc', name: npc.npc.name, distance: npc.distance, nearby: npc };
      }
      if (building) {
        return {
          type: 'building',
          name: building.building.name,
          distance: building.distance,
          building: building.building
        };
      }
      return null;
    }

    function interact() {
      if (state.mode === 'dialogue') {
        var next = dom.overlay.querySelector('.dialog-next');
        if (next) next.click();
        return;
      }
      if (state.mode !== 'village') return;
      var target = closestInteractionTarget();
      if (!target) {
        app.hud.announce('靠近村民或建筑，再按 E 交谈或互动。');
        return;
      }
      if (app.store.isHardMode()) {
        if (state.knowledge < 1) {
          app.hud.announce('知识点不足，先按 Q 答题补充知识，再进行互动。');
          return;
        }
        state.knowledge--;
        state.save.villageKnowledge = state.knowledge;
        app.store.saveProgress();
        app.hud.updateHud();
      }
      if (target.type === 'building') {
        interactWithBuilding(target.building);
        return;
      }
      var nearby = target.nearby;
      var completed = config.bosses.filter(function (boss) { return state.save.defeated.includes(boss.id); }).length;
      var title = nearby.npc.name + ' · 村民';
      if (nearby.npc.id === 'mentor') {
        if (app.tutorial.getStage() === 'talk') {
          startTutorialQuestion();
          return;
        }
        var mentorLines = state.save.comprehensiveDefeated
          ? ['阿砚把那盏守了许多年的灯交到你手里：「最后一层雾也散了。村民们不再害怕说出自己的故事，因为他们知道，迷路时总有人愿意听。」',
            '「去看看石碑吧。那上面刻下的，不只是你的姓氏，也是这座村庄重新开口的第一天。」']
          : completed === config.bosses.length
            ? ['阿砚望向村外，灯焰映出三道重叠的影子：「你替伊芙、奥伦和米拉找回了各自的答案。可知识之主并未认输，他们正把三种迷雾合在一起。」',
              '「这一次，不是为了某一个人的记忆，而是为了让整座村庄记住：知识能让人彼此抵达。准备好了，就去面对最后的试炼。」']
            : completed > 0
              ? ['阿砚接过你带回的消息：「已经有 ' + completed + ' 盏灯重新亮起。别忘了回去听听村民，他们的故事也会随着你的选择改变。」',
                '「剩下的知识之主各守着不同的难题。答题积攒知识，再用它谨慎地走路和挥剑。你可以从任何尚未完成的试炼开始。」']
              : nearby.npc.lines;
        app.dialogueUi.show(title, mentorLines, function () {
          if (state.save.comprehensiveDefeated) app.ending.showEnding();
          else showSelection();
        }, '引路人 · 阿砚的灯', '回到村庄', state.save.comprehensiveDefeated ? null : {
          label: '直接选择试炼',
          action: showSelection
        });
        return;
      }
      var lines = completed
        ? state.save.defeated.includes(nearby.npc.id)
          ? [nearby.npc.name + '认出了你，神情比初见时安定许多。', nearby.npc.lines[0],
            nearby.npc.recovery,
            '「下一段路仍在雾里。若你愿意，再去听听阿砚和其他村民的消息吧。」']
          : [nearby.npc.name + '望着远处尚未散去的雾：「你已经替村子找回了 ' + completed + ' 段记忆，但我的心愿还没有完成。」',
            nearby.npc.lines[0], nearby.npc.lines[1]]
        : nearby.npc.lines;
      app.dialogueUi.show(title, lines, function () {
        if (state.save.comprehensiveDefeated) {
          app.ending.showEnding();
        } else {
          showSelection();
        }
      }, completed ? '归来的英雄' : '村民的请求', '暂时离开', {
        label: '直接选择试炼',
        action: showSelection
      });
    }

    function interactWithBuilding(building) {
      app.villageUi.interactWithBuilding(building);
    }

    function answerSchoolQuestion(index) {
      app.villageUi.answerSchoolQuestion(index);
    }

    function showSelection() {
      var allBossesDefeated = state.save.defeated.length === config.bosses.length;
      var card = app.ui.openOverlay('selection', allBossesDefeated ? '最后的试炼' : '选择挑战',
        allBossesDefeated ? '浓雾深处 · 三位知识之主卷土重来' : '雾林深处 · 未完成的试炼');
      card.appendChild(app.ui.element('p', 'overlay-copy', allBossesDefeated
        ? '三位知识之主不甘落败，将在综合试炼中一同归来。村庄出生点附近已立起纪念石碑，迷雾也已完全散去。击败他们，雾村才能迎来真正的黎明。'
        : '答题获得知识点；移动和挥剑各消耗 1 点。每击败一位知识之主，视野便会穿透更远的迷雾。'));
      var choices = app.ui.element('div', 'challenge-list');
      if (!allBossesDefeated) {
        config.bosses.forEach(function (boss) {
          if (state.save.defeated.includes(boss.id)) return;
          var choice = app.ui.button('', 'challenge-choice', function () {
            app.dialogueUi.show(boss.name + ' · 雾中来信', [boss.arrival,
              '阿砚的声音从村口传来：「若还没准备好，可以先回村休息；每一道正确答案，都是你在战场上多走一步的光。」'],
            function () {
              var bossIds = app.store.isHardMode()
                ? [boss.id, boss.id, boss.id, boss.id, boss.id]
                : [boss.id];
              app.battle.startBattle(bossIds, false);
            }, boss.title + ' · 试炼前');
          });
          choice.appendChild(app.ui.element('strong', '', boss.title));
          choice.appendChild(app.ui.element('span', '', '挑战 ' + boss.name));
          choices.appendChild(choice);
        });
      } else {
        choices.appendChild(app.ui.button(
          app.store.isHardMode() ? '终局挑战 · 十五位 boss 同时来袭' : '综合挑战 · 三位 boss 同时来袭',
          'challenge-choice challenge-combined',
          function () {
            app.dialogueUi.show('三道雾影 · 最后的约定', [
              '三位知识之主同时现身。时序之主说：「我们各自守着一段语言，却忘了语言本来就为了让人相遇。」',
              '岁月之主接过话：「若你能把三种知识放在一起，雾村的钟声便会传到每一扇门前。」',
              '归途之主望向黑湖：「这最后一程，没有人能替你走。但村民的灯，会一直等你回来。」'
            ], function () {
              var finalBossIds = app.store.isHardMode()
                ? config.bosses.reduce(function (ids, boss) {
                  return ids.concat([boss.id, boss.id, boss.id, boss.id, boss.id]);
                }, [])
                : config.bosses.map(function (boss) { return boss.id; });
              app.battle.startBattle(finalBossIds, true);
            },
            '终章前 · 三位知识之主卷土重来');
          }
        ));
      }
      card.appendChild(choices);
      card.appendChild(app.ui.button('回到村庄', 'quiet-button overlay-back', function () {
        app.hud.setMode('village');
        app.loop.draw();
      }));
      var first = choices.querySelector('button');
      if (first) first.focus();
    }

    return {
      village: village,
      activateBuildingEffect: activateBuildingEffect,
      startVillageStory: startVillageStory,
      showTutorial: showTutorial,
      continueTutorialAfterMove: continueTutorialAfterMove,
      startTutorialQuestion: startTutorialQuestion,
      finishTutorialQuestion: finishTutorialQuestion,
      finishTutorial: finishTutorial,
      createVillageMap: createVillageMap,
      createArenaMap: createArenaMap,
      closestNpc: closestNpc,
      closestBuilding: closestBuilding,
      closestInteractionTarget: closestInteractionTarget,
      interact: interact,
      interactWithBuilding: interactWithBuilding,
      answerSchoolQuestion: answerSchoolQuestion,
      showSelection: showSelection
    };
  }

  global.FogboundVillage = { create: createVillage };
})(window);
