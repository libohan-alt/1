(function (global) {
  'use strict';
  global.FogboundQuestionBanks = global.FogboundQuestionBanks || {};
  global.FogboundQuestionBanks.c3 = function () {
    var P3 = [
      { n:'Tom',        aux:'has',  p3:true,  P:'He'  },
      { n:'Lily',       aux:'has',  p3:true,  P:'She' },
      { n:'my father',  aux:'has',  p3:true,  P:'He'  },
      { n:'my mother',  aux:'has',  p3:true,  P:'She' },
      { n:'my brother', aux:'has',  p3:true,  P:'He'  },
      { n:'my sister',  aux:'has',  p3:true,  P:'She' },
      { n:'I',          aux:'have', p3:false, P:'I'   },
      { n:'we',         aux:'have', p3:false, P:'We'  },
      { n:'they',       aux:'have', p3:false, P:'They'},
      { n:'my parents', aux:'have', p3:false, P:'They'}
    ];
    
    var L3 = ['Shanghai','Beijing','London','Hong Kong','Hangzhou','Japan','the library',
      'the shop','the museum','the park','the post office','the bank','the hospital',
      'the supermarket','the cinema','the Science Museum','the gym','the office',
      'the airport','the zoo'];
    
    var TM3 = ['in ten minutes','in an hour','tomorrow','on Friday','this afternoon','soon'];
    var N3 = ['twice','three times','four times','five times','several times','many times'];
    var POOL3_EVER = ['been to','gone to','gone in','been at'];
    var P3_ZH = {
      'Tom':'汤姆', 'Lily':'莉莉', 'my father':'我父亲', 'my mother':'我母亲',
      'my brother':'我哥哥', 'my sister':'我姐姐', 'I':'我', 'we':'我们',
      'they':'他们', 'my parents':'我父母'
    };
    var P3_PRONOUN_ZH = { He:'他', She:'她', I:'我', We:'我们', They:'他们' };
    var L3_ZH = {
      'Shanghai':'上海', 'Beijing':'北京', 'London':'伦敦', 'Hong Kong':'香港',
      'Hangzhou':'杭州', 'Japan':'日本', 'the library':'图书馆', 'the shop':'商店',
      'the museum':'博物馆', 'the park':'公园', 'the post office':'邮局',
      'the bank':'银行', 'the hospital':'医院', 'the supermarket':'超市',
      'the cinema':'电影院', 'the Science Museum':'科学博物馆', 'the gym':'健身房',
      'the office':'办公室', 'the airport':'机场', 'the zoo':'动物园'
    };
    var TM3_ZH = {
      'in ten minutes':'十分钟后', 'in an hour':'一小时后', 'tomorrow':'明天',
      'on Friday':'周五', 'this afternoon':'今天下午', 'soon':'很快'
    };
    var N3_ZH = {
      'twice':'两次', 'three times':'三次', 'four times':'四次',
      'five times':'五次', 'several times':'好几次', 'many times':'很多次'
    };
    
    function translateP3Name(name){ return P3_ZH[name] || name; }
    function translateP3Pronoun(pronoun){ return P3_PRONOUN_ZH[pronoun] || pronoun; }
    function translateP3Place(place){ return L3_ZH[place] || place; }
    
    
    /* =========================================================
     * 题解生成
     * ========================================================= */

    function why3(ans, aux){
      var agree = aux === 'has'
        ? '本句主语是第三人称单数，助动词用 has。'
        : '本句主语是 I / you / 复数，助动词用 have。';
      if (ans === 'gone'){
        return 'have/has gone to 表示「去了某地，还没回来」，人不在现场。' +
          '判断线索：Where is …?、… is not here、He will be back …，这些说法都在暗示「这个人现在不在这儿」。' +
          agree;
      }
      return 'have/has been to 表示「去过某地」，人已经回来了，常与 ever、never、before 和次数连用。' +
        '判断线索：twice、three times、ever、before 都在讲经历。' +
        '另外 have/has been in 才是「待在某地多久」，和 been to 不是一回事。' + agree;
    }
    
    
    /* =========================================================
     * 三份规则 —— 交给 Engine.buildBank 生成题库
     * ========================================================= */

    var AXES3 = [{ name:'p', list:P3 }, { name:'pl', list:L3 }];
    
    var pool3 = function (r){
      var o = r.p.aux === 'has' ? 'have' : 'has';
      return [o + ' been to', o + ' gone to', r.p.aux + ' gone in', o + ' gone in'];
    };
    var gone3 = function (r){ return r.p.aux + ' gone to'; };
    var been3 = function (r){ return r.p.aux + ' been to'; };
    var yes3  = function (r){ return r.p.p3; };
    var sparse3 = function (r, v, i){ return (i + r.pl.length) % 2 === 0; };
    
    var SPEC3 = [
      {
        axes: AXES3,
        patterns: [
          {   /* Where is …? → gone */
            when: yes3,
            template: function (r){ return Engine.cap('Where is ' + r.p.n + '? — ' + r.p.P + ' ___ ' + r.pl + '.'); },
            cn: function (){ return '人不在这里，去了还没回来'; },
            translation: function (r){ return translateP3Name(r.p.n) + '在哪里？——' +
              translateP3Pronoun(r.p.P) + ' ___ ' + translateP3Place(r.pl) + '。'; },
            answer: gone3, pool: pool3, mustHave: function (r){ return [been3(r)]; },
            why: function (ans, r){ return why3('gone', r.p.aux); }, take: 2
          },
          {   /* … is not here. → gone */
            when: yes3,
            template: function (r){ return Engine.cap(r.p.n + ' is not here. ' + r.p.P + ' ___ ' + r.pl + '.'); },
            cn: function (){ return '人现在不在这里'; },
            translation: function (r){ return translateP3Name(r.p.n) + '不在这里。' +
              translateP3Pronoun(r.p.P) + ' ___ ' + translateP3Place(r.pl) + '。'; },
            answer: gone3, pool: pool3, mustHave: function (r){ return [been3(r)]; },
            why: function (ans, r){ return why3('gone', r.p.aux); }, take: 2
          },
          {   /* … will be back … → gone（稀疏采样） */
            when: yes3, each: TM3, every: sparse3,
            template: function (r, tm){ return Engine.cap(r.p.n + ' ___ ' + r.pl + '. ' + r.p.P + ' will be back ' + tm + '.'); },
            cn: function (){ return '稍后回来，说明现在还没回来'; },
            translation: function (r, tm){ return translateP3Name(r.p.n) + ' ___ ' +
              translateP3Place(r.pl) + '。' + translateP3Pronoun(r.p.P) + '将在' +
              TM3_ZH[tm] + '回来。'; },
            answer: gone3, pool: pool3, mustHave: function (r){ return [been3(r)]; },
            why: function (ans, r){ return why3('gone', r.p.aux); }, take: 2
          },
          {   /* … twice. → been（稀疏采样） */
            each: N3, every: sparse3,
            template: function (r, k){ return Engine.cap(r.p.n + ' ___ ' + r.pl + ' ' + k + '.'); },
            cn: function (){ return '表示去过的经历或次数'; },
            translation: function (r, k){ return translateP3Name(r.p.n) + ' ___ ' +
              translateP3Place(r.pl) + N3_ZH[k] + '。'; },
            answer: been3, pool: pool3, mustHave: function (r){ return [gone3(r)]; },
            why: function (ans, r){ return why3('been', r.p.aux); }, take: 2
          },
          {   /* … before. → been */
            template: function (r){ return Engine.cap(r.p.n + ' ___ ' + r.pl + ' before.'); },
            cn: function (){ return '表示以前有过这样的经历'; },
            translation: function (r){ return translateP3Name(r.p.n) + '以前 ___ ' +
              translateP3Place(r.pl) + '。'; },
            answer: been3, pool: pool3, mustHave: function (r){ return [gone3(r)]; },
            why: function (ans, r){ return why3('been', r.p.aux); }, take: 2
          }
        ]
      },
      {
        axes: [{ name:'pl', list:L3 }],
        patterns: [
          {   /* Have you ever …? → been to */
            template: function (r){ return 'Have you ever ___ ' + r.pl + '?'; },
            cn: function (){ return '你曾经去过……吗？'; },
            translation: function (r){ return '你曾经 ___ ' + translateP3Place(r.pl) + '吗？'; },
            answer: 'been to', pool: POOL3_EVER, mustHave: ['gone to'],
            why: function (){ return why3('been', 'have'); }, take: 2
          }
        ]
      }
    ];
    
    
    /* ---------- 生成题库 ---------- */

    return Engine.buildBank(SPEC3, 33);
  };
})(window);
