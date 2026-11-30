(function (global) {
  'use strict';
  global.FogboundQuestionBanks = global.FogboundQuestionBanks || {};
  global.FogboundQuestionBanks.c2 = function () {
    var D2 = ['three years','five years','ten years','two years','a year','six months',
      'three months','two weeks','a week','three days','two days','ten minutes',
      'twenty minutes','half an hour','two hours','three hours','a long time',
      'quite a long time','ages','several weeks','several months','a few days',
      'many years','the last two years','a whole morning'];
    
    var T2 = ['2020','2019','2018','last year','last Monday','last summer','last weekend',
      "three o'clock",'half past nine','six thirty','Monday','Tuesday morning','January',
      'last January','Christmas','the Spring Festival','my birthday','I was a child',
      'I was ten','we moved here','he left school','the beginning of term',
      'the summer holiday','I started this job','she came to Shanghai'];
    
    var F2 = [
      { t:'I have lived here ___ {x}.', duration:'我已经在这里住了___{x}。', since:'我___{x}起就一直住在这里。' },
      { t:'She has worked here ___ {x}.', duration:'她已经在这里工作了___{x}。', since:'她___{x}起就在这里工作。' },
      { t:'We have known each other ___ {x}.', duration:'我们已经认识___{x}了。', since:'我们___{x}起就认识了。' },
      { t:'He has been ill ___ {x}.', duration:'他已经病了___{x}。', since:'他___{x}起就一直生病。' },
      { t:'He has kept a diary ___ {x}.', duration:'他已经坚持写日记___{x}了。', since:'他___{x}起就开始写日记。' },
      { t:'I have studied English ___ {x}.', duration:'我已经学英语___{x}了。', since:'我___{x}起开始学英语。' },
      { t:'She has had this bike ___ {x}.', duration:'她已经拥有这辆自行车___{x}了。', since:'她___{x}起就有这辆自行车。' },
      { t:'They have lived in this town ___ {x}.', duration:'他们已经在这个镇上住了___{x}。', since:'他们___{x}起就住在这个镇上。' },
      { t:'You have stayed at this hotel ___ {x}.', duration:'你已经在这家酒店住了___{x}。', since:'你___{x}起就住在这家酒店。' },
      { t:'Tom has played the piano ___ {x}.', duration:'汤姆已经弹钢琴___{x}了。', since:'汤姆___{x}起就开始弹钢琴。' },
      { t:'My parents have owned this house ___ {x}.', duration:'我父母已经拥有这栋房子___{x}了。', since:'我父母___{x}起就拥有这栋房子。' },
      { t:'The shop has been open ___ {x}.', duration:'这家商店已经开门营业___{x}了。', since:'这家商店___{x}起就开始营业。' },
      { t:'I have waited for the bus ___ {x}.', duration:'我已经等这辆公交车___{x}了。', since:'我___{x}起就在等这辆公交车。' },
      { t:'We have used this computer ___ {x}.', duration:'我们已经使用这台电脑___{x}了。', since:'我们___{x}起就开始使用这台电脑。' },
      { t:'She has taught music ___ {x}.', duration:'她已经教音乐___{x}了。', since:'她___{x}起就开始教音乐。' },
      { t:'He has worked as a nurse ___ {x}.', duration:'他已经做护士___{x}了。', since:'他___{x}起就开始做护士。' },
      { t:'They have been friends ___ {x}.', duration:'他们已经做朋友___{x}了。', since:'他们___{x}起就成了朋友。' },
      { t:'Our team has trained ___ {x}.', duration:'我们的队伍已经训练了___{x}。', since:'我们的队伍___{x}起就开始训练。' },
      { t:'The baby has slept ___ {x}.', duration:'这个宝宝已经睡了___{x}。', since:'这个宝宝___{x}起就一直在睡。' },
      { t:'The museum has been open ___ {x}.', duration:'这座博物馆已经开放___{x}了。', since:'这座博物馆___{x}起就开放了。' },
      { t:'My cousin has collected stamps ___ {x}.', duration:'我表亲已经集邮___{x}了。', since:'我表亲___{x}起就开始集邮。' },
      { t:'She has driven this car ___ {x}.', duration:'她已经开这辆车___{x}了。', since:'她___{x}起就开始开这辆车。' },
      { t:'I have loved this song ___ {x}.', duration:'我已经喜欢这首歌___{x}了。', since:'我___{x}起就喜欢这首歌。' },
      { t:'They have lived together ___ {x}.', duration:'他们已经一起生活了___{x}。', since:'他们___{x}起就一起生活。' },
      { t:'The workers have repaired the road ___ {x}.', duration:'工人们已经修这条路___{x}了。', since:'工人们___{x}起就开始修这条路。' },
      { t:'The dog has waited outside ___ {x}.', duration:'这只狗已经在外面等了___{x}。', since:'这只狗___{x}起就在外面等。' }
    ];
    
    var POOL2 = ['in','at','during','by','until'];
    var TIME2_ZH = {
      'three years':'三年', 'five years':'五年', 'ten years':'十年',
      'two years':'两年', 'a year':'一年', 'six months':'六个月',
      'three months':'三个月', 'two weeks':'两周', 'a week':'一周',
      'three days':'三天', 'two days':'两天', 'ten minutes':'十分钟',
      'twenty minutes':'二十分钟', 'half an hour':'半小时', 'two hours':'两小时',
      'three hours':'三小时', 'a long time':'很长时间', 'quite a long time':'相当长一段时间',
      'ages':'很久', 'several weeks':'几周', 'several months':'几个月',
      'a few days':'几天', 'many years':'许多年', 'the last two years':'过去两年',
      'a whole morning':'整整一个上午', '2020':'2020年', '2019':'2019年',
      '2018':'2018年', 'last year':'去年', 'last Monday':'上周一',
      'last summer':'去年夏天', 'last weekend':'上周末', "three o'clock":'三点',
      'half past nine':'九点半', 'six thirty':'六点半', 'Monday':'周一',
      'Tuesday morning':'周二早晨', 'January':'一月', 'last January':'去年一月',
      'Christmas':'圣诞节', 'the Spring Festival':'春节', 'my birthday':'我生日那天',
      'I was a child':'我还是个孩子时', 'I was ten':'我十岁时',
      'we moved here':'我们搬来这里时', 'he left school':'他离开学校时',
      'the beginning of term':'学期开始时', 'the summer holiday':'暑假时',
      'I started this job':'我开始这份工作时', 'she came to Shanghai':'她来到上海时'
    };
    
    /* ---------- 第 3 关：been to / gone to ---------- */

    function why2(ans){
      if (ans === 'for'){
        return 'for 后面接一段时间，回答的是「多久」，比如 three years、two weeks、half an hour。' +
          '判断方法：把后面的内容放到「持续了……多久」里读，读得通就用 for。' +
          'since 则接时间点或从句。两者常常可以互相改写：for three years 约等于 since three years ago。';
      }
      return 'since 后面接一个时间点（2020、last Monday、Monday、three o\'clock）或一个从句' +
        '（since I was a child），表示「从那一刻开始」。' +
        '判断方法：后面是「某个时刻」而不是「一段长度」，就用 since；如果是一段时间，必须用 for。';
    }

    var SPEC2 = [{
      axes: [{ name:'f', list:F2 }, { name:'x', list:D2.concat(T2) }],
      template:  function (r){ return r.f.t.replace('{x}', r.x); },
      cn:        function (r){ return D2.indexOf(r.x) >= 0 ? '一段时间' : '时间起点'; },
      translation: function (r){
        var phrase = TIME2_ZH[r.x];
        return (D2.indexOf(r.x) >= 0 ? r.f.duration : r.f.since).replace('{x}', phrase);
      },
      answer:    function (r){ return D2.indexOf(r.x) >= 0 ? 'for' : 'since'; },
      pool:      POOL2,
      mustHave:  function (r){ return [ D2.indexOf(r.x) >= 0 ? 'since' : 'for' ]; },
      why:       function (ans){ return why2(ans); },
      take: 2
    }];
    
    /* 第 3 关：同一批轴，套 5 种句式（顺序影响出题顺序，勿随意调整） */

    return Engine.buildBank(SPEC2, 22);
  };
})(window);
