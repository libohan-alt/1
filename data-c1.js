(function (global) {
  'use strict';
  global.FogboundQuestionBanks = global.FogboundQuestionBanks || {};
  global.FogboundQuestionBanks.c1 = function () {
    var V1 = [
      ['finish','finished','the report'], ['read','read','this book'],
      ['write','written','the letter'],  ['eat','eaten','breakfast'],
      ['see','seen','this film'],        ['do','done','the homework'],
      ['take','taken','the medicine'],   ['buy','bought','the tickets'],
      ['send','sent','the email'],       ['find','found','my keys'],
      ['clean','cleaned','the room'],    ['wash','washed','the dishes'],
      ['make','made','the bed'],         ['meet','met','the new teacher'],
      ['print','printed','the photos'],  ['pack','packed','the bags'],
      ['call','called','the doctor'],    ['pay','paid','the bill'],
      ['post','posted','the parcel'],    ['repair','repaired','the bike'],
      ['water','watered','the flowers'], ['check','checked','the answers'],
      ['copy','copied','the notes'],     ['paint','painted','the wall'],
      ['fix','fixed','the chair'],       ['throw','thrown','the rubbish'],
      ['choose','chosen','the topic'],   ['forget','forgotten','the password'],
      ['lose','lost','my umbrella'],     ['cook','cooked','dinner'],
      ['draw','drawn','the picture'],    ['sing','sung','the song'],
      ['break','broken','the cup'],      ['open','opened','the window'],
      ['close','closed','the door'],     ['book','booked','the hotel'],
      ['collect','collected','the stamps'], ['plant','planted','the trees'],
      ['mend','mended','the shoes'],     ['borrow','borrowed','the novel']
    ];
    
    /* pos: 'mid' → 空位在 have/has 与过去分词之间；'end' → 空位在句末 */
    var F1 = [
      { t:'I have ___ {pp} {obj}.', cn:'已经', ans:'already', pos:'mid', zh:'我 ___ {obj}。' },
      { t:'She has ___ {pp} {obj}.', cn:'已经', ans:'already', pos:'mid', zh:'她 ___ {obj}。' },
      { t:'We have ___ {pp} {obj}.', cn:'已经', ans:'already', pos:'mid', zh:'我们 ___ {obj}。' },
      { t:'He has ___ {pp} {obj}.', cn:'刚刚', ans:'just', pos:'mid', zh:'他 ___ {obj}。' },
      { t:'They have ___ {pp} {obj}.', cn:'刚刚', ans:'just', pos:'mid', zh:'他们 ___ {obj}。' },
      { t:'You have ___ {pp} {obj}.', cn:'刚刚', ans:'just', pos:'mid', zh:'你 ___ {obj}。' },
      { t:'I have not {pp} {obj} ___.', cn:'还（没）', ans:'yet', pos:'end', zh:'我还没有 ___ {obj}。' },
      { t:'Have you {pp} {obj} ___?', cn:'还…吗', ans:'yet', pos:'end', zh:'你 ___ {obj} 了吗？' },
      { t:'She has not {pp} {obj} ___.', cn:'还（没）', ans:'yet', pos:'end', zh:'她还没有 ___ {obj}。' },
      { t:'Has he {pp} {obj} ___?', cn:'还…吗', ans:'yet', pos:'end', zh:'他 ___ {obj} 了吗？' },
      { t:'My sister has ___ {pp} {obj}.', cn:'已经', ans:'already', pos:'mid', zh:'我姐姐 ___ {obj}。' },
      { t:'My brother has ___ {pp} {obj}.', cn:'已经', ans:'already', pos:'mid', zh:'我哥哥 ___ {obj}。' },
      { t:'The students have ___ {pp} {obj}.', cn:'刚刚', ans:'just', pos:'mid', zh:'学生们 ___ {obj}。' },
      { t:'My friends have ___ {pp} {obj}.', cn:'刚刚', ans:'just', pos:'mid', zh:'我的朋友们 ___ {obj}。' },
      { t:'The children have ___ {pp} {obj}.', cn:'已经', ans:'already', pos:'mid', zh:'孩子们 ___ {obj}。' },
      { t:'Our teacher has ___ {pp} {obj}.', cn:'刚刚', ans:'just', pos:'mid', zh:'我们的老师 ___ {obj}。' },
      { t:'Tom has ___ {pp} {obj}.', cn:'已经', ans:'already', pos:'mid', zh:'汤姆 ___ {obj}。' },
      { t:'Lily has ___ {pp} {obj}.', cn:'刚刚', ans:'just', pos:'mid', zh:'莉莉 ___ {obj}。' },
      { t:'I have not {pp} {obj} yet.', cn:'还（没）', ans:'yet', pos:'end', zh:'我还没有 ___ {obj}。' },
      { t:'We have not {pp} {obj} yet.', cn:'还（没）', ans:'yet', pos:'end', zh:'我们还没有 ___ {obj}。' },
      { t:'They have not {pp} {obj} yet.', cn:'还（没）', ans:'yet', pos:'end', zh:'他们还没有 ___ {obj}。' },
      { t:'Have they {pp} {obj} yet?', cn:'还…吗', ans:'yet', pos:'end', zh:'他们 ___ {obj} 了吗？' },
      { t:'Have we {pp} {obj} yet?', cn:'还…吗', ans:'yet', pos:'end', zh:'我们 ___ {obj} 了吗？' },
      { t:'Has your sister {pp} {obj} yet?', cn:'还…吗', ans:'yet', pos:'end', zh:'你姐姐 ___ {obj} 了吗？' },
      { t:'Has your teacher {pp} {obj} yet?', cn:'还…吗', ans:'yet', pos:'end', zh:'你们老师 ___ {obj} 了吗？' },
      { t:'The team has ___ {pp} {obj}.', cn:'已经', ans:'already', pos:'mid', zh:'这个团队 ___ {obj}。' },
      { t:'My parents have ___ {pp} {obj}.', cn:'刚刚', ans:'just', pos:'mid', zh:'我父母 ___ {obj}。' },
      { t:'Our neighbours have ___ {pp} {obj}.', cn:'已经', ans:'already', pos:'mid', zh:'我们的邻居 ___ {obj}。' }
    ];
    
    var POOL1_MID = ['already','just','ever','never','recently','finally'];
    var POOL1_END = ['yet','already','just','ever'];
    var OBJ1_ZH = {
      'the report':'这份报告', 'this book':'这本书', 'the letter':'这封信',
      'breakfast':'早餐', 'this film':'这部电影', 'the homework':'作业',
      'the medicine':'药', 'the tickets':'这些票', 'the email':'这封电子邮件',
      'my keys':'我的钥匙', 'the room':'房间', 'the dishes':'这些碗碟',
      'the bed':'床', 'the new teacher':'这位新老师', 'the photos':'这些照片',
      'the bags':'这些包', 'the doctor':'医生', 'the bill':'账单',
      'the parcel':'包裹', 'the bike':'自行车', 'the flowers':'这些花',
      'the answers':'答案', 'the notes':'笔记', 'the wall':'墙',
      'the chair':'椅子', 'the rubbish':'垃圾', 'the topic':'题目',
      'the password':'密码', 'my umbrella':'我的雨伞', 'dinner':'晚餐',
      'the picture':'这幅画', 'the song':'这首歌', 'the cup':'杯子',
      'the window':'窗户', 'the door':'门', 'the hotel':'酒店',
      'the stamps':'邮票', 'the trees':'树', 'the shoes':'鞋子',
      'the novel':'这本小说'
    };
    var VERB1_ZH = {
      finish:'完成', read:'读完', write:'写完', eat:'吃完', see:'看完', do:'完成',
      take:'服用', buy:'买到', send:'发送', find:'找到', clean:'打扫完',
      wash:'洗完', make:'整理好', meet:'见到', print:'打印', pack:'收拾好',
      call:'联系', pay:'付清', post:'寄出', repair:'修理好', water:'浇灌',
      check:'检查完', copy:'抄写', paint:'粉刷', fix:'修好', throw:'扔掉',
      choose:'选好', forget:'忘记', lose:'弄丢', cook:'做好', draw:'画好',
      sing:'唱完', break:'打破', open:'打开', close:'关上', book:'预订',
      collect:'收集', plant:'种下', mend:'修好', borrow:'借来'
    };
    
    /* ---------- 第 2 关：for / since ---------- */

    function why1(ans, v){
      var base = v[0], pp = v[1];
      if (ans === 'already'){
        return 'already 用在肯定句，表示「已经完成」。位置固定在 have/has 和过去分词之间：' +
          'have/has + already + 过去分词。它和 just 的区别在时间感：already 强调「早就完成了」，' +
          'just 强调「刚刚发生」。本句的过去分词是 ' + pp + '（' + base + '）。';
      }
      if (ans === 'just'){
        return 'just 表示「刚刚发生」，位置同样在 have/has 和过去分词之间：have/has + just + 过去分词。' +
          '如果换成 already，句意会变成「早就完成了」，与中文提示的「刚刚」不符。' +
          '本句的过去分词是 ' + pp + '（' + base + '）。';
      }
      return 'yet 只用于否定句和疑问句，一般放在句末，表示「还（没）」。' +
        '对应的肯定句要换成 already：I have not finished it yet. 与 I have already finished it. ' +
        '注意不要把 yet 塞进 have/has 和过去分词之间。本句的过去分词是 ' + pp + '（' + base + '）。';
    }

    var SPEC1 = [{
      axes: [{ name:'v', list:V1 }, { name:'f', list:F1 }],
      template: function (r){ return r.f.t.replace('{pp}', r.v[1]).replace('{obj}', r.v[2]); },
      cn:    function (r){ return r.f.cn; },
      translation: function (r){ return r.f.zh.replace('{obj}',
        VERB1_ZH[r.v[0]] + OBJ1_ZH[r.v[2]]); },
      answer:function (r){ return r.f.ans; },
      pool:  function (r){ return r.f.pos === 'mid' ? POOL1_MID : POOL1_END; },
      why:   function (ans, r){ return why1(ans, r.v); },
      take: 3
    }];

    return Engine.buildBank(SPEC1, 11);
  };
})(window);
