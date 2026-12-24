/* バスクル！ lazy feature chunk (split out of assets/app-main.js
   2026-12-24, page-weight fix): the in-vehicle ride monitor +
   voice recognition + GPS, the transfer-guide search engine and
   UI, the route-map search / diagram / estimated bus positions /
   ride detection, and vehicle search. None of this is needed for
   the first paint (stop picker, timetable board, favourites,
   settings stay in app-main.js), so the on-demand loader in
   index.html fetches this file only when the rider reaches for
   one of those features (search / data / map / vehicle / lazy
   groups).
   The code below is the verbatim app-main.js sections, run
   inside with(api): api (built in app-main.js) carries a
   getter/setter pair for every main-script binding these
   sections read or write, plus every binding they export back,
   so both sides keep sharing the same live variables exactly as
   when this was one script. The boot-yield awaits were dropped:
   init here is synchronous, so a gated form submit replayed by
   the loader always finds its handler bound.
   build_public.py: copy this file into the public edition (add
   it to ASSETS and to the virtual document the transforms run
   over, like app-main.js — the main-only hook reps below
   must keep applying to this text). */
(function(){
  if(window.__initLazyChunk) window.__initLazyChunk(function(api){
    with(api){
  /* Fixed, deliberate line breaks for long stop names on the monitor
     (user request 2026-12-06): 田園調布学園大学キャンパス did wrap onto
     two lines, but at an arbitrary character position, which looked
     ugly. It must always break after 大学 —
     「田園調布学園大学 / キャンパス」 — so each entry below lists the
     name split into lines together with the reading for each line. */
  var STOP_BREAKS = {
    "田園調布学園大学キャンパス": {
      lines: ["田園調布学園大学", "キャンパス"],
      yomi: ["でんえんちょうふがくえんだいがく", "きゃんぱす"]
    }
  };
  function brokenYomiHtml(part){
    var b = STOP_BREAKS[part];
    if(!b) return null;
    var out = [];
    for(var j = 0; j < b.lines.length; j++){
      var ly = b.yomi && b.yomi[j];
      out.push((!ly || ly === b.lines[j]) ? esc(b.lines[j]) : "<ruby>" + esc(b.lines[j]) + "<rt>" + plainYomiHtml(part, ly) + "</rt></ruby>");
    }
    return out.join("<br>");
  }
  function brokenNameHtml(part){
    var b = STOP_BREAKS[part];
    if(!b) return null;
    return b.lines.map(function(line){ return esc(line); }).join("<br>");
  }
  function yomiHtml(name){
    if(name == null) return "";
    var parts = String(name).split(" ～ ");
    for(var i = 0; i < parts.length; i++){
      var broken = brokenYomiHtml(parts[i]);
      if(broken != null){ parts[i] = broken; continue; }
      var y = STOP_YOMI[parts[i]];
      parts[i] = (!y || hiraYomi(y) === hiraYomi(parts[i])) ? esc(parts[i]) : "<ruby>" + esc(parts[i]) + "<rt>" + plainYomiHtml(parts[i], y) + "</rt></ruby>";
    }
    return parts.join(" ～ ");
  }
  /* Big monitor name (user request 2026-12-06): a long stop name
     (10+ characters, e.g. 田園調布学園大学キャンパス) wrapped in a
     single <ruby> cannot break across lines and overflows the
     monitor frame. For those, print the reading as a small line
     above and let the name itself wrap onto two lines as plain
     text. Names listed in STOP_BREAKS never wrap at an arbitrary
     character position: they break only at the fixed point given
     there (田園調布学園大学キャンパス →
     田園調布学園大学 / キャンパス, two centred lines).
     Short names keep the ruby rendering. */
  function yomiBigHtml(name){
    if(name == null) return "";
    var parts = String(name).split(" ～ ");
    var seg = parts.length > 1;
    for(var i = 0; i < parts.length; i++){
      var y = STOP_YOMI[parts[i]];
      var brokenName = brokenNameHtml(parts[i]);
      if(!y || hiraYomi(y) === hiraYomi(parts[i])){ parts[i] = brokenName != null ? brokenName : esc(parts[i]); continue; }
      if(parts[i].length >= 10){
        var nameHtml = brokenName != null ? brokenName : esc(parts[i]);
        var nameCls = brokenName != null ? "rm-next-name is-broken" : "rm-next-name";
        var inner = '<span class="rm-next-reading">' + plainYomiHtml(parts[i], y) + '</span><span class="' + nameCls + '">' + nameHtml + '</span>';
        parts[i] = seg ? '<span class="rm-seg-part">' + inner + '</span>' : inner;
      } else {
        parts[i] = "<ruby>" + esc(parts[i]) + "<rt>" + plainYomiHtml(parts[i], y) + "</rt></ruby>";
      }
    }
    return parts.join(" ～ ");
  }
  /* English stop names for the in-vehicle monitor's next-stop and
     diagram screens (user request 2026-12-09, from the user's
     photos of a real Odakyu bus display): a small dictionary for
     stops whose English form is known — the photos' own stops
     included — and a Hepburn romanisation of the hiragana reading
     as the fallback for every other stop. 蔵敷 is pinned here
     (user request 2026-12-10): the plain stop — 蔵敷（宮前区）
     included — is just "Zōshiki", macron over the o (the
     romanisation fallback would give "Zoushiki"), and the
     浄水場通り pole is "Zōshiki (Josuijyo st.)", its
     （神奈川県）-suffixed variant
     included. Every English rendering routes through
     stopEnName, so these entries cover the monitor's next-stop
     screen, diagram screen and bottom bar alike. */
  var STOP_EN = {
    "読売ランド前駅": "Yomiuri Land Mae Sta.",
    "新百合ヶ丘駅": "Shin-yurigaoka Sta.",
    "百合ヶ丘駅": "Yurigaoka Sta.",
    "高石": "Takaishi",
    "西生田中学校入口": "Nishi-ikuta Chūgakkō Iriguchi",
    "生田駅": "Ikuta Sta.",
    "向ヶ丘遊園駅": "Mukogaoka-yūen Sta.",
    "登戸駅": "Noborito Sta.",
    "柿生駅": "Kakio Sta.",
    "鶴川駅": "Tsurukawa Sta.",
    "五月台駅": "Satsukidai Sta.",
    "栗平駅": "Kurihira Sta.",
    "黒川駅": "Kurokawa Sta.",
    "はるひ野駅": "Haruhino Sta.",
    "若葉台駅": "Wakabadai Sta.",
    "王子駅前": "Ōji Sta.",
    "王子駅": "Ōji Sta.",
    "新宿駅西口": "Shinjuku Sta. West",
    "新宿駅": "Shinjuku Sta.",
    "高円寺駅入口": "Kōenji Sta. Entrance",
    "東高円寺駅前": "Higashi-kōenji Sta.",
    "野方駅南口": "Nogata Sta. South",
    "野方駅北口": "Nogata Sta. North",
    "新中野駅前": "Shin-nakano Sta.",
    "中板橋駅入口": "Naka-itabashi Sta. Entrance",
    "中野駅北口": "Nakano Sta. North",
    "大和町": "Yamatochō",
    "百合ヶ丘カントリー倶楽部前": "Yurigaoka Country Club",
    "狛江": "Komae",
    "狛江駅": "Komae Sta.",
    "蔵敷": "Zōshiki",
    "蔵敷（宮前区）": "Zōshiki",
    "蔵敷（市バス）": "Zōshiki",
    "蔵敷（小田急バス）": "Zōshiki",
    "蔵敷［浄水場通り］": "Zōshiki (Josuijyo st.)",
    "蔵敷［浄水場通り］（市バス）": "Zōshiki (Josuijyo st.)",
    "蔵敷［浄水場通り］（神奈川県）": "Zōshiki (Josuijyo st.)",
    /* Spaced word-by-word forms pinned as specified by the user
       (2026-12-10), St.Marianna with no space after "St.". */
    "聖マリアンナ医大下": "St.Marianna Idai Shita",
    "かわさき記念病院前": "Kawasaki Memorial Hospital",
    /* 渋谷駅東口 is "Shibuya Sta. East" (user request
       2026-12-10) — the compass-exit style now applied to
       every 東口・西口・南口・北口 in EN_SEG below. */
    "渋谷駅東口": "Shibuya Sta. East",
    /* Pinned because the reading itself carries no brackets, so
       the parenthetical-omission policy cannot drop the
       （豊明小学校前） part on its own. */
    "日本女子大前（豊明小学校前）": "Nihon Joshi Dai-mae",
    /* 子安台市場 is こやすだい + いちば; the ordinal segment
       だいいち would otherwise claim the middle of it. */
    "子安台市場前": "Koyasudai Ichiba-mae",
    "藤子・F・不二雄ミュージアム": "Fujiko F Fujio Museum",
    "藤子・Ｆ・不二雄ミュージアム": "Fujiko F Fujio Museum",
    "川崎港郵便局前": "Kawasaki Kō Post Office",
    "川崎港コンテナターミナル入口": "Kawasaki Kō Container Terminal Iriguchi"
  };

  var KANA1 = {"あ":"a","い":"i","う":"u","え":"e","お":"o","か":"ka","き":"ki","く":"ku","け":"ke","こ":"ko","さ":"sa","し":"shi","す":"su","せ":"se","そ":"so","た":"ta","ち":"chi","つ":"tsu","て":"te","と":"to","な":"na","に":"ni","ぬ":"nu","ね":"ne","の":"no","は":"ha","ひ":"hi","ふ":"fu","へ":"he","ほ":"ho","ま":"ma","み":"mi","む":"mu","め":"me","も":"mo","や":"ya","ゆ":"yu","よ":"yo","ら":"ra","り":"ri","る":"ru","れ":"re","ろ":"ro","わ":"wa","を":"o","ん":"n","が":"ga","ぎ":"gi","ぐ":"gu","げ":"ge","ご":"go","ざ":"za","じ":"ji","ず":"zu","ぜ":"ze","ぞ":"zo","だ":"da","ぢ":"ji","づ":"zu","で":"de","ど":"do","ば":"ba","び":"bi","ぶ":"bu","べ":"be","ぼ":"bo","ぱ":"pa","ぴ":"pi","ぷ":"pu","ぺ":"pe","ぽ":"po","ゔ":"vu"};
  var KANA2 = {"きゃ":"kya","きゅ":"kyu","きょ":"kyo","しゃ":"sha","しゅ":"shu","しょ":"sho","ちゃ":"cha","ちゅ":"chu","ちょ":"cho","にゃ":"nya","にゅ":"nyu","にょ":"nyo","ひゃ":"hya","ひゅ":"hyu","ひょ":"hyo","みゃ":"mya","みゅ":"myu","みょ":"myo","りゃ":"rya","りゅ":"ryu","りょ":"ryo","ぎゃ":"gya","ぎゅ":"gyu","ぎょ":"gyo","じゃ":"ja","じゅ":"ju","じょ":"jo","ぢゃ":"ja","ぢゅ":"ju","ぢょ":"jo","びゃ":"bya","びゅ":"byu","びょ":"byo","ぴゃ":"pya","ぴゅ":"pyu","ぴょ":"pyo","ふぁ":"fa","ふぃ":"fi","ふぇ":"fe","ふぉ":"fo","うぃ":"wi","うぇ":"we","うぉ":"wo","てぃ":"ti","でぃ":"di","とぅ":"tu","どぅ":"du","しぇ":"she","ちぇ":"che","じぇ":"je","にぇ":"nye","ひぇ":"hye","みぇ":"mye","りぇ":"rye","ぎぇ":"gye","びぇ":"bye","ぴぇ":"pye","ゔぁ":"va","ゔぃ":"vi","ゔぇ":"ve","ゔぉ":"vo"};
  function romajiOf(yomi){
    var s = String(yomi).replace(/[ァ-ヶ]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    var out = "", dbl = false, lastVowel = "";
    for(var i = 0; i < s.length; i++){
      var c = s[i];
      if(c === "っ"){ dbl = true; continue; }
      if(c === "ー"){
        /* Long-vowel mark -> macron vowel directly (あぱーと ->
           apāto, すぽーつ -> supōtsu), same macron policy as the
           ou/oo/uu folding below. */
        out += {"a":"ā","i":"ī","u":"ū","e":"ē","o":"ō"}[lastVowel] || lastVowel;
        continue;
      }
      var two = s.substr(i, 2), r = null;
      if(two.length === 2 && KANA2[two]){ r = KANA2[two]; i++; }
      else if(KANA1[c]) r = KANA1[c];
      if(r == null) continue;
      /* ん before a vowel / y / w kana takes a hyphen so the
         syllable boundary stays readable (user request
         2026-12-10, the Den-en-chōfu style): でんえん ->
         den-en, ほんあつぎ -> hon-atsugi. */
      if(c === "ん" && /[あいうえおやゆよわ]/.test(s.charAt(i + 1))) r = "n-";
      if(dbl){ r = r.charAt(0) + r; dbl = false; }
      out += r;
      var vm = /[aiueo]$/.exec(r); lastVowel = vm ? vm[0] : lastVowel;
    }
    /* Long vowels carry a macron (user request 2026-12-10, the
       Zōshiki style): ou / oo -> ō and uu -> ū, every occurrence
       (こうこう -> kōkō). Applied here, at romanisation time,
       where ou/oo/uu really are long vowels — never to finished
       English words (Country, South, School, Zoo stay as they
       are). The ー handling above feeds this too: かんとりー
       chunks would give oo/uu only after o/u kana. */
    return out.replace(/ou/g, "ō").replace(/oo/g, "ō").replace(/uu/g, "ū");
  }
  /* Word-segmented English fallback (user requests 2026-12-09 /
     2026-12-10): the old fallback romanised the whole reading as
     ONE run-on word (ゆりがおかかんとりーくらぶまえ →
     "Yurigaokakantoriikurabumae"), which no real display does.
     The reading is segmented against a dictionary of common
     stop-name components: components with a natural English
     equivalent are TRANSLATED (かんとりーくらぶ → Country Club,
     えき → Sta., こうえん → Park, きねん → Memorial …), facility
     nouns without one are romanised as their own word (だんち →
     Danchi, ほいくえん → Hoikuen, いだい → Idai …), and words are
     joined with SPACES (かわさき記念病院前 → "Kawasaki Memorial
     Hospital", 聖マリアンナ医大下 → "St.Marianna Idai Shita").
     Compound PLACE names inside a remaining stretch are joined
     with HYPHENS, lowercase after the hyphen (田園調布 →
     Den-en-chōfu, 西長沢 → Nishi-nagasawa; see enChunk).
     丁目 becomes " 3-chōme" (菅生三丁目 → "Sugao 3-chōme").
     まえ is only a segment at the very end of the reading (a
     〜前 suffix), so names that merely contain it (まえだ Maeda,
     まえばし Maebashi) stay whole; it attaches as "-mae" after a
     romanised word and is dropped after a translated facility
     word (○○病院前 → "○○ Hospital", like えきまえ → Sta.). */
  var EN_SEG = [
    ["とうきょうすかいつりー", "Tokyo Skytree"],
    ["かんとりーくらぶまえ", "Country Club"],
    ["かんとりーくらぶ", "Country Club"],
    ["しょうがっこう", "Elementary School"],
    ["ちゅうがっこう", "Junior High School"],
    ["こうとうがっこう", "High School"],
    /* 高校 is romanised, not translated (user request 2026-12-10):
       ○○高校前 -> "○○ Kōkō-mae", macrons on both long o's. */
    ["こうこうまえ", "Kōkō-mae"],
    ["こうこう", "Kōkō"],
    ["けいさつしょ", "Police Station"],
    ["しょうぼうしょ", "Fire Station"],
    ["ゆうびんきょく", "Post Office"],
    ["はくぶつかん", "Museum"],
    ["びじゅつかん", "Art Museum"],
    ["すいぞくかん", "Aquarium"],
    ["としょかん", "Library"],
    ["どうぶつえん", "Zoo"],
    ["びょういん", "Hospital"],
    ["しやくしょ", "City Hall"],
    ["くやくしょ", "Ward Office"],
    ["だいがく", "University"],
    ["きゃんぱす", "Campus"],
    ["ようちえん", "Kindergarten"],
    ["こうえん", "Park"],
    ["くうこう", "Airport"],
    ["ほてる", "Hotel"],
    ["らんど", "Land"],
    ["ぱーく", "Park"],
    ["たわー", "Tower"],
    ["せんたー", "Center"],
    ["くらぶ", "Club"],
    ["えきまえ", "Sta."],
    ["こまえ", "Komae"],
    ["えき", "Sta."],
    ["いりぐち", "Iriguchi"],
    ["まえ", "Mae"],
    /* Spaced facility / generic words (user request 2026-12-10):
       translated where English has the word (記念 → Memorial),
       romanised as a separate word where it does not (医大 →
       Idai, 団地 → Danchi). Longest match wins in segAt, so
       きねんかん beats きねん, いかだいがく beats だいがく. */
    ["せいまりあんな", "St.Marianna"],
    ["いかだいがく", "Medical University"],
    ["きねんかん", "Memorial Hall"],
    ["きねん", "Memorial"],
    ["すぽーつせんたー", "Sports Center"],
    ["すぽーつ", "Sports"],
    ["ばすたーみなる", "Bus Terminal"],
    ["たーみなる", "Terminal"],
    ["すてーしょん", "Station"],
    ["ぱーきんぐ", "Parking"],
    ["くりにつく", "Clinic"],
    ["びーあーるてぃー", "BRT"],
    ["えいちぴーえすしー", "HPSC"],
    ["しょうてんがい", "Shōtengai"],
    ["たいいくかん", "Taiikukan"],
    ["こうみんかん", "Kōminkan"],
    ["じどうかん", "Jidōkan"],
    ["かいかん", "Kaikan"],
    ["ほいくえん", "Hoikuen"],
    ["がくいん", "Gakuin"],
    ["がくえん", "Gakuen"],
    ["じゅうたく", "Jūtaku"],
    ["こうさてん", "Kōsaten"],
    ["えいぎょうしょ", "Eigyōsho"],
    ["じむしょ", "Jimusho"],
    ["こうばん", "Kōban"],
    ["だんち", "Danchi"],
    ["あぱーと", "Apāto"],
    ["そうごう", "Sōgō"],
    ["いりょう", "Iryō"],
    ["きょうどう", "Kyōdō"],
    ["きょうかい", "Kyōkai"],
    ["こうじょう", "Kōjō"],
    ["そうしゃじょ", "Sōshajo"],
    ["しゃこ", "Shako"],
    ["いだい", "Idai"],
    ["とえい", "Toei"],
    ["しりつ", "Shiritsu"],
    ["けんりつ", "Kenritsu"],
    ["くりつ", "Kuritsu"],
    ["こくりつ", "Kokuritsu"],
    ["ふくし", "Fukushi"],
    ["けんこう", "Kenkō"],
    ["ぶんか", "Bunka"],
    ["しみん", "Shimin"],
    ["くみん", "Kumin"],
    ["かんきょう", "Kankyō"],
    ["りょっか", "Ryokka"],
    ["せいそう", "Seisō"],
    ["ぎんこう", "Ginkō"],
    ["のうきょう", "Nōkyō"],
    ["おんせん", "Onsen"],
    ["ふれあい", "Fureai"],
    ["ふとう", "Futō"],
    ["ぷらざ", "Plaza"],
    ["もーる", "Mall"],
    ["ひるず", "Hills"],
    ["たうん", "Town"],
    ["してぃ", "City"],
    ["ふらっぐ", "Flag"],
    ["ほーむ", "Home"],
    ["ほーる", "Hall"],
    /* Remaining compound words, split word by word with spaces
       (user request 2026-12-10, second pass): 荒玉水道 →
       "Aratama Suidō", 松下電工 → "Matsushita Denkō",
       東京女子医大足立医療センター前 → "Tōkyō Joshi Idai
       Adachi Iryō Center", 浮間水再生センター南 → "Ukima
       Mizusaisei Center Minami", ミチノテラス豊洲 →
       "Michino Terrace Toyosu". Generic nouns, facility words
       and loanwords below each become their own spaced word;
       place-name compounds keep the hyphen policy (enChunk),
       macrons / 丁目 / parenthetical omission are unchanged.
       Longer keys win in segAt, so exceptions that must stay
       whole （水道橋 Suidōbashi, 日本橋 Nihonbashi, 中央町
       Chūōchō, 東急台 Tōkyūdai, 新百合ヶ丘 Shin-yurigaoka,
       西東京 Nishi-tōkyō …) are listed alongside. */
    ["とうきょう", "Tōkyō"], ["にしとうきょう", "Nishi-tōkyō"],
    ["にほんばし", "Nihonbashi"], ["じょし", "Joshi"],
    ["じょしだい", "Joshi Dai"], ["じょしだいがく", "Joshi University"],
    ["じょしせい", "Joshi Sei"], ["すいどう", "Suidō"],
    ["すいどうばし", "Suidōbashi"], ["すいどうきょく", "Suidōkyoku"],
    ["でんこう", "Denkō"], ["みずさいせい", "Mizusaisei"],
    ["てらす", "Terrace"], ["とりつ", "Toritsu"],
    ["とりつだいがく", "Toritsu University"],
    ["としだい", "Toshidai"], ["としだいがく", "Toshidai University"],
    ["とうだい", "Tōdai"], ["ちゅうおう", "Chūō"],
    ["ちゅうおうちょう", "Chūōchō"], ["ちゅうおうどう", "Chūōdō"],
    ["ちゅうおうぐち", "Chūōguchi"], ["ちゅうおうりんかん", "Chūō-rinkan"],
    ["ちゅうおうばし", "Chūōbashi"], ["まるのうち", "Marunouchi"],
    ["だいいち", "Daiichi"], ["だいに", "Daini"], ["だいさん", "Daisan"],
    ["だいよん", "Daiyon"], ["だいご", "Daigo"], ["だいろく", "Dairoku"],
    ["だいなな", "Dainana"], ["だいはち", "Daihachi"],
    ["だいきゅう", "Daikyū"], ["だいじゅう", "Daijū"],
    ["いっしょう", "Isshō"], ["さんしょう", "Sanshō"],
    ["さんきょう", "Sankyō"], ["せいめい", "Seimei"],
    ["がっこう", "Gakkō"], ["しょうちゅうがっこう", "Shō Chūgakkō"],
    ["ちゅうがく", "Chūgaku"], ["ほいいくえん", "Hoikuen"],
    ["だいがくいん", "Daigakuin"], ["せんもん", "Senmon"],
    ["こうせん", "Kōsen"], ["こうか", "Kōka"], ["こうかん", "Kōkan"],
    ["こうかいどう", "Kōkaidō"], ["かがく", "Kagaku"],
    ["ぎじゅつ", "Gijutsu"], ["さんぎょう", "Sangyō"],
    ["しょうぎょう", "Shōgyō"], ["こうぎょう", "Kōgyō"],
    ["のうぎょう", "Nōgyō"], ["けいざい", "Keizai"],
    ["しゃかい", "Shakai"], ["きょういく", "Kyōiku"],
    ["きょういくかん", "Kyōikukan"],
    ["しゃかいきょういくかん", "Shakai Kyōikukan"],
    ["たいけん", "Taiken"], ["がくしゅう", "Gakushū"],
    ["がくしゅうかん", "Gakushūkan"], ["ひろば", "Hiroba"],
    ["ひろばかん", "Hirobakan"], ["せいしょうねん", "Seishōnen"],
    ["じどう", "Jidō"], ["ろうじん", "Rōjin"],
    ["しょうがいしゃ", "Shōgaisha"],
    ["がくせい", "Gakusei"], ["ふぞく", "Fuzoku"],
    ["ちゅうこう", "Chūkō"], ["ちゅうとう", "Chūtō"],
    ["しえん", "Shien"], ["とくべつ", "Tokubetsu"],
    ["やっか", "Yakka"], ["たいいく", "Taiiku"],
    ["おんがく", "Ongaku"], ["びじゅつ", "Bijutsu"],
    ["れきし", "Rekishi"], ["しぜん", "Shizen"],
    ["かんさつ", "Kansatsu"], ["がいこくご", "Gaikokugo"],
    ["きりすときょう", "Kirisuto Kyō"], ["こくさい", "Kokusai"],
    ["しんこくさい", "Shin-kokusai"],
    ["てんじじょう", "Tenjijō"], ["かいよう", "Kaiyō"],
    ["ちかてつ", "Chikatetsu"], ["うんどう", "Undō"],
    ["うんどうじょう", "Undōjō"], ["きょうぎ", "Kyōgi"],
    ["きょうぎじょう", "Kyōgijō"], ["けいば", "Keiba"],
    ["けいばじょう", "Keibajō"], ["けいりん", "Keirin"],
    ["けいりんじょう", "Keirinjō"], ["やきゅう", "Yakyū"],
    ["やきゅうじょう", "Yakyūjō"], ["ちゅうしゃじょう", "Chūshajō"],
    ["ひこう", "Hikō"], ["ひこうじょう", "Hikōjō"],
    ["がくぶ", "Gakubu"], ["しょうがくぶ", "Shōgakubu"],
    ["のうがくぶ", "Nōgakubu"], ["いかけん", "Ikaken"],
    ["せいもん", "Seimon"], ["あかもん", "Akamon"],
    ["にしもん", "Nishimon"], ["ひがしもん", "Higashimon"],
    ["きたもん", "Kitamon"], ["みなみもん", "Minamimon"],
    /* Compass exits are translated, in the Shibuya Sta. East
       style (user request 2026-12-10): 東口 East, 西口 West,
       南口 South, 北口 North, with no "Exit" after them. ONLY
       the ○口 part is English — a directional that is part of
       a place name （王禅寺東 Ōzenji-higashi, 東川口
       Higashi-kawaguchi) and the other directional suffixes
       （西門 Nishimon, 東詰 Higashizume, 中央口 Chūōguchi)
       stay romanised. */
    ["にしぐち", "West"], ["ひがしぐち", "East"],
    ["きたぐち", "North"], ["みなみぐち", "South"],
    ["かいさつぐち", "Kaisatsu Guchi"], ["でぐち", "Deguchi"],
    ["だいしぐち", "Daishiguchi"], ["みなみづめ", "Minamizume"],
    ["きたづめ", "Kitazume"], ["ひがしづめ", "Higashizume"],
    ["にしづめ", "Nishizume"], ["さかした", "Sakashita"],
    ["さかうえ", "Sakaue"], ["ひがしとう", "Higashitō"],
    ["にしとう", "Nishitō"], ["じょうすいじょう", "Jōsuijō"],
    ["じょうすいじょ", "Jōsuijo"], ["はいすいじょう", "Haisuijō"],
    ["おんすい", "Onsui"], ["すいじょう", "Suijō"],
    ["すいさん", "Suisan"], ["ばすてい", "Basutei"],
    ["ていりゅうじょ", "Teiryūjo"], ["こうしゃじょう", "Kōshajō"],
    ["じょうしゃじょう", "Jōshajō"], ["りっきょう", "Rikkyō"],
    ["ほどうきょう", "Hodōkyō"], ["かいどう", "Kaidō"],
    ["こくどう", "Kokudō"],
    ["こうそく", "Kōsoku"], ["かんじょう", "Kanjō"],
    ["ほうしゃ", "Hōsha"], ["じゅうじろ", "Jūjiro"],
    ["よつかど", "Yotsukado"], ["どうろ", "Dōro"],
    ["ふるさと", "Furusato"], ["のもり", "no Mori"],
    ["うみのもり", "Umi no Mori"], ["ふるさとのもり", "Furusato no Mori"],
    ["みたかのもり", "Mitaka no Mori"], ["てにすのもり", "Tennis no Mori"],
    ["はなともりの", "Hana to Mori no"], ["いこいのいえ", "Ikoi no Ie"],
    ["まちづくり", "Machizukuri"], ["ちいき", "Chiiki"],
    ["りょういく", "Ryōiku"], ["ふくり", "Fukuri"],
    ["こうせい", "Kōsei"], ["こうせいえん", "Kōseien"],
    ["りょうよう", "Ryōyō"],
    ["こそだて", "Kosodate"], ["ほけん", "Hoken"],
    ["そうだん", "Sōdan"], ["そうだんじょ", "Sōdanjo"],
    ["あんぜん", "Anzen"], ["こうつう", "Kōtsū"],
    ["ぼうさい", "Bōsai"], ["じえいたい", "Jieitai"],
    ["ぼうえいしょう", "Bōeishō"], ["けいざいさんぎょうしょう", "Keizai Sangyōshō"],
    ["ぜいかん", "Zeikan"], ["ぜいむしょ", "Zeimusho"],
    ["かんり", "Kanri"], ["かんりきょく", "Kanrikyoku"],
    ["しゅつにゅうこく", "Shutsunyūkoku"], ["ざいりゅう", "Zairyū"],
    ["ちょうしゃ", "Chōsha"], ["ごうどう", "Gōdō"],
    ["こうわん", "Kōwan"], ["とちょう", "Tochō"],
    ["ちゅうぼう", "Chūbō"], ["しゅっちょうじょ", "Shucchōjo"],
    ["しゅっちょうしょ", "Shucchōsho"], ["ししょ", "Shisho"],
    ["ぶんしょ", "Bunsho"], ["ぶんこう", "Bunkō"],
    ["おりかえしじょ", "Orikaeshijo"], ["ちゅうざいしょ", "Chūzaisho"],
    ["あんない", "Annai"], ["あんないじょ", "Annaijo"],
    ["しんりょうじょ", "Shinryōjo"], ["いいん", "Iin"],
    ["へんでんしょ", "Hendensho"], ["はつでん", "Hatsuden"],
    ["はつでんしょ", "Hatsudensho"], ["かりょく", "Karyoku"],
    ["けんきゅう", "Kenkyū"], ["けんきゅうじょ", "Kenkyūjo"],
    ["けんきゅうしょ", "Kenkyūsho"], ["しけん", "Shiken"],
    ["しけんじょう", "Shikenjō"], ["めんきょ", "Menkyo"],
    ["うんてん", "Unten"], ["ほんしゃ", "Honsha"],
    ["ししゃ", "Shisha"], ["してん", "Shiten"],
    ["ほんてん", "Honten"], ["ひゃっかてん", "Hyakkaten"],
    ["ほんぶ", "Honbu"], ["じぎょう", "Jigyō"],
    ["じぎょうしょ", "Jigyōsho"], ["かぶしきがいしゃ", "Kabushiki Gaisha"],
    ["ぶつりゅう", "Butsuryū"], ["そうこ", "Sōko"],
    ["しょくひん", "Shokuhin"], ["しょくばい", "Shokubai"],
    ["せいこう", "Seikō"], ["せいさく", "Seisaku"],
    ["せいさくしょ", "Seisakusho"], ["じゅうこう", "Jūkō"],
    ["とくしゅこう", "Tokushukō"], ["せいか", "Seika"],
    ["せいかどう", "Seikadō"], ["ぶんこ", "Bunko"],
    ["せいかつ", "Seikatsu"], ["しょうひ", "Shōhi"],
    ["いちば", "Ichiba"], ["しじょう", "Shijō"],
    ["おろしうり", "Oroshiuri"], ["なかおろし", "Nakaoroshi"],
    ["なかおろしとう", "Nakaoroshi Tō"], ["りょくち", "Ryokuchi"],
    ["ていえん", "Teien"], ["しょくぶつ", "Shokubutsu"],
    ["しょくぶつえん", "Shokubutsuen"], ["どうぶつ", "Dōbutsu"],
    ["ゆうえん", "Yūen"], ["ゆうえんち", "Yūenchi"],
    ["としまえん", "Toshimaen"], ["れいえん", "Reien"],
    ["さいえん", "Saien"], ["えいがかん", "Eigakan"],
    ["げきじょう", "Gekijō"], ["まんしょん", "Manshon"],
    ["せいぶ", "Seibu"], ["とうぶ", "Tōbu"], ["なんぶ", "Nanbu"],
    ["ほくぶ", "Hokubu"], ["ちゅうぶ", "Chūbu"],
   
   
    ["あざみの", "Azamino"],
    ["ゆりがおか", "Yurigaoka"], ["しんゆりがおか", "Shin-yurigaoka"],
    ["ひがしゆりがおか", "Higashi-yurigaoka"],
    ["たかしまや", "Takashimaya"], ["みつこし", "Mitsukoshi"],
    ["まつざかや", "Matsuzakaya"], ["みつい", "Mitsui"],
    ["みつびし", "Mitsubishi"], ["すみとも", "Sumitomo"],
    ["とうしば", "Tōshiba"], ["とうきゅう", "Tōkyū"],
    ["とうきゅうだい", "Tōkyūdai"],
    ["こみゅにてぃ", "Community"], ["めでぃかる", "Medical"],
    ["ふぉーらむ", "Forum"], ["くるーず", "Cruise"],
    ["すくえあ", "Square"], ["がーでん", "Garden"],
    ["がーでんず", "Gardens"], ["ぷれいす", "Place"],
    ["はいつ", "Heights"], ["こーと", "Court"],
    ["ぐりーん", "Green"], ["びっぐ", "Big"],
    ["びる", "Building"], ["げーと", "Gate"], ["でーた", "Data"],
    ["ついん", "Twin"], ["えこー", "Echo"],
    ["こんてなーみなる", "Container Terminal"],
    ["こーぽれーしょん", "Corporation"], ["ぷろむなーど", "Promenade"],
    ["しんぼる", "Symbol"], ["ふぁみりー", "Family"],
    ["ろぐろーど", "Log Road"], ["いーすと", "East"],
    ["うえすと", "West"], ["のーす", "North"], ["さうす", "South"],
    ["せんとらる", "Central"], ["あいる", "Isle"],
    ["どーむ", "Dome"], ["てれぽーと", "Teleport"],
    ["さんけい", "Sankei"], ["まりなーず", "Mariners"],
    ["とりとん", "Triton"], ["きゃなる", "Canal"],
    ["がいく", "Gaiku"], ["すとあー", "Store"], ["すとあ", "Store"],
    ["しょっぴんぐ", "Shopping"], ["ふぁず", "Fazu"],
    ["まりえん", "Marien"], ["ふそう", "Fusō"],
    ["てにす", "Tennis"], ["ごるふ", "Golf"], ["りんくす", "Links"],
    ["すたじお", "Studio"], ["けみかる", "Chemical"],
    ["せみなーはうす", "Seminar House"], ["あすれてぃっく", "Athletic"],
    ["とれーにんぐ", "Training"], ["じむ", "Gym"],
    ["ぷーる", "Pool"], ["しーさいど", "Seaside"],
    ["すかい", "Sky"], ["ふろんと", "Front"], ["きんぐ", "King"],
    ["あいらんど", "Island"], ["すいーと", "Suite"],
    ["ぽーとさいど", "Portside"], ["りばー", "River"],
    ["ぐらんど", "Grand"], ["ぷりんす", "Prince"],
    ["せるりあん", "Cerulean"], ["まーく", "Mark"],
    ["らぞーな", "Lazona"], ["いとーぴあ", "Itōpia"],
    ["ぱしふぃこ", "Pacifico"], ["ぷらーざ", "Plaza"],
    ["みゅーじあむ", "Museum"], ["けあぷらざ", "Care Plaza"],
    ["けあせんたー", "Care Center"], ["いんたー", "Inter"],
    ["だむ", "Dam"], ["やまなかこ", "Yamanakako"],
    ["おんしつ", "Onshitsu"],
    ["ふるさとむら", "Furusato Mura"], ["おんしつむら", "Onshitsu Mura"],
    ["りんかいせん", "Rinkai Line"], ["とうよこせん", "Tōyoko Line"],
    ["よこすかせん", "Yokosuka Line"], ["しみんぷらざせん", "Shimin Plaza Line"],
    ["えねおす", "ENEOS"], ["じぇら", "JERA"],
    ["えぬてぃてぃ", "NTT"], ["えぬえいちけー", "NHK"],
    ["えむしーしー", "MCC"], ["じぇーえー", "JA"],
    ["じぇいえい", "JA"], ["えすしー", "SC"],
    ["あいしーゆー", "ICU"], ["えぬわい", "NY"],
    ["てぃーさいと", "T Site"], ["いーえっくすいん", "EX Inn"],
    ["じぇーえふいー", "JFE"], ["あいえいちあい", "IHI"],
    ["わいきゃっと", "YCAT"], ["はーゔぇすと", "Harvest"],
    ["でぃずにー", "Disney"], ["きょうさい", "Kyōsai"],
    ["がんぺき", "Ganpeki"], ["うんそう", "Unsō"],
    /* Official English name supplied by the user (2026-12-10):
       日本映画大学 is the Japan Institute of the Moving Image,
       wherever it appears in a stop name. */
    ["にほんえいがだいがく", "Japan Institute of the Moving Image"],
    /* Official English name supplied by the user (2026-12-10):
       目黒区総合庁舎前 is "Meguro City Office Complex" (the
       〜前 is dropped via EN_MAE_DROP, like other facilities). */
    ["めぐろくそうごうちょうしゃ", "Meguro City Office Complex"],
    ["じょうすいばた", "Jōsuibata"], ["さくらづつみ", "Sakurazutsumi"],
    ["かもしだぐち", "Kamoshidaguchi"], ["くろすだぐち", "Kurosudaguchi"],
    ["しながわどおり", "Shinagawa-dōri"], ["あかつきばし", "Akatsukibashi"],
    ["みなみはら", "Minamihara"], ["にしまち", "Nishimachi"],
    ["みなみちょう", "Minamichō"], ["しもちょう", "Shimochō"],
    ["かみちょう", "Kamichō"], ["はちまんぐう", "Hachimangū"],
    ["はちまんざか", "Hachimanzaka"], ["はちまんぎ", "Hachimangi"],
    ["みどりのおか", "Midori no Oka"], ["こずみっく", "Cosmic"],
    ["やまぶき", "Yamabuki"], ["くぬぎざか", "Kunugizaka"],
    ["じんじゃした", "Jinja Shita"], ["のびのび", "Nobinobi"],
    ["だいしばし", "Daishibashi"], ["はしした", "Hashi Shita"],
    ["ばしした", "Bashi Shita"], ["めいじやすだ", "Meiji Yasuda"],
    ["ゔぃれっじ", "Village"], ["ころしあむ", "Colosseum"],
    ["かるちゃー", "Culture"], ["ほうすいろ", "Hōsuiro"],
    ["どてした", "Dote Shita"], ["ひろこうじ", "Hirokōji"],
    ["しんすい", "Shinsui"], ["ぶんがくかん", "Bungakukan"],
    ["まほうの", "Mahō no"], ["げしゅく", "Geshuku"],
    ["こうだい", "Kōdai"],
    ["ざかした", "Zaka Shita"], ["ざかうえ", "Zakaue"],
    ["おおさかうえ", "Ōsakaue"], ["ひがしぐみ", "Higashigumi"],
    ["にしぐみ", "Nishigumi"], ["やくば", "Yakuba"],
    ["かもつ", "Kamotsu"], ["なのはな", "Nanohana"],
    ["すいみんぐ", "Swimming"], ["こうしゃ", "Kōsha"],
    ["うつくしのもり", "Utsukushi no Mori"], ["ぷれみあむ", "Premium"],
    ["あうとれっと", "Outlet"], ["へいあん", "Heian"],
    ["しんかんせん", "Shinkansen"], ["とうめい", "Tōmei"],
    ["むかいちょう", "Mukaichō"], ["てんのうもり", "Tennōmori"],
    ["こまだい", "Komadai"], ["やくしどう", "Yakushidō"],
    ["みなみだい", "Minamidai"], ["おね", "One"],
    ["みなみいち", "Minamiichi"], ["ぎじゅく", "Gijuku"],
    ["とうもん", "Tōmon"], ["にしがはら", "Nishigahara"],
    ["ちゅうおうどうろ", "Chūō Dōro"], ["ほんちょうしゃ", "Honchōsha"],
    ["きょうぎかい", "Kyōgikai"], ["しょうぼう", "Shōbō"],
    ["はーと", "Heart"], ["でぃずにーしー", "Disney Sea"],
    ["でぃずにーらんど", "Disney Land"], ["ごるふじょう", "Golf Course"],
    ["おりかえしじょう", "Orikaeshijō"], ["こうえんじ", "Kōenji"],
    ["りがくぶ", "Rigakubu"], ["いちばん", "Ichiban"],
    ["にばん", "Niban"], ["さんばん", "Sanban"],
    ["たいせい", "Taisei"], ["ぼうせい", "Bōsei"],
    ["にがいく", "2 Gaiku"], ["さんがいく", "3 Gaiku"],
    ["よんがいく", "4 Gaiku"], ["ばんぷーる", "Banpūru"],
    ["すいさんぶつ", "Suisanbutsu"], ["びっぐさいと", "Big Site"],
    ["とらっく", "Truck"], ["こうくう", "Kōkū"],
    ["えどがわくこうくう", "Edogawa-ku Kōkū"],
    ["すみだくひきふね", "Sumida-ku Hikifune"],
    ["ちょうふしそうごう", "Chōfu-shi Sōgō"],
    ["よこはましれきし", "Yokohama-shi Rekishi"],
    ["あかつかたかだい", "Akatsuka Takadai"],
    ["とりつだいあらかわ", "Toritsudai Arakawa"],
    ["どうざかした", "Dōzaka Shita"],
    ["しんふなしまばし", "Shin-funashimabashi"],
    ["ちとせからすやま", "Chitose-karasuyama"],
    ["ちとせふなばし", "Chitose-funabashi"],
    ["ないとうまち", "Naitōmachi"], ["こまつばし", "Komatsubashi"],
    ["はまかわばし", "Hamakawabashi"], ["にしぶくろ", "Nishibukuro"],
    ["とみやまちょう", "Tomiyamachō"], ["にしきちょう", "Nishikichō"],
    ["つるみばし", "Tsurumibashi"], ["ふたこばし", "Futakobashi"],
    ["ひらせばし", "Hirasebashi"], ["かみのちょう", "Kaminochō"],
    ["みやまえだいら", "Miyamaedaira"], ["くりーん", "Clean"],
    ["しんぶん", "Shinbun"], ["こうだん", "Kōdan"],
    ["こうれいしゃ", "Kōreisha"], ["こども", "Kodomo"],
    ["いきいき", "Ikiiki"], ["さいじょう", "Saijō"],
    ["どうくつ", "Dōkutsu"], ["ごさろ", "Gosaro"],
    ["ずいどう", "Zuidō"], ["おいわけ", "Oiwake"],
    ["さんどう", "Sandō"], ["もんぜん", "Monzen"],
    ["もんぜんなかちょう", "Monzennakachō"],
    ["ばしぎわ", "Bashigiwa"], ["しえい", "Shiei"],
    ["がいえん", "Gaien"], ["しょうぶ", "Shōbu"],
    ["うんが", "Unga"], ["おおはし", "Ōhashi"],
    ["がくしゅういん", "Gakushūin"],
    ["しぜんえんした", "Shizen-en Shita"],
    ["とうきょうと", "Tōkyō-to"],
    ["とうきょうとしだい", "Tōkyō Toshidai"],
    ["とうきょうとしだいがく", "Tōkyō Toshidai University"],
    ["そりっど", "Solid"],
    /* Third spacing pass (user request 2026-12-10, "スペースも
       適切に入れよう"): the remaining glued compounds split word
       by word with spaces — 株式会社 -> "Kabushiki Gaisha"
       (ENEOS株式会社塩浜 -> "ENEOS Kabushiki Gaisha Shiohama"),
       generic nouns （町会 Chōkai, 横丁 Yokochō, 場外 Jōgai,
       天神社 Tenjinsha, 不動尊 Fudōson, 地蔵尊 Jizōson,
       神宮前 Jingū-mae, 土手 Dote, の辻 no Tsuji, の里 no Sato),
       school abbreviations （三中 Sanchū, 四小 Yonshō …),
       loanwords and brands that were glued to the place name
       （愛育クリニック -> Aiiku Clinic, 若洲キャンプ場 -> Wakasu
       Campground, 桜アベニュー -> Sakura Avenue, Exシアター ->
       Ex Theater, 渋谷インフォスタワー -> Shibuya Info Tower,
       赤坂アークヒルズ -> Akasaka Ark Hills, コンフォール東山田
       -> Confor Higashi-yamata, コーシャハイム南葛西 -> Kōsha
       Haimu Minami-kasai, シャシー整理場 -> Chassis Seirijō),
       and pinned place+place compounds （戸塚境町 -> Tozuka
       Sakaichō, 木更津金田 -> Kisarazu Kaneda, 箱根桃源台 ->
       Hakone Tōgendai, 綾瀬川岸 -> Ayasegawa Gishi …).
       Hyphen / macron / 丁目 / parenthetical-omission policy is
       unchanged; single place names (bridge, 町, 口 names …)
       stay whole. そうしゃじょう also fixes 高島平操車場, whose
       そうしゃじょ match used to leave a stray "U". */
    ["そうしゃじょう", "Sōshajō"], ["ちょうかい", "Chōkai"],
    ["よこちょう", "Yokochō"], ["じょうがい", "Jōgai"],
    ["てんじんしゃ", "Tenjinsha"], ["てんじんじゃ", "Tenjinja"],
    ["きしぼじん", "Kishibojin"], ["ふどうそん", "Fudōson"],
    ["じぞうそん", "Jizōson"], ["ほんむら", "Honmura"],
    ["さんさろ", "Sansaro"], ["おおもん", "Ōmon"],
    ["かんざし", "Kanzashi"], ["じんぐうまえ", "Jingū-mae"],
    ["ふどうまえ", "Fudō-mae"], ["はちまんした", "Hachiman Shita"],
    ["のつじ", "no Tsuji"], ["のさと", "no Sato"],
    ["りゅうつう", "Ryūtsū"],
    ["いっちゅう", "Icchū"], ["にちゅう", "Nichū"],
    ["さんちゅう", "Sanchū"], ["よんちゅう", "Yonchū"],
    ["ごちゅう", "Gochū"], ["ろくちゅう", "Rokuchū"],
    ["ななちゅう", "Nanachū"], ["はっちゅう", "Hacchū"],
    ["きゅうちゅう", "Kyūchū"], ["じゅうちゅう", "Jūchū"],
    ["にしょう", "Nishō"], ["よんしょう", "Yonshō"],
    ["ごしょう", "Goshō"], ["ろくしょう", "Rokushō"],
    ["ななしょう", "Nanashō"], ["はっしょう", "Hasshō"],
    ["きゅうしょう", "Kyūshō"], ["じゅうしょう", "Jūshō"],
    ["くりにっく", "Clinic"], ["きゃんぷじょう", "Campground"],
    ["きゃんぷ", "Camp"], ["あべにゅー", "Avenue"],
    ["しあたー", "Theater"], ["えくす", "Ex"], ["いんふぉ", "Info"],
    ["あーく", "Ark"], ["ぐらんつりー", "Grand Tree"],
    ["はんかち", "Hankachi"], ["ふぁーましー", "Pharmacy"],
    ["こんふぉーる", "Confor"], ["さんとぅーる", "Santūru"],
    ["せしおん", "Seshion"], ["そこら", "Sokora"],
    ["かるっつ", "Karuttsu"], ["ばすた", "Busta"],
    ["はれざ", "Hareza"], ["こーしゃはいむ", "Kōsha Haimu"],
    ["しゃしー", "Chassis"], ["せいりじょう", "Seirijō"],
    ["ぴあ", "Pia"], ["さぽーと", "Support"],
    ["れくりえーしょん", "Recreation"],
    ["あやせがわぎし", "Ayasegawa Gishi"],
    ["とづかさかいちょう", "Tozuka Sakaichō"],
    ["あんぎょうはらくぼ", "Angyōhara Kubo"],
    ["あんぎょうきたや", "Angyō Kitaya"],
    ["あんぎょうとうはち", "Angyō Tōhachi"],
    ["とづかはさみ", "Tozuka Hasami"],
    ["こすぎごてんちょう", "Kosugi Gotenchō"],
    ["すぎたへいわちょう", "Sugita Heiwachō"],
    ["あだちうめだちょう", "Adachi Umedachō"],
    ["きさらづかねだ", "Kisarazu Kaneda"],
    ["はこねとうげんだい", "Hakone Tōgendai"],
    ["かんぱちわかぎ", "Kanpachi Wakagi"],
    ["うきまつりぼり", "Ukima Tsuribori"],
    ["せいしんふたば", "Seishin Futaba"],
    ["けいせいなかぐみ", "Keisei Nakagumi"],
    ["いくたねぎし", "Ikuta Negishi"],
    ["のざわりゅううんじ", "Nozawa Ryūunji"],
    ["するがだいした", "Surugadai Shita"],
    ["ことひらした", "Kotohira Shita"],
    ["みょうほうじした", "Myōhōji Shita"],
    ["こうみょうじした", "Kōmyōji Shita"],
    ["ちょすいちした", "Chosuichi Shita"],
    ["ひのみした", "Hinomi Shita"],
    ["えこだふたまた", "Ekoda Futamata"],
    ["しみずこうしん", "Shimizu Kōshin"],
    ["かまくらがし", "Kamakura Gashi"],
    ["だいたなかすじ", "Daita Nakasuji"],
    ["さんちゅうきょく", "Sanchū Kyoku"],
    ["さくらぎどてうえ", "Sakuragi Dote Ue"],
    ["やしきばやし", "Yashiki Bayashi"],
    ["しばられまつ", "Shibarare Matsu"],
    ["きゅうふるかわ", "Kyū Furukawa"],
    ["はらみせまえ", "Haramise-mae"],
    ["ほんもんじうら", "Honmonji Ura"],
    ["こまごめふじ", "Komagome Fuji"],
    ["かんだみょうじん", "Kanda Myōjin"],
    ["たつおかもん", "Tatsuoka Mon"],
    ["とづかあんぎょう", "Tozuka-angyō"],
    ["しんこがねい", "Shin-koganei"],
    ["かみさくのべ", "Kami-sakunobe"],
    ["ねりまきたまち", "Nerima-kitamachi"],
    ["きたくかみやちょう", "Kita-ku Kamiyachō"],
    ["ちどりちょうきた", "Chidorichō-kita"],
    ["いいくらかたまち", "Iikura-katamachi"],
    ["ひもんや", "Himonya"],
    ["ひがしやまとし", "Higashi-yamato-shi"],
    ["しんじゅくここ", "Shinjuku Koko"],
    /* Pins against the new generic segments claiming a word
       boundary that is not there: サンテピア / はぁとぴあ are
       single brand names (not 〜 Pia), 町会館 is chō + kaikan
       (not chōkai + kan), and 東大和市役所 keeps City Hall. */
    ["さんてぴあ", "Santepia"], ["はぁとぴあ", "Hatopia"],
    ["なかちょうかいかん", "Nakachō Kaikan"],
    ["わだちょうかいかん", "Wadachō Kaikan"],
    ["ひがしやまとしやくしょ", "Higashi-yamato City Hall"],
    ["あらかわどて", "Arakawa Dote"],
    ["みやぎどてうえ", "Miyagi Dote Ue"],
    ["おだいどてうえ", "Odai Dote Ue"],
    ["しんでんどて", "Shinden Dote"]
  ];
  /* Ordinal segments （第一・第二 …) must not claim a 台 + number
     + 丁目 place name （中台二丁目 is Nakadai 2-chōme, not
     Naka Daini Chōme) or a 台西口 exit （野川台西口 is
     Nogawadai West). segAt rejects those matches. */
  var EN_ORDINAL = {"だいいち":1,"だいに":1,"だいさん":1,"だいよん":1,"だいご":1,"だいろく":1,"だいなな":1,"だいはち":1,"だいきゅう":1,"だいじゅう":1};
  /* 〜前 after one of these translated facility words is dropped
     (かわさき記念病院前 → "Kawasaki Memorial Hospital"); after a
     romanised word it stays as "-mae" (○○団地前 → Danchi-mae). */
  var EN_MAE_DROP = {};
  ["とうきょうすかいつりー","しょうがっこう","ちゅうがっこう","こうとうがっこう","けいさつしょ","しょうぼうしょ","ゆうびんきょく","はくぶつかん","びじゅつかん","すいぞくかん","としょかん","どうぶつえん","びょういん","しやくしょ","くやくしょ","だいがく","いかだいがく","きゃんぱす","ようちえん","こうえん","くうこう","ほてる","らんど","ぱーく","たわー","せんたー","すぽーつせんたー","くらぶ","きねん","きねんかん","くりにつく","てらす","すくえあ","がーでん","がーでんず","ぷれいす","はいつ","こーと","びる","ふぉーらむ","すたじお","せみなーはうす","ぷーる","いんたー","みゅーじあむ","すとあー","すとあ","こーぽれーしょん","いーすと","さいと","てれぽーと","あいる","じむ","りんくす","にほんえいがだいがく","めぐろくそうごうちょうしゃ","ころしあむ","びっぐさいと","でぃずにーしー","でぃずにーらんど","ごるふじょう","くりにっく","きゃんぷじょう","あべにゅー","ぐらんつりー","ひるず","ふぁーましー","ひがしぐち","にしぐち","みなみぐち","きたぐち"].forEach(function(k){ EN_MAE_DROP[k] = 1; });
  /* Place-name components for hyphenation, derived once from
     STOP_YOMI itself: every reading with its generic suffixes
     stripped stage by stage （青木公園入口 → あおきこうえん →
     あおき, 王子本町一丁目 → おうじほんちょう, 本町通り →
     ほんちょう) is a component a compound name may be built
     from. Directional suffixes and a few generic nouns that no
     reading stands alone for are added explicitly. */
  var EN_COMP = null;
  var EN_GENERIC_HYPHEN = {"ゆうえん":1, "どおり":1, "じんじゃ":1};
  function enComponents(){
    if(EN_COMP) return EN_COMP;
    var comp = {"ひがし":1, "にし":1, "きた":1, "みなみ":1, "ゆうえん":1, "どおり":1, "じんじゃ":1};
    var strip = ["しょうがっこう","ちゅうがっこう","こうとうがっこう","ゆうびんきょく","けいさつしょ","しょうぼうしょ","しやくしょ","くやくしょ","えいぎょうしょ","じむしょ","としょかん","びょういん","ようちえん","ほいくえん","いかだいがく","だいがく","がくいん","がくえん","ゆうえん","こうえん","こうこう","いりぐち","えきまえ","じゅうたく","こうさてん","こうばん","だんち","どおり","じんじゃ","あぱーと","せんたー","くらぶ","ほてる","らんど","ぱーく","たわー","そうごう","いりょう","きょうどう","きょうかい","こうじょう","そうしゃじょ","しゃこ","いだい","とえい","しりつ","けんりつ","くりつ","こくりつ","ふくし","けんこう","ぶんか","しみん","くみん","かんきょう","りょっか","せいそう","ぎんこう","のうきょう","おんせん","ふれあい","ふとう","たいいくかん","こうみんかん","じどうかん","かいかん","しょうてんがい","きねんかん","きねん","くりにつく","すぽーつ","ぷらざ","もーる","ひるず","たうん","してぃ","ふらっぐ","ほーむ","ほーる","ぱーきんぐ","すてーしょん","たーみなる","えき","まえ"];
    var chomeTail = /(じゅういっ|じゅうに|じゅうさん|じゅうよん|じゅうご|じゅうろく|じゅうなな|じゅうはち|じゅうきゅう|いっ|はっ|に|さん|よん|ご|ろく|なな|はち|きゅう|じゅう|く)ちょうめ$/;
    for(var name in STOP_YOMI){
      var y = String(STOP_YOMI[name])
        .replace(/[ァ-ヶ]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0x60); })
        .replace(/（[^）]*）/g, "").replace(/〔[^〕]*〕/g, "").replace(/［[^］]*］/g, "").replace(/【[^】]*】/g, "").replace(/\([^)]*\)/g, "");
      for(var guard = 0; guard < 6; guard++){
        if(/^[ぁ-んー]+$/.test(y) && y.length >= 3) comp[y] = 1;
        var cm = chomeTail.exec(y), stripped = false;
        if(cm && y.length > cm[0].length){ y = y.slice(0, y.length - cm[0].length); stripped = true; }
        else {
          for(var k = 0; k < strip.length; k++){
            var suf = strip[k];
            if(y.length > suf.length && y.slice(y.length - suf.length) === suf){
              y = y.slice(0, y.length - suf.length); stripped = true; break;
            }
          }
        }
        if(!stripped) break;
      }
    }
    EN_COMP = comp;
    return comp;
  }
  /* Romanise one place-name stretch, hyphenating the compound
     (user request 2026-12-10, Den-en-chōfu / Nishi-nagasawa):
       - a directional prefix 東西南北 always hyphenates before a
         3+ kana remainder (Nishi-nagasawa, Higashi-yurigaoka;
         西が丘 Nishigaoka and 西町 Nishichō stay whole);
       - 上下中新 hyphenate only when the remainder is itself a
         known place component (Kami-aoki, Shin-yurigaoka,
         Naka-meguro; 新宿 Shinjuku, 中野 Nakano stay whole);
       - otherwise the longest known component at the end splits
         off (でんえんちょうふ → Den-en-chōfu via 調布, 戸塚東 →
         Tozuka-higashi, 王子本町 → Ōji-honchō), recursing on the
         left part. Generic nouns （遊園・通り・神社） may split
         after a 2-kana left part （砂通り → Suna-dōri).
     The result is lowercase; the caller capitalises the word. */
  function enChunk(chunk){
    var comp = enComponents(), i, rest;
    var dir = [["ひがし","higashi"],["にし","nishi"],["みなみ","minami"],["きた","kita"]];
    for(i = 0; i < dir.length; i++){
      if(chunk.slice(0, dir[i][0].length) === dir[i][0]){
        rest = chunk.slice(dir[i][0].length);
        if(rest.length >= 3 && rest !== "ちょう" && rest.slice(0, 3) !== "がおか")
          return dir[i][1] + "-" + enChunk(rest);
      }
    }
    var pre = [["かみ","kami"],["しも","shimo"],["なか","naka"],["しん","shin"],["もと","moto"]];
    for(i = 0; i < pre.length; i++){
      if(chunk.slice(0, pre[i][0].length) === pre[i][0]){
        rest = chunk.slice(pre[i][0].length);
        if(rest.length >= 3 && comp[rest])
          return pre[i][1] + "-" + enChunk(rest);
      }
    }
    /* A known place component at the START of a longer chunk
       hyphenates off the same way （市ヶ谷富久町 →
       Ichigaya-tomihisachō, 牛込柳町 → Ushigome-yanagimachi):
       prefix 4+ kana, remainder 3+ kana, so single place names
       (Yurigaoka, Kawasaki, Shinjuku, Ikebukuro) never split. */
    for(i = chunk.length - 3; i >= 4; i--){
      var preComp = chunk.slice(0, i);
      if(comp[preComp]) return enChunk(preComp) + "-" + enChunk(chunk.slice(i));
    }
    for(i = 2; i <= chunk.length - 2; i++){
      var suf = chunk.slice(i);
      if(comp[suf] && (i >= 3 || EN_GENERIC_HYPHEN[suf]))
        return enChunk(chunk.slice(0, i)) + "-" + enChunk(suf);
    }
    return romajiOf(chunk);
  }
  var EN_CHOME_NUM = {"いっ":1,"に":2,"さん":3,"よん":4,"ご":5,"ろく":6,"なな":7,"はち":8,"はっ":8,"きゅう":9,"く":9,"じゅう":10,"じゅういっ":11,"じゅうに":12,"じゅうさん":13,"じゅうよん":14,"じゅうご":15,"じゅうろく":16,"じゅうなな":17,"じゅうはち":18,"じゅうきゅう":19};
  var EN_CHOME_AT = /^(じゅういっ|じゅうに|じゅうさん|じゅうよん|じゅうご|じゅうろく|じゅうなな|じゅうはち|じゅうきゅう|いっ|はっ|さん|よん|ろく|なな|はち|きゅう|じゅう|に|ご|く)ちょうめ/;
  function enFromYomiPart(y){
    var n = y.length, words = [], i = 0, lastKey = "";
    function segAt(pos){
      var cm = EN_CHOME_AT.exec(y.slice(pos));
      if(cm) return [cm[0], EN_CHOME_NUM[cm[1]] + "-chōme"];
      var best = null;
      for(var k = 0; k < EN_SEG.length; k++){
        var key = EN_SEG[k][0];
        if(y.substr(pos, key.length) !== key) continue;
        if(key === "まえ" && pos + key.length !== n) continue;
        /* Ordinal guard (see EN_ORDINAL): 台 + number + 丁目 and
           台西口 are place names, not 第一・第二 … */
        if(EN_ORDINAL[key] && (y.substr(pos + key.length, 4) === "ちょうめ" ||
           (key === "だいに" && y.substr(pos + key.length, 3) === "しぐち"))) continue;
        if(best == null || key.length > best[0].length) best = EN_SEG[k];
      }
      return best;
    }
    while(i < n){
      var m = segAt(i);
      if(m){
        if(m[0] === "まえ" && words.length){
          if(!EN_MAE_DROP[lastKey]) words[words.length - 1] += "-mae";
        } else {
          words.push(m[1]);
        }
        lastKey = m[0];
        i += m[0].length;
        continue;
      }
      var j = i + 1;
      while(j < n && !segAt(j)) j++;
      /* Overlap guard: a segment that starts one kana later and
         is at least as long is the real word, and the earlier
         match is its tail claiming the place name's last kana
         （葛西第二中学校 かさいだいに…: いだい at かさ|いだい
         vs だいに at かさい|だいに → Kasai Daini …;
         富士見丘学園 …がおかがくえん: かがく vs がくえん). */
      while(j < n && segAt(j) && segAt(j + 1) && segAt(j + 1)[0].length >= segAt(j)[0].length) j++;
      var chunk = enChunk(y.slice(i, j));
      if(chunk) words.push(chunk.charAt(0).toUpperCase() + chunk.slice(1));
      lastKey = "";
      i = j;
    }
    return words.join(" ");
  }
  function enFromYomi(y){
    /* Katakana readings (センター, プラザ …) fold to hiragana so
       the segment dictionary matches them; a ・ in the reading
       is a word boundary joined with a hyphen (里・屋敷添 →
       Sato-yashikizoe). */
    var s = String(y).replace(/[ァ-ヶ]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    var parts = s.split("・"), out = [];
    for(var i = 0; i < parts.length; i++){
      var p = enFromYomiPart(parts[i]);
      if(p) out.push(p);
    }
    var joined = "";
    for(var j = 0; j < out.length; j++){
      if(!joined){ joined = out[j]; continue; }
      /* A ・ between two already-spaced names is a space, not a
         hyphen glued to a translated word （郷土博物館・文学館 ->
         "Kyōdo Museum Bungakukan"); between single place names
         it stays a hyphen (Sato-yashikizoe), lowercase after it,
         macron capitals included (Kamakura Gashi-ōtemachi). */
      if(joined.indexOf(" ") >= 0 || out[j].indexOf(" ") >= 0) joined += " " + out[j];
      else joined += "-" + out[j].charAt(0).toLowerCase() + out[j].slice(1);
    }
    return joined;
  }
  function stopEnName(name){
    if(name == null) return "";
    var raw = String(name);
    if(STOP_EN[raw]) return STOP_EN[raw];
    /* A trailing parenthetical that is exactly a compass exit —
       渋谷駅(西口), 新百合ヶ丘駅〔南口〕, 生田駅（南口） — is
       not a disambiguation to omit: it is the ○口 part, so it
       is appended in English (Shibuya Sta. West) after the base
       name, whether the base came from STOP_EN or from the
       reading. A longer parenthetical （団地西口, 新宿駅新南口）
       keeps the omission policy below. The guard against an
       already-directional ending covers 横浜駅（東口）, whose
       reading carries ひがしぐち unbracketed. */
    var exitM = /[（(〔](東口|西口|南口|北口)[）)〕]$/.exec(raw);
    var exitEn = exitM ? {"東口":"East","西口":"West","南口":"South","北口":"North"}[exitM[1]] : "";
    function withExit(en){
      if(!en || !exitEn) return en;
      if(en.slice(en.length - exitEn.length) === exitEn) return en;
      return en + " " + exitEn;
    }
    var core = aiNameCore(aiNorm(raw));
    if(core && STOP_EN[core]) return withExit(STOP_EN[core]);
    var y = stopYomi(raw) || (core ? stopYomi(core) : "");
    /* A pure-kana stop name （みやだいばし) is its own reading;
       stopYomi hides it as furigana, but English still derives. */
    if(!y && /^[ぁ-んァ-ヶー・]+$/.test(raw)) y = raw;
    if(!y) return "";
    /* Parenthetical policy (user request 2026-12-10): a
       disambiguation parenthetical — （宮前区）, （中野区）,
       （神奈川県）, 〔都営バス〕 and the like — is simply omitted
       from the English form, never translated. A DESCRIPTIVE
       bracket ［…］ （浄水場通り, 生田緑地口, 広尾橋） is kept,
       romanised in parentheses after the name, like the pinned
       "Zōshiki (Josuijyo st.)". The reading carries the same
       brackets as the name, so the policy is applied to it. */
    var desc = [];
    y = y.replace(/［([^］]*)］/g, function(m, inner){
      desc.push(inner);
      return "\u0001" + (desc.length - 1) + "\u0002";
    });
    y = y.replace(/（[^）]*）/g, "").replace(/〔[^〕]*〕/g, "").replace(/【[^】]*】/g, "").replace(/\([^)]*\)/g, "");
    function enPart(part){
      if(!part) return "";
      var seg = enFromYomi(part);
      if(seg) return seg;
      var r = romajiOf(part);
      if(!r) return "";
      if(/ekimae$/.test(r)) r = r.slice(0, r.length - 6) + " Sta.";
      else if(/eki$/.test(r)) r = r.slice(0, r.length - 3) + " Sta.";
      else if(/iriguchi$/.test(r)) r = r.slice(0, r.length - 8) + " Iriguchi";
      return r.charAt(0).toUpperCase() + r.slice(1);
    }
    var out = y.split(/(\u0001\d+\u0002)/).map(function(part){
      var m = /^\u0001(\d+)\u0002$/.exec(part);
      if(m){
        var d = enPart(desc[+m[1]]);
        return d ? "(" + d + ")" : "";
      }
      return enPart(part);
    }).filter(function(s){ return s; }).join(" ");
    return withExit(out);
  }

  /* ===== Voice recognition trial (user request 2026-12-09) =====
     While the rider switches it on, the microphone listens to the
     on-board announcements through the Web Speech API (ja-JP,
     continuous). When a recognised phrase names a stop on this run —
     by its kanji name or by its reading (STOP_YOMI) — the monitor's
     next-stop pointer is set to that stop (rideState.voiceIdx) and
     renderRideMonitor lets it override the timetable estimate, the
     same way the Toei realtime feed overrides it. The pointer never
     moves backwards; it is dropped once the timetable has passed
     the heard stop and the hearing is older than VOICE_HOLD_MS, so
     a fresh hearing on a late-running bus is not discarded by the
     timetable pointer racing ahead of the real bus.
     A recognised 「発車します」 instead brings up the departure
     screen for a few seconds (see voiceIsDeparture / DEPART_MS).
     Everything is in-memory only (nothing is stored). Where the API
     is unavailable, or the microphone is refused, the voice bar in
     the monitor says so and the timetable behaviour is untouched. */
  var voiceRec = null;
  var voiceSession = 0; /* bumped on every start/stop: stale async callbacks check it */
  var voiceWatchTimer = null;
  var voiceRestartTimer = null;
  function voiceSupported(){ return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }
  /* Variant-kanji fold （異体字） for the voice match only: the
     recogniser freely writes either form （澤/沢, 髙/高, 瀧/滝 …),
     so both the heard text and the stop names are folded to the
     common form before they are compared. */
  var VOICE_VARIANT = {"澤":"沢","髙":"高","瀧":"滝","櫻":"桜","國":"国","廣":"広","濱":"浜","龍":"竜","嶋":"島","齋":"斎","邊":"辺","邉":"辺","檜":"桧","渕":"淵","曾":"曽","槇":"槙","遙":"遥"};
  function voiceFoldVariant(t){
    return t.replace(/[澤髙瀧櫻國廣濱龍嶋齋邊邉檜渕曾槇遙]/g, function(c){ return VOICE_VARIANT[c] || c; });
  }
  /* Arabic-digit runs -> kanji numerals, for the voice match only
     (bug report 2026-12-09: 金程四丁目）. The recogniser freely
     writes a stop's number as an Arabic digit （金程4丁目） while
     the registered name uses the kanji numeral （金程四丁目）, and
     some registered names themselves carry Arabic digits （専修
     大学9号館・120年記念館前） that a hearing may write in kanji.
     Folding every digit run (aiNorm's NFKC has already folded
     full-width digits to ASCII) to the kanji-numeral form puts
     both sides in the same notation. The kana side gets the same
     treatment inside voiceToKana (digit run -> its reading:
     4 -> よん, 120 -> ひゃくにじゅう). Runs over 4 digits are
     left alone — no stop name carries one. */
  function voiceNumKanji(n){
    if(!(n > 0)) return "零";
    var K = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"], out = "";
    var th = Math.floor(n / 1000), hu = Math.floor(n % 1000 / 100), te = Math.floor(n % 100 / 10), on = n % 10;
    if(th) out += (th > 1 ? K[th] : "") + "千";
    if(hu) out += (hu > 1 ? K[hu] : "") + "百";
    if(te) out += (te > 1 ? K[te] : "") + "十";
    if(on) out += K[on];
    return out;
  }
  function voiceNumKana(n){
    if(!(n > 0)) return "ぜろ";
    var D = ["", "いち", "に", "さん", "よん", "ご", "ろく", "なな", "はち", "きゅう"], out = "";
    var th = Math.floor(n / 1000), hu = Math.floor(n % 1000 / 100), te = Math.floor(n % 100 / 10), on = n % 10;
    if(th) out += (th === 1 ? "せん" : th === 3 ? "さんぜん" : th === 8 ? "はっせん" : D[th] + "せん");
    if(hu) out += (hu === 1 ? "ひゃく" : hu === 3 ? "さんびゃく" : hu === 6 ? "ろっぴゃく" : hu === 8 ? "はっぴゃく" : D[hu] + "ひゃく");
    if(te) out += (te === 1 ? "じゅう" : D[te] + "じゅう");
    if(on) out += D[on];
    return out;
  }
  function voiceNormTxt(s){
    var t = String(s == null ? "" : s).replace(/[ァ-ヶ]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0x60); });
    var u = aiNameCore(aiNorm(voiceFoldVariant(t))).replace(/[。、・,.「」『』!！?？:：;；~〜\s]/g, "");
    return u.replace(/[0-9]+/g, function(m){ return m.length <= 4 ? voiceNumKanji(parseInt(m, 10)) : m; });
  }
  /* Core form of a stop name / reading with the generic suffixes
     stripped （前・駅・入口…): speech output very often drops or
     garbles exactly those suffixes, or mixes kanji and kana
     （はら店前 / 原てんまえ), so the full-string candidates alone
     missed real announcements entirely (bug fix 2026-12-09:
     「全然読み取らない」). Cores are only used at length >= 3 so a
     short core can never fire on an unrelated word. */
  function voiceCoreTxt(norm){
    var t = String(norm || "");
    t = t.replace(/(停留所|ていりゅうじょ)$/, "");
    t = t.replace(/(入口|いりぐち)$/, "");
    t = t.replace(/(駅前|えきまえ)$/, "");
    t = t.replace(/(前|まえ)$/, "");
    t = t.replace(/(駅|えき)$/, "");
    return t;
  }
  /* ===== Heard-text -> reading conversion (user request
     2026-12-09: 「読み取れたけど漢字違いで反映されないケースが
     ある」「ひらがなで読み取れないの？」) =====
     The Web Speech API has no setting that forces hiragana
     output — it returns kanji, and the kanji it picks often
     differ from the registered stop name: a homophone written
     with different kanji, a variant character, or kanji/kana
     mixed （はら店前）. Those hearings string-match NEITHER the
     kanji candidate NOR the reading candidate (the heard text is
     not all-kana), so a perfectly heard stop changed nothing.
     The fix converts the heard text HERE into its reading
     (hiragana) and matches that against the stops' readings:
     same sound, same stop, whatever kanji the recogniser chose.
     The conversion dictionary is derived once (lazily, on the
     first voice match attempt) from the STOP_YOMI name <->
     reading correspondence data itself:
       - every full stop name;
       - components isolated by splitting a name against a
         shorter known piece whose reading is the matching end
         of the longer reading （百合ヶ丘駅 − 百合ヶ丘 = 駅 →
         えき; 新百合ヶ丘 − 百合ヶ丘 = 新 → しん), repeated so
         components split further （中学校入口 → 中学校 + 入口）;
       - single characters isolated by alignment: a name that
         segments into known pieces plus ONE unknown character
         gives that character the leftover kana as its reading
         （原店前 = 原（はら) + 店（?) + 前（まえ) → 店 = みせ).
         Votes across the whole corpus pick each piece's most
         common reading.
     Conversion is greedy longest-match; kana passes through, and
     a character with no known reading stays kanji in the output
     (the kanji-side match keeps its chance; the gap just breaks
     the kana string there). Both sides of the exact kana
     match get a light fold (see voiceFoldKana: づ・ぢ and the
     particle spellings は・へ・を), between which recognisers
     waver freely; the fuzzy last resorts compare in a coarser
     sound-class space that also merges dakuten (see
     voiceClassKana). */
  var voiceKanaDict = null;
  function voiceKanaBest(map){
    var bk = null, bv = -1;
    for(var k in map){ if(map[k] > bv){ bv = map[k]; bk = k; } }
    return bk;
  }
  function voiceBuildKanaDict(){
    if(voiceKanaDict) return voiceKanaDict;
    var counts = {}; /* piece -> { reading -> votes } */
    function normYomi(y){
      return String(y || "").replace(/[ァ-ヶ]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0x60); }).replace(/・/g, "");
    }
    function add(piece, reading){
      if(!piece || !reading || piece === reading) return;
      var m = counts[piece] || (counts[piece] = {});
      m[reading] = (m[reading] || 0) + 1;
    }
    function best(piece){ var m = counts[piece]; return m ? voiceKanaBest(m) : null; }
    var names = Object.keys(STOP_YOMI), yomis = {}, i, s;
    for(i = 0; i < names.length; i++){ yomis[names[i]] = normYomi(STOP_YOMI[names[i]]); add(names[i], yomis[names[i]]); }
    /* Split pass: isolate components against shorter known pieces. */
    function splitInto(nm, ym){
      if(!ym || nm.length < 2) return false;
      var grewS = false;
      /* Readings of a piece in preference order: the best-voted
         one first (the historical behaviour), then every other
         attested reading. A piece whose BEST reading does not
         align can still split under a minority reading — 日 is
         usually にっ/にち, but in 朝日 it is ひ, and only the
         ひ alignment isolates 朝 = あさ. The complement is
         still added only when the piece is new, and conversion
         keeps arbitrating by votes, so a minority alignment
         cannot outvote an established reading. */
      function readingsOf(piece){
        var m = counts[piece];
        if(!m) return [];
        var b = voiceKanaBest(m), out = [];
        if(b) out.push(b);
        for(var r in m){ if(r !== b) out.push(r); }
        return out;
      }
      for(var s = 1; s < nm.length; s++){
        var preYs = readingsOf(nm.slice(0, s));
        for(var pi3 = 0; pi3 < preYs.length; pi3++){
          var preY = preYs[pi3];
          if(preY.length < ym.length && ym.indexOf(preY) === 0){
            var rest = nm.slice(s);
            if(!counts[rest]){ add(rest, ym.slice(preY.length)); grewS = true; }
            break;
          }
        }
        var sufYs = readingsOf(nm.slice(s));
        for(var si3 = 0; si3 < sufYs.length; si3++){
          var sufY = sufYs[si3];
          if(sufY.length < ym.length && ym.lastIndexOf(sufY) === ym.length - sufY.length){
            var head = nm.slice(0, s);
            if(!counts[head]){ add(head, ym.slice(0, ym.length - sufY.length)); grewS = true; }
            break;
          }
        }
      }
      return grewS;
    }
    for(var pass = 0; pass < 4; pass++){
      var grew = false;
      for(i = 0; i < names.length; i++){
        if(splitInto(names[i], yomis[names[i]])) grew = true;
      }
      /* Split the learned pieces THEMSELVES the same way (bug fix
         2026-12-09, user report: 麻生スポーツセンター入口 heard
         as 「朝生スポーツセンター入口」 / 「朝スポーツセンター
         入口」): a component learned only as a whole （朝日 =
         あさひ, 生田 = いくた) hides its single characters, and
         the conversion had no reading at all for 朝 or 生, so a
         hearing that substitutes a single kanji kept the kanji
         unconverted and nothing could match. Splitting a piece
         against a shorter known piece （朝日 − 日 = 朝 = あさ)
         surfaces the single-character readings recogniser
         substitutions actually need. */
      var pks = Object.keys(counts);
      for(var pi2 = 0; pi2 < pks.length; pi2++){
        var pb = best(pks[pi2]);
        if(pb && splitInto(pks[pi2], pb)) grew = true;
      }
      if(!grew) break;
    }
    /* Can this name be tiled completely by known pieces? Then the
       alignment pass has nothing to teach from it (and must not
       invent a one-unknown segmentation for it). */
    function canSegment(nm, ym){
      var memo = {};
      function dfs(np, yp){
        if(np === nm.length) return yp === ym.length;
        var key = np + "," + yp;
        if(key in memo) return memo[key];
        var ok = false, maxL = Math.min(16, nm.length - np);
        for(var L = maxL; L >= 1 && !ok; L--){
          var v = best(nm.substr(np, L));
          if(v && ym.substr(yp, v.length) === v) ok = dfs(np + L, yp + v.length);
        }
        if(!ok && np < nm.length){
          var c = nm.charAt(np);
          if(/[ぁ-んァ-ヶー]/.test(c)){
            var hc = c.replace(/[ァ-ヶ]/g, function(ch){ return String.fromCharCode(ch.charCodeAt(0) - 0x60); });
            if(ym.charAt(yp) === hc) ok = dfs(np + 1, yp + 1);
          }
        }
        memo[key] = ok;
        return ok;
      }
      return dfs(0, 0);
    }
    /* Alignment pass: isolate single unknown characters. */
    function align(nm, ym){
      var found = null, budget = 3000;
      function dfs(np, yp, unk){
        if(found || --budget < 0) return;
        if(np === nm.length){ if(yp === ym.length && unk) found = unk; return; }
        var maxL = Math.min(16, nm.length - np);
        for(var L = maxL; L >= 1; L--){
          var v = best(nm.substr(np, L));
          if(v && ym.substr(yp, v.length) === v){ dfs(np + L, yp + v.length, unk); if(found) return; }
        }
        var c = nm.charAt(np);
        if(/[ぁ-んァ-ヶー]/.test(c)){
          var hc = c.replace(/[ァ-ヶ]/g, function(ch){ return String.fromCharCode(ch.charCodeAt(0) - 0x60); });
          if(ym.charAt(yp) === hc){ dfs(np + 1, yp + 1, unk); return; }
        }
        if(!unk && /[一-龯々]/.test(c)){
          for(var k = 1; k <= 5 && yp + k <= ym.length; k++){
            dfs(np + 1, yp + k, { ch: c, yomi: ym.substr(yp, k) });
            if(found) return;
          }
        }
      }
      dfs(0, 0, null);
      return found;
    }
    for(var ap = 0; ap < 3; ap++){
      var grewA = false;
      for(i = 0; i < names.length; i++){
        var nm2 = names[i], ym2 = yomis[nm2];
        if(!ym2 || canSegment(nm2, ym2)) continue;
        var hit = align(nm2, ym2);
        if(hit){ if(!counts[hit.ch]) grewA = true; add(hit.ch, hit.yomi); }
      }
      if(!grewA) break;
    }
    var dict = {};
    for(var piece in counts) dict[piece] = voiceKanaBest(counts[piece]);
    voiceKanaDict = dict;
    return dict;
  }
  function voiceToKana(text){
    var dict = voiceBuildKanaDict();
    var t = String(text == null ? "" : text);
    var out = "", i = 0;
    /* Whether the last character appended to `out` is a kana the
       recogniser itself wrote (passthrough), as opposed to one
       produced by a dictionary conversion — the junction rule
       below needs the distinction. */
    var prevKana = false;
    function kataFold(ch){
      return /[ァ-ヶ]/.test(ch) ? String.fromCharCode(ch.charCodeAt(0) - 0x60) : ch;
    }
    while(i < t.length){
      /* Arabic-digit run -> its reading (see voiceNumKana): the
         recogniser writes 金程4丁目 with a digit, which used to be
         dropped here and broke the kana string （かなほどちょうめ
         never contains かなほどよんちょうめ）. */
      if(/[0-9０-９]/.test(t.charAt(i))){
        var run = "";
        while(i < t.length && /[0-9０-９]/.test(t.charAt(i))){ run += t.charAt(i); i++; }
        if(run.length <= 4){
          var ascii = run.replace(/[０-９]/g, function(ch){ return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); });
          out += voiceNumKana(parseInt(ascii, 10));
        }
        prevKana = false;
        continue;
      }
      var hitY = null, hitL = 0;
      var maxL = Math.min(16, t.length - i);
      for(var L = maxL; L >= 1; L--){
        var v = dict[t.substr(i, L)];
        if(v){ hitY = v; hitL = L; break; }
      }
      if(hitY != null){
        /* Junction de-duplication (bug fix 2026-12-09, user
           report: 原店前 heard as 「ハラミ店前」 converted to
           はらみみせまえ — one み too many — and never matched
           はらみせまえ). When the recogniser writes the first
           part of a name in kana and switches to kanji mid-word,
           the kanji's dictionary reading can re-state the very
           kana the kana part already ended with （ハラミ + 店 =
           みせ: the み is on both sides of the seam). Drop the
           reading's first kana in exactly that case: the
           previous output character is a kana the recogniser
           wrote itself and it equals the reading's first kana.
           Kanji-to-kanji junctions are untouched, so genuine
           doubled sounds produced by conversion itself （大 =
           おお) survive, and the kanji-side match is unaffected
           either way. */
        if(prevKana && out.length &&
           kataFold(out.charAt(out.length - 1)) === hitY.charAt(0)){
          hitY = hitY.slice(1);
        }
        out += hitY; i += hitL; prevKana = false; continue;
      }
      var c = t.charAt(i);
      if(/[ぁ-んァ-ヶー]/.test(c)){ out += c; prevKana = true; }
      else if(/[一-龯々]/.test(c)){ out += c; prevKana = false; }
      i++;
    }
    return out.replace(/[ァ-ヶ]/g, function(c){ return String.fromCharCode(c.charCodeAt(0) - 0x60); });
  }
  function voiceFoldKana(s){
    /* Light fold for the EXACT kana match (both sides): the
       kana spellings recognisers swap without changing the
       sound — づ/ぢ, and the particle spellings は・へ・を for
       the sounds わ・え・お (bug fix 2026-12-09, user report:
       安行出羽 heard as 「安行では」, never matching
       あんぎょうでわ). Deliberately NO dakuten merging here:
       なかはら and ながはら are different stops （中原 vs
       長原）, and a correctly heard name must keep matching
       itself exactly. Dakuten wavering is absorbed one level
       down, inside the fuzzy passes only (voiceClassKana). */
    return String(s || "")
      .replace(/づ/g, "ず").replace(/ぢ/g, "じ")
      .replace(/は/g, "わ").replace(/へ/g, "え").replace(/を/g, "お");
  }
  /* Sound-class fold, applied ONLY inside the fuzzy passes:
     every kana is replaced by the representative of its sound
     class, merging voiced / semi-voiced kana with their plain
     forms （が↔か, ぼ↔ほ, ぱ↔は, づ→つ, ぢ→ち …). Dakuten
     presence is the least reliable part of a hearing (bug fix
     2026-12-09, user report: 弘法の松 こうぼう heard as
     ごぼう / ごほう), so inside the fuzzy comparison a dakuten
     difference costs nothing — while the exact pass above
     keeps the distinction, so the merge can only ever rescue
     a hearing that matched nothing, never steal a match from
     a correctly heard stop. Applied on top of voiceFoldKana
     (the light fold), to both sides alike. */
  var VOICE_KANA_CLASS = {
    "が":"か","ぎ":"き","ぐ":"く","げ":"け","ご":"こ",
    "ざ":"さ","じ":"し","ず":"す","ぜ":"せ","ぞ":"そ",
    "だ":"た","ぢ":"ち","づ":"つ","で":"て","ど":"と",
    "ば":"は","び":"ひ","ぶ":"ふ","べ":"へ","ぼ":"ほ",
    "ぱ":"は","ぴ":"ひ","ぷ":"ふ","ぺ":"へ","ぽ":"ほ",
    "わ":"は","え":"へ","を":"お"
  };
  function voiceClassKana(s){
    return voiceFoldKana(s).replace(/[がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽわえを]/g, function(c){ return VOICE_KANA_CLASS[c] || c; });
  }
  /* Bounded fuzzy matches — the last resorts, used only when
     every exact pass has failed (bug fix 2026-12-09, user
     reports: 麻生スポーツセンター入口 heard as 「朝生スポーツ
     センター入口」 — a wrong kanji whose converted reading is
     a kana or two off the registered one — and as 「朝スポーツ
     センター入口」, a kana dropped outright). Three domains
     are tried in order: the folded readings against the folded
     heard kana (voiceFuzzyKana), the kanji names against the
     heard text (voiceFuzzyKanji), and a mixed alignment for
     hearings whose conversion still contains unreadable kanji
     (voiceFuzzyMixed). In the first two, each stop's FULL form
     is compared by edit distance against windows of the heard
     text; a stop wins only when its distance is within the
     bound (1 for forms up to 7 characters, 2 for longer ones)
     AND strictly better than every other stop's best, so an
     ambiguous garble still matches nothing. `items` is
     [{key, cands}] in the caller's own key space (a sequence
     index for the ride monitor, a stop name for the test
     mode); returns the winning key or null. hayK must already
     be folded (voiceFoldKana is idempotent, and the candidates
     are folded here). */
  function voiceFuzzyLev(a, b, cap){
    var m = a.length, n = b.length, i, j;
    if(Math.abs(m - n) > cap) return cap + 1;
    var prev = [], cur = [];
    for(j = 0; j <= n; j++) prev[j] = j;
    for(i = 1; i <= m; i++){
      cur[0] = i;
      var rowMin = i;
      for(j = 1; j <= n; j++){
        var v = Math.min(prev[j] + 1, cur[j - 1] + 1,
                         prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
        cur[j] = v;
        if(v < rowMin) rowMin = v;
      }
      if(rowMin > cap) return cap + 1;
      var tmp = prev; prev = cur; cur = tmp;
    }
    return prev[n];
  }
  function voiceFuzzyScan(items, target, kanaDomain){
    if(!target) return null;
    /* The kana domain compares in sound-class space (see
       voiceClassKana): dakuten differences are free here. */
    if(kanaDomain) target = voiceClassKana(target);
    var bestKey = null, bestD = Infinity, secondD = Infinity;
    for(var ii = 0; ii < items.length; ii++){
      var key = items[ii].key, cands = items[ii].cands;
      for(var ci = 0; ci < cands.length; ci++){
        var cand = cands[ci];
        if(cand.core) continue;                /* full forms only */
        var hasKanji = /[一-龯]/.test(cand.t);
        if(kanaDomain ? hasKanji : !hasKanji) continue;
        var fk = kanaDomain ? voiceClassKana(cand.t) : cand.t;
        if(fk.length < 5) continue;
        var cap = fk.length >= 8 ? 2 : 1;
        for(var st = 0; st < target.length; st++){
          /* Anchor: the window must start with the candidate's
             first character (kana), or — kanji domain — at least
             share one end with the candidate, so a 1–2 edit
             garble of a name is required, not any similar text. */
          if(target.charAt(st) !== fk.charAt(0) && kanaDomain) continue;
          for(var L = fk.length - 1; L <= fk.length + 1; L++){
            if(L < 4 || st + L > target.length) continue;
            if(!kanaDomain && target.charAt(st) !== fk.charAt(0) &&
               target.charAt(st + L - 1) !== fk.charAt(fk.length - 1)) continue;
            var d = voiceFuzzyLev(fk, target.substr(st, L), cap);
            if(d > cap) continue;
            if(d < bestD){ secondD = bestD; bestD = d; bestKey = key; }
            else if(d === bestD){ if(key !== bestKey) secondD = d; }
            else if(d < secondD){ secondD = d; }
          }
        }
      }
    }
    if(bestKey != null && bestD < secondD) return bestKey;
    return null;
  }
  function voiceFuzzyKana(items, hayK){ return voiceFuzzyScan(items, hayK, true); }
  /* Mixed-domain fuzzy — the final fallback, for hearings
     whose converted form still contains kanji the corpus
     dictionary could not read （朝スポーツセンター入口 →
     朝すぽーつせんたーいりぐち: the substituted head kanji
     never converted, so neither the kana pass nor the kanji
     pass can win outright — the kanji pass in fact TIES the
     true 麻生スポーツセンター入口 with 新宿スポーツセンター
     入口 and 戸塚スポーツセンター at distance 2). The heard
     string is aligned token by token against each full
     reading: a kana token matches / substitutes / drops at
     cost 1, and an unconverted kanji token may stand for
     1–3 kana of the reading at cost 1 (cost 2 if it stands
     for nothing). Among the stops inside the same cost bound
     as the kana pass, the winner is the one whose match
     explains the LONGEST span of the heard string — the true
     name accounts for the whole hearing, 入口 included,
     where a truncated namesake stops early — with cost as
     the tiebreak and an exact tie rejected, as before. */
  function voiceFuzzyMixed(items, hayK){
    if(!hayK) return null;
    hayK = voiceClassKana(hayK);   /* sound-class space, as in voiceFuzzyScan */
    var n = hayK.length, p0;
    var isKanji = [];
    for(p0 = 0; p0 < n; p0++) isKanji.push(/[一-龯]/.test(hayK.charAt(p0)));
    var bestKey = null, bestSpan = -1, bestCost = Infinity, tie = false;
    for(var ii = 0; ii < items.length; ii++){
      var key = items[ii].key, cands = items[ii].cands;
      for(var ci = 0; ci < cands.length; ci++){
        var cand = cands[ci];
        if(cand.core) continue;               /* full forms only */
        if(/[一-龯]/.test(cand.t)) continue;   /* kana candidates only */
        var B = voiceClassKana(cand.t);
        var m = B.length;
        if(m < 6) continue;
        var cap = m >= 8 ? 2 : 1;
        var INF = 1e9, cost = [], start = [], i2, j2;
        for(i2 = 0; i2 <= n; i2++){
          cost.push([]); start.push([]);
          for(j2 = 0; j2 <= m; j2++){ cost[i2].push(INF); start[i2].push(i2); }
          cost[i2][0] = 0;
        }
        function relax(pi, pj, ni, nj, add, st){
          var nc = cost[pi][pj] + add;
          if(nc > cap) return;
          if(nc < cost[ni][nj] || (nc === cost[ni][nj] && st < start[ni][nj])){
            cost[ni][nj] = nc; start[ni][nj] = st;
          }
        }
        for(i2 = 0; i2 <= n; i2++){
          for(j2 = 0; j2 <= m; j2++){
            if(cost[i2][j2] >= INF) continue;
            var st0 = start[i2][j2];
            if(j2 < m) relax(i2, j2, i2, j2 + 1, 1, st0);   /* a kana of the name was not heard */
            if(i2 < n){
              if(isKanji[i2]){
                for(var s2 = 1; s2 <= 3 && j2 + s2 <= m; s2++)
                  relax(i2, j2, i2 + 1, j2 + s2, 1, st0);   /* the kanji stands for 1–3 kana */
                relax(i2, j2, i2 + 1, j2, 2, st0);          /* the kanji stands for nothing */
              } else {
                if(j2 < m) relax(i2, j2, i2 + 1, j2 + 1, hayK.charAt(i2) === B.charAt(j2) ? 0 : 1, st0);
                relax(i2, j2, i2 + 1, j2, 1, st0);           /* a heard kana is not in the name */
              }
            }
          }
        }
        for(var e2 = 0; e2 <= n; e2++){
          var ec = cost[e2][m];
          if(ec > cap) continue;
          var span = e2 - start[e2][m];
          /* The match must actually SPAN the name: without this
             floor, one kanji token swallowing the candidate's
             last 3 kana at cost 1 let an unrelated sentence
             （きょうはいい天気ですね, its 気 token) "match"
             伝右川 over a 3-token span. A real garbled hearing
             still maps ~one heard token per kana of the name,
             so the span may fall short of the reading's length
             only by the cost bound itself. */
          if(span < m - cap) continue;
          if(span > bestSpan || (span === bestSpan && ec < bestCost)){
            bestSpan = span; bestCost = ec; bestKey = key; tie = false;
          } else if(span === bestSpan && ec === bestCost && key !== bestKey){
            tie = true;
          }
        }
      }
    }
    if(bestKey != null && !tie) return bestKey;
    return null;
  }
  /* Okurigana fold — the very last resort (user report
     2026-12-10: 吹込 heard as 「吹き込み」, never matching).
     Recognisers write verb-derived stop names WITH their
     okurigana （吹き込み・霞ヶ丘 heard as かすみがおか is the
     kana side's problem, not this one's) while the registered
     name drops it （吹込）. Folding drops every hiragana that
     directly follows a kanji — the okurigana position — from
     BOTH the heard text and the candidates, so 吹き込み and
     吹込 land on the same folded form. Kana that follows kana
     is untouched （ひばりヶ丘・おし沼 keep theirs), and pure-kana
     candidates are skipped: the fold cannot change them, and
     the exact kana pass has already had its chance. Like the
     fuzzy passes, this runs only when everything else failed,
     and a stop wins only with the strictly longest folded
     match — a tie between two stops matches nothing. */
  function voiceOkuriFold(s){
    var t = String(s || ""), out = "";
    for(var i = 0; i < t.length; i++){
      var c = t.charAt(i);
      if(/[ぁ-んゖ]/.test(c) && out.length && /[一-龯]/.test(out.charAt(out.length - 1))) continue;
      out += c;
    }
    return out;
  }
  function voiceOkuriScan(items, hay){
    var fh = voiceOkuriFold(hay);
    if(!fh) return null;
    var bestKey = null, bestLen = -1, tie = false;
    for(var ii = 0; ii < items.length; ii++){
      var key = items[ii].key, cands = items[ii].cands;
      for(var ci = 0; ci < cands.length; ci++){
        var cand = cands[ci];
        if(!/[一-龯]/.test(cand.t)) continue;   /* kanji candidates only */
        var f = voiceOkuriFold(cand.t);
        if(cand.core ? f.length < 3 : f.length < 2) continue;
        if(fh.indexOf(f) < 0) continue;
        if(f.length > bestLen){ bestLen = f.length; bestKey = key; tie = false; }
        else if(f.length === bestLen && key !== bestKey) tie = true;
      }
    }
    return (bestKey != null && !tie) ? bestKey : null;
  }
  /* Kanji-domain twin (same report: 朝生スポーツセンター入口
     for 麻生スポーツセンター入口 — the substituted kanji are
     one edit from the registered name, but their sounds are
     not in the corpus dictionary at all, so the kana side has
     nothing to anchor on; 朝スポーツセンター入口 is the same
     name with one kanji dropped, two edits). */
  function voiceFuzzyKanji(items, hay){ return voiceFuzzyScan(items, hay, false); }
  function voiceStatusText(){
    if(!voiceSupported()) return "音声認識は使えません（時刻表表示）";
    if(!rideState) return "";
    if(rideState.voiceErr) return rideState.voiceErr;
    if(rideState.voiceOn){
      if(rideState.departUntil && Date.now() < rideState.departUntil) return "「発車します」を聞き取りました";
      /* A backward voice move (a passed stop's name heard again)
         is the latest voice action until a newer hearing
         (voiceHeardAt) or forward match (voiceAt) supersedes it —
         same last-event-wins rule as below. */
      if(rideState.voiceBackAt && rideState.voiceBackAt >= (rideState.voiceAt || 0) && rideState.voiceBackAt >= (rideState.voiceHeardAt || 0))
        return "聞き取り：" + rideState.voiceName + " に「つぎは」を戻しました";
      /* Whichever happened LAST wins the bar (bug fix 2026-12-09,
         report 「聞こえた言葉でない」): before this, the first
         successful match's message (voiceName) stayed on the bar
         for the rest of the ride, so once anything had matched,
         the live heard-words line could never appear again and the
         rider could not tell whether the recogniser was still
         hearing anything. A hearing newer than the last match now
         takes the bar back. */
      if(rideState.voiceHeard && (rideState.voiceHeardAt || 0) >= (rideState.voiceAt || 0))
        return "聞き取り中…「" + rideState.voiceHeard + "」";
      if(rideState.voiceName) return "聞き取り：" + rideState.voiceName + " に「つぎは」を進めました";
      /* Live proof of life (bug fix 2026-12-09): show the last words
         the recogniser actually heard, so "listening but nothing
         matches" is visibly different from "the recogniser is dead".
         Before this the bar showed the same static text either way
         and a silently-dead recogniser looked identical to a live
         one that simply had not matched yet. */
      if(rideState.voiceHeard) return "聞き取り中…「" + rideState.voiceHeard + "」";
      /* Nothing heard at all yet: after a few seconds, say so
         plainly — and include the recogniser's last error when it
         keeps producing one — instead of claiming 聞き取り中
         forever while the recogniser is in fact error-looping or
         deaf. (voiceLastErr was stored by the error handler but,
         before this fix, never displayed anywhere.) */
      if(rideState.voiceSince && Date.now() - rideState.voiceSince > 6000){
        var m0 = "音声認識ON・聞き取り待ち";
        if(rideState.voiceLastErr) m0 += "（繰り返し出ているエラー：" + rideState.voiceLastErr + "）";
        return m0;
      }
      return "聞き取り中…";
    }
    return "車内放送で「つぎは」を進めます";
  }
  /* Departure announcement (user request 2026-12-09): when the
     recognised announcement says 「発車します」, the monitor shows
     the departure screen from the user's photo (bus pictogram +
     「発車します。ご注意ください。」) for a few seconds. The match
     accepts the kanji form and the all-hiragana form, since speech
     recognition returns either. */
  var DEPART_MS = 6000;
  /* How long a heard stop stays in charge of the monitor even when
     the timetable pointer has already run past it (bug fix
     2026-12-09: a bus running late — or a run whose scheduled times
     have all passed — made nextIdx race ahead of the real bus, and
     renderRideMonitor discarded a just-heard stop on the very same
     render, so saying the stop name changed nothing). An
     announcement heard NOW is ground truth: the bus has not reached
     that stop yet, whatever the timetable thinks. The pointer is
     kept for this long after it was heard; by then the bus has
     normally arrived and the next announcement (or the timetable)
     takes over. */
  var VOICE_HOLD_MS = 180000;
  function voiceIsDeparture(text){
    var hay = voiceNormTxt(text);
    return hay.indexOf("発車") >= 0 || hay.indexOf("はっしゃ") >= 0 || hay.indexOf("はつしゃ") >= 0;
  }

  /* Candidate strings for one stop: the full kanji name, the full
     reading, and the suffix-stripped cores of both ({t, core}).
     Every candidate is tried as a substring of the heard text;
     full forms win over cores at the same position because they
     are longer. Cores normally need length >= 3; a 2-character
     core （原店 from 原店前， 柿生 from 柿生駅） is allowed only when
     voiceMatchStop finds it unique among the stops still ahead —
     see the shortOk check there. */
  function voiceCandsFor(name){
    var out = [], seen = {};
    function push(c, core){
      if(!c) return;
      if(core ? c.length < 2 : c.length < 2) return;
      if(seen[c]) return;
      seen[c] = 1;
      out.push({ t: c, core: !!core });
    }
    var nName = voiceNormTxt(name);
    var yomi = stopYomi(name);
    var nYomi = yomi ? voiceNormTxt(yomi) : "";
    push(nName, false);
    push(nYomi, false);
    /* Bracket-qualifier forms (user report 2026-12-10: 蔵敷
       ［浄水場通り］ could not be told apart from 蔵敷 by voice).
       A name registered with a ［…］ qualifier keeps the brackets
       in the candidates above (voiceNormTxt's NFKC folds them to
       half-width [ ], but nothing strips them), while an
       announcement — and any transcript of it — never carries
       brackets: it says ぞうしきじょうすいじょうどおり, never
       ぞうしき[じょうすいじょうどおり]. So the bracket-stripped
       full forms are candidates too. With them, the qualified
       stop's full reading can beat the plain stop's shared core
       （ぞうしき） by length at the same position — that length
       win is the whole distinction — and a hearing of just the
       core still lands on the plain stop, exactly as before. */
    var bName = nName.replace(/[\[\]]/g, ""), bYomi = nYomi.replace(/[\[\]]/g, "");
    if(bName !== nName) push(bName, false);
    if(bYomi !== nYomi) push(bYomi, false);
    push(voiceCoreTxt(nName), true);
    push(voiceCoreTxt(nYomi), true);
    if(bName !== nName) push(voiceCoreTxt(bName), true);
    if(bYomi !== nYomi) push(voiceCoreTxt(bYomi), true);
    return out;
  }
  /* Heard-phrase aliases (user report 2026-12-10: 弘法の松
     heard as 「皇后の末」, matching nothing). Every other pass
     compares SOUNDS or near-identical kanji, but this garble
     replaces the name with a different real phrase whose sound
     is far from the true one: こうぼうのまつ → こうごうのすえ
     （ぼ→ご crosses the sound classes, and 松 heard as 末・すえ
     swaps the whole last morpheme — the conversion above turns
     the hearing into 皇后のすえ and stops there, 皇 and 后 being
     in no stop name). No fuzzy bound wide enough to reach it
     would stay safe: at that distance half the corpus are
     neighbours. So for a mis-hearing of this kind the heard
     phrase itself is the evidence — this table maps a
     distinctive mis-heard phrase (the kanji form the recogniser
     displays, and the kana form) to the one stop it can mean.
     Both matchers consult it only in their last-resort block,
     after every exact pass has failed, and it fires only when
     that stop is actually among the stops being matched — the
     same "can only rescue, never steal" rule as the fuzzy
     passes （皇后の末広一丁目 keeps matching 末広一丁目 by its
     exact substring, exactly as before).
     蔵敷 (user report 2026-12-10: 「蔵敷が雑色になっちゃう」) is
     the same kind of garble in the other direction: ぞうしき is
     a rare place-name reading, so the recogniser writes the
     common word 雑色 instead, and no sound pass can bridge
     ざっしょく to ぞうしき. The qualified namesake is told
     apart by the longer heard phrase: 雑色浄水場通り names
     蔵敷［浄水場通り］ (checked first, as the longer phrase),
     while a bare 雑色 names 蔵敷 itself. The target 蔵敷 also
     resolves to a stop whose registered name is 蔵敷 plus a
     （…） disambiguator — 蔵敷（宮前区）is the same stop wearing
     its ward suffix (see voiceAliasStopEq) — but never to
     蔵敷［浄水場通り］, whose qualifier is part of the name, so
     a bare 雑色 cannot steal the qualified stop. No stop in
     the data is actually named 雑色， so the alias has nothing
     real to steal from. */
  var VOICE_HEARD_ALIAS = [
    ["皇后の末", "弘法の松"],
    ["こうごうのすえ", "弘法の松"],
    ["雑色浄水場通り", "蔵敷［浄水場通り］"],
    ["雑色", "蔵敷"],
    ["ざっしょく", "蔵敷"]
  ];
  /* Does a registered stop name answer to an alias target?
     Exact equality, or equality once the （…） disambiguator is
     stripped from the registered name (aiNameCore): the alias
     names the PLACE （蔵敷）, and 蔵敷（宮前区）is that place.
     The ［…］ qualifier is NOT stripped — it distinguishes a
     different stop （蔵敷［浄水場通り］), as above. */
  function voiceAliasStopEq(nm, aliasName){
    if(nm === aliasName) return true;
    return aiNameCore(aiNorm(nm)) === aiNameCore(aiNorm(aliasName));
  }
  function voiceAliasTarget(hay, hayK){
    for(var va = 0; va < VOICE_HEARD_ALIAS.length; va++){
      var ph = VOICE_HEARD_ALIAS[va][0];
      if(hay.indexOf(ph) >= 0) return VOICE_HEARD_ALIAS[va][1];
      if(hayK && hayK.indexOf(voiceFoldKana(ph)) >= 0) return VOICE_HEARD_ALIAS[va][1];
    }
    return null;
  }
  function voiceMatchStop(text){
    if(!rideState || !text) return -1;
    var seq = rideState.seq, bi = rideState.bi;
    var hay = voiceNormTxt(text);
    if(!hay) return -1;
    /* The forward search starts after the confirmed voice pointer
       as well as after the boarding stop, so a stop the bus has
       already been announced for is never re-matched going
       forward. Going BACK is a separate, stricter pass at the end
       of this function (full forms only) — see there. */
    var from = bi + 1;
    if(rideState.voiceIdx != null && rideState.voiceIdx + 1 > from) from = rideState.voiceIdx + 1;
    var candLists = [];
    for(var i0 = from; i0 < seq.names.length; i0++) candLists.push(voiceCandsFor(seq.names[i0]));
    /* A short (< 3 chars) core may only fire when NO other stop
       still ahead contains it in any of its own forms — otherwise
       長沢 would jump to whichever Nagasawa stop comes first. */
    function shortCoreOk(idx, core){
      for(var k = 0; k < candLists.length; k++){
        if(k === idx) continue;
        for(var m = 0; m < candLists[k].length; m++){
          if(candLists[k][m].t.indexOf(core) >= 0) return false;
        }
      }
      return true;
    }
    /* The heard text converted to its reading (see voiceToKana):
       kana candidates are ALSO tested against it, so a stop the
       recogniser wrote with different kanji — or mixed kanji and
       kana — still matches by sound. Kanji candidates keep being
       tested against the raw normalised text exactly as before. */
    var hayK = voiceFoldKana(voiceToKana(text));
    var best = -1, bestPos = Infinity, bestLen = -1;
    function consider(idx, pos, len){
      if(pos < 0) return;
      if(pos < bestPos || (pos === bestPos && len > bestLen)){
        bestPos = pos; bestLen = len; best = idx;
      }
    }
    for(var i = from; i < seq.names.length; i++){
      var cands = candLists[i - from];
      for(var ci = 0; ci < cands.length; ci++){
        var cand = cands[ci];
        if(cand.core && cand.t.length < 3 && !shortCoreOk(i - from, cand.t)) continue;
        consider(i, hay.indexOf(cand.t), cand.t.length);
        if(!/[一-龯]/.test(cand.t)){
          var fk = voiceFoldKana(cand.t);
          consider(i, hayK.indexOf(fk), fk.length);
        }
      }
    }
    /* The terminus is announced as 「終点」/「しゅうてん」 without its
       name just as often as with it — but ONLY trust that when the
       terminus is the very next stop still ahead (every earlier stop
       already passed or confirmed), so a departure announcement
       that merely mentions the terminus can never fast-forward the
       pointer across the whole route. */
    if(best < 0 && from === seq.names.length - 1 &&
       (hay.indexOf("終点") >= 0 || hay.indexOf("しゅうてん") >= 0)){
      best = seq.names.length - 1;
    }
    /* Backward pass (user request 2026-12-09: 「音声では戻れない
       の？」「1度音声認識で進んだら前のバス停に戻れない」): when
       nothing ahead matched but a stop BEHIND the voice pointer is
       named in full, the pointer goes back to that stop — that is
       how a mis-hearing that jumped the pointer too far corrects
       itself on the next real announcement, and how the rider
       gets back from the terminus by voice. FULL forms only (the
       kanji name and the reading, never the suffix-stripped
       cores): a loose core must never rewind the display on a
       passing mention. (No 「前の停留所」 voice command — the
       user explicitly declined one; the stop name itself is the
       voice control, like everywhere else in this system.) */
    if(best < 0 && rideState.voiceIdx != null && rideState.voiceIdx > bi + 1){
      var bBest = -1, bPos = Infinity, bLen = -1;
      for(var j2 = bi + 1; j2 < rideState.voiceIdx; j2++){
        var cands2 = voiceCandsFor(seq.names[j2]);
        for(var c2 = 0; c2 < cands2.length; c2++){
          var cand2 = cands2[c2];
          if(cand2.core) continue;
          var bp = hay.indexOf(cand2.t), bl = cand2.t.length;
          if(bp < 0 && !/[一-龯]/.test(cand2.t)){
            var fk2 = voiceFoldKana(cand2.t);
            bp = hayK.indexOf(fk2); bl = fk2.length;
          }
          if(bp >= 0 && (bp < bPos || (bp === bPos && bl > bLen))){ bPos = bp; bLen = bl; bBest = j2; }
        }
      }
      if(bBest >= 0) best = bBest;
    }
    /* Fuzzy last resort (see voiceFuzzyKana / voiceFuzzyKanji):
       forward stops only, and only when neither the exact
       passes nor the backward pass found anything. */
    if(best < 0){
      /* Heard-phrase aliases first (see VOICE_HEARD_ALIAS): a
         distinctive mis-heard phrase outranks any fuzzy guess.
         The alias names a stop in full, so — like the backward
         pass — it may also name one behind the voice pointer. */
      var aliasName = voiceAliasTarget(hay, hayK);
      if(aliasName){
        for(var ai2 = from; ai2 < seq.names.length && best < 0; ai2++)
          if(seq.names[ai2] === aliasName) best = ai2;
        /* The alias target may name the place without its （…）
           disambiguator （蔵敷 for 蔵敷（宮前区）): a second pass
           accepts that spelling of the same stop. */
        for(var ai4 = from; ai4 < seq.names.length && best < 0; ai4++)
          if(voiceAliasStopEq(seq.names[ai4], aliasName)) best = ai4;
        if(best < 0 && rideState.voiceIdx != null){
          for(var ai3 = bi + 1; ai3 < rideState.voiceIdx && best < 0; ai3++)
            if(seq.names[ai3] === aliasName) best = ai3;
          for(var ai5 = bi + 1; ai5 < rideState.voiceIdx && best < 0; ai5++)
            if(voiceAliasStopEq(seq.names[ai5], aliasName)) best = ai5;
        }
      }
    }
    if(best < 0){
      var fzItems = [];
      for(var fi = from; fi < seq.names.length; fi++) fzItems.push({ key: fi, cands: candLists[fi - from] });
      var fz = voiceFuzzyKana(fzItems, hayK);
      if(fz == null) fz = voiceFuzzyKanji(fzItems, hay);
      if(fz == null) fz = voiceFuzzyMixed(fzItems, hayK);
      if(fz == null) fz = voiceOkuriScan(fzItems, hay);
      if(fz != null) best = fz;
    }
    return best;
  }
  /* Delay estimate from a hearing (user request 2026-12-09):
     the announcement that names stop `nextIdx` as the next stop
     is made just after the bus leaves stop nextIdx-1, so the gap
     between NOW and that stop's scheduled time is how late the
     bus is running. Whole minutes (negative = early); the
     monitor shows it in red as +○分 when it is a minute or more,
     the same convention as the Toei realtime delay. */
  function voiceDelayFor(nextIdx){
    if(!rideState) return 0;
    var d = rideState.dep, seq = rideState.seq, bi = rideState.bi;
    var prev = Math.max(0, nextIdx - 1);
    if(seq.offs[prev] == null || seq.offs[bi] == null) return 0;
    var nowD = new Date();
    var nowM = nowD.getHours() * 60 + nowD.getMinutes() + nowD.getSeconds() / 60;
    return Math.round(nowM - (d.mins + seq.offs[prev] - seq.offs[bi]));
  }
  function voiceHandleResult(e){
    if(!rideState) return;
    /* Test EVERY alternative of every new result, not just the top
       one (bug fix 2026-12-09: 「全然読み取らない」). In a noisy bus
       the recogniser's first guess for a stop name is very often
       garbled kanji （腹店前 for 原店前） while the correct name or
       its reading sits in the 2nd/3rd alternative — the old handler
       only ever looked at alternatives[0], so those hearings were
       thrown away and nothing ever matched. The joined top-choice
       text is tested too, since a stop name can span two result
       segments of one announcement. */
    var texts = [], joined = "";
    for(var i = e.resultIndex; i < e.results.length; i++){
      var res = e.results[i];
      for(var j = 0; j < res.length; j++){
        var tr = res[j] && res[j].transcript ? String(res[j].transcript) : "";
        if(tr) texts.push(tr);
      }
      if(res[0] && res[0].transcript) joined += res[0].transcript;
    }
    if(joined) texts.push(joined);
    if(!texts.length) return;
    rideState.voiceLastAt = Date.now();
    rideState.voiceRetry = 0;
    rideState.voiceGot = true;      /* this session cycle is alive */
    rideState.voiceFastEnds = 0;    /* a result clears the dead-cycle count */
    var heardDisp = String(joined || texts[0]).replace(/\s+/g, "");
    if(heardDisp.length > 26) heardDisp = heardDisp.slice(0, 26) + "…";
    rideState.voiceHeard = heardDisp;
    rideState.voiceHeardAt = Date.now();
    for(var ti = 0; ti < texts.length; ti++){
      if(voiceIsDeparture(texts[ti])){
        var nowMs = Date.now();
        if(!rideState.departUntil || rideState.departUntil <= nowMs){
          rideState.departUntil = nowMs + DEPART_MS;
          /* The bus has just left the stop the pointer was on, so the
             next stop is the one after it. */
          if(rideState.voiceIdx != null && rideState.voiceIdx < rideState.seq.names.length - 1){
            /* The bus just departed the stop the pointer was on:
               the hearing's delay is measured against THAT stop's
               scheduled time (voiceDelayFor of the new pointer
               measures against the stop before it = this one). */
            rideState.voiceDelay = voiceDelayFor(rideState.voiceIdx + 1);
            rideState.voiceIdx += 1;
            rideState.voiceName = rideState.seq.names[rideState.voiceIdx];
            rideState.voiceAt = nowMs;
            rideState.manBack = 0; /* a fresh hearing supersedes any manual step-back */
          }
        }
        renderRideMonitor(true);
        return;
      }
    }
    var idx = -1;
    for(var tj = 0; tj < texts.length; tj++){
      idx = voiceMatchStop(texts[tj]);
      if(idx >= 0) break;
    }
    if(idx < 0){ renderRideMonitor(true); return; }
    /* A match behind the voice pointer is a voice step-back
       (voiceMatchStop's backward pass only returns full-form
       matches): accept it instead of discarding it as before —
       the announcement is ground truth in both directions.
       voiceBackAt lets the voice bar say 戻しました (not 進めました)
       for this move; see voiceStatusText. */
    var wentBack = rideState.voiceIdx != null && idx < rideState.voiceIdx;
    rideState.voiceIdx = idx;
    rideState.voiceName = rideState.seq.names[idx];
    rideState.voiceAt = Date.now();
    rideState.voiceDelay = voiceDelayFor(idx);
    rideState.manBack = 0; /* a fresh hearing supersedes any manual step-back */
    if(wentBack) rideState.voiceBackAt = rideState.voiceAt;
    renderRideMonitor(true);
  }
  /* Recogniser lifecycle (rewritten 2026-12-09 for the report
     「全然読み取らない」 — the recogniser picked up NOTHING at all):
     the old code restarted the SAME recognition instance inside
     onend and silently ignored the "aborted" / "no-speech" errors.
     On iOS (and flaky Chrome) an ended instance often refuses to
     restart, and a stalled continuous session fires no handled
     error at all — voiceOn stayed true, the bar kept saying
     聞き取り中, and the recogniser was dead forever. Now:
       - every (re)start spawns a FRESH instance;
       - onend schedules the respawn with a short delay;
       - transient errors (no-speech / aborted / network) never
         kill the session — network gets a small retry budget;
       - a watchdog respawns only a cycle that never went live
         (no onstart within VOICE_STALL_MS) or was lost entirely —
         a LIVE session is never aborted for silence, however long
         it lasts (announcements are minutes apart, so silence is
         normal; aborting a healthy iOS session every 25 s of it
         and respawning was losing the microphone mid-ride);
       - fatal errors (permission / no mic) stop with the reason
         shown in the bar, as before. */
  /* A cycle whose onstart has not fired within this long is a
     swallowed start (the engine never really engaged the mic):
     the watchdog respawns it. A cycle that DID go live is never
     treated as stalled, however long the silence — see the
     watchdog in voiceStart. */
  var VOICE_STALL_MS = 10000;
  function voiceFail(msg){
    if(!rideState) return;
    rideState.voiceOn = false;
    rideState.voiceErr = msg;
    if(voiceRec){ var r0 = voiceRec; voiceRec = null; try{ r0.onresult = null; r0.onend = null; r0.onerror = null; r0.abort(); }catch(e){} }
    if(voiceWatchTimer){ clearInterval(voiceWatchTimer); voiceWatchTimer = null; }
    if(voiceRestartTimer){ clearTimeout(voiceRestartTimer); voiceRestartTimer = null; }
    renderRideMonitor(true);
  }
  function voiceScheduleRestart(sess, delayMs){
    if(voiceRestartTimer) clearTimeout(voiceRestartTimer);
    voiceRestartTimer = setTimeout(function(){
      voiceRestartTimer = null;
      if(sess !== voiceSession) return;
      if(!rideState || !rideState.voiceOn) return;
      voiceSpawn(sess);
    }, delayMs == null ? 400 : delayMs);
  }
  /* Dead-cycle accounting (bug fix 2026-12-09, report
     「聞こえた言葉でない」): a recogniser cycle that starts and
     ends almost immediately without delivering a single result is
     the signature of an environment where recognition cannot
     actually run (embedded webviews that expose the constructor
     but never feed it audio are the classic case). The old code
     respawned such cycles forever while the bar kept saying
     聞き取り中. After VOICE_DEAD_LIMIT dead cycles in a row, give
     up loudly — with the last error in the message — instead of
     pretending to listen. Returns true when it has given up. */
  var VOICE_DEAD_LIMIT = 5;
  function voiceNoteDeadCycle(){
    if(!rideState) return true;
    rideState.voiceFastEnds = (rideState.voiceFastEnds || 0) + 1;
    if(rideState.voiceFastEnds >= VOICE_DEAD_LIMIT){
      var m = "音声認識が開始直後に終了してしまい、この環境では動作していないようです";
      if(rideState.voiceLastErr) m += "（エラー：" + rideState.voiceLastErr + "）";
      m += "（時刻表表示）";
      voiceFail(m);
      return true;
    }
    return false;
  }
  function voiceSpawn(sess){
    if(!rideState || !rideState.voiceOn || sess !== voiceSession) return;
    if(voiceRec){ var old = voiceRec; voiceRec = null; try{ old.onresult = null; old.onend = null; old.onerror = null; old.abort(); }catch(e){} }
    try{
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      var rec = new SR();
      rec.lang = "ja-JP";
      /* continuous on EVERY platform, iOS included (bug fix
         2026-12-09, report 「一瞬読み取れたけどiOSのマイクオフに
         なっちゃう」). The previous build deliberately used
         continuous=false on iOS (one utterance per session): by
         design that ENDS the session — microphone off — right
         after the first recognised phrase, which is exactly what
         was reported (one phrase came through, then the mic went
         off and stayed off). Recovering from that end depended on
         a programmatic restart, and in the iOS webview a start()
         issued later from a timer often never re-acquires the
         mic without a fresh tap. With continuous=true the one
         session stays alive across announcements, so the mic
         stays on; an engine that still ends a continuous session
         on its own is covered by the onend respawn below. */
      rec.continuous = true;
      rec.interimResults = true;
      try{ rec.maxAlternatives = 5; }catch(e1){}
      rideState.voiceSpawnAt = Date.now();
      rideState.voiceGot = false;
      rideState.voiceLive = false;
      rideState.voiceCycleErr = "";
      rec.onstart = function(){
        if(sess !== voiceSession || !rideState) return;
        rideState.voiceLive = true;
        /* The mic actually engaged: this environment CAN run
           recognition, so any dead-cycle count from earlier
           swallowed starts is meaningless now. */
        rideState.voiceFastEnds = 0;
      };
      rec.onresult = voiceHandleResult;
      rec.onerror = function(ev){
        if(sess !== voiceSession || !rideState) return;
        var err = ev && ev.error ? String(ev.error) : "";
        rideState.voiceLastErr = err;
        rideState.voiceCycleErr = err;
        if(err === "not-allowed" || err === "service-not-allowed"){
          voiceFail("マイク未許可のため音声認識は使えません（時刻表表示）");
        } else if(err === "audio-capture"){
          voiceFail("マイクが見つからず音声認識は使えません（時刻表表示）");
        } else if(err === "language-not-supported"){
          voiceFail("日本語の音声認識は使えません（時刻表表示）");
        } else if(err === "network"){
          rideState.voiceRetry = (rideState.voiceRetry || 0) + 1;
          if(rideState.voiceRetry > 4){
            voiceFail("音声認識に接続できず使えません（時刻表表示）");
          }
          /* otherwise transient: onend respawns with a fresh instance */
        }
        /* "no-speech" / "aborted" / unknown: transient — onend respawns. */
      };
      rec.onend = function(){
        if(sess !== voiceSession) return;
        if(voiceRec === rec) voiceRec = null;
        if(!rideState || !rideState.voiceOn) return;
        var wasLive = !!rideState.voiceLive; /* did onstart ever fire this cycle? */
        rideState.voiceLive = false;
        /* Dead cycle = ended almost immediately, heard nothing, AND
           either never really started (no onstart) or died with a
           real error. A quick, clean no-speech end on iOS (onstart
           fired, error is only "no-speech" / "aborted") is a
           healthy silent cycle and must NOT count — otherwise a
           quiet stretch between announcements would falsely trip
           the give-up. A session that DID hear something proves
           the recogniser works and clears the count. */
        var cycErr = rideState.voiceCycleErr || "";
        var deadCyc = !rideState.voiceGot &&
          Date.now() - (rideState.voiceSpawnAt || 0) < 1500 &&
          (!wasLive || (cycErr && cycErr !== "no-speech" && cycErr !== "aborted"));
        if(deadCyc){
          if(voiceNoteDeadCycle()) return;
        } else if(rideState.voiceGot){
          rideState.voiceFastEnds = 0;
        }
        /* Respawn almost immediately after a cycle that actually
           worked (it heard something, or it stayed up a while):
           the mic must come straight back on instead of sitting
           off through a long timer gap (same 「一瞬読み取れたけど
           iOSのマイクオフになっちゃう」 report). Fast, empty
           cycles get a longer breather, so an engine that ends
           sessions instantly cannot spin a tight restart loop,
           and error cycles wait longer still. */
        var livedMs = Date.now() - (rideState.voiceSpawnAt || 0);
        var reDelay = (rideState.voiceGot || livedMs >= 2000) ? 150 : (cycErr ? 1200 : 800);
        voiceScheduleRestart(sess, reDelay);
      };
      voiceRec = rec;
      /* NOTE: voiceLastAt is deliberately NOT reset here (bug fix
         2026-12-09). It means "when the recogniser last delivered a
         result" and is set only in voiceHandleResult; resetting it
         on every spawn let an error-looping recogniser defeat the
         stall watchdog forever, because each respawn looked like
         fresh activity. */
      rec.start();
    }catch(e2){
      if(sess === voiceSession && rideState && rideState.voiceOn){
        if(voiceNoteDeadCycle()) return;
        voiceScheduleRestart(sess);
      }
    }
  }
  function voiceStart(){
    if(!rideState || !voiceUiEnabled()) return;
    if(!voiceSupported()){
      rideState.voiceErr = "音声認識は使えません（時刻表表示）";
      renderRideMonitor(true);
      return;
    }
    rideState.voiceErr = "";
    rideState.voiceOn = true;
    rideState.voiceHeard = "";
    rideState.voiceHeardAt = 0;
    rideState.voiceName = rideState.voiceName || "";
    rideState.voiceRetry = 0;
    rideState.voiceLastAt = 0;
    rideState.voiceLastErr = "";
    rideState.voiceFastEnds = 0;
    rideState.voiceSince = Date.now();
    var sess = ++voiceSession;
    /* Start the recogniser SYNCHRONOUSLY inside the tap (bug fix
       2026-12-09, report 「聞こえた言葉でない」). The previous build
       first awaited a getUserMedia "prime" and only then called
       rec.start(): that pushed start() out of the tap's user-
       activation window (which iOS requires for microphone capture
       in webviews), and on iOS the prime's own audio stream fights
       the recogniser over the audio session — the late track stop
       can leave the recogniser running but permanently deaf, which
       is exactly what was reported: ON, 聞き取り中 on the bar, and
       not one word ever arriving. SpeechRecognition asks for the
       microphone permission itself; no prime is needed. */
    voiceSpawn(sess);
    if(voiceWatchTimer) clearInterval(voiceWatchTimer);
    voiceWatchTimer = setInterval(function(){
      if(sess !== voiceSession){ clearInterval(voiceWatchTimer); voiceWatchTimer = null; return; }
      if(!rideState || !rideState.voiceOn){ clearInterval(voiceWatchTimer); voiceWatchTimer = null; return; }
      /* Watchdog (rewritten 2026-12-09 for the same report): it
         recovers only cycles that are actually broken — there is
         no instance at all (a restart was lost), or the instance
         never went live (its onstart never fired within
         VOICE_STALL_MS, i.e. the start was swallowed). A LIVE
         session (onstart fired, microphone on) is NEVER aborted
         just because no result has arrived: on a bus, silence
         between announcements lasts minutes, and the old watchdog
         aborted the healthy session after 25 s of it and
         respawned a new one — on iOS that respawn frequently
         failed to re-acquire the microphone, leaving the mic
         OFF for the rest of the ride even though the bar still
         said 聞き取り中. Silence is not a stall. */
      if(!voiceRec) voiceSpawn(sess);
      else if(!rideState.voiceLive && Date.now() - (rideState.voiceSpawnAt || 0) > VOICE_STALL_MS) voiceSpawn(sess);
    }, 5000);
    renderRideMonitor(true);
  }
  function voiceStop(){
    voiceSession++;
    if(voiceWatchTimer){ clearInterval(voiceWatchTimer); voiceWatchTimer = null; }
    if(voiceRestartTimer){ clearTimeout(voiceRestartTimer); voiceRestartTimer = null; }
    if(voiceRec){
      var r = voiceRec; voiceRec = null;
      try{ r.onresult = null; r.onend = null; r.onerror = null; r.stop(); }catch(e){}
    }
    if(rideState) rideState.voiceOn = false;
  }
  /* Background recovery: on iOS, locking the screen or switching
     apps suspends the recogniser, and its onend may never fire —
     the rider comes back to voiceOn=true with a dead microphone
     and no restart pending. When the page becomes visible again
     while voice is still ON, respawn unless a session is
     verifiably live. (Registered once; it no-ops whenever voice
     is off or no ride is running.) */
  document.addEventListener("visibilitychange", function(){
    if(document.visibilityState !== "visible") return;
    if(!rideState || !rideState.voiceOn) return;
    if(!voiceRec || !rideState.voiceLive) voiceSpawn(voiceSession);
  });
  function toggleVoice(){
    if(!rideState || !voiceUiEnabled()) return;
    if(rideState.voiceOn){ voiceStop(); renderRideMonitor(true); }
    else voiceStart();
  }
  /* Manual step-back / step-forward for the monitor's next-stop
     pointer (user requests 2026-12-09: at the terminus, and after
     the voice pointer had advanced, the rider could not get back
     to the previous stop). manBack is an OFFSET against whichever
     pointer currently drives the display — timetable, 王78
     realtime or voice: renderRideMonitor subtracts it from the
     automatic next-stop index, so the stepped-back display keeps
     advancing as the automatic pointer does, and stepping back
     from the arrived-at-terminus state lands on つぎは終点 first.
     A fresh voice hearing clears it (the announcement is ground
     truth). In-memory only, like the rest of the ride state. */
  function stepBackStop(){
    if(!rideState) return;
    rideState.manBack = (rideState.manBack || 0) + 1;
    rideState.manAt = Date.now();
    renderRideMonitor(true);
  }
  function stepFwdStop(){
    if(!rideState) return;
    rideState.manBack = Math.max(0, (rideState.manBack || 0) - 1);
    renderRideMonitor(true);
  }

  /* ===== Device GPS position (user request 2026-12-10:
     「位置情報で現在地割り出してモニターに表示させれば」) =====
     While the monitor is open, the device's own location is
     tracked CONTINUOUSLY (watchPosition) and turned into the
     bus's position on this ride's sequence: each fix is
     projected onto the stop-to-stop segments (the same resolved
     coordinates the monitor map uses, see rmMapDataFor), giving
     a fractional stop index (gpsFrac) and the next stop it
     implies (gpsIdx), which drive 「つぎは」 and the map ahead
     of the timetable estimate — ground truth, like the voice
     pointer, and ahead of it because it updates continuously
     rather than only when a stop is announced. Acquisition
     runs ONLY while the monitor is open: gpsStart runs with
     the ride, gpsStop (clearWatch) runs in endRide, and the
     rider can also switch it off from the monitor's GPS bar —
     nothing is tracked once the monitor closes. Where
     geolocation is unavailable or refused, or a fix sits too
     far from the route to be this bus, the GPS pointer simply
     never engages and the timetable / realtime / voice
     behaviour is untouched. In-memory only, like the rest of
     the ride state. */
  var rmGpsWatchId = null;
  var RM_GPS_MAX_DIST_M = 400;  /* a fix farther than this from every segment is not this bus */
  var RM_GPS_STALE_MS = 60000;  /* a fix older than this no longer drives the display */
  function gpsSupported(){ return !!(window.navigator && navigator.geolocation); }
  function gpsStart(){
    if(!rideState) return;
    rideState.gpsOn = true;
    rideState.gpsErr = "";
    if(!gpsSupported()){ rideState.gpsErr = "この環境では位置情報（Geolocation API）が使えません"; return; }
    if(rmGpsWatchId != null) return;
    try{
      rmGpsWatchId = navigator.geolocation.watchPosition(gpsOnPos, gpsOnErr, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    }catch(e){ rideState.gpsErr = "位置情報を開始できませんでした"; }
  }
  function gpsStop(){
    if(rmGpsWatchId != null){ try{ navigator.geolocation.clearWatch(rmGpsWatchId); }catch(e){} rmGpsWatchId = null; }
    if(rideState){ rideState.gpsOn = false; rideState.gpsIdx = null; rideState.gpsFrac = null; rideState.gpsSpeedKmh = null; rideState.gpsSpeedAt = null; }
  }
  function toggleGps(){
    if(!rideState) return;
    if(rideState.gpsOn){ gpsStop(); renderRideMonitor(true); }
    else { gpsStart(); renderRideMonitor(true); }
  }
  /* Project a fix onto the ride's stop segments: returns the
     fractional stop index of the nearest point on the
     stop-to-stop polyline (bridging stops whose coordinates are
     unknown, like rmGeomFor's straight mode) and the distance
     from the polyline in metres — a local equirectangular
     approximation, ample at bus-route scale. */
  function gpsProject(lat, lng){
    if(!rideState) return null;
    var data = rmMapDataFor(rideState.dep, rideState.seq);
    var coords = data.coords, pts = [];
    for(var i = 0; i < coords.length; i++) if(coords[i]) pts.push({ i: i, lat: coords[i][0], lng: coords[i][1] });
    if(pts.length < 2) return null;
    var kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
    var px = lng * kx, py = lat * ky;
    var bestD2 = Infinity, bestFrac = null;
    for(var s = 0; s + 1 < pts.length; s++){
      var a = pts[s], b = pts[s + 1];
      var ax = a.lng * kx, ay = a.lat * ky, bx = b.lng * kx, by = b.lat * ky;
      var dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
      var t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
      if(t < 0) t = 0; else if(t > 1) t = 1;
      var qx = ax + dx * t, qy = ay + dy * t;
      var ddx = px - qx, ddy = py - qy, d2 = ddx * ddx + ddy * ddy;
      if(d2 < bestD2){ bestD2 = d2; bestFrac = a.i + (b.i - a.i) * t; }
    }
    if(bestFrac == null) return null;
    return { frac: bestFrac, distM: Math.sqrt(bestD2) };
  }
  function gpsOnPos(pos){
    if(!rideState || !rideState.gpsOn) return;
    var c = pos && pos.coords;
    if(!c) return;
    /* GPS speed (user request 2026-12-10): the fix's own speed
       (coords.speed, m/s) when the device provides it; otherwise
       derived from consecutive fixes (distance / elapsed time),
       lightly smoothed because raw fix-to-fix speed jitters at
       bus-stop speeds. Implausible jumps (>120 km/h — a GPS
       teleport, not this bus) are ignored rather than shown. */
    var fixAt = (pos && pos.timestamp) || Date.now();
    var speedKmh = null;
    if(c.speed != null && isFinite(c.speed) && c.speed >= 0){
      speedKmh = c.speed * 3.6;
    } else if(rideState.gpsLat != null && rideState.gpsFixAt){
      var dtS = (fixAt - rideState.gpsFixAt) / 1000;
      if(dtS >= 1 && dtS <= 30){
        var kx2 = 111320 * Math.cos(c.latitude * Math.PI / 180), ky2 = 110540;
        var ddx = (c.longitude - rideState.gpsLng) * kx2, ddy = (c.latitude - rideState.gpsLat) * ky2;
        var rawKmh = Math.sqrt(ddx * ddx + ddy * ddy) / dtS * 3.6;
        if(rawKmh <= 120){
          speedKmh = (rideState.gpsSpeedKmh != null && rideState.gpsSpeedAt && Date.now() - rideState.gpsSpeedAt <= 15000)
            ? rideState.gpsSpeedKmh * 0.5 + rawKmh * 0.5 : rawKmh;
        }
      }
    }
    if(speedKmh != null && speedKmh <= 120){
      rideState.gpsSpeedKmh = speedKmh;
      rideState.gpsSpeedAt = Date.now();
    }
    rideState.gpsFixAt = fixAt;
    rideState.gpsLat = c.latitude; rideState.gpsLng = c.longitude;
    rideState.gpsAcc = c.accuracy || null;
    rideState.gpsAt = Date.now();
    rideState.gpsErr = "";
    var pr = gpsProject(c.latitude, c.longitude);
    if(pr && pr.distM <= RM_GPS_MAX_DIST_M){
      var last = rideState.seq.names.length - 1;
      var nx = Math.floor(pr.frac) + 1;
      if(nx < rideState.bi + 1) nx = rideState.bi + 1;
      if(nx > last) nx = last;
      rideState.gpsFrac = pr.frac;
      rideState.gpsIdx = nx;
      rideState.gpsDist = pr.distM;
    } else {
      rideState.gpsFrac = null; rideState.gpsIdx = null;
      rideState.gpsDist = pr ? pr.distM : null;
    }
    renderRideMonitor(true);
  }
  function gpsOnErr(e){
    if(!rideState) return;
    rideState.gpsErr = (e && e.code === 1) ?
      "位置情報が許可されていません" :
      "位置情報を取得できませんでした（時刻表にもとづく表示のままです）";
    renderRideMonitor(true);
  }
  function gpsFresh(){
    return !!(rideState && rideState.gpsOn && rideState.gpsIdx != null &&
              rideState.gpsAt && Date.now() - rideState.gpsAt <= RM_GPS_STALE_MS);
  }
  function gpsStatusText(){
    if(!gpsSupported()) return "位置情報は使えません（時刻表表示）";
    if(!rideState) return "";
    if(rideState.gpsErr) return rideState.gpsErr;
    if(rideState.gpsOn){
      var seq = rideState.seq, last = seq.names.length - 1;
      if(rideState.gpsIdx != null && rideState.gpsFrac != null){
        if(!gpsFresh()) return "位置情報が古いため、時刻表表示です";
        var gf = Math.floor(rideState.gpsFrac);
        var seg = rideState.gpsFrac >= last ? seq.names[last] + "（終点）付近" :
          seq.names[gf] + " ～ " + seq.names[Math.min(last, gf + 1)] + " の間";
        return seg + " 付近" +
          ((rideState.gpsDelay || 0) >= 1 ? "・約" + rideState.gpsDelay + "分遅れ" : "") +
          (rideState.gpsAcc ? "（精度約" + Math.round(rideState.gpsAcc) + "m）" : "");
      }
      if(rideState.gpsAt) return "ルート外のため時刻表表示";
      return "位置情報を取得しています…";
    }
    return "現在地で「つぎは」を進めます";
  }
  /* Manual-scroll guard for the route diagram (bug fix 2026-12-07):
     the position-delta check inside renderRideMonitor only notices a
     manual scroll AFTER .rm-main's scrollTop has moved, but on touch
     devices the 1-second re-render can land mid-gesture — before
     scrollTop changes — and snap the list back to the auto-scrolled
     position. So the hold is now ALSO set the moment a scroll gesture
     starts (touchstart / wheel over .rm-main) and on any scroll event
     that disagrees with the last auto position. The listeners are
     delegated to #rideMonitor (attached once) because the re-render
     replaces .rm-main every second. While the hold is on, the
     renderer keeps the rider's position; it is released when the
     view switches, as before. */
  var rmScrollGuardBound = false;
  function bindRmScrollGuard(){
    if(rmScrollGuardBound) return;
    var mon0 = document.getElementById("rideMonitor");
    if(!mon0) return;
    rmScrollGuardBound = true;
    function grab(e){
      if(!rideState) return;
      var t = e.target;
      if(t && t.closest && t.closest(".rm-main")){
        rideState.diagramHold = true;
        cancelRmScrollAnim();
      }
    }
    mon0.addEventListener("touchstart", grab, { passive: true });
    mon0.addEventListener("wheel", grab, { passive: true });
    mon0.addEventListener("scroll", function(e){
      if(!rideState || rmScrollAnim) return;
      var t = e.target;
      if(t && t.classList && t.classList.contains("rm-main") &&
         rideState.autoY != null && Math.abs(t.scrollTop - rideState.autoY) > 6){
        rideState.diagramHold = true;
      }
    }, true);
  }
  function renderRideMonitor(force){
    var mon = document.getElementById("rideMonitor");
    if(!mon) return;
    bindRmScrollGuard();
    if(!rideState){
      /* Called every second by the clock engine: when the monitor
         is already empty this must stay a no-op, so the per-second
         tick never does DOM work that could hold the clock back. */
      if(mon.innerHTML === "" && mon.className === "ride-monitor" && !rmMap.handle && !rmMap.dock) return;
      rmMapTeardown(); mon.className = "ride-monitor"; mon.innerHTML = ""; return;
    }
    /* Preserve the stop list's scroll position across the 1-second
       re-renders (bug fix 2026-12-06: the list used to jump back to
       the top on every tick, making it impossible to scroll down). */
    var prevMain = mon.querySelector(".rm-main");
    var prevScroll = prevMain ? prevMain.scrollTop : 0;
    var d = rideState.dep, seq = rideState.seq, bi = rideState.bi;
    var nowD = new Date();
    var nowM = nowD.getHours()*60 + nowD.getMinutes() + nowD.getSeconds()/60;
    var boardOff = seq.offs[bi];
    function tAt(i){ return d.mins + seq.offs[i] - boardOff; }
    /* Sub-minute pass times (user request 2026-12-06): where two or
       more consecutive stops share the same scheduled minute, the
       first passes at :00 and each following one 35 seconds later
       (:35, then 1:10, ...), instead of every one of them flipping
       at the same instant. All pass judgements in this monitor use
       tAtS; displayed times stay minute-based. */
    function tAtS(i){
      var base = tAt(i), k = 0, j = i - 1;
      while(j >= 0 && tAt(j) === base){ k++; j--; }
      return base + (35 * k) / 60;
    }
    /* Departure countdown for the origin / boarding stop (user
       requests 2026-12-06): 「あと〇分で発車します」, switching to
       「あと〇分〇秒で発車します」 under 3 minutes. The remaining
       seconds come from diffSecToMins, so the countdown reaches 0
       at the departure second itself (EARLY_SEC = 0) and the
       monitor flips away from 「ただいま」 at that same instant
       (user request 2026-12-16: switch at 0 seconds, not after a
       10-second hold). */
    function depCountHtml(targetMins){
      var rs = diffSecToMins(Math.round(targetMins), nowD);
      if(rs < 0) rs = 0; /* never negative; the flip itself is isBefore below */
      if(rs >= 180) return "あと <b>" + Math.floor(rs / 60) + " 分</b>で発車します";
      var mm = Math.floor(rs / 60), ss = rs % 60;
      return "あと <b>" + mm + " 分 " + ss + " 秒</b>で発車します";
    }
    /* Arrival countdown for INTERMEDIATE stops (user request
       2026-12-06): same treatment as the origin departure above —
       「あと約〇分」, switching to 「あと約〇分〇秒」 under 3 minutes.
       Seconds come from diffSecToMins, so the countdown reaches 0
       at the pass second itself (EARLY_SEC = 0), matching every
       other display. Used both for
       the rider's boarding stop while the bus is still on its way
       there (isPreBoard) and for the next stop once riding. */
    function remainCountHtml(targetMins){
      var rs = diffSecToMins(Math.round(targetMins), nowD);
      if(rs <= 0) return "あと約 <b>0 秒</b>";
      if(rs >= 180) return "あと約 <b>" + Math.floor(rs / 60) + " 分</b>";
      var mm2 = Math.floor(rs / 60), ss2 = rs % 60;
      return "あと約 <b>" + mm2 + " 分 " + ss2 + " 秒</b>";
    }
    var last = seq.names.length - 1;
    /* Next-stop pointer: the display switches to the following
       stop at the pass second itself — 0 seconds after departure
       from that stop, with no hold (user request 2026-12-16,
       replacing the old ~10-second hold that kept the stop up
       until 8 seconds past its pass time). Judged against the
       sub-minute pass time tAtS, so same-minute consecutive stops
       still update one by one (:00, :35, ...) instead of all at
       once, each exactly at its own second. */
    var nextIdx = -1;
    for(var i = bi + 1; i <= last; i++){ if(tAtS(i) > nowM){ nextIdx = i; break; } }
    var label, big, subHtml, focusIdx;
    /* Same 0-second switch as the next-stop pointer: the boarding
       stop's display flips at its departure second itself, the
       moment the countdown reaches 0. Judged in seconds against
       the sub-minute pass time tAtS(bi), so a boarding stop that
       is the second of a same-minute run flips at :35 exactly. */
    var nowSecTotal = nowD.getHours()*3600 + nowD.getMinutes()*60 + nowD.getSeconds();
    var isBefore = tAtS(bi) * 60 > nowSecTotal;
    /* Boarding at an INTERMEDIATE stop before that bus has got there
       (user requests 2026-12-06): the header is unified with the
       riding display — 「つぎは」 plus the next stop the bus will
       serve (「まもなく」 when it is just pulling into that stop) —
       while the sub-line still says where the bus IS now, worked out
       from the same scheduled stop times: still waiting at the
       origin, standing at a stop it has already reached, or running
       between two stops on its way to the boarding stop. */
    var isPreBoard = isBefore && bi > 0;
    var busNotDeparted = false, busBetween = false, busAtStop = false;
    var busNowIdx = -1, busNextIdx = -1, bigSeg = false;
    var progLeft = seq.names[bi], progRight = seq.names[last];
    if(isPreBoard){
      var originT = tAt(0), boardT = tAt(bi);
      progLeft = seq.names[0]; progRight = seq.names[bi];
      if(nowM < originT - 0.02){
        busNotDeparted = true; busNowIdx = 0; busNextIdx = 0;
        label = "つぎは"; big = seq.names[Math.min(last, 1)]; focusIdx = 0;
        subHtml = "<b>" + esc(seq.names[0]) + "</b> で発車待ち<br>" +
          fmtMins(Math.round(originT)) + " 発車予定 ・ " + depCountHtml(originT) + "<br>" +
          "あなたの乗車停留所 <b>" + esc(seq.names[bi]) + "</b> には <b>" + fmtMins(Math.round(boardT)) + "</b> 到着予定 ・ " + remainCountHtml(boardT);
      } else {
        var pos = 0;
        for(var pi = 0; pi < bi; pi++){ if(tAtS(pi) <= nowM + 0.02) pos = pi; }
        busNowIdx = pos; busNextIdx = Math.min(bi, pos + 1);
        var elapsed = nowM - tAtS(pos), remainNext = tAtS(busNextIdx) - nowM;
        if(elapsed <= 0.6){
          busAtStop = true;
          label = "つぎは"; big = seq.names[busNextIdx]; focusIdx = pos;
          subHtml = "<b>" + esc(seq.names[pos]) + "</b> にいます<br>" +
            "つぎは <b>" + esc(seq.names[busNextIdx]) + "</b> " + fmtMins(Math.round(tAt(busNextIdx))) + " 到着予定<br>" +
            "あなたの乗車停留所 <b>" + esc(seq.names[bi]) + "</b> には <b>" + fmtMins(Math.round(boardT)) + "</b> 到着予定 ・ " + remainCountHtml(boardT);
        } else if(remainNext <= 0.6){
          busAtStop = true; busNowIdx = busNextIdx;
          label = "まもなく"; big = seq.names[busNextIdx]; focusIdx = busNextIdx;
          subHtml = "<b>" + esc(seq.names[busNextIdx]) + "</b> にいます<br>" +
            "あなたの乗車停留所 <b>" + esc(seq.names[bi]) + "</b> には <b>" + fmtMins(Math.round(boardT)) + "</b> 到着予定 ・ " + remainCountHtml(boardT);
        } else {
          busBetween = true;
          label = "つぎは"; big = seq.names[busNextIdx]; focusIdx = pos;
          subHtml = "<b>" + esc(seq.names[pos]) + "</b> ～ <b>" + esc(seq.names[busNextIdx]) + "</b> 間を走行中<br>" +
            esc(seq.names[pos]) + " " + fmtMins(Math.round(tAt(pos))) + " 発 ・ つぎは <b>" + esc(seq.names[busNextIdx]) + "</b> " + fmtMins(Math.round(tAt(busNextIdx))) + " 到着予定<br>" +
            "あなたの乗車停留所 <b>" + esc(seq.names[bi]) + "</b> には <b>" + fmtMins(Math.round(boardT)) + "</b> 到着予定 ・ " + remainCountHtml(boardT);
        }
      }
    } else if(isBefore){
      /* At the ORIGIN stop before departure the monitor says
         「ただいま」 (we are here now), not 「つぎは」 (user request
         2026-12-06). */
      label = "ただいま"; big = seq.names[bi]; focusIdx = bi;
      subHtml = esc(d.time) + " 発車予定 ・ " + depCountHtml(tAt(bi));
    } else if(nextIdx > 0){
      var remain = tAtS(nextIdx) - nowM;
      /* When the next stop IS the terminus (user request 2026-12-06):
         「つぎは終点」 is shown on the UPPER row (the .rm-ns-head
         label above the frame), and only in that case. Inside the
         frame there is just the stop name, exactly as for every
         other stop — the word 終点 no longer replaces the name in
         the frame, and the sub-line keeps only the arrival time. */
      var nextIsTerm = nextIdx === last;
      label = nextIsTerm ? "つぎは終点" : (remain <= 1 ? "まもなく" : "つぎは");
      big = seq.names[nextIdx]; focusIdx = nextIdx;
      var after = nextIdx < last ? seq.names[nextIdx + 1] : null;
      subHtml = "到着予定 <b>" + fmtMins(Math.round(tAt(nextIdx))) + "</b> ・ " + remainCountHtml(tAt(nextIdx)) +
        (after ? "<br>そのつぎ：<b>" + esc(after) + "</b>" + (seq.offs[nextIdx + 1]==null ? "" : " " + fmtMins(Math.round(tAt(nextIdx + 1)))) : (nextIsTerm ? "" : "<br>この先は終点です"));
    } else {
      label = "終点"; big = seq.names[last]; focusIdx = last;
      subHtml = nowM >= tAt(last) ? "到着しました。ご乗車ありがとうございました。" : "まもなく到着します。";
    }
    var totalSpan = Math.max(1, last - bi);
    var pct;
    if(isPreBoard){
      if(busNotDeparted) pct = 0;
      else {
        var spanB = Math.max(1, bi);
        var curF = busNowIdx;
        if(busBetween){
          var segLen = Math.max(0.1, tAtS(busNextIdx) - tAtS(busNowIdx));
          curF = busNowIdx + Math.min(1, Math.max(0, (nowM - tAtS(busNowIdx)) / segLen));
        }
        pct = Math.max(0, Math.min(100, Math.round(curF / spanB * 100)));
      }
    } else {
      pct = isBefore ? 0 : (focusIdx === last ? 100 : Math.round((Math.max(0, focusIdx - bi - 1) + 0.5) / totalSpan * 100));
    }
    /* ===== Toei REALTIME in the monitor (user request
       2026-12-09) =====
       When this ride is a Toei run (any route the app carries)
       and the Toei GTFS-RT feed is fresh, the bus's REAL
       position — the last stop it passed — drives the monitor
       instead of the timetable estimate: the next stop on the
       「つぎは」 screen, the diagram's passed / next highlighting
       and the progress all follow the feed. The vehicle is
       matched to this ride by route + direction + scheduled
       origin departure, the same match the route diagrams use
       (see rmapRtPseudoBuses). A delay of a minute or more
       against the timetable is shown in red as +○分
       (toeiRtDelayMin). Other operators, a stale feed, or no
       matching vehicle keep the timetable behaviour computed
       above, untouched. */
    var rtBus = null, rtDelayHtml = "";
    /* A Tokyu trip whose route number a Toei route also uses
       is matched against the Tokyu approach information
       below, never against the Toei feed. */
    var rtDiM = tokyuDepIsTokyu(d) ? null : toeiRtDirForSeq(d.route, seq);
    if(rtDiM){
      toeiRtFetch();
      if(toeiRtFresh()){
        var rtOriginM = d.mins - boardOff;
        for(var rvi = 0; rvi < toeiRt.vehicles.length; rvi++){
          var rvM = toeiRt.vehicles[rvi];
          if(rvM.routeId !== rtDiM.rid || rvM.origin !== rtOriginM) continue;
          if(rtDiM.dir != null && rvM.dir !== rtDiM.dir) continue;
          var rNameM = toeiRtStopName(rvM);
          var rIdxM = rNameM ? rtNameIdx(seq.names, rNameM) : -1;
          if(rIdxM >= 0){ rtBus = { idx: rIdxM, delay: toeiRtDelayMin(rvM, seq.offs, rIdxM) }; break; }
        }
      }
    }
    if(!rtBus){
      /* Yokohama / Kawasaki / Seibu / Keio realtime (relay
         GPS): same monitor behaviour, matched to this ride's
         trip by relayMatchDep. */
      var relayM = relayMatchDep(d, seq, bi);
      if(relayM) rtBus = { idx: relayM.passedIdx, pos: relayM.pos, delay: relayM.delay, gps: true, opName: relayM.opName };
    }
    if(!rtBus && odakyuDepIsOdakyu(d)){
      /* Odakyu Bus, all routes (user request 2026-12-14, after
         the 百01 / 新17 / 新15 trial worked): the official
         approach information places this bus at the stop it
         last passed, like the Toei feed. */
      var oM = odakyuApproachMatchTrip(d.route, d.dest, seq, d.mins - boardOff);
      if(oM) rtBus = { idx: oM.passedIdx, delay: oM.delay, approach: true, opName: "小田急バス" };
    }
    if(!rtBus && kokusaiDepIsKokusai(d)){
      /* Kokusai Kogyo Bus, all routes except the Hanno depot
         (user request 2026-12-17): the official approach
         information places this bus at the stop it last
         passed, like Odakyu / Tokyu. */
      var kM = kokusaiApproachMatchTrip(d.route, d.dest, seq, d.mins - boardOff);
      if(kM) rtBus = { idx: kM.passedIdx, delay: kM.delay, approach: true, opName: "国際興業バス" };
    }
    if(!rtBus && brtDepIsBrt(d)){
      /* Tokyo BRT (user request 2026-12-19): the official Keisei
         Bus Navi approach information places this bus at the stop
         it last passed, like Odakyu / Tokyu / Kokusai. */
      var bM = brtApproachMatchTrip(d.dest, seq, d.mins - boardOff);
      if(bM) rtBus = { idx: bM.passedIdx, delay: bM.delay, approach: true, opName: "東京BRT" };
    }
    if(!rtBus && tokyuDepIsTokyu(d)){
      /* Tokyu Bus, all routes (user request 2026-12-15,
         widened from the あ29 trial the same day): the
         official approach information places this bus at the
         stop it last passed, like Odakyu. */
      var tM = tokyuApproachMatchTrip(d.route, d.dest, seq, d.mins - boardOff);
      if(tM) rtBus = { idx: tM.passedIdx, delay: tM.delay, approach: true, opName: "東急バス" };
    }
    if(!rtBus && sotetsuDepIsSotetsu(d)){
      /* Sotetsu Bus, all routes (user request 2026-12-21):
         the official approach information places this bus at
         the stop it last passed, like Odakyu / Tokyu. */
      var sM = sotetsuApproachMatchTrip(d.route, d.dest, seq, d.mins - boardOff);
      if(sM) rtBus = { idx: sM.passedIdx, delay: sM.delay, approach: true, opName: "相鉄バス" };
    }
    if(!rtBus && enodenDepIsEnoden(d)){
      /* Enoden Bus, all routes (user request 2026-12-22):
         the official approach information places this bus at
         the stop it last passed, like Sotetsu. */
      var eM = enodenApproachMatchTrip(d.route, d.dest, seq, d.mins - boardOff);
      if(eM) rtBus = { idx: eM.passedIdx, delay: eM.delay, approach: true, opName: "江ノ電バス" };
    }
    if(!rtBus && approachDepIsOp("keikyu", d)){
      /* Keikyu Bus, all routes (user request 2026-12-23):
         official NAVITIME approach information. */
      var kkM = approachMatchTrip("keikyu", d.route, d.dest, seq, d.mins - boardOff);
      if(kkM) rtBus = { idx: kkM.passedIdx, pos: kkM.pos, delay: kkM.delay, approach: true, opName: "京急バス" };
    }
    if(!rtBus && approachDepIsOp("kanachu", d)){
      /* Kanachu, all routes (user request 2026-12-23):
         official bus-location approach information. */
      var knM = approachMatchTrip("kanachu", d.route, d.dest, seq, d.mins - boardOff);
      if(knM) rtBus = { idx: knM.passedIdx, pos: knM.pos, delay: knM.delay, approach: true, opName: "神奈川中央交通" };
    }
    var rtPhraseHtml = "";
    if(rtBus){
      rtPhraseHtml = (rtBus.gps && rtBus.pos != null && rtBus.idx + 1 <= last && rtBus.pos - rtBus.idx > 0.15)
        ? "<b>" + esc(seq.names[rtBus.idx]) + "</b> 〜 <b>" + esc(seq.names[rtBus.idx + 1]) + "</b> の間"
        : "<b>" + esc(seq.names[rtBus.idx]) + "</b> を" +
          (rtBus.idx === 0 ? "発車" : "通過") + "したところ";
    }
    if(rtBus){
      if(rtBus.delay >= 1) rtDelayHtml = '<span class="rm-delay">+' + rtBus.delay + '分</span>';
      var rtNext = rtBus.idx + 1;
      if(isPreBoard && rtBus.idx < bi){
        /* Still on its way to the rider: the diagram's position
           marks and the sub-line follow the feed. */
        busNotDeparted = false; busAtStop = false; busBetween = true;
        busNowIdx = rtBus.idx; busNextIdx = Math.min(last, rtNext);
        label = "つぎは"; big = seq.names[busNextIdx]; focusIdx = rtBus.idx;
        subHtml = rtPhraseHtml + "（リアルタイム）" + (rtDelayHtml ? " ・ " + rtDelayHtml : "") + "<br>" +
          "あなたの乗車停留所 <b>" + esc(seq.names[bi]) + "</b> には <b>" + fmtMins(Math.round(tAt(bi))) + "</b> 到着予定 ・ " + remainCountHtml(tAt(bi));
        pct = Math.max(0, Math.min(100, Math.round((rtBus.idx + 0.5) / Math.max(1, bi) * 100)));
      } else if(isPreBoard){
        /* The feed says the bus has already passed the rider's
           boarding stop, ahead of its timetable. */
        label = "つぎは"; big = seq.names[Math.min(last, rtNext)]; focusIdx = Math.min(last, rtNext);
        subHtml = "リアルタイムでは、あなたの乗車停留所 <b>" + esc(seq.names[bi]) + "</b> を" + (bi === 0 ? "発車" : "通過") + "したところです" + (rtDelayHtml ? " ・ " + rtDelayHtml : "");
      } else if(rtBus.idx >= bi && (!isBefore || rtBus.idx > bi)){
        /* Riding (or the feed says the bus has left the origin
           although the timetable has not): the next stop is the
           one after the last stop the feed says it passed. */
        isBefore = false;
        if(rtNext > last){
          label = "終点"; big = seq.names[last]; focusIdx = last;
          subHtml = "到着しました。ご乗車ありがとうございました。";
          pct = 100;
        } else {
          var rtTerm = rtNext === last;
          label = rtTerm ? "つぎは終点" : "つぎは";
          big = seq.names[rtNext]; focusIdx = rtNext;
          subHtml = "到着予定 <b>" + fmtMins(Math.round(tAt(rtNext))) + "</b>" + (rtDelayHtml ? " ・ " + rtDelayHtml : "") + " ・ " + remainCountHtml(tAt(rtNext)) +
            (rtBus.approach
              ? "<br>接近情報による位置（停留所単位）・最後に" + (rtBus.idx === 0 ? "発車" : "通過") + "：<b>" + esc(seq.names[rtBus.idx]) + "</b>"
              : (rtBus.gps
                ? "<br>" + esc(rtBus.opName || "") + " リアルタイム位置：" + rtPhraseHtml
                : "<br>都営バス リアルタイム位置・最後に" + (rtBus.idx === 0 ? "発車" : "通過") + "：<b>" + esc(seq.names[rtBus.idx]) + "</b>")) +
            (rtNext < last ? "<br>そのつぎ：<b>" + esc(seq.names[rtNext + 1]) + "</b>" + (seq.offs[rtNext + 1] == null ? "" : " " + fmtMins(Math.round(tAt(rtNext + 1)))) : "");
          pct = rtTerm ? 100 : Math.round((Math.max(0, rtNext - bi - 1) + 0.5) / totalSpan * 100);
        }
      }
    }
    /* ===== Voice recognition override (user request 2026-12-09) =====
       A stop name heard in the on-board announcements (see the voice
       module at startRide) moves the next-stop pointer to that stop,
       ahead of the timetable estimate. While the rider is still
       waiting for the bus (pre-board / at the origin) the timetable
       display is left alone. The match is dropped once it is stale —
       the timetable pointer has passed the heard stop AND the
       hearing is older than VOICE_HOLD_MS. A fresh hearing is never
       dropped on the spot: on a late-running bus the timetable
       pointer is ahead of the real bus, and discarding the heard
       stop the moment it was heard made the feature do nothing at
       all (bug fix 2026-12-09). */
    if(rideState.voiceIdx != null && (nextIdx < 0 || rideState.voiceIdx < nextIdx) && Date.now() - (rideState.voiceAt || 0) > VOICE_HOLD_MS){
      rideState.voiceIdx = null;
      rideState.voiceName = "";
      rideState.voiceDelay = 0;
    }
    /* Delay estimated from the last hearing (user request
       2026-12-09): while the voice pointer drives the display, a
       delay of a minute or more is shown in red as +○分, the same
       convention as the Toei realtime delay — in the next-stop
       screen's sub-line and beside the name in the diagram's
       bottom bar (footHtml below). */
    var vDelayHtml = "";
    if(rideState.voiceIdx != null && !isPreBoard && !isBefore && (rideState.voiceDelay || 0) >= 1)
      vDelayHtml = '<span class="rm-delay">+' + rideState.voiceDelay + '分</span>';
    if(rideState.voiceIdx != null && !isPreBoard && !isBefore){
      var vIdx = rideState.voiceIdx;
      if(vIdx >= last){
        label = "終点"; big = seq.names[last]; focusIdx = last;
        subHtml = "到着しました。ご乗車ありがとうございました。";
        pct = 100;
      } else {
        label = "つぎは";
        big = seq.names[vIdx]; focusIdx = vIdx;
        subHtml = "到着予定 <b>" + fmtMins(Math.round(tAt(vIdx))) + "</b>" + (vDelayHtml ? " ・ " + vDelayHtml : "") + " ・ " + remainCountHtml(tAt(vIdx)) +
          "<br>車内放送の音声認識で <b>" + esc(seq.names[vIdx]) + "</b> を聞き取りました" +
          (seq.offs[vIdx + 1] == null ? "" : "<br>そのつぎ：<b>" + esc(seq.names[vIdx + 1]) + "</b> " + fmtMins(Math.round(tAt(vIdx + 1))));
        pct = Math.round((Math.max(0, vIdx - bi - 1) + 0.5) / totalSpan * 100);
      }
    }
    /* ===== GPS position override (user request 2026-12-10) =====
       While a fresh GPS fix places the device on this ride's
       route (see the GPS module at gpsStart), the next stop it
       implies drives the display ahead of the timetable, the
       Toei realtime feed and the voice pointer: the device is
       physically on the bus and its fix updates continuously,
       where a hearing is a single moment. The same guards as
       the voice override apply (never while the rider is still
       waiting for the bus), and a stale or off-route fix simply
       does not engage (gpsFresh), leaving every other source
       untouched. The manual step-back below still applies on
       top, through autoNext. */
    /* Delay estimated from the GPS position (user request
       2026-12-10: 「ちがう位置情報で入力されても遅延出して
       欲しい」): the voice and Toei-realtime pointers already
       carry a delay, but the GPS pointer — position fed in a
       different way — showed none. The scheduled time at the
       fix's fractional position (interpolated between the two
       neighbouring stops' sub-minute pass times) against NOW
       gives the delay in whole minutes, the same convention
       as voiceDelayFor; a minute or more is shown in red as
       +○分 in the GPS override's sub-line below, the diagram's
       bottom bar (footHtml) and the GPS bar's status text
       (gpsStatusText reads rideState.gpsDelay). Computed here
       on every render because the fix — and so the delay —
       moves continuously, unlike a one-off hearing. */
    var gpsDelay = 0, gpsDelayHtml = "";
    if(gpsFresh() && rideState.gpsFrac != null && !isPreBoard && !isBefore){
      var gFrac = Math.max(0, Math.min(last, rideState.gpsFrac));
      var gLo = Math.floor(gFrac), gHi = Math.min(last, gLo + 1);
      var gSched = tAtS(gLo) + (tAtS(gHi) - tAtS(gLo)) * (gFrac - gLo);
      gpsDelay = Math.round(nowM - gSched);
      if(gpsDelay >= 1) gpsDelayHtml = '<span class="rm-delay">+' + gpsDelay + '分</span>';
    }
    rideState.gpsDelay = gpsDelay;
    if(gpsFresh() && !isPreBoard && !isBefore){
      var gIdx = rideState.gpsIdx;
      if(gIdx >= last){
        label = "終点"; big = seq.names[last]; focusIdx = last;
        subHtml = "到着しました。ご乗車ありがとうございました。";
        pct = 100;
      } else {
        label = "つぎは";
        big = seq.names[gIdx]; focusIdx = gIdx;
        subHtml = "到着予定 <b>" + fmtMins(Math.round(tAt(gIdx))) + "</b>" + (gpsDelayHtml ? " ・ " + gpsDelayHtml : "") + " ・ " + remainCountHtml(tAt(gIdx)) +
          "<br>GPSで判定中" +
          (seq.offs[gIdx + 1] == null ? "" : "<br>そのつぎ：<b>" + seq.names[gIdx + 1] + "</b> " + fmtMins(Math.round(tAt(gIdx + 1))));
        pct = Math.round((Math.max(0, gIdx - bi - 1) + 0.5) / totalSpan * 100);
      }
    }
    /* ===== Manual step-back (user requests 2026-12-09) =====
       At the terminus the rider could not get the display back
       to the previous stop, and the same was true once the voice
       pointer had advanced: every automatic pointer (timetable,
       Toei realtime, voice) only moves forward. The 「前の停留所」
       button (see stepBackStop) records an offset (manBack) and
       the display's next stop becomes the automatic one minus
       that offset — including from the arrived-at-terminus state,
       whose automatic "next" is one past the last stop, so one
       step back lands on つぎは終点 and another on the stop
       before it. The offset is clamped so the next stop never
       goes back past the first stop after boarding, and a fresh
       voice hearing clears it (the announcement is ground truth).
       The map position below follows manNext the same way. */
    var autoNext = -2; /* -2: not riding yet (pre-board / before departure) */
    if(!isPreBoard && !isBefore){
      if(gpsFresh()) autoNext = rideState.gpsIdx;
      else if(rideState.voiceIdx != null) autoNext = rideState.voiceIdx;
      else if(rtBus && rtBus.idx >= bi) autoNext = rtBus.idx + 1;
      else if(nextIdx > 0) autoNext = nextIdx;
      else autoNext = last + 1; /* timetable says the bus has arrived */
    }
    var manNext = -1;
    if((rideState.manBack || 0) > 0 && autoNext >= 0){
      var mN = autoNext - rideState.manBack;
      if(mN < bi + 1) mN = bi + 1;
      if(mN <= last && mN < autoNext) manNext = mN;
    }
    if(manNext >= 0){
      label = manNext === last ? "つぎは終点" : "つぎは";
      big = seq.names[manNext]; focusIdx = manNext;
      subHtml = "到着予定 <b>" + fmtMins(Math.round(tAt(manNext))) + "</b> ・ " + remainCountHtml(tAt(manNext)) +
        "<br>手動で戻し中" +
        (manNext < last && seq.offs[manNext + 1] != null ? "<br>そのつぎ：<b>" + esc(seq.names[manNext + 1]) + "</b> " + fmtMins(Math.round(tAt(manNext + 1))) : "");
      pct = manNext === last ? 100 : Math.round((Math.max(0, manNext - bi - 1) + 0.5) / totalSpan * 100);
    }
    /* FAV-ALARM-START */
    var alightHtml = alightAlarmHtml(seq, bi, last, manNext >= 0 ? manNext : autoNext, isPreBoard, isBefore);
    /* FAV-ALARM-END */
    /* ===== Bus position for the map below the monitor content
       (user requests 2026-12-09) =====
       One fractional stop index (mapFrac: 12.4 = 40% of the way
       from stop 12 to stop 13) plus a source tag, mirroring
       exactly what the monitor itself decided above: the Toei
       realtime feed when it drove the display, else the voice
       pointer (a stop heard in the on-board announcements), else
       the timetable estimate. rmMapSync() draws it on the map at
       the end of the scrollable monitor area (scroll down to
       reveal it), so when voice recognition advances
       「つぎは」, the bus on the map advances with it — and a
       「発車します」 (which bumps voiceIdx) moves it too. */
    var mapFrac = last, mapSrc = "tt", mapPosText = "";
    function segFrac(a, b){
      if(b <= a) return 0;
      var ta = tAtS(a), tb = tAtS(b);
      if(tb - ta < 0.05) return 0.5;
      var f = (nowM - ta) / (tb - ta);
      return f < 0 ? 0 : (f > 0.97 ? 0.97 : f);
    }
    var rtApplied = !!rtBus && (isPreBoard || (rtBus.idx >= bi && (!isBefore || rtBus.idx > bi)));
    if(manNext >= 0){
      mapSrc = "manual";
      if(manNext >= last){ mapFrac = last; mapPosText = seq.names[last] + "（終点）へ向かっています（手動で前の停留所に戻し中）"; }
      else {
        mapFrac = manNext <= 0 ? 0 : (manNext - 1) + segFrac(manNext - 1, manNext);
        mapPosText = "手動で前の停留所に戻し中：つぎは " + seq.names[manNext];
      }
    } else if(gpsFresh() && !isPreBoard && !isBefore){
      /* GPS first after manual: the map mirrors the display's
         own precedence (GPS > voice > realtime > timetable —
         see the GPS override above). */
      mapSrc = "gps";
      var mg = rideState.gpsFrac;
      if(mg >= last){ mapFrac = last; mapPosText = seq.names[last] + "（終点）に到着したところ（GPS）"; }
      else {
        mapFrac = mg;
        var mgF = Math.floor(mg);
        mapPosText = seq.names[mgF] + " ～ " + seq.names[Math.min(last, mgF + 1)] + " の間を走行中（GPS）";
      }
    } else if(rtApplied){
      mapSrc = "rt";
      if(rtBus.idx >= last){ mapFrac = last; mapPosText = seq.names[last] + "（終点）に到着したところ（リアルタイム）"; }
      else if(rtBus.gps && rtBus.pos != null){
        mapFrac = Math.min(last, rtBus.pos);
        mapPosText = (rtBus.pos - rtBus.idx > 0.15 && rtBus.idx + 1 <= last)
          ? seq.names[rtBus.idx] + " ～ " + seq.names[rtBus.idx + 1] + " の間を走行中（リアルタイム）"
          : seq.names[rtBus.idx] + " を" + (rtBus.idx === 0 ? "発車" : "通過") + "したところ（リアルタイム）";
      }
      else {
        mapFrac = rtBus.idx + segFrac(rtBus.idx, rtBus.idx + 1);
        mapPosText = seq.names[rtBus.idx] + " を" + (rtBus.idx === 0 ? "発車" : "通過") + "したところ" +
          (rtBus.approach ? "（接近情報）" : "（リアルタイム）");
      }
    } else if(rideState.voiceIdx != null && !isPreBoard && !isBefore){
      mapSrc = "voice";
      var mv = rideState.voiceIdx;
      if(mv >= last){ mapFrac = last; mapPosText = seq.names[last] + "（終点）に到着したところ（音声認識）"; }
      else {
        mapFrac = mv <= 0 ? 0 : (mv - 1) + segFrac(mv - 1, mv);
        mapPosText = "音声認識：つぎは " + seq.names[mv];
      }
    } else if(rtOnlyDepKey(d) && !rtFallbackActive(rtOnlyDepKey(d))){
      /* Realtime-only ride (Toei / Yokohama City / Kawasaki
         City / Seibu / Keio, Odakyu Bus all routes — user
         request 2026-12-14): with no realtime position the
         map shows no bus at all, never a timetable estimate
         — unless the operator's realtime source is
         effectively down (rtFallbackActive, same day), in
         which case the estimate branches below draw the pin
         and the label says so. Voice / GPS / manual
         positions above still apply — those are the rider's
         own ground truth, not an estimate. The next-stop
         screen keeps its timetable guidance; only the
         position pin is suppressed. */
      mapSrc = "none";
      mapFrac = focusIdx;
      mapPosText = rtOnlyOpName(rtOnlyDepKey(d)) +
        "リアルタイム取得不可（位置は非表示）";
    } else if(isPreBoard){
      if(busNotDeparted){ mapFrac = 0; mapPosText = seq.names[0] + " で発車待ち（推定）"; }
      else if(busBetween){ mapFrac = busNowIdx + segFrac(busNowIdx, busNextIdx); mapPosText = seq.names[busNowIdx] + " ～ " + seq.names[busNextIdx] + " の間を走行中（推定）"; }
      else { mapFrac = busNowIdx; mapPosText = seq.names[busNowIdx] + " に停車中（推定）"; }
    } else if(isBefore){
      mapFrac = bi; mapPosText = seq.names[bi] + " で発車待ち（推定）";
    } else if(nextIdx > 0){
      mapFrac = (nextIdx - 1) + segFrac(nextIdx - 1, nextIdx);
      mapPosText = seq.names[nextIdx - 1] + " ～ " + seq.names[nextIdx] + " の間を走行中（推定）";
    } else {
      mapFrac = last; mapPosText = seq.names[last] + "（終点）に到着したところ（推定）";
    }
    if(mapSrc === "tt" && rtOnlyDepKey(d) && rtFallbackActive(rtOnlyDepKey(d)))
      mapPosText = mapPosText.replace("（推定）",
        "（時刻表推定・リアルタイム取得不可）");
    var mapPosInfo = { frac: mapFrac, src: mapSrc, text: mapPosText, focus: focusIdx };
    /* Current-position mark (user request 2026-12-06, from the user's
       photo): a yellow V inside a black-ringed white circle, shown on
       the stop the bus is at / heading to in the route diagram. */
    var HERE_BADGE = '<span class="rm-here" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="9.5" fill="#fff" stroke="#16181d" stroke-width="2.2"/><path d="M6.6 7.2 L12 16.8 L17.4 7.2" fill="none" stroke="#f6c90e" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
    function stopLi(j){
      var cls = "rm-stop", tag = "";
      var isHere;
      if(isPreBoard) isHere = busNotDeparted ? (j === 0) : (busBetween ? (j === busNextIdx) : (j === busNowIdx));
      else isHere = (j === focusIdx);
      var isBoardJ = (j === bi && !d._termArr);
      if(isBoardJ){ cls += " is-board"; tag = '<span class="rm-tag">乗車</span>'; }
      if(isPreBoard){
        if(busNotDeparted){
          if(j === 0){ cls += " is-now"; tag = '<span class="rm-tag">ただいま</span>'; }
          if(j === last && j !== 0){ cls += " is-term"; tag = '<span class="rm-tag">終点</span>'; }
        } else if(busBetween){
          if(j <= busNowIdx) cls += " is-passed";
          if(j === busNextIdx){ cls += " is-now"; if(!isBoardJ) tag = '<span class="rm-tag">つぎ</span>'; }
          if(j === last && j !== busNextIdx){ cls += " is-term"; if(!isBoardJ) tag = '<span class="rm-tag">終点</span>'; }
        } else {
          if(j < busNowIdx) cls += " is-passed";
          if(j === busNowIdx){ cls += " is-now"; if(!isBoardJ) tag = '<span class="rm-tag">ただいま</span>'; }
          if(j === last && j !== busNowIdx){ cls += " is-term"; if(!isBoardJ && j !== busNowIdx) tag = '<span class="rm-tag">終点</span>'; }
        }
      } else {
        if(j < focusIdx && !(isBefore && j === bi)) cls += " is-passed";
        if(j === focusIdx && !isBefore){
          if(j === last){ cls += " is-term"; tag = '<span class="rm-tag">終点</span>'; }
          else { cls += " is-next"; tag = '<span class="rm-tag">つぎ</span>'; }
        } else if(j === last){ cls += " is-term"; tag = '<span class="rm-tag">終点</span>'; }
      }
      /* Diagram row in the style of the user's second photo
         (2026-12-09): the stop's kanji name large, its English
         name under it, the scheduled time at the right of the
         English line. The thick line, oval marker and rules are
         pure CSS (.rm-diagram rules). The HERE badge is no longer
         drawn on the row — the yellow-ringed next stop and the
         bottom NEXT bar carry that role, as in the photo.
         The hiragana reading sits above the kanji name (user
         request 2026-12-10), from the same STOP_YOMI dictionary
         the next-stop screen uses (stopYomi), with the 豊玉中
         reading via plainYomiHtml; a stop with no
         collected reading simply shows no reading line. */
      /* FAV-ALARM-START */
      if(rideState.alightIdx === j){ cls += " is-alight"; tag = '<span class="rm-tag rm-tag-alight">降車</span>' + tag; }
      /* FAV-ALARM-END */
      var enJ = stopEnName(seq.names[j]);
      var yomiJ = stopYomi(seq.names[j]);
      var timeJ = seq.offs[j]==null ? '' : fmtMins(Math.round(tAt(j)));
      return '<li class="' + cls + '"' + (isHere ? ' data-here="1"' : '') + '><span class="rm-dot" aria-hidden="true"></span>' +
        '<span class="rm-sname">' + (yomiJ ? '<span class="rm-sname-yomi">' + plainYomiHtml(seq.names[j], yomiJ) + '</span>' : '') + '<span class="rm-sname-ja">' + esc(seq.names[j]) + '</span>' + stopNoteHtml(seq.names[j], opInfoForDep(d).key) +
        '<span class="rm-sname-sub"><span class="rm-sname-en">' + esc(enJ) + '</span>' + (timeJ ? '<span class="rm-stime mono">' + timeJ + '</span>' : '') + '</span></span>' +
        tag + '</li>';
    }
    var stopsHtml = "";
    for(var j = 0; j <= last; j++) stopsHtml += stopLi(j);
    var opName = "", opKey = "default";
    try{ var oi = opInfoForDep(d); opName = opDispNameForDep(d) || ""; opKey = oi.key || "default"; }catch(e){}
    var headHtml =
      '<div class="rm-head"><span class="rm-head-route">' + esc(routeDisp(d.route)) + '</span>' +
      '<span class="rm-head-dest">' + esc(dispDest(d)) + ' ゆき<small>' + esc(opName) + ' ・ ' + esc(d.time) + '発</small></span>' +
      '<button type="button" class="rm-end" data-ride-end="1" aria-label="乗車モニターを終了">終了 ✕</button></div>';
    var signHtml = "";
    var sideHtml = "";
    /* Alternating monitor views (user request 2026-12-06, modelled on
       the two reference photos): view 0 = 「つぎは | NEXT STOP」with the
       next stop's name large inside a red frame between double rules;
       view 1 = route diagram with a red line and circle stop markers
       down the left and a 「次は：〇〇 / NEXT: 〇〇」bar at the bottom.
       The two views swap every 13 seconds (user request 2026-12-06).
       Stop names carry hiragana furigana above them (STOP_YOMI /
       yomiHtml, user request 2026-12-06). The switch button at the
       bottom-right (user request 2026-12-06) flips the view manually;
       the override lasts 13 seconds, then automatic switching
       resumes on its own. */
    var viewIdx = Math.floor((Date.now() - (rideState.startedAt || Date.now())) / 13000) % 2;
    if(rideState.viewOverride != null){
      if(Date.now() - (rideState.viewOverrideAt || 0) < 13000) viewIdx = rideState.viewOverride;
      else rideState.viewOverride = null;
    }
    var bigLong = String(big).split(" ～ ").some(function(p){ return p.length >= 10; });
    var mainHtml, footHtml = "";
    if(viewIdx === 0){
      /* Next-stop screen modelled on the user's photo of a real
         Odakyu bus display (user request 2026-12-09): dark grey
         ground, a 「次は | NEXT STOP」 header, and a black box in a
         red frame holding the stop name in large white type, a
         gold rule, the hiragana reading, another gold rule and
         the English name. The frame colour follows the operator
         accent like the rest of the monitor; the screen keeps the
         monitor's current size. English is shown on this screen
         (and the diagram screen) per the same request, which
         supersedes the earlier no-English note for the monitor. */
      var bigYomi = stopYomi(big);
      var bigEn = stopEnName(big);
      var nsEn = { "つぎは": "NEXT STOP", "まもなく": "ARRIVING SOON", "つぎは終点": "NEXT STOP", "ただいま": "THIS STOP", "終点": "FINAL STOP" }[label] || "NEXT STOP";
      var brokenBig = brokenNameHtml(big);
      var frameHtml = '<div class="rm-next-name' + (bigLong ? ' long' : '') + '">' + (brokenBig != null ? brokenBig : esc(big)) + '</div>';
      if(bigYomi) frameHtml += '<div class="rm-goldrule" aria-hidden="true"></div><div class="rm-next-yomi">' + esc(bigYomi) + '</div>';
      if(bigEn) frameHtml += '<div class="rm-goldrule" aria-hidden="true"></div><div class="rm-next-en">' + esc(bigEn) + '</div>';
      mainHtml =
        '<div class="rm-main rm-view0">' + signHtml +
        '<div class="rm-ns-head"><span class="rm-ns-ja">' + esc(label) + '</span><span class="rm-ns-sep" aria-hidden="true">|</span><span class="rm-ns-en">' + nsEn + '</span></div>' +
        '<div class="rm-next-frame">' + frameHtml + '</div>' +
        '<div class="rm-next-sub">' + subHtml + '</div>' +
        '<div class="rm-progress"><span>' + esc(progLeft) + '</span><span class="rm-progress-bar"><i style="width:' + pct + '%"></i></span><span>' + esc(progRight) + '</span></div>' +
        '</div>';
    } else {
      var diaHtml = "";
      /* Diagram always starts at the origin (user request 2026-12-19:
         「モニターは乗った停留所からじゃなくて、前の停留所も表示」) —
         stops before the boarding stop stay listed (dimmed as passed);
         auto-scroll below still lands on the current position. */
      for(var k2 = 0; k2 <= last; k2++) diaHtml += stopLi(k2);
      mainHtml =
        '<div class="rm-main">' + signHtml +
        '<div class="rm-stops-head">' + esc(routeDisp(d.route)) + ' ・ ' + esc(dispDest(d)) + ' ゆき ・ 停車停留所</div>' +
        '<ul class="rm-stops rm-diagram">' + diaHtml + '</ul>' +
        '</div>';
      /* Bottom bar in the style of the photo's lower section: a
         yellow rule on top, 「次は：」+ the next stop's name large,
         and 「NEXT:」+ its English name under it. */
      var bigEn2 = stopEnName(big);
      var enLabel2 = (isBefore && label === "ただいま") ? "NOW:" : "NEXT:";
      footHtml = '<div class="rm-nextbar"><div class="rm-nextbar-main"><span class="rm-nextbar-label">' + (isBefore ? esc(label) : '次は') + '：</span><span class="rm-nextbar-name' + (bigLong ? ' long' : '') + '">' + esc(big) + '</span>' + (gpsDelayHtml || rtDelayHtml || vDelayHtml) + '</div>' +
        (bigEn2 ? '<div class="rm-nextbar-enrow"><span class="rm-nextbar-enlabel">' + enLabel2 + '</span><span class="rm-nextbar-en">' + esc(bigEn2) + '</span></div>' : '') + '</div>';
    }
    /* ===== Departure screen (user request 2026-12-09) =====
       For a few seconds after the voice recognition hears the
       「発車します」 announcement (rideState.departUntil), the
       monitor's main area is the white departure screen from the
       user's photo — black bus pictogram, orange strokes at its
       rear, 「発車します。ご注意ください。」 beneath — whichever of
       the two alternating views would otherwise be up. The regular
       1-second re-render returns to the normal views on its own
       once departUntil passes. */
    if(rideState.departUntil && Date.now() < rideState.departUntil){
      mainHtml =
        '<div class="rm-main rm-depart">' + signHtml +
        '<svg class="rm-depart-bus" viewBox="0 0 640 300" role="img" aria-label="発車します。ご注意ください。">' +
        '<rect x="36" y="271" width="568" height="10" fill="#111"/>' +
        '<path d="M118 246 L118 100 Q118 76 136 65 L174 38 Q182 32 194 32 L468 32 Q484 32 484 48 L484 246 L450 246 A37 37 0 0 0 376 246 L215 246 A37 37 0 0 0 141 246 Z" fill="#111"/>' +
        '<polygon points="128,150 150,84 168,58 192,58 192,150" fill="#fff"/>' +
        '<rect x="214" y="56" width="72" height="92" fill="#fff"/>' +
        '<rect x="304" y="56" width="72" height="92" fill="#fff"/>' +
        '<rect x="394" y="56" width="72" height="92" fill="#fff"/>' +
        '<circle cx="178" cy="246" r="29" fill="#111"/>' +
        '<circle cx="413" cy="246" r="29" fill="#111"/>' +
        '<path d="M528 78 L552 102 L552 240" fill="none" stroke="#f2603c" stroke-width="12"/>' +
        '<path d="M574 116 L592 134 L592 240" fill="none" stroke="#f2603c" stroke-width="12"/>' +
        '</svg>' +
        '<div class="rm-depart-text">発車します。ご注意ください。</div></div>';
      footHtml = "";
    }
    mon.className = "ride-monitor on op-" + opKey + (opKey === "brt" && /^rBRT[1-4]$/.test(d.cls || "") ? " brt-r" + d.cls.slice(4) : "") + (d.route === "鷺31" ? " sg31-rainbow" : "") + hachiClsSuffix(d.cls);
    var voiceBarHtml = ""; /* voice recognition abolished in the public edition */
    /* GPS bar (user request 2026-12-10): the same slim one-line
       bar as the voice bar, directly under it — a toggle for the
       continuous device-position tracking and its live status.
       Acquisition itself is bounded by the ride (see gpsStart /
       gpsStop): it runs only while this monitor is open. */
    var gpsSpeedHtml = (rideState.gpsOn && rideState.gpsSpeedKmh != null &&
        rideState.gpsSpeedAt && Date.now() - rideState.gpsSpeedAt <= 15000)
      ? '<span class="rm-gps-speed" aria-label="GPS速度">約' + Math.round(rideState.gpsSpeedKmh) + ' km/h</span>' : "";
    var gpsBarHtml = '<div class="rm-voice rm-gps' + (rideState.gpsOn ? ' on' : '') + '">' +
      '<button type="button" class="rm-voice-btn" data-gps-btn="1" aria-pressed="' + (rideState.gpsOn ? 'true' : 'false') + '">' + (rideState.gpsOn ? '現在地（GPS）ON' : '現在地（GPS）で進める') + '</button>' +
      '<span class="rm-voice-msg">' + esc(gpsStatusText()) + '</span>' + gpsSpeedHtml + '</div>';
    /* Step-back controls (user requests 2026-12-09): shown only
       while riding — before boarding / departure there is no
       next-stop pointer to step back. 「進む」 appears only while
       a step-back is in effect, as its undo. */
    var stepHtml = "";
    if(!isPreBoard && !isBefore){
      stepHtml = '<div class="rm-stepctl' + (viewIdx === 1 ? ' above-bar' : '') + '"><button type="button" class="rm-stepback" data-step-back="1" aria-label="つぎはの表示を1つ前の停留所に戻します">◀ 前の停留所</button>' +
        ((rideState.manBack || 0) > 0 ? '<button type="button" class="rm-stepfwd" data-step-fwd="1" aria-label="手動で戻した表示を1つ進めます">進む ▶</button>' : "") + '</div>';
    }
    mon.innerHTML = '<div class="rm-screen">' + headHtml + voiceBarHtml + gpsBarHtml /* FAV-ALARM-START */ + alightHtml /* FAV-ALARM-END */ + mainHtml + footHtml + '</div>' + sideHtml + stepHtml +
      '<button type="button" class="rm-switch" data-view-switch="1" aria-label="表示を手動で切り替えます。13秒後に自動切替に戻ります">⇄ 切替</button>';
    /* The bus-position map lives at the end of the scrollable
       .rm-main (scroll down to reveal it, not pinned under the
       screen); its node survives this innerHTML rebuild
       (rmMapSync re-appends it there) and its map follows
       mapPosInfo — timetable estimate, Toei realtime, or the
       voice-recognition pointer. */
    rmMapSync(mon, mapPosInfo);
    gradSlice(mon, ".rm-stop", ".rm-dot");
    /* One-line fit (user report 2026-12-09): the next-stop frame's
       name / reading / English lines and the departure caption are
       nowrap by CSS — shrink each one's font until it fits its box
       on a single line, like a real display scaling a long name,
       instead of ever wrapping mid-word. */
    var fitEls = mon.querySelectorAll(".rm-next-name, .rm-next-yomi, .rm-next-en, .rm-depart-text, .rm-diagram .rm-sname-ja, .rm-nextbar-name");
    for(var fi2 = 0; fi2 < fitEls.length; fi2++){
      var fEl = fitEls[fi2];
      var fSize = parseFloat(window.getComputedStyle(fEl).fontSize) || 16;
      var fFloor = fEl.classList.contains("rm-sname-ja") ? 9 : 11;
      var fGuard = 0;
      while(fEl.scrollWidth > fEl.clientWidth + 1 && fSize > fFloor && fGuard < 80){
        fSize -= 1; fEl.style.fontSize = fSize + "px"; fGuard++;
      }
    }
    var newMain = mon.querySelector(".rm-main");
    /* Route diagram (view 1): when the view switches in, auto-scroll
       so the current position (the data-here stop) is already on
       screen without the rider scrolling (user request 2026-12-06).
       Manual scrolling still wins: if the rider scrolls away from
       the auto-scrolled position, that position is kept (diagramHold)
       until the view switches again. */
    var viewChanged = rideState.lastView !== viewIdx;
    rideState.lastView = viewIdx;
    if(newMain){
      if(viewIdx === 1){
        if(viewChanged){ rideState.diagramHold = false; rideState.autoY = null; cancelRmScrollAnim(); }
        var hereEl = newMain.querySelector('[data-here="1"]');
        if(!viewChanged && rideState.autoY != null && Math.abs(prevScroll - rideState.autoY) > 6 && !rmScrollAnim) rideState.diagramHold = true;
        if(!rideState.diagramHold && hereEl){
          newMain.scrollTop = prevScroll;
          var deltaY = hereEl.getBoundingClientRect().top - newMain.getBoundingClientRect().top;
          var targetY = Math.max(0, newMain.scrollTop + deltaY - Math.round(newMain.clientHeight * 0.35));
          /* Slide animation (user request 2026-12-06): when the bus
             passes a stop and the current position advances, the
             diagram SLIDES to the new position instead of jumping.
             Entering the view still positions instantly. */
          var hereIdx = isPreBoard ? (busNotDeparted ? 0 : (busBetween ? busNextIdx : busNowIdx)) : focusIdx;
          var hereChanged = rideState.lastHereIdx != null && rideState.lastHereIdx !== hereIdx;
          rideState.lastHereIdx = hereIdx;
          var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          if(!viewChanged && hereChanged && !reduceMotion && Math.abs(targetY - prevScroll) > 2){
            startRmScrollAnim(targetY);
          } else if(!rmScrollAnim){
            newMain.scrollTop = targetY;
            rideState.autoY = newMain.scrollTop;
          }
        } else if(prevScroll){
          newMain.scrollTop = prevScroll;
        }
      } else {
        cancelRmScrollAnim();
        /* Automatic view switch (user report 2026-12-09): the
           rider may have scrolled down to the map at the end of
           the previous view, and the preserved scroll position
           carried into this view, burying the 「つぎは」 frame
           below the fold and forcing a scroll back up. When the
           view changed on its own (no manual override in effect —
           a manual 切替 press sets viewOverride, and its render
           keeps the rider's scroll), start the new view at the
           top so the next stop is visible without scrolling. */
        if(viewChanged && rideState.viewOverride == null) newMain.scrollTop = 0;
        else if(prevScroll) newMain.scrollTop = prevScroll;
      }
    }
  }
  /* ===== Bus-position map (user requests 2026-12-09) =====
     The map panel at the end of the ride monitor's scrollable
     area — scroll down to reveal it; it is not pinned to the
     bottom of the screen. Its position input is
     the mapPosInfo renderRideMonitor computes every second from
     its own display judgement, so the bus on the map is driven
     by the SAME source as the monitor at every moment:
       - "gps":   the device's own GPS fix, projected onto the
                  ride's stop segments (rideState.gpsFrac),
       - "rt":    the Toei realtime feed (last passed stop),
       - "voice": the voice-recognition pointer — a stop name
                  heard in the on-board announcements sets
                  rideState.voiceIdx and the map bus moves to the
                  segment ending at that stop,
       - "tt":    the timetable estimate.
     The dock DOM node is created once per ride and re-appended
     at the end of the fresh .rm-main after each per-second
     innerHTML rebuild of the monitor; the
     map control inside is re-mounted only when the ride, the
     bus's stop segment or the position source changes, or every
     20 seconds — the map route diagram's refresh pattern. Where
     the map control cannot run, the dock falls back to the
     position sentence as text. Nothing is stored. */
  var RM_BUS_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4S4 2.5 4 6v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM18 11H6V6h12v5z"/></svg>';
  var rmMap = { dock: null, el: null, handle: null, key: "", seg: -2, src: "", mountedAt: 0, failed: false, savedView: null, lastStops: null, animGen: 0, animRunning: false, animKey: "", animFrac: null, animTarget: null, animRate: 0, animGeom: null, animMountLL: null, animLastI: 0, loadKicked: false };
  /* Start the on-demand map group for the monitor's bus-position
     map (user report 2026-12-11: the monitor never triggered the
     load, so its map fell back to text unless a map screen had
     been opened first). Safe to call repeatedly; the loader
     dedupes, and on completion the cached map data is dropped
     and the monitor re-renders so the real control mounts. */
  function rmKickMapLoad(){
    if(window.MapHelpers && window.HatchMaps) return;
    if(rmMap.loadKicked || !window.__ensureMap) return;
    rmMap.loadKicked = true;
    window.__ensureMap(function(){
      rmMap.loadKicked = false;
      rmMap.loadTried = true;
      rmMap.failed = false;
      rmMap.key = "";
      if(rideState) rideState._rmMapData = null;
      if(rideState) renderRideMonitor(true);
    });
  }
  var rmPoleByName = null;
  function rmPoleIndex(){
    if(rmPoleByName) return rmPoleByName;
    /* Pole data loads in the background; never cache an empty
       index built before it arrives. */
    if(!window.POLE_DATA) return {};
    rmPoleByName = {};
    var ops = window.POLE_OPS || [], data = window.POLE_DATA || [];
    for(var i = 0; i < data.length; i++){
      var e = data[i], nm = e[0];
      (rmPoleByName[nm] = rmPoleByName[nm] || []).push({ lat: e[2], lng: e[3], op: ops[e[5]] || "" });
    }
    return rmPoleByName;
  }
  /* Coordinates for this ride's stop sequence, resolved once per
     ride: GTFS pattern stops first (Odakyu / Toei — the same
     build-time feed as the map route diagram), then the pole
     database (assets/busstop-poles.js), preferring the ride
     operator's poles and, among namesakes, the pole nearest the
     previous resolved stop. Stops with no data stay null and are
     bridged over.
     The pattern match is DIRECTION-AWARE, exactly like the map
     route diagram's own resolution (__gmapEstimateBuses scores
     shared stops IN ORDER, toeiRtDirForSeq anchors on the
     sequence's endpoints): patterns are scored by how many of
     the sequence's stops they contain IN THE SEQUENCE'S ORDER,
     with endpoint matches as a further bonus. The old match
     counted shared stop NAMES only, so the two opposite-
     direction patterns of a route — which share every stop —
     tied, the first one in the feed won regardless of the
     ride's direction, and whenever it was the wrong direction
     the road shape failed the in-order check below and was
     thrown away: the monitor's line collapsed to straight
     stop-to-stop hops while the map route diagram drew the
     same ride's route along the roads (user report 2026-12-10:
     「モニターの地図おかしいからちゃんと路線図マップと同じ
     のに」). The shape is now kept whenever the matched stops
     run in pattern order (one name mismatch no longer kills
     it), and the drawn line is the shape TRIMMED to the span
     between the ride's first and last pattern stops — the map
     route diagram draws its pattern's full shape because the
     pattern IS its subject; the monitor's subject is this
     ride's sequence, so the line must not run past its ends. */
  function rmMapDataFor(dep, seq){
    /* A snapshot taken before the on-demand data group arrived
       (no catalogue patterns / pole database yet) must not stick
       for the whole ride: recompute once the data is in. */
    if(rideState && rideState._rmMapData &&
       !(rideState._rmMapData._partial && window.CATALOG_GTFS_ROUTES &&
         (window.CATALOG_SHAPES || window.__roadShapeForStops)))
      return rideState._rmMapData;
    var coords = seq.names.map(function(){ return null; });
    var shape = null, lineCoords = null, opKey = "default", opName = "";
    try{ var oi = opInfoForDep(dep); opKey = oi.key || "default"; opName = oi.name || ""; }catch(e){}
    var pool = [];
    if(opKey === "odakyu" && window.ODAKYU_GTFS_ROUTES) pool = pool.concat(window.ODAKYU_GTFS_ROUTES);
    else if(opKey === "toei" && window.TOEI_GTFS_ROUTES) pool = pool.concat(window.TOEI_GTFS_ROUTES);
    /* Catalogue patterns (assets/catalog-patterns.js) cover every
       other operator — 川崎市バス among them (user report
       2026-12-10: the 生01 monitor map had no pattern source at
       all, so its stops fell back to the pole database, which has
       no Kawasaki City Bus poles: half the stops vanished and
       三田一丁目 resolved to the same-name pole in Meguro-ku).
       The direction-aware scoring below picks the right pattern;
       rows of a same-numbered route in another area share almost
       no stops with this ride and never win. */
    if(window.CATALOG_GTFS_ROUTES) pool = pool.concat(window.CATALOG_GTFS_ROUTES);
    var baseFn = (typeof rtBaseName === "function") ? rtBaseName : function(s){ return String(s == null ? "" : s); };
    /* Direction DOMINATES the score (bug fix 2026-12-10, user
       report: 市バス生01のモニターマップが直線). The old score
       counted shared stops first (shared*1000 + ordered*10), so
       for a ride whose exact variant has no pattern — 生01
       宮前平駅→生田駅 via 土橋神社前, where the only
       Miyamaedaira-origin catalogue pattern runs via 宮前区役所前
       and lacks 土橋神社前 — the OPPOSITE-direction pattern
       （生田駅→宮前平駅, which contains every stop of the ride)
       outscored the correct-direction one by that one shared
       stop, the in-order check then failed, the road shape was
       thrown away and the line collapsed to straight
       stop-to-stop hops. Now in-order transitions score +100 and
       backwards ones -100 (shared stops only +10), and every
       pattern is ALSO scored reversed with a small penalty: when
       the ride's exact stop sequence exists only as the reverse
       of a pattern (the 生01 case above — 宮前平→土橋神社前→…→
       生田 is the 生田→宮前平 pattern backwards), that pattern's
       road shape is used reversed, which follows the same roads
       instead of a detour variant's line or straight hops. The
       penalty keeps a genuine forward pattern ahead whenever one
       matches about as well. Stop occurrences are matched
       greedily forward, so loop patterns that visit a stop (or
       their terminus) twice still count as in-order. Verified
       against the shipped assets: every catalogue pattern used
       as a ride sequence, and every one reversed, now keeps its
       road shape (1147/1147 both ways; Kawasaki City Bus
       172/172), and all 生01 sequences resolve to a shape. */
    function rmPatScore(pat){
      var occ = {};
      pat.forEach(function(s, ix){ var b = baseFn(s[0]); (occ[b] = occ[b] || []).push(ix); });
      var shared = 0, ordered = 0, reversed = 0, prevIx = null;
      seq.names.forEach(function(n){
        var list = occ[baseFn(n)];
        if(!list) return;
        shared++;
        var ix = list[0];
        if(prevIx != null){
          for(var k = 0; k < list.length; k++){ if(list[k] > prevIx){ ix = list[k]; break; } }
          if(ix > prevIx) ordered++;
          else if(ix < prevIx) reversed++;
        }
        prevIx = ix;
      });
      if(shared < 2) return null;
      var score = ordered * 100 - reversed * 100 + shared * 10 - pat.length;
      if(pat.length && baseFn(pat[0][0]) === baseFn(seq.names[0])) score += 50;
      if(pat.length && baseFn(pat[pat.length - 1][0]) === baseFn(seq.names[seq.names.length - 1])) score += 50;
      return score;
    }
    var best = null, bestScore = -Infinity, bestRev = false;
    for(var i = 0; i < pool.length; i++){
      /* F1・F11 are ONE combined system in the route maps (user
         request 2026-12-11): their map patterns carry the joint
         name, while a ride still boards as F1 or F11. */
      if(pool[i][1] !== dep.route && !(pool[i][1] === "F1・F11" && (dep.route === "F1" || dep.route === "F11"))) continue;
      var sf = rmPatScore(pool[i][5]);
      if(sf != null && sf > bestScore){ bestScore = sf; best = pool[i]; bestRev = false; }
      var sr = rmPatScore(pool[i][5].slice().reverse());
      if(sr != null && sr - 25 > bestScore){ bestScore = sr - 25; best = pool[i]; bestRev = true; }
    }
    var firstPat = -1, lastPat = -1;
    if(best){
      var bestPat = bestRev ? best[5].slice().reverse() : best[5];
      /* Occurrence-aware coordinate lookup: a stop the pattern
         visits twice resolves to the occurrence at-or-after the
         previous matched stop (loop routes), and a name that
         differs only by a parenthesised qualifier （蔵敷 vs
         蔵敷（宮前区）) still resolves when the base name is
         unambiguous within the pattern. */
      var exactOcc = {}, baseOcc = {};
      bestPat.forEach(function(s, ix){
        var hit0 = { lat: s[1], lng: s[2], ix: ix };
        (exactOcc[s[0]] = exactOcc[s[0]] || []).push(hit0);
        var b0 = baseFn(s[0]);
        (baseOcc[b0] = baseOcc[b0] || []).push(hit0);
      });
      var mono = true, prevIx = -1, fromPat = 0;
      seq.names.forEach(function(n, i2){
        var list = exactOcc[n];
        if(!list){
          var bl = baseOcc[baseFn(n)];
          if(bl && bl.every(function(h){ return bestPat[h.ix][0] === bestPat[bl[0].ix][0]; })) list = bl;
        }
        if(!list) return;
        var hit = list[0];
        for(var k = 0; k < list.length; k++){ if(list[k].ix >= prevIx){ hit = list[k]; break; } }
        coords[i2] = [hit.lat, hit.lng]; fromPat++;
        if(firstPat < 0) firstPat = i2;
        lastPat = i2;
        if(hit.ix < prevIx) mono = false;
        prevIx = hit.ix;
      });
      /* GTFS-registered patterns have no shape of their own:
         stitch from the shared segment road geometry
         (assets/gtfs-shapes.js), same as the maps, so an
         expressway ride's monitor line follows the road instead
         of a straight hop between far-apart stops. */
      var sh = (window.ROUTE_SHAPES || {})[best[0]] || (window.CATALOG_SHAPES || {})[best[0]] ||
        (window.__roadShapeForStops && window.__roadShapeForStops(best[5]));
      if(sh && sh.length > 1 && mono && fromPat >= 2) shape = bestRev ? sh.slice().reverse() : sh;
    }
    var poles = rmPoleIndex();
    var prev = null;
    seq.names.forEach(function(n, i2){
      if(coords[i2]){ prev = coords[i2]; return; }
      var cands = poles[n];
      if(!cands || !cands.length) return;
      var opCands = cands.filter(function(c){ return c.op && opName && c.op === opName; });
      var use = opCands.length ? opCands : cands;
      var pick = null;
      if(prev){
        var bd = Infinity;
        use.forEach(function(c){
          var dx = c.lat - prev[0], dy = c.lng - prev[1], dd = dx * dx + dy * dy;
          if(dd < bd){ bd = dd; pick = c; }
        });
        /* Never let a same-name pole from another area (the
           Meguro-ku 三田一丁目 for a Tama-ku ride) drag the line
           across the city: a candidate implausibly far from the
           previous resolved stop is not this stop at all — leave
           it unresolved and bridged over instead. */
        if(bd > 0.0036) pick = null;
      } else pick = use[0];
      if(pick){ coords[i2] = [pick.lat, pick.lng]; prev = coords[i2]; }
    });
    if(shape && firstPat >= 0 && lastPat > firstPat){
      /* Trim the shape to this ride's span: the shape vertices
         nearest the first / last pattern-matched stops
         (searched forward, as in rmGeomFor), with any resolved
         stops outside that span (pole-filled ones included)
         joined on as straight ends. Among vertices about as
         near the stop as the nearest one, the FIRST is taken
         for the span start and the LAST for the span end: on a
         loop pattern （川17 川崎駅〜川崎駅 etc.) the terminus is
         both ends, the nearest vertex to it is the shape's
         first, and taking it for both ends collapsed the
         trimmed line to nothing and fell back to straight hops
         (found 2026-12-10 while checking the 生01 fix across
         every Kawasaki City Bus pattern). */
      var vFrom = 0, vFirst = -1, vLast = -1;
      [firstPat, lastPat].forEach(function(si, k){
        var c = coords[si], bD = Infinity, dists = [];
        for(var vi = vFrom; vi < shape.length; vi++){
          var dx = shape[vi][0] - c[1], dy = shape[vi][1] - c[0], dd = dx * dx + dy * dy;
          dists.push(dd);
          if(dd < bD) bD = dd;
        }
        var tol = Math.pow(Math.sqrt(bD) + 0.0005, 2), pickI = vFrom;
        for(var vj = 0; vj < dists.length; vj++){
          if(dists[vj] <= tol){ pickI = vFrom + vj; if(k === 0) break; }
        }
        if(k === 0){ vFirst = pickI; vFrom = pickI; } else vLast = pickI;
      });
      if(vLast > vFirst){
        var lc = [];
        for(var pi2 = 0; pi2 < firstPat; pi2++) if(coords[pi2]) lc.push([coords[pi2][1], coords[pi2][0]]);
        for(var vi2 = vFirst; vi2 <= vLast; vi2++) lc.push(shape[vi2]);
        for(var pi3 = lastPat + 1; pi3 < coords.length; pi3++) if(coords[pi3]) lc.push([coords[pi3][1], coords[pi3][0]]);
        if(lc.length > 1) lineCoords = lc;
      }
    }
    var data = { coords: coords, shape: shape, lineCoords: lineCoords, opKey: opKey, cls: dep.cls || "",
      /* Partial until the road shapes are in too, not just the
         catalogue: a snapshot taken with patterns but no shape
         assets drew straight stop-to-stop hops for the whole
         ride (expressway rides most visibly). */
      _partial: !(window.CATALOG_GTFS_ROUTES &&
        (window.CATALOG_SHAPES || window.__roadShapeForStops)) };
    if(rideState) rideState._rmMapData = data;
    return data;
  }
  /* gpos (fractional stop index) -> [lat, lng]: along the road
     shape when there is one (each stop's nearest shape vertex,
     searched forward, then distance-based interpolation — the
     same maths as the map route diagram's geomFor), else straight
     between the resolved stop coordinates, bridging stops whose
     coordinates are unknown. */
  function rmGeomFor(data){
    var coords = data.coords, shape = data.shape;
    var xs = [], pts = [];
    coords.forEach(function(c, i){ if(c){ xs.push(i); pts.push(c); } });
    function straight(gpos){
      if(!xs.length) return null;
      if(gpos <= xs[0]) return pts[0];
      var lastX = xs[xs.length - 1];
      if(gpos >= lastX) return pts[pts.length - 1];
      for(var i = 1; i < xs.length; i++){
        if(gpos <= xs[i]){
          var f = (gpos - xs[i - 1]) / (xs[i] - xs[i - 1]);
          return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
        }
      }
      return pts[pts.length - 1];
    }
    if(!shape) return straight;
    var stopVert = [], vFrom = 0;
    coords.forEach(function(c){
      if(!c){ stopVert.push(-1); return; }
      var bI = vFrom, bD = Infinity;
      for(var vi = vFrom; vi < shape.length; vi++){
        var dx = shape[vi][0] - c[1], dy = shape[vi][1] - c[0], dd = dx * dx + dy * dy;
        if(dd < bD){ bD = dd; bI = vi; }
      }
      stopVert.push(bI); vFrom = bI;
    });
    function shapePoint(va, vb, f){
      if(vb <= va) return [shape[va][1], shape[va][0]];
      var total = 0, cum = [0], i;
      for(i = va + 1; i <= vb; i++){
        var dx = shape[i][0] - shape[i - 1][0], dy = shape[i][1] - shape[i - 1][1];
        total += Math.sqrt(dx * dx + dy * dy);
        cum.push(total);
      }
      if(total <= 0) return [shape[va][1], shape[va][0]];
      var target = total * f;
      for(i = 1; i < cum.length; i++){
        if(cum[i] >= target){
          var segLen = (cum[i] - cum[i - 1]) || 1, lf = (target - cum[i - 1]) / segLen;
          var pa = shape[va + i - 1], pb = shape[va + i];
          return [pa[1] + (pb[1] - pa[1]) * lf, pa[0] + (pb[0] - pa[0]) * lf];
        }
      }
      var lp = shape[vb];
      return [lp[1], lp[0]];
    }
    return function(gpos){
      var i0 = Math.floor(gpos), f = gpos - i0;
      if(i0 < 0){ i0 = 0; f = 0; }
      if(i0 >= coords.length - 1) return straight(coords.length - 1);
      var va = stopVert[i0], vb = stopVert[i0 + 1];
      if(va < 0 || vb < 0 || f <= 0) return straight(gpos);
      return shapePoint(va, vb, f);
    };
  }
  function rmMapTeardown(){
    if(rmMap.handle){ try{ rmMap.handle.destroy(); }catch(e){} rmMap.handle = null; }
    if(rmMap.dock && rmMap.dock.parentNode) rmMap.dock.parentNode.removeChild(rmMap.dock);
    rmMap.dock = null; rmMap.el = null; rmMap.key = ""; rmMap.seg = -2; rmMap.src = ""; rmMap.mountedAt = 0; rmMap.failed = false;
    rmMap.savedView = null; rmMap.lastStops = null;
    rmMap.animGen++; rmMap.animRunning = false; rmMap.animKey = ""; rmMap.animFrac = null;
    rmMap.animTarget = null; rmMap.animRate = 0; rmMap.animGeom = null; rmMap.animMountLL = null;
    var mon = document.getElementById("rideMonitor");
    if(mon) mon.classList.remove("rm-hasmap");
  }
  /* ===== Same view-keeping + smooth bus motion as the map route
     diagram （マップ型路線図） (user reports 2026-12-10) =====
     The geographic map there preserves the rider's centre + zoom
     across its periodic re-mounts (captureMapView) and rides its
     bus pins continuously along the road line (gmapAnimateBuses);
     the monitor map originally did neither — every re-mount
     (segment change or the 20-second cadence) fitted the WHOLE
     route again, so a map the rider had pinched into their
     neighbourhood snapped back to the full line, and the bus
     teleported. rmCaptureView below is the same view recovery,
     adapted to the dock: the view is recovered from the stop
     pins' on-screen positions plus their known lat/lng (one
     shared Web-Mercator scale, separate offsets).
     The bus pin's motion (rmAnimateBus) mirrors the map route
     diagram's: a requestAnimationFrame loop places the pin on
     the road geometry (rmGeomFor) at a fractional stop index
     that chases the monitor's own position estimate. The
     monitor re-renders every second, so rmMapSync feeds the
     animator a fresh target frac each second plus a smoothed
     rate of advance; between samples the goal extrapolates at
     that rate and the visible frac eases toward it, so the pin
     rides continuously along the line — timetable, realtime,
     voice, GPS and manual sources alike — instead of sitting
     still for 20 seconds and then gliding in a straight
     screen-space line. The visible frac survives re-mounts, so
     a fresh mount (whose pin the library places at the current
     estimate) starts exactly where the old pin visibly was.
     As there, ours is the .pin-bus element's own transform
     (the whole pin, box + glyph); the map library owns only
     the .maplibregl-marker wrapper's transform. */
  function rmCaptureView(key){
    if(!rmMap.el || !rmMap.lastStops || !rmMap.lastStops.length) return;
    var stops = rmMap.lastStops;
    var markers = rmMap.el.querySelectorAll(".maplibregl-marker");
    if(!markers.length || markers.length < stops.length) return;
    var er = rmMap.el.getBoundingClientRect();
    if(er.width < 50 || er.height < 50) return;
    var pts = [];
    for(var i = 0; i < stops.length; i++){
      var mr = markers[i].getBoundingClientRect();
      if(!mr.width && !mr.height) continue;
      var phi = stops[i][0] * Math.PI / 180;
      pts.push({
        wx: (stops[i][1] + 180) / 360,
        wy: 0.5 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / (2 * Math.PI),
        px: mr.left + mr.width / 2 - er.left,
        py: mr.bottom - er.top
      });
    }
    if(pts.length < 2) return;
    var mx = 0, my = 0, mpx = 0, mpy = 0;
    pts.forEach(function(p){ mx += p.wx; my += p.wy; mpx += p.px; mpy += p.py; });
    mx /= pts.length; my /= pts.length; mpx /= pts.length; mpy /= pts.length;
    var num = 0, den = 0;
    pts.forEach(function(p){
      num += (p.wx - mx) * (p.px - mpx) + (p.wy - my) * (p.py - mpy);
      den += (p.wx - mx) * (p.wx - mx) + (p.wy - my) * (p.wy - my);
    });
    if(!(den > 0) || !(num > 0)) return;
    var S = num / den;
    var zoom = Math.log(S / 256) / Math.LN2;
    if(!(zoom >= 2 && zoom <= 19)) return;
    var tx = mpx - S * mx, ty = mpy - S * my;
    var cxw = (er.width / 2 - tx) / S, cyw = (er.height / 2 - ty) / S;
    var lng = cxw * 360 - 180;
    var merc = (0.5 - cyw) * 2 * Math.PI;
    var lat = (2 * Math.atan(Math.exp(merc)) - Math.PI / 2) * 180 / Math.PI;
    if(!isFinite(lat) || !isFinite(lng) || lat < -80 || lat > 80 || lng < -180 || lng > 180) return;
    rmMap.savedView = { key: key, lat: lat, lng: lng, zoom: zoom };
  }
  function rmWorld(lat, lng){
    var phi = lat * Math.PI / 180;
    return [(lng + 180) / 360, 0.5 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / (2 * Math.PI)];
  }
  /* Feed the animator the monitor's latest position estimate
     (called from rmMapSync on every 1-second render): remember
     the target frac and a smoothed rate of advance (frac per
     second, clamped to plausible bus speeds — a segment is
     rarely under a minute) so the goal can extrapolate between
     samples. A new ride resets the visible frac; a source change
     (voice/GPS/manual taking over) resets only the rate, and the
     visible frac eases along the road to the new target. */
  function rmAnimTarget(key, info, lastI){
    var nowMs = Date.now();
    var frac = Math.max(0, Math.min(lastI, info.frac));
    if(rmMap.animKey !== key){
      rmMap.animKey = key;
      rmMap.animFrac = null;
      rmMap.animTarget = null;
      rmMap.animRate = 0;
    }
    var prev = rmMap.animTarget;
    if(prev && prev.src === info.src){
      var dt = (nowMs - prev.at) / 1000;
      if(dt > 0.3){
        var raw = (frac - prev.frac) / dt;
        raw = Math.max(-0.01, Math.min(0.03, raw));
        rmMap.animRate = dt > 5 ? raw : rmMap.animRate * 0.5 + raw * 0.5;
      }
    } else if(prev){
      rmMap.animRate = 0;
    }
    rmMap.animTarget = { frac: frac, at: nowMs, src: info.src };
    rmMap.animLastI = lastI;
  }
  function rmAnimateBus(mapEl){
    if(!mapEl || !rmMap.animGeom || !rmMap.animMountLL || !rmMap.lastStops || rmMap.lastStops.length < 2) return;
    var gen = ++rmMap.animGen;
    rmMap.animRunning = true;
    var geom = rmMap.animGeom, mountW = rmWorld(rmMap.animMountLL[0], rmMap.animMountLL[1]);
    var stopLLs = rmMap.lastStops;
    /* Scale anchor pair: the two stops farthest apart, as on the
       map route diagram. */
    var pair = null, bestD = -1;
    for(var i = 0; i < stopLLs.length; i++) for(var j = i + 1; j < stopLLs.length; j++){
      var a = rmWorld(stopLLs[i][0], stopLLs[i][1]), b = rmWorld(stopLLs[j][0], stopLLs[j][1]);
      var dd = (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]);
      if(dd > bestD){ bestD = dd; pair = [i, j, a, b]; }
    }
    if(!pair || bestD <= 0){ rmMap.animRunning = false; return; }
    var tries = 0, lastT = Date.now();
    function stop(){
      if(gen === rmMap.animGen) rmMap.animRunning = false;
    }
    function frame(){
      if(gen !== rmMap.animGen) return;
      if(!mapEl.isConnected || !rideState){ stop(); return; }
      var pin = mapEl.querySelector(".pin-bus");
      var markers = mapEl.querySelectorAll(".maplibregl-marker");
      if(!pin || markers.length < stopLLs.length){
        if(++tries > 600){ stop(); return; }
        requestAnimationFrame(frame);
        return;
      }
      tries = 0;
      var nowMs = Date.now();
      var dt = Math.min(0.1, Math.max(0, (nowMs - lastT) / 1000));
      lastT = nowMs;
      var tgt = rmMap.animTarget;
      if(tgt){
        /* Goal: the latest estimate extrapolated at the smoothed
           rate (capped at 25 s so a stalled sample feed can never
           run the bus away), clamped to the sequence. The visible
           frac eases toward it with a ~0.35 s time constant —
           smooth over GPS jitter and source handovers, with the
           extrapolation cancelling the easing lag while the bus
           is steadily advancing. */
        var goal = tgt.frac + rmMap.animRate * Math.min(25, Math.max(0, (nowMs - tgt.at) / 1000));
        goal = Math.max(0, Math.min(rmMap.animLastI, goal));
        if(rmMap.animFrac == null) rmMap.animFrac = goal;
        else {
          rmMap.animFrac += (goal - rmMap.animFrac) * (1 - Math.exp(-dt / 0.35));
          if(Math.abs(goal - rmMap.animFrac) < 0.0005) rmMap.animFrac = goal;
        }
      }
      /* Whole-pin glide (box + glyph together), as on the map
         route diagram — see gmapAnimateBuses. */
      var glide = pin;
      if(glide && rmMap.animFrac != null){
        var mA = markers[pair[0]].getBoundingClientRect(), mB = markers[pair[1]].getBoundingClientRect();
        if((mA.width || mA.height) && (mB.width || mB.height)){
          var dwx = pair[3][0] - pair[2][0], dwy = pair[3][1] - pair[2][1];
          var dpx = (mB.left + mB.width / 2) - (mA.left + mA.width / 2), dpy = mB.bottom - mA.bottom;
          var den = dwx * dwx + dwy * dwy;
          var S = den > 0 ? (dpx * dwx + dpy * dwy) / den : 0;
          if(S > 0 && isFinite(S)){
            var ll = geom(rmMap.animFrac);
            var w = rmWorld(ll[0], ll[1]);
            var dx = S * (w[0] - mountW[0]), dy = S * (w[1] - mountW[1]);
            glide.style.transition = "none";
            glide.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px)";
          }
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function rmReducedMotion(){
    try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch(e){ return false; }
  }
  function rmMapSync(mon, info){
    if(!rideState || !info || !mon) return;
    var d = rideState.dep, seq = rideState.seq, bi = rideState.bi;
    var lastI = seq.names.length - 1;
    if(!rmMap.dock){
      var dock = document.createElement("div");
      dock.className = "rm-mapdock";
      dock.id = "rmMapDock";
      dock.innerHTML = '<div class="rm-mapdock-head"><span class="rm-mapdock-title">バスの位置</span><span class="rm-mapdock-pos"></span></div>' +
        '<div class="rm-mapdock-map"><div class="rm-map-el" id="rmMapEl"></div></div>' +
        '<div class="rm-mapdock-fb"></div>';
      rmMap.dock = dock;
      rmMap.el = dock.querySelector(".rm-map-el");
    }
    /* Scroll-to-reveal (user request 2026-12-09): the dock is
       appended at the END of the scrollable .rm-main — below the
       next-stop frame / route diagram — never as a fixed panel
       under .rm-screen, so the monitor keeps the full height
       and the map only appears when the rider scrolls down.
       On the white departure screen the map stays hidden. */
    var mainEl = mon.querySelector(".rm-main");
    if(mainEl && mainEl.classList.contains("rm-depart")){
      if(rmMap.dock.parentNode) rmMap.dock.parentNode.removeChild(rmMap.dock);
      mon.classList.remove("rm-hasmap");
      return;
    }
    var hostEl = mainEl || mon;
    if(rmMap.dock.parentNode !== hostEl) hostEl.appendChild(rmMap.dock);
    mon.classList.add("rm-hasmap");
    var posEl = rmMap.dock.querySelector(".rm-mapdock-pos");
    if(posEl && posEl.textContent !== info.text) posEl.textContent = info.text;
    var data = rmMapDataFor(d, seq);
    var resolved = 0;
    data.coords.forEach(function(c){ if(c) resolved++; });
    var fb = rmMap.dock.querySelector(".rm-mapdock-fb");
    if(resolved < 2){
      /* Coordinates come from the on-demand data group; while it
         is still loading this is "not yet", not "no data"
         (user report 2026-12-11). */
      var mapDataMissing = !window.POLE_DATA && !window.CATALOG_GTFS_ROUTES &&
        !window.ODAKYU_GTFS_ROUTES && !window.TOEI_GTFS_ROUTES;
      rmMap.dock.classList.add("nomap");
      if(mapDataMissing && window.__ensureMap && !rmMap.loadTried){
        rmKickMapLoad();
        if(fb) fb.textContent = "現在位置：" + info.text + "。地図データを読み込み中…";
      } else {
        if(fb) fb.textContent = "現在位置：" + info.text + "（地図データなし）";
      }
      return;
    }
    var key = (d.route || "") + "|" + d.mins + "|" + bi + "|" + seq.names.length;
    var seg = Math.floor(Math.max(0, Math.min(lastI, info.frac)));
    var noBus = info.src === "none";
    /* Smooth bus motion: every 1-second render feeds the animator
       the latest estimate, mount or no mount (see rmAnimTarget /
       rmAnimateBus). A realtime-only ride with no realtime
       position (src "none") has no bus pin to animate. */
    if(!noBus) rmAnimTarget(key, info, lastI);
    var needMount = !rmMap.handle || rmMap.failed || rmMap.key !== key || rmMap.seg !== seg || rmMap.src !== info.src || (Date.now() - rmMap.mountedAt > 20000);
    if(!needMount){
      /* The animator stops itself while the dock is off-screen
         (departure screen); restart it when the map is back. */
      if(!noBus && !rmMap.animRunning && !rmReducedMotion()) rmAnimateBus(rmMap.el);
      return;
    }
    /* Before the old control goes: recover the rider's current
       view (centre + zoom) from it, the map route diagram's
       refresh pattern — the fresh mount below starts from that
       view instead of re-fitting the whole route. The bus pin
       needs no capture: the animator's visible frac survives the
       re-mount, so the fresh pin continues from the old spot
       along the road. Only for the ride already on screen; a new
       ride fits its route whole. */
    if(rmMap.handle && rmMap.key === key){
      rmCaptureView(key);
    } else {
      rmMap.savedView = null;
    }
    /* (Re)mount: a fresh element + a fresh control, exactly like
       the map route diagram's refresh; the old handle is
       destroyed first so its React root does not linger. */
    if(rmMap.handle){ try{ rmMap.handle.destroy(); }catch(e){} rmMap.handle = null; }
    var wrap = rmMap.dock.querySelector(".rm-mapdock-map");
    var el = document.createElement("div");
    el.className = "rm-map-el"; el.id = "rmMapEl";
    if(rmMap.el && rmMap.el.parentNode === wrap) wrap.replaceChild(el, rmMap.el);
    else { wrap.innerHTML = ""; wrap.appendChild(el); }
    rmMap.el = el;
    rmMap.failed = false;
    rmMap.dock.classList.remove("nomap");
    var geom = rmGeomFor(data);
    var busLL = noBus ? null : geom(Math.max(0, Math.min(lastI, info.frac)));
    if(!busLL && !noBus){
      rmMap.dock.classList.add("nomap");
      if(fb) fb.textContent = "現在位置：" + info.text;
      return;
    }
    var onUnavailable = function(){
      rmMap.handle = null; rmMap.failed = true;
      rmMap.dock.classList.add("nomap");
      var f2 = rmMap.dock.querySelector(".rm-mapdock-fb");
      if(f2) f2.innerHTML = "現在位置：" + esc(info.text) + "<br>地図を表示できません<br><a href=\"https://www.facebook.com/maps/attribution_terms\" target=\"_blank\" rel=\"noopener\">© OpenStreetMap contributors, Map Data Legal Notices</a>";
    };
    if(!window.MapHelpers || !window.HatchMaps){
      /* The map library lives in the on-demand "map" group, and
         opening the ride monitor is user intent to see this map —
         but nothing used to start that load, so a rider who had
         not opened a map screen first got the text fallback for
         the whole ride (user report 2026-12-11, Kawasaki City
         Bus). Kick the load, say so, and re-mount when it lands;
         the text fallback is only for a control that truly
         cannot run here. */
      /* Load already finished once and the library still is not
         there: a real failure, not a timing one — fall back. */
      if(rmMap.loadTried || !window.__ensureMap){ onUnavailable(); return; }
      rmMap.dock.classList.add("nomap");
      var f3 = rmMap.dock.querySelector(".rm-mapdock-fb");
      if(f3) f3.textContent = "現在位置：" + info.text + "。地図を読み込み中…";
      rmKickMapLoad();
      return;
    }
    var places = [];
    data.coords.forEach(function(c, i){ if(c) places.push({ label: seq.names[i], lat: c[0], lng: c[1], stopIdx: i }); });
    rmMap.lastStops = places.map(function(p){ return [p.lat, p.lng]; });
    /* Buses ride along as an extra place AFTER the stops, like
       the map route diagram, so the stop indices never shift.
       No bus place at all for a realtime-only ride whose
       realtime position is not available (src "none"). */
    if(!noBus) places.push({ label: (d.route || "") + " " + (d.dest || "") + " ゆき", lat: busLL[0], lng: busLL[1], isBus: true });
    /* The line: the direction-matched road shape trimmed to
       this ride's span when there is one (see rmMapDataFor),
       else the stop-to-stop straight line — the map route
       diagram's exact fallback for shapeless patterns. */
    var lineCoords = (data.lineCoords && data.lineCoords.length > 1) ? data.lineCoords : data.coords.filter(function(c){ return !!c; }).map(function(c){ return [c[1], c[0]]; });
    var lineColor = hachiColorForCls(data.cls) || { odakyu: "#d21f26", toei: "#5da423", tokyu: "#e60012", city: "#3aa7e8", keio: "#7b1fa2", seibu: "#009944", yokocity: "#1256a8", brt: "#00a0e9", sotetsu: "#1b6ac9", keikyu: "#5b9bd5", enoden: "#e8760c", kokusai: "#0aa58c", kanachu: "#e8890c", tobu: "#d97c06", kbus: "#2e9e5b", rinko: "#0068b7", km: "#26a69a", nishitokyo: "#009944", kanto: "#43a047" }[data.opKey] || "#d21f26";
    var focusAtMount = info.focus;
    var opts = {
      places: places,
      baseStyle: "light",
      locale: "ja",
      /* Stop pins: the SAME numbered .pin circles as the map
         route diagram and the pole map — the number is the
         stop's order in THIS ride's sequence (place.stopIdx,
         so a stop whose coordinates are unknown and which is
         therefore not drawn never renumbers the others), a
         tapped pin takes the amber .pin--on highlight, and the
         boarding / next / terminus tints ride along as extra
         classes. The bus pin is the map route diagram's own
         .pin-bus markup, glide span included. */
      marker: function(place, index, selected){
        if(place && place.isBus) return '<div class="pin-bus' + (selected ? " sel" : "") + '" title="バスの位置"><span class="pin-bus-glide">' + RM_BUS_SVG + "</span></div>";
        var cls = "pin" + (selected ? " pin--on" : "");
        if(place.stopIdx === bi) cls += " rm-pin-board";
        else if(place.stopIdx === lastI) cls += " rm-pin-term";
        else if(place.stopIdx === focusAtMount) cls += " rm-pin-next";
        return '<div class="' + cls + '">' + (place.stopIdx + 1) + "</div>";
      },
      /* Tapping a pin only selects it (the map control drives
         the .pin--on highlight through the marker callback
         above); the monitor has no detail panel to sync, so —
         unlike the map route diagram — there is nothing else
         for a tap to do, and a tap on empty map (null) simply
         deselects. */
      onSelectPlace: function(index){},
      overlays: [{
        id: "rmroute",
        data: { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "LineString", coordinates: lineCoords }, properties: {} }] },
        layers: [{ id: "rmroute-line", type: "line", source: "rmroute", paint: { "line-color": lineColor, "line-width": 4, "line-opacity": 0.9 } }]
      }]
    };
    /* Refresh mounts keep the rider's view: hand the recovered
       centre + zoom to the new mount (a centred mount does not
       fit-bounds), so a re-mount never yanks the map back to
       the whole route — the map route diagram's behaviour. */
    if(rmMap.savedView && rmMap.savedView.key === key){
      opts.center = { lat: rmMap.savedView.lat, lng: rmMap.savedView.lng };
      opts.zoom = rmMap.savedView.zoom;
    }
    try {
      rmMap.handle = MapHelpers.mountMap(el, opts, onUnavailable);
      if(rmMap.handle){
        rmMap.key = key; rmMap.seg = seg; rmMap.src = info.src; rmMap.mountedAt = Date.now();
        /* Smooth bus motion: ride the pin along the road line
           from wherever it visibly is (the animator's frac
           survives the re-mount) toward the live estimate (see
           rmAnimateBus). The library places this mount's pin at
           busLL, so that is the transform's origin. */
        rmMap.animGeom = geom;
        rmMap.animMountLL = busLL;
        if(!noBus && !rmReducedMotion()) rmAnimateBus(el);
      }
      else if(!rmMap.failed) onUnavailable();
    } catch(e){ onUnavailable(); }
  }
  /* Smooth-scroll driver for the route diagram (user request
     2026-12-06): interpolates .rm-main's scrollTop over ~650 ms with
     requestAnimationFrame, re-querying the element every frame
     because the 1-second re-render replaces it. If the rider grabs
     the list mid-slide (scrollTop no longer matches what the
     animation last set), the animation yields and manual scrolling
     takes over (diagramHold). */
  var rmScrollAnim = null;
  function cancelRmScrollAnim(){
    if(rmScrollAnim){ cancelAnimationFrame(rmScrollAnim.raf); rmScrollAnim = null; }
  }
  function startRmScrollAnim(to){
    cancelRmScrollAnim();
    var anim = { to: to, start: null, from: 0, lastSet: null, raf: 0 };
    rmScrollAnim = anim;
    function step(ts){
      if(rmScrollAnim !== anim) return;
      var monEl = document.getElementById("rideMonitor");
      var main = monEl ? monEl.querySelector(".rm-main") : null;
      if(!main || !rideState){ rmScrollAnim = null; return; }
      if(anim.start === null){ anim.start = ts; anim.from = main.scrollTop; anim.lastSet = main.scrollTop; }
      if(Math.abs(main.scrollTop - anim.lastSet) > 6){ rideState.diagramHold = true; rmScrollAnim = null; return; }
      var p = Math.min(1, (ts - anim.start) / 650);
      var e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      main.scrollTop = anim.from + (anim.to - anim.from) * e;
      anim.lastSet = main.scrollTop;
      rideState.autoY = main.scrollTop;
      if(p < 1) anim.raf = requestAnimationFrame(step);
      else rmScrollAnim = null;
    }
    anim.raf = requestAnimationFrame(step);
  }
  /* Manual view switch (user request 2026-12-06): the bottom-right
     button flips the monitor between the next-stop view and the
     route diagram right away; automatic 13-second switching resumes
     13 seconds after the press (see viewOverride in
     renderRideMonitor). */
  function toggleRideView(){
    if(!rideState) return;
    var autoView = Math.floor((Date.now() - (rideState.startedAt || Date.now())) / 13000) % 2;
    var cur = autoView;
    if(rideState.viewOverride != null && Date.now() - (rideState.viewOverrideAt || 0) < 13000) cur = rideState.viewOverride;
    rideState.viewOverride = cur === 0 ? 1 : 0;
    rideState.viewOverrideAt = Date.now();
    renderRideMonitor(true);
  }
  function tfServices(dia, win){
    /* Keyed by the reference date as well as the diagram: the
       network is built from buildList, whose date-limited extras
       （臨時便） belong to the selected date only.
       win (optional) bounds the network to services overlapping
       [win.from, win.to] minutes, and win.skipGtfs drops the
       GTFS-registered services entirely. The full-day network is
       ~73k services / 1.3M stop calls; building it for every
       first search is what killed the guide on a real phone
       (every query failed, user report 2026-12-12), so searches
       run on a windowed network first and only widen when the
       window cannot answer (see tfSearch). */
    var tfKey = dia + "|" + rinjiRefKey() + "|" + (win ? win.from + "-" + win.to + (win.skipGtfs ? "-nogtfs" : "") : "full");
    if(tfCache[tfKey]) return tfCache[tfKey];
    /* Building a different network first drops the cached one, so
       the build's memory peak never carries two networks (user
       report 2026-12-24: every transfer query failed on the real
       device). A search already holding the old network keeps its
       own reference, so dropping the cache entry cannot break it. */
    tfCache = {};
    var svcs = [], byStop = {}, coreKeys = {}, nameKeys = {};
    /* Index-slot cache (user report 2026-12-12: the first
       transfer search never returned on a phone). Resolving
       every stop call of every departure through tfStopKey +
       the group scan cost ~12 s of the ~14 s network build in
       desktop profiling — most of it recomputing the same
       (sequence, route, operator, stop index) slot tens of
       thousands of times. A slot is resolved lazily on its
       first real use, in the same iteration order as before,
       so byStop / coreKeys / nameKeys creation order and every
       group list are exactly what the uncached build produced;
       later departures of the same pattern just push their
       code into the resolved group. */
    var seqSlotCache = new Map();
    AI_STOP_IDS.forEach(function(sid){
      buildList(dia, sid).forEach(function(d){
        if(win && win.skipGtfs && d.gtfs) return;
        /* Same Mizo11 single-source rule as the text search: through
           buses come from their origin timetable only, so one
           physical bus never appears twice in the network. */
        if(d.route==="溝11" && !d.start && !d.sekishitaOrg && !d.orgShort && (d.stop==="denmae" || d.stop==="higashiyuri")) return;
        /* Same single-source rule for the Sekishita-origin services:
           the Denmae copies are the Higashi-Yurigaoka entry's buses
           (identical Sekishita-based time arrays), so the transfer
           network takes them from Higashi-Yurigaoka only. */
        if(d.route==="溝11" && d.sekishitaOrg && d.stop==="denmae") return;
        var seq = seqForDep(d);
        if(!seq) return;
        var bi = boardingIndex(d, seq);
        if(bi < 0) return;
        var times = [];
        for(var i = 0; i < seq.names.length; i++) times.push(seq.offs[i]==null ? null : d.mins + seq.offs[i] - seq.offs[bi]);
        /* Per-departure collected arrivals (the entry's *Arr arrays,
           which buildList exposes as d.arr at d.arrStop): where the
           sequence leaves that stop's offset null — e.g. the Shin07
           inbound terminus, whose running time varies by time band
           so no single offset is carried — the real arrival still
           belongs in the network. Without it the bus is invisible
           at its own terminus, no direct itinerary is found, and the
           search invents a mid-route transfer onto a following bus
           (user report 2026-12-07: Yomiuriland -> Shinyurigaoka on
           Shin07). Only null times are filled; an offset-derived
           time is never overridden, and nothing is estimated. */
        if(d.arr && d.arrStop){
          var arrMins = toMins(d.arr);
          for(var ai2 = 0; ai2 < seq.names.length; ai2++){
            if(times[ai2] == null && seq.names[ai2] === d.arrStop) times[ai2] = arrMins;
          }
        }
        /* Yomi01 regular services: the paired *Arr time at
           Yomiuriland is the SAME bus's published departure time
           there, while the sequence offset is an arrival-based
           sample (the bus dwells 0-3 min). For the transfer
           network the published departure replaces the sample at
           that one stop, so a Yomiuriland boarding on a through
           service carries the real time and merges with the
           Yomiuriland board's own service instead of doubling it.
           Every other stop keeps its sequence time. */
        if(d.arr && d.arrStop && d.route==="読01" && !d.rinji){
          var arrMinsY = toMins(d.arr);
          for(var ai3 = 0; ai3 < seq.names.length; ai3++){
            if(seq.names[ai3] === d.arrStop) times[ai3] = arrMinsY;
          }
        }
        /* Yomi01 single-source rule, inbound (see aiOriginDestFor):
           a through service listed at Yomiuriland must not also
           serve Yomiuriland-mae Sta. / Joshi-dai-mae /
           Teraodai-itchome / Teraodai-danchi in the network — its
           re-based times there carry the Yomiuriland dwell a
           second time and double the Keio / Yanokuchi services'
           times. Those stops are served by the Keio / Yanokuchi
           services, whose Yomiuriland time is the paired published
           departure (the Arr rule above), so a Yomiuriland
           boarding still connects correctly. Originating (start)
           services keep their (null) times untouched. */
        if(d.route==="読01" && !d.rinji && !d.start && d.stop==="yomiuriland" &&
           (d.dest==="寺尾台団地" || d.dest==="読売ランド前駅")){
          for(var ai4 = 0; ai4 < seq.names.length; ai4++){
            var nm4 = seq.names[ai4];
            if(nm4==="読売ランド前駅" || nm4==="女子大前" || nm4==="寺尾台一丁目" || nm4==="寺尾台団地") times[ai4] = null;
          }
        }
        if(times[0] == null) return;
        if(win){
          var firstT = null, lastT = null;
          for(var ti2 = 0; ti2 < times.length; ti2++){
            if(times[ti2] == null) continue;
            if(firstT == null) firstT = times[ti2];
            lastT = times[ti2];
          }
          if(lastT == null || lastT < win.from || firstT > win.to) return;
        }
        /* Detail-view facts, all from the collected data: the
           operator name, the board this service was listed by (its
           platform number is only valid AT that board stop), and
           whether the service originates at its board. */
        var platM = /^(\d+)番のりば/.exec(platOnlyText(d));
        var opInfo = opInfoForDep(d);
        var svc = { route: d.route, dest: d.dest, cls: d.cls, names: seq.names, times: times, org: times[0],
          opName: opInfo.name, opKey: opInfo.key, boardName: stopNameFor(d.stop || sid),
          /* Airport / highway services lose their 空港バス identity
             in opName: their per-departure operator is a joint
             operator (Odakyu / Keikyu / Tokyu …), so the operator
             filter never saw them and unchecking 空港バス changed
             nothing (user report 2026-12-08). Flag them from the
             entry's via label and the airport/highway route names. */
          airport: /空港バス|高速バス/.test(d.via || "") || /^(羽田|成田)/.test(d.route) || ["木更津線", "TDR線", "河口湖線", "横浜草津線", "御殿場・箱根線", "Yeti・ぐりんぱ線"].indexOf(d.route) >= 0,
          /* Fare inputs, both from the collected entry itself: its
             via label (the Hitachi liners print their fare there)
             and its late-night mark (深夜バスは運賃倍額). */
          via: d.via || "", night: !!d.mark,
          platNum: platM ? platM[1] : null, startHere: !!(d.start || d.sekishitaOrg || d.campus || d.ustart) };
        var svcId = svcs.length;
        svcs.push(svc);
        /* Lightweight index (user report 2026-12-12: a long
           transfer search froze / reloaded the page). The old
           index stored three {svc, idx} objects per stop call
           (byStop + byCore + byName) — millions of objects for
           the whole network. Now each call is one small integer
           code (svcId * 512 + stop index) in ONE list, grouped
           by pattern (same stop sequence + boarding index) and
           sorted by time, so a search can binary-search the
           first / last departure of each pattern instead of
           scanning every departure of the day at every stop.
           coreKeys / nameKeys only map a name to the few
           byStop keys that carry it. */
        var slotKey = svc.route + "|" + svc.opName;
        var slotsByRoute = seqSlotCache.get(seq);
        if(!slotsByRoute){ slotsByRoute = new Map(); seqSlotCache.set(seq, slotsByRoute); }
        var slots = slotsByRoute.get(slotKey);
        if(!slots){ slots = new Array(seq.names.length); slotsByRoute.set(slotKey, slots); }
        seq.names.forEach(function(nm, ix){
          if(times[ix] == null || ix >= 512) return;
          var g = slots[ix];
          if(!g){
            var k = tfStopKey(svc, nm);
            var groups = byStop[k];
            if(!groups){
              groups = byStop[k] = [];
              var core = tfKeyOf(nm);
              (coreKeys[core] = coreKeys[core] || []).push(k);
            }
            var nn = aiNorm(nm);
            var nk = nameKeys[nn] || (nameKeys[nn] = []);
            if(nk.indexOf(k) < 0) nk.push(k);
            for(var gi = 0; gi < groups.length; gi++){
              if(groups[gi].names === seq.names && groups[gi].idx === ix){ g = groups[gi]; break; }
            }
            if(!g){ g = { names: seq.names, idx: ix, list: [] }; groups.push(g); }
            slots[ix] = g;
          }
          g.list.push(svcId * 512 + ix);
        });
      });
    });
    Object.keys(byStop).forEach(function(k){
      byStop[k].forEach(function(g){
        g.list.sort(function(a, b){
          return svcs[Math.floor(a / 512)].times[g.idx] - svcs[Math.floor(b / 512)].times[g.idx];
        });
      });
    });
    var net = { svcs: svcs, byStop: byStop, coreKeys: coreKeys, nameKeys: nameKeys };
    /* Keep only the newest network: holding one per diagram /
       date / window multiplied the memory that made searches die
       on the phone (user report 2026-12-24). */
    tfCache = {};
    tfCache[tfKey] = net;
    return net;
  }
  /* Pattern-group helpers for the lightweight index above. */
  function tfCodeSvc(net, code){ return net.svcs[Math.floor(code / 512)]; }
  function tfGroupsForKeys(net, keys){
    var out = [];
    (keys || []).forEach(function(k){
      var gs = net.byStop[k];
      if(gs) for(var i = 0; i < gs.length; i++) out.push(gs[i]);
    });
    return out;
  }
  function tfGroupsForCore(net, core){ return tfGroupsForKeys(net, net.coreKeys[core]); }
  function tfGroupsForName(net, name){ return tfGroupsForKeys(net, net.nameKeys[aiNorm(name)]); }
  /* Boarding candidate groups at one alighting stop, for every
     transfer join (distance audit 2026-12-24): the stop's own
     join key, the OTHER keys of the same name core (spelling
     variants split by qualifier / cluster / ward — 城下 bare vs
     城下（川崎市）, 六間道路 bare vs 六間道路（川口市）), and the
     verified walk pairs. Candidates from every group are then
     judged by the actual distance between the two concrete
     stops (tfPlaceFar): near spelling variants reconnect,
     far namesakes （六間道路（浦和区） -> 六間道路（川口市）,
     浄水場入口 -> 浄水場入口（北朝霞）) never join, and a stop
     with no coordinates never joins on its name alone. */
  function tfJoinGroups(net, key, name){
    var out = [], seen = new Set();
    function push(groups, walk, sameKey){
      var gs = (groups || []).filter(function(g){
        if(seen.has(g)) return false;
        seen.add(g); return true;
      });
      if(gs.length) out.push({ groups: gs, walk: walk, sameKey: !!sameKey });
    }
    push(net.byStop[key] || [], 0, true);
    var core = tfKeyOf(name);
    (net.coreKeys[core] || []).forEach(function(k){
      if(k !== key) push(net.byStop[k] || [], 0, false);
    });
    tfWalkPairsFor(name).forEach(function(wp){
      /* A pair whose target core is the alighting stop's own
         core links qualifier variants of one name; those are
         governed by the same-core keys above or the full-name
         pairs, never by a core shortcut (it would bypass the
         Ikebukuro East 5-minute walk). */
      if(wp.core === core) return;
      push(tfGroupsForCore(net, wp.core), wp.mins, false);
    });
    tfWalkPairsFullFor(name).forEach(function(wp){
      push(tfGroupsForName(net, wp.name), wp.mins, false);
    });
    return out;
  }
  /* First position in a time-sorted pattern group departing at
     or after minT (binary search; the group list is sorted). */
  function tfGroupFirst(net, g, minT){
    var lo = 0, hi = g.list.length;
    while(lo < hi){
      var mid = (lo + hi) >> 1;
      if(tfCodeSvc(net, g.list[mid]).times[g.idx] < minT) lo = mid + 1; else hi = mid;
    }
    return lo;
  }
  /* Last position departing at or before maxT, or -1. */
  function tfGroupLast(net, g, maxT){
    var lo = 0, hi = g.list.length;
    while(lo < hi){
      var mid = (lo + hi) >> 1;
      if(tfCodeSvc(net, g.list[mid]).times[g.idx] <= maxT) lo = mid + 1; else hi = mid;
    }
    return lo - 1;
  }
  /* Services calling at any of these name cores / full names —
     the candidate set for an exact origin / destination, so a
     search never scans every service's every stop name. */
  function tfCandSvcs(net, cores, fullNames){
    var seen = new Set(), out = [];
    function take(groups){
      groups.forEach(function(g){
        g.list.forEach(function(code){
          var svc = tfCodeSvc(net, code);
          if(!seen.has(svc)){ seen.add(svc); out.push(svc); }
        });
      });
    }
    cores.forEach(function(c){ take(tfGroupsForCore(net, c)); });
    (fullNames || []).forEach(function(n){ take(tfGroupsForName(net, n)); });
    return out;
  }
  function tfPhraseCores(phrase){
    var cores = [tfKeyOf(phrase)];
    tfWalkPairsFor(phrase).forEach(function(wp){ if(cores.indexOf(wp.core) < 0) cores.push(wp.core); });
    return cores;
  }
  function tfPhraseFulls(phrase){
    return tfWalkPairsFullFor(phrase).map(function(wp){ return wp.name; });
  }
  /* Exact stop-name equality for the transfer guide. aiNameExactEq
     compares aiNameCore values, which STRIP a bracketed suffix, so
     the Tokyu sequences' 渋谷駅(西口) (core 渋谷駅) never equalled
     the Hachiko / Toei stop name 渋谷駅西口: a 渋82 ride to Shibuya
     "missed" its own terminus, the guide alighted the rider at
     渋谷駅(西口) and continued on a following Hachiko bus to
     渋谷駅西口 (user report 2026-12-08). Compare once more with the
     brackets removed but their text kept, so only the bracketing
     differs. A municipality qualifier （区・市・町・村） is never
     folded this way — 貝塚（川口市） and 貝塚（川崎区） stay
     different places. */
  function tfExactEq(phrase, name){
    if(aiNameExactEq(phrase, name)){
      /* Core equality strips the qualifier, so 大久保（さいたま市）
         "equalled" the bare Kawasaki 大久保. A municipality
         qualifier on either side must match exactly — bare vs
         qualified and qualified vs differently qualified are
         different places (same-place spelling variants in
         TF_QUAL_SAME_PLACE excepted). The transfer search strips a
         typed qualifier into its ward guard before matching, so
         this only bites direct qualified-vs-bare comparisons. */
      var pq = tfDistQualOf(phrase), nq = tfDistQualOf(name);
      /* Only a QUALIFIED phrase pins the place: the transfer
         search strips a typed qualifier into its ward guard and
         matches the bare base against the qualified sequence
         spelling （大久保 base vs 大久保（さいたま市） call), which
         must stay equal or that place's own services vanish.
         Any distinguishing qualifier pins it, not only a
         municipality one — a typed 浄水場入口（北朝霞） must never
         equal Kawasaki's bare 浄水場入口 (2026-12-24). */
      if(pq && tfQualNorm(aiNorm(pq)) !== tfQualNorm(aiNorm(nq)) &&
         !tfVariantSamePlace(aiNameCore(aiNorm(name)))) return false;
      return true;
    }
    if(tfDistQualOf(phrase) || tfDistQualOf(name)) return false;
    var a = aiNorm(phrase || "").replace(/[()〔〕]/g, "");
    var b = aiNorm(name || "").replace(/[()〔〕]/g, "");
    return !!a && a === b;
  }
  /* Destination-side name equality: exact/loose name matching, PLUS
     the curated same-station walk pairs — a bus that terminates at
     a walk-paired pole of the destination station (赤羽駅西口 for
     赤羽駅, 渋谷駅（西口） for 渋谷駅東口) reaches the destination,
     so the guide must offer that direct ride instead of inventing
     a one-transfer itinerary that leaves it minutes earlier
     (user request 2026-12-08). */
  function tfDestNameEq(phrase, exact, name, svc){
    if(exact ? tfExactEq(phrase, name) : aiPhraseMatchesName(phrase, name)) return true;
    var nc = tfKeyOf(name), ps = TF_WALK_MAP[tfKeyOf(phrase)] || [];
    for(var i = 0; i < ps.length; i++){
      if(ps[i].core !== nc) continue;
      /* The pair is verified for its endpoint places only: a
         place-qualified namesake of either end
         （坂口(神奈川県鎌倉市) for the Kawaguchi 坂口 pair, or a typed
         坂口(神奈川県鎌倉市) destination reached at 末広一丁目） is a
         different place, never the walk-paired pole. The concrete
         call must also sit within walking distance of the paired
         endpoint by its actual coordinates (2026-12-24). */
      if(tfWalkEndpointOk(ps[i].from, phrase) && tfWalkEndpointOk(ps[i].to, name) &&
         !tfPlaceFar(null, ps[i].to, svc, name, ps[i].mins))
        return true;
    }
    var fs = TF_WALK_MAP_FULL[aiNorm(phrase)] || [], nn = aiNorm(name);
    for(var k = 0; k < fs.length; k++)
      if(aiNorm(fs[k].name) === nn &&
         !tfPlaceFar(null, fs[k].name, svc, name, fs[k].mins)) return true;
    return false;
  }
  function tfMatchIdx(svc, phrase, exact, fromIdx, ward){
    var pCore = aiNameCore(aiNorm(phrase));
    for(var i = fromIdx || 0; i < svc.names.length; i++){
      if(svc.times[i] == null) continue;
      /* Ward guard: a qualified phrase （大久保（川崎市）) matches
         only that place's call — registered pair or not, the bare
         namesake (resolved ward "") and the differently qualified
         namesake are both skipped. */
      if(ward && aiNameCore(aiNorm(svc.names[i])) === pCore && !tfWardOk(svc, svc.names[i], ward)) continue;
      if(exact ? tfExactEq(phrase, svc.names[i]) : aiPhraseMatchesName(phrase, svc.names[i])) return i;
    }
    return -1;
  }
  /* Origin-side matching, walk pairs included: the destination
     side already treats a walk-paired pole as the destination
     (tfDestNameEq), but the boarding side only ever matched the
     typed name itself — so at a stop whose operators use two
     names （三軒茶屋駅 on 黒06 / the board, 三軒茶屋 on 渋82), the
     through bus never appeared as a first leg and the guide
     invented a same-place hop onto it (user report 2026-12-08:
     三軒茶屋駅 → 渋谷駅西口 rode 黒06 for 0 minutes to 三軒茶屋
     and transferred onto the following 渋82). Boarding at either
     name of a verified same-place pair boards the same stop. */
  function tfMatchIdxAny(svc, phrase, exact, fromIdx, ward){
    var i0 = tfMatchIdx(svc, phrase, exact, fromIdx, ward);
    if(i0 >= 0) return i0;
    function wardOk(nm){ return !(ward && aiNameCore(aiNorm(nm)) === aiNameCore(aiNorm(phrase)) && !tfWardOk(svc, nm, ward)); }
    var cores = tfWalkPairsFor(phrase);
    for(var p = 0; p < cores.length; p++){
      if(!tfWalkEndpointOk(cores[p].from, phrase)) continue;
      for(var j = fromIdx || 0; j < svc.names.length; j++){
        if(svc.times[j] == null || !wardOk(svc.names[j])) continue;
        if(tfKeyOf(svc.names[j]) !== cores[p].core) continue;
        /* Boarding at the walk-paired pole only when this call is
           that place: a qualified namesake （坂口(神奈川県鎌倉市) for
           a 末広一丁目 origin) or a call whose coordinates sit far
           from the endpoint never boards as the origin. */
        if(!tfWalkEndpointOk(cores[p].to, svc.names[j])) continue;
        if(tfPlaceFar(null, cores[p].from, svc, svc.names[j], cores[p].mins)) continue;
        return j;
      }
    }
    var fulls = tfWalkPairsFullFor(phrase);
    for(var q = 0; q < fulls.length; q++){
      for(var k = fromIdx || 0; k < svc.names.length; k++){
        if(svc.times[k] == null || !wardOk(svc.names[k])) continue;
        if(tfExactEq(fulls[q].name, svc.names[k])) return k;
      }
    }
    return -1;
  }
  function tfDestIdx(svc, fromIdx, dPhrase, dExact, isDestSet, ward){
    var dCore = aiNameCore(aiNorm(dPhrase));
    for(var j = fromIdx + 1; j < svc.names.length; j++){
      if(svc.times[j] == null) continue;
      if(ward && aiNameCore(aiNorm(svc.names[j])) === dCore && !tfWardOk(svc, svc.names[j], ward)) continue;
      if(tfDestNameEq(dPhrase, dExact, svc.names[j], svc)) return j;
    }
    return -1;
  }
  /* Operator filter state (user request 2026-12-07): the names of
     the companies UNCHECKED in the transfer guide's バス会社 picker.
     Empty (the initial state) = every company is used. Session-only
     UI state, never persisted. */
  var tfOpOff = new Set();
  /* Windowed-first search (user report 2026-12-12: every transfer
     query failed on a real phone). The full-day network build is
     the memory peak of the whole app, so a search first runs on
     the services overlapping a generous window around the
     requested time. The window is wide enough that any itinerary
     it returns is the same one the full network would return
     (a competing itinerary would have to ride services inside
     the window); only when the window cannot answer at all —
     origin / destination / no-route errors, or a result that
     reaches past the window's edge — does the search widen to
     the full network. If even that throws (the phone ran out of
     memory), it retries on a narrower window and then on the
     collected timetable alone, so a normal search still answers
     instead of failing every time. */
  function tfSearch(oPhrase, dPhrase, isDestSet, mode, tMins, targetDate){
    var dia = dayType(targetDate);
    function hourFloor(m){ return Math.floor(m / 60) * 60; }
    /* Staged windows (user report 2026-12-24: every transfer query
       ended in 「乗換を調べられませんでした」 on the real device).
       The old first window already spanned ~13 hours — most of the
       ~73k-service day — and when that build died on the phone the
       retry built the FULL network, then a barely narrower one, so
       every retry died the same way. Now the first window is only
       a few hours around the requested time, which answers the
       common query with a fraction of the memory; the window
       widens step by step only when it cannot settle the answer
       (no itinerary, or the best one sits at the window's edge
       where a better one might live outside), and a failure while
       widening falls back to the best answer already found instead
       of erroring. A failure is never retried with a BIGGER
       network: the last resort is the narrow window over the
       collected timetable alone (skipGtfs). */
    var stages;
    if(mode === "dep") stages = [
      { from: hourFloor(tMins - 30), to: hourFloor(tMins + 180) + 60 },
      { from: hourFloor(tMins - 60), to: hourFloor(tMins + 660) + 60 }, null];
    else if(mode === "arr") stages = [
      { from: hourFloor(tMins - 240), to: hourFloor(tMins + 30) + 60 },
      { from: hourFloor(tMins - 660), to: hourFloor(tMins + 60) + 60 }, null];
    else if(mode === "first") stages = [
      { from: -9999, to: 480 }, { from: -9999, to: 720 }, null];
    else stages = [
      { from: 960, to: 9999 }, { from: 720, to: 9999 }, null];
    function settled(res, stage){
      if(!res) return false;
      if(res.error === "ambig" || res.error === "same") return true;
      if(res.error || !res.list || !res.list.length) return false;
      if(stage >= stages.length - 1) return true;
      if(mode === "dep") return res.list[0].arr <= tMins + (stage === 0 ? 180 : 600);
      if(mode === "arr") return res.list[0].dep >= tMins - (stage === 0 ? 180 : 600);
      if(mode === "first") return !res.list.some(function(it){ return it.arr > (stage === 0 ? 420 : 660); });
      return !res.list.some(function(it){ return it.dep < (stage === 0 ? 1020 : 780); });
    }
    var lastRes = null;
    for(var s = 0; s < stages.length; s++){
      var res = null;
      try {
        res = tfSearchWithNet(oPhrase, dPhrase, isDestSet, mode, tMins, targetDate,
          tfServices(dia, stages[s]));
      } catch(e){ break; }
      lastRes = res;
      if(settled(res, s)) return res;
    }
    if(lastRes && !lastRes.error) return lastRes;
    /* Lightest fallback: the narrow window without the
       GTFS-registered services. If even that fails but an earlier
       stage produced a definite answer (no route / unknown stop),
       show that instead of the generic failure. */
    try {
      return tfSearchWithNet(oPhrase, dPhrase, isDestSet, mode, tMins, targetDate,
        tfServices(dia, { from: stages[0].from, to: stages[0].to, skipGtfs: true }));
    } catch(e2){
      if(lastRes) return lastRes;
      throw e2;
    }
  }
  function tfSearchWithNet(oPhrase, dPhrase, isDestSet, mode, tMins, targetDate, net){
    /* The diagram is the SELECTED date's (user request 2026-12-07),
       not necessarily today's. */
    var dia = dayType(targetDate);
    var isToday = tfIsTodayDate(targetDate);
    function withMeta(o){
      o.dia = dia; o.dateLabel = dateLabel(targetDate); o.isToday = isToday; o.nyText = nyBannerText(targetDate);
      o.holName = holidayName(targetDate);
      /* Say so when the selected date is a Yamayuri-go off day and
         either end of the trip is on its loop. */
      o.yamaOff = !yamaRunsOn(targetDate)
        && [oBase, dBase].some(function(ph){
          return ph && SEQ_YAMA_FULL.names.some(function(nm){ return aiNameCore(aiNorm(nm)) === aiNameCore(aiNorm(ph)); });
        });
      o.yamaOffDay = targetDate.getDay() === 3 ? "水曜日"
        : targetDate.getDay() === 6 ? "土曜日"
        : targetDate.getDay() === 0 ? "日曜日" : "休日";
      return o;
    }
    /* Ward qualifiers on same-name stops （三田一丁目（目黒区）):
       match on the base name, restricted to that place's services. */
    var oQ = aiWardQualifier(oPhrase), dQ = isDestSet ? null : aiWardQualifier(dPhrase);
    var oBase = oQ ? oQ.name : oPhrase, dBase = dQ ? dQ.name : dPhrase;
    var oWard = oQ ? oQ.ward : "", dWard = dQ ? dQ.ward : "";
    /* 新百合丘駅前 is merged into 新百合ヶ丘駅 (user request
       2026-12-22) on both ends of the trip. */
    if(aiNameCore(aiNorm(oBase)) === "新百合丘駅前") oBase = "新百合ヶ丘駅";
    if(!isDestSet && aiNameCore(aiNorm(dBase)) === "新百合丘駅前")
      dBase = "新百合ヶ丘駅";
    var oExact = aiIsCanonPhrase(oBase), dExact = aiIsCanonPhrase(dBase);
    /* A bare same-name stop typed in full （税務署前） names two or
       more different places: boarding/alighting must not silently
       merge them, so the search asks which place — the same
       picker the text search offers (full same-name audit
       2026-12-12). Abbreviations that merely contain the name keep
       the loose matching they always had. */
    function ambigCands(base, ward){
      if(ward) return null;
      var core = aiNameCore(aiNorm(base));
      if(!aiIsCanonPhrase(base)) return null;
      ensureAiKnownStops();
      var disp = aiNameCore(AI_CANON_KEYS[core] || base);
      if(core === "新橋") return ["新橋（都営）", "新橋（東京BRT）",
        "新橋（相鉄バス）"];
      if(core === "蔵敷") return ["蔵敷（市バス）", "蔵敷（小田急バス）",
        "蔵敷［浄水場通り］（市バス）", "蔵敷（東大和市）"];
      if(TF_PLACE_CLUSTERS[core])
        return TF_PLACE_CLUSTERS[core].map(function(c){ return disp + "（" + c[2] + "）"; });
      if(TF_AMBIG_WARDS[core])
        return TF_AMBIG_WARDS[core].map(function(w){ return disp + "（" + w + "）"; });
      /* Unregistered same-name places told apart only by the
         qualifier in the collected spelling （浄水場入口 vs
         浄水場入口（北朝霞）, 六間道路（浦和区） vs 六間道路
         （川口市） — user report 2026-12-24): the registration
         tables never covered them, so a bare typed name silently
         merged both places. Judge by the actual coordinates:
         when the core's known spellings sit in two or more
         places over 1000 m apart, offer one spelling per place
         (a qualified spelling where one exists, so picking it
         pins that place through aiWardQualifier). */
      if(typeof AI_STOP_VARIANTS !== "undefined" && AI_STOP_VARIANTS[core]){
        var byNorm = {}, spellings = [];
        Object.keys(AI_STOP_VARIANTS[core]).forEach(function(nm){
          var nn = aiNorm(nm);
          if(byNorm[nn]) return;
          byNorm[nn] = 1;
          var c = tfExactCoord(null, nm);
          if(c) spellings.push({ name: nm, coord: c });
        });
        var places = [];
        spellings.forEach(function(sp){
          for(var pi = 0; pi < places.length; pi++){
            if(tfCoordDistM(places[pi].coord, sp.coord) <= 1000){
              /* Prefer the qualified spelling as the place's
                 representative: picking it pins the place. */
              if(!tfDistQualOf(places[pi].name) && tfDistQualOf(sp.name))
                places[pi].name = sp.name;
              return;
            }
          }
          places.push({ name: sp.name, coord: sp.coord });
        });
        if(places.length >= 2)
          return places.map(function(p){ return p.name; });
      }
      return null;
    }
    /* Same stop both ends: say so instead of offering a loop
       ride around the block back to the start (audit
       2026-12-12: 新百合ヶ丘駅 -> 新百合ヶ丘駅 answered with a
       27-minute 新18 loop). */
    if(!isDestSet && aiNameCore(aiNorm(oBase)) === aiNameCore(aiNorm(dBase)) && oWard === dWard)
      return withMeta({ error: "same" });
    var oAmb = ambigCands(oBase, oWard);
    if(oAmb) return withMeta({ error: "ambig", ambigSide: "origin", ambigName: oBase, ambigCands: oAmb });
    if(!isDestSet){
      var dAmb = ambigCands(dBase, dWard);
      if(dAmb) return withMeta({ error: "ambig", ambigSide: "dest", ambigName: dBase, ambigCands: dAmb });
    }
    /* Operator filter: a service of an unchecked company is never
       used — not as the first leg, not as the transfer leg (second
       legs are drawn from destSet, which is built with the same
       rule), and it does not make a destination "known" either. */
    function opOk(svc){
      /* Yamayuri-go runs Mon/Tue/Thu/Fri only: its times live in the
         weekday arrays, so without this a Wednesday search would
         route on a bus that is not running (Sat/Sun/holidays are
         already empty). */
      if(svc.route==="山ゆり号" && !yamaRunsOn(targetDate)) return false;
      /* In-park zoo shuttles need zoo admission: never route a
         transfer through a paid zoo (2026-12-22). */
      if(svc.route==="ズーラシア園内バス" || svc.route==="アニ丸ぶ～ぶ～" || svc.route==="上野動物園シャトルバス") return false;
      /* Yamayuri-go is a route, not a company, but the user picks it
         in the same picker (follow-up request 2026-12-07): its
         services drop out when 山ゆり号 itself is unchecked, and
         also when コミュニティバス (its operator class) is. */
      if(svc.route==="山ゆり号" && tfOpOff.has("山ゆり号")) return false;
      /* Airport / highway services run under joint operators, so
         their opName is never 空港バス itself — without this rule
         unchecking 空港バス left them in the results. */
      if(svc.airport && tfOpOff.has("空港バス")) return false;
      return !tfOpOff.has(svc.opName);
    }
    /* "Already departed" only filters TODAY's search. Any other
       selected date is a whole-day timetable lookup, so every
       departure of that date stays catchable. */
    var realNow = new Date();
    var nowSec = realNow.getHours()*3600 + realNow.getMinutes()*60 + realNow.getSeconds();
    function catchable(depMins){ return !isToday || depMins * 60 > nowSec - 2; }
    /* First legs: every service calling at the boarding stop, with
       same-service duplicates (the same physical bus listed by two
       boards a couple of minutes apart) merged like the text search
       does. */
    var legs1 = [];
    /* Exact origin: only services calling at that stop (or its
       walk-paired pole) can be first legs — no full-network
       name scan. A loose phrase keeps the old full scan. */
    var oCand = oExact ? tfCandSvcs(net, tfPhraseCores(oBase), tfPhraseFulls(oBase)) : net.svcs;
    oCand.forEach(function(svc){
      if(!opOk(svc)) return;
      var oi = tfMatchIdxAny(svc, oBase, oExact, 0, oWard);
      if(oi < 0) return;
      legs1.push({ svc: svc, oi: oi });
      /* Circular services that call at the same stop twice per run
         （山ゆり号 and the Tsurukawa 08 / 10 / 12 north loops): the
         later call is a separate, real boarding — collect it too, so
         the 鶴川駅-bound leg is offered in the transfer guide. */
      if(svc.route === "山ゆり号" || svc.route === "鶴08" || svc.route === "鶴10" || svc.route === "鶴12"){
        var nx = oi;
        while((nx = tfMatchIdxAny(svc, oBase, oExact, nx + 1, oWard)) >= 0) legs1.push({ svc: svc, oi: nx });
      }
    });
    if(!legs1.length) return withMeta({ error: "origin" });
    legs1.sort(function(a, b){ return a.svc.times[a.oi] - b.svc.times[b.oi]; });
    var ded = [], dedSeen = new Set();
    legs1.forEach(function(L){
      var t = L.svc.times[L.oi], dup = false;
      for(var dt = -2; dt <= 2 && !dup; dt++)
        if(dedSeen.has(L.svc.route + "|" + L.svc.dest + "|" + (t + dt))) dup = true;
      if(!dup){ ded.push(L); dedSeen.add(L.svc.route + "|" + L.svc.dest + "|" + t); }
    });
    legs1 = ded;
    /* Does anything in the data reach the destination at all? The
       reaching set also keeps the transfer join cheap: second legs
       are only considered from services that reach the destination
       somewhere. */
    var destSet = new Set();
    var dCand = isDestSet
      ? tfCandSvcs(net, AI_DEST_SET_STOPS.map(function(s){ return tfKeyOf(s); }), [])
      : (dExact ? tfCandSvcs(net, tfPhraseCores(dBase), tfPhraseFulls(dBase)) : net.svcs);
    dCand.forEach(function(svc){ if(opOk(svc) && tfDestIdx(svc, -1, dBase, dExact, isDestSet, dWard) >= 0) destSet.add(svc); });
    var destKnown = isDestSet || dCand.some(function(svc){ return opOk(svc) && (tfDestIdx(svc, 0, dBase, dExact, false, dWard) >= 0 || tfMatchIdx(svc, dBase, dExact, 0, dWard) >= 0); });
    if(!destKnown) return withMeta({ error: "dest" });
    function mkItin(legs, xferName, wait){
      var it = { legs: legs, dep: legs[0].svc.times[legs[0].fi], arr: legs[legs.length-1].svc.times[legs[legs.length-1].ti], xfer: xferName, wait: wait || 0 };
      it.xfers = xferName ? [{ name: xferName, wait: wait || 0, walk: 0, walkTo: null }] : [];
      return it;
    }
    var directs = [];
    legs1.forEach(function(L){
      var di = tfDestIdx(L.svc, L.oi, dBase, dExact, isDestSet, dWard);
      if(di >= 0) directs.push(mkItin([{ svc: L.svc, fi: L.oi, ti: di }], null, 0));
    });
    function modeOk(it){
      if(mode === "dep") return it.dep >= tMins && catchable(it.dep);
      if(mode === "arr") return it.arr <= tMins && catchable(it.dep);
      return true;
    }
    var pool = directs.filter(modeOk);
    var isXfer = false;
    if(!pool.length){
      /* One transfer: ride leg 1 to a stop X, then a DIFFERENT
         service that calls at X (same stop, exact name) and reaches
         the destination. At least 1 minute between arriving at X
         and the second bus leaving X; the same physical bus listed
         by another board is not a transfer. Stops paired in
         TF_WALK_PAIRS (same station, different stop name) also
         connect, with the walking minutes as the minimum gap. */
      var xfers = [], bestArr = Infinity;
      /* Bounded join (2026-12-12 freeze fix): only first legs in
         a window around the requested time, and per pattern only
         the first departures that can connect — the old join
         crossed every departure of the day with every departure
         at every intermediate stop. Anything this window misses
         is still found by the deep search below. */
      var lastDep1 = legs1.length ? legs1[legs1.length - 1].svc.times[legs1[legs1.length - 1].oi] : 0;
      var firstDep1 = legs1.length ? legs1[0].svc.times[legs1[0].oi] : 0;
      var legs1Win = legs1.filter(function(L){
        var depT = L.svc.times[L.oi];
        if(mode === "dep") return depT >= tMins && depT <= tMins + 420 && catchable(depT);
        if(mode === "arr") return depT <= tMins && depT >= tMins - 720 && catchable(depT);
        if(mode === "first") return depT <= firstDep1 + 720;
        return depT >= lastDep1 - 720;
      });
      /* Hard time budget as well as the count cap: whatever has
         been found by then is used, and the deep search below
         still covers a join this budget cut short. A search
         must always come back (user report 2026-12-12). */
      var joinStart = Date.now();
      for(var li1 = 0; li1 < legs1Win.length && xfers.length < 3000; li1++){
        if((li1 & 63) === 0 && li1 > 0 && Date.now() - joinStart > 3500) break;
        var L = legs1Win[li1];
        for(var xi = L.oi + 1; xi < L.svc.names.length; xi++){
          if(L.svc.times[xi] == null) continue;
          var arrT = L.svc.times[xi];
          if(mode === "dep" && arrT > bestArr + 180) continue;
          if(mode === "arr" && arrT >= tMins) continue;
          var groups = tfJoinGroups(net, tfSvcStopKey(L.svc, xi),
            L.svc.names[xi]);
          var seen2 = new Set();
          groups.forEach(function(gg){
            gg.groups.forEach(function(g){
              var pos = tfGroupFirst(net, g, arrT + (gg.walk || 1));
              var taken = 0;
              for(var pi = pos; pi < g.list.length && taken < 2 && pi < pos + 8; pi++){
                var cSvc = tfCodeSvc(net, g.list[pi]), cIdx = g.idx;
                if(cSvc === L.svc) continue;
                /* Every join is judged by the actual distance
                   between the two concrete stops: a distant
                   namesake of the alighting stop (or of a walk
                   pair's endpoint) is a different place, and a
                   stop with no coordinates never joins on its
                   name alone (2026-12-24). */
                if(tfPlaceFar(L.svc, L.svc.names[xi], cSvc, cSvc.names[cIdx], gg.walk, xi, cIdx)) continue;
                if(!destSet.has(cSvc)) continue;
                if(cSvc.route === L.svc.route && cSvc.dest === L.svc.dest && Math.abs(cSvc.org - L.svc.org) <= 2) continue;
                var t2 = cSvc.times[cIdx];
                if(t2 - arrT > 300) break;
                if(mode === "arr" && t2 > tMins) break;
                var dup2 = false;
                for(var dt2 = -2; dt2 <= 2 && !dup2; dt2++)
                  if(seen2.has(cSvc.route + "|" + cSvc.dest + "|" + (t2 + dt2))) dup2 = true;
                if(dup2) continue;
                var di2 = tfDestIdx(cSvc, cIdx, dBase, dExact, isDestSet, dWard);
                if(di2 < 0) continue;
                seen2.add(cSvc.route + "|" + cSvc.dest + "|" + t2);
                var it2 = mkItin([{ svc: L.svc, fi: L.oi, ti: xi }, { svc: cSvc, fi: cIdx, ti: di2 }], L.svc.names[xi], t2 - arrT);
                if(gg.walk){ it2.xfers[0].walk = gg.walk; it2.xfers[0].walkTo = cSvc.names[cIdx]; it2.xfers[0].wait = (t2 - arrT) - gg.walk; it2.wait = it2.xfers[0].wait; it2.walk = gg.walk; it2.walkTo = cSvc.names[cIdx]; }
                xfers.push(it2);
                if(it2.arr < bestArr) bestArr = it2.arr;
                taken++;
              }
            });
          });
        }
      }
      pool = xfers.filter(modeOk);
      isXfer = pool.length > 0;
    }
    if(!pool.length){
      /* Deep search: journeys with any number of transfers (the user
         asked for no low transfer cap). Only used when no direct or
         one-transfer journey exists at this time. */
      var deep = tfDeepSearch(net, legs1, oBase, oExact, oWard, dBase, dExact, isDestSet, dWard, mode, tMins, opOk);
      if(deep && modeOk(deep)){ pool = [deep]; isXfer = true; }
    }
    if(!pool.length) return withMeta({ error: "none" });
    /* One physical bus can carry two route names (through
       services: the 13:20 Tama-Plaza Narita bus is both
       成田新百合線 and 成田たまプラ線 in the collected entries),
       and joint-operation duplicates list the same departure
       under two operators — both showed as two identical
       itineraries (audit 2026-12-12). Collapse itineraries
       whose legs board/alight at the same stops at the same
       times, whatever route name each copy carries. */
    /* The same pair of buses also surfaces once per shared stop
       the rider could change at （新25 -> 生01 via 田園調布学園大学前 /
       潮見台 / かわさき記念病院前， all 21:35 -> 22:12): identical
       departure, arrival and route sequence, so keep one — the
       latest change point, i.e. the shortest wait (audit
       2026-12-12). */
    function itinKeys(it){
      return [
        it.dep + "|" + it.arr + "|" +
          it.legs.map(function(leg){ return leg.svc.route; }).join(">"),
        it.legs.map(function(leg){
          return leg.svc.names[leg.fi] + "@" + leg.svc.times[leg.fi] + ">" +
            leg.svc.names[leg.ti] + "@" + leg.svc.times[leg.ti];
        }).join("|")
      ];
    }
    var itinBest = {};
    pool.forEach(function(it){
      var wait = 0;
      for(var wi = 1; wi < it.legs.length; wi++)
        wait += it.legs[wi].svc.times[it.legs[wi].fi] -
          it.legs[wi - 1].svc.times[it.legs[wi - 1].ti];
      it._wait = wait;
      itinKeys(it).forEach(function(k){
        if(!itinBest[k] || wait < itinBest[k]._wait) itinBest[k] = it;
      });
    });
    pool = pool.filter(function(it){
      return itinKeys(it).every(function(k){ return itinBest[k] === it; });
    });
    if(mode === "dep") pool.sort(function(a, b){ return (a.arr - b.arr) || (a.dep - b.dep); });
    else if(mode === "arr") pool.sort(function(a, b){ return (b.dep - a.dep) || (b.arr - a.arr); });
    else if(mode === "first") pool.sort(function(a, b){ return (a.dep - b.dep) || (a.arr - b.arr); });
    else pool.sort(function(a, b){ return (b.arr - a.arr) || (b.dep - a.dep); });
    return withMeta({ list: pool.slice(0, (mode === "last" || mode === "first") ? 2 : 4), isXfer: isXfer,
      past: mode === "last" && isToday && !catchable(pool[0].dep),
      pastFirst: mode === "first" && isToday && !catchable(pool[0].dep) });
  }
  /* Multi-transfer search with no low cap on the number of
     transfers (user request 2026-12-07): Dijkstra over the timed
     run network — forward (earliest arrival) for "dep" / "first"
     mode, backward (latest feasible departure) for "arr" / "last".
     TF_WALK_PAIRS stops act as edges costing their walking
     minutes. Returns a single itinerary or null. */
  function tfDeepSearch(net, legs1, oBase, oExact, oWard, dBase, dExact, isDestSet, dWard, mode, tMins, opOk){
    function nameIsDest(nm, svc){
      if(dWard && aiNameCore(aiNorm(nm)) === aiNameCore(aiNorm(dBase)) && !tfWardOk(svc, nm, dWard)) return false;
      return tfDestNameEq(dBase, dExact, nm, svc);
    }
    function nameIsOrigin(nm, svc){
      if(oWard && aiNameCore(aiNorm(nm)) === aiNameCore(aiNorm(oBase)) && !tfWardOk(svc, nm, oWard)) return false;
      /* Same walk-pair treatment as the destination side
         (tfDestNameEq): either name of a verified same-place
         pair counts as the origin （三軒茶屋駅 ⇔ 三軒茶屋). */
      return tfDestNameEq(oBase, oExact, nm, svc);
    }
    /* Boarding candidates at a node: ONE departure per pattern
       (the first catchable one going forward, the last feasible
       one going backward). A later bus on the same stop sequence
       is dominated by the earliest one, so expanding every
       departure of the day at every node — the old behaviour —
       only burned time and memory until the page was killed
       and reloaded (user report 2026-12-12, 長沢中学校下 →
       安行出羽). Walk-pair groups keep the far-namesake guard. */
    function patternCands(key, name, refSvc, forward, tt, isOrg, excludeSvc){
      var groups = tfJoinGroups(net, key, name);
      var out = [];
      groups.forEach(function(gg){
        var gap = gg.walk ? gg.walk : (forward && !isOrg ? 1 : 0);
        gg.groups.forEach(function(g){
          var pos = forward ? tfGroupFirst(net, g, tt + gap) : tfGroupLast(net, g, tt - gg.walk);
          var step = forward ? 1 : -1;
          for(var pi = pos, tries = 0; pi >= 0 && pi < g.list.length && tries < 8; pi += step, tries++){
            var svc = tfCodeSvc(net, g.list[pi]);
            if(svc === excludeSvc) continue;
            if(!opOk(svc)) continue;
            /* Every join is judged by the actual distance
               between the two concrete stops (2026-12-24):
               near spelling variants of one place reconnect,
               far namesakes never join, and a stop with no
               coordinates never joins on its name alone.
               Boarding at the journey's own origin / alighting
               at its destination node under the node's own key
               is the one softer case — that place is the one
               the user named (the ambiguity picker separates
               same-name places before the search), so an
               unresolvable coordinate there does not refuse its
               own services — but a stop that DOES resolve far
               from the node's place is a different same-name
               stop sharing the key and is still refused
               (tfPlaceFarKnown). */
            if((gg.sameKey && (isOrg || !refSvc))
               ? tfPlaceFarKnown(refSvc, name, svc, svc.names[g.idx], gg.walk, null, g.idx)
               : tfPlaceFar(refSvc, name, svc, svc.names[g.idx], gg.walk, null, g.idx)) continue;
            out.push({ svc: svc, idx: g.idx, walk: gg.walk });
            break;
          }
        });
      });
      return out;
    }
    var TF_BUDGET_MS = 5000, TF_MAX_LEGS = 14;
    function buildItin(edges){
      var legs = [], xfers = [];
      edges.forEach(function(e){
        var last = legs[legs.length - 1];
        if(last && last.svc === e.svc){ last.ti = e.ti; return; }
        if(last) xfers.push({ name: last.svc.names[last.ti], wait: e.svc.times[e.fi] - last.svc.times[last.ti] - (e.walk || 0), walk: e.walk || 0, walkTo: e.walk ? e.walkTo : null });
        legs.push({ svc: e.svc, fi: e.fi, ti: e.ti });
      });
      if(!legs.length) return null;
      return { legs: legs, dep: legs[0].svc.times[legs[0].fi], arr: legs[legs.length - 1].svc.times[legs[legs.length - 1].ti],
        xfer: xfers.length ? xfers[0].name : null, wait: xfers.length ? xfers[0].wait : 0,
        walk: xfers.length ? xfers[0].walk : 0, walkTo: xfers.length ? xfers[0].walkTo : null, xfers: xfers };
    }
    function mkHeap(cmp){
      var h = [];
      return {
        size: function(){ return h.length; },
        push: function(it){ h.push(it); var i = h.length - 1; while(i > 0){ var p = (i - 1) >> 1; if(!cmp(h[i], h[p])) break; var tmp = h[p]; h[p] = h[i]; h[i] = tmp; i = p; } },
        pop: function(){ var top = h[0], last = h.pop(); if(h.length){ h[0] = last; var i = 0; for(;;){ var l = 2 * i + 1, r = l + 1, m = i; if(l < h.length && cmp(h[l], h[m])) m = l; if(r < h.length && cmp(h[r], h[m])) m = r; if(m === i) break; var tmp = h[m]; h[m] = h[i]; h[i] = tmp; i = m; } } return top; }
      };
    }
    /* Transfer penalty for the deep search's node labels, in
       minutes per boarding: a label's cost is its time plus
       TF_LEG_PEN per leg ridden, and the cheapest-cost label
       owns its node. Pure earliest-arrival labels let a path
       that saves a few minutes by adding a boarding own an
       intermediate node outright and kill the through ride
       that reaches the same onward bus — 二子玉川 → 池袋駅東口
       alighted the 渋82 at 池尻 (07:40) onto the 渋24 (渋谷
       07:50, one extra boarding) and the 渋82 through ride to
       渋谷 (07:56) never survived the 渋谷 node, even though
       both chains caught the same 池86 (user report
       2026-12-08). With the penalty, a through ride arriving
       up to TF_LEG_PEN minutes later per saved boarding wins
       the node instead; a genuinely faster connection (more
       than the penalty ahead) still wins on cost. The same
       penalty mirrors into the backward search below. */
    var TF_LEG_PEN = 10;
    if(mode === "dep" || mode === "first"){
      var dist = {}, parent = {}, nodeName = {}, done = {}, originKeys = {};
      /* Node labels are (cheapest cost, earliest arrival,
         fewest legs), cost = arrival + TF_LEG_PEN per boarding:
         on a cost tie the earlier arrival wins, then the path
         with fewer boardings, and a later relaxation with a
         cheaper cost replaces the parent (see the relaxation
         below). The leg count already mattered before the
         penalty: without it, whichever path reached an
         intermediate stop first owned it outright — a path
         arriving at 赤羽 5 minutes earlier via 王子 (two extra
         boardings) beat the 赤51 through ride that caught the
         same onward bus and arrived at the destination at the
         same minute (user report 2026-12-08). */
      var legsAt = {}, costAt = {};
      var heap = mkHeap(function(a, b){ return a[0] !== b[0] ? a[0] < b[0] : (a[1] !== b[1] ? a[1] < b[1] : a[2] < b[2]); });
      legs1.forEach(function(L){
        var k0 = tfSvcStopKey(L.svc, L.oi);
        originKeys[k0] = true; nodeName[k0] = L.svc.names[L.oi];
        if(dist[k0] == null){ dist[k0] = tMins; legsAt[k0] = 0; costAt[k0] = tMins; heap.push([tMins, tMins, 0, k0]); }
      });
      function destHit(key){
        var pp = parent[key];
        if(!pp) return false;
        /* nameIsDest already covers walk-paired poles of the
           destination (tfDestNameEq); the old version also
           scanned every departure at every paired stop on
           every node pop. */
        return nameIsDest(nodeName[key], pp.svc);
      }
      var destKey = null, guard = 0, tStartF = Date.now(), horizonF = tMins + 900;
      while(heap.size() && guard++ < 80000){
        if((guard & 511) === 0 && Date.now() - tStartF > TF_BUDGET_MS) break;
        var cur = heap.pop(), tt = cur[1], key = cur[3];
        if(done[key]) continue;
        if(cur[0] !== costAt[key] || tt !== dist[key] || cur[2] !== legsAt[key]) continue; /* stale heap entry */
        done[key] = true;
        if(!originKeys[key] && destHit(key)){ destKey = key; break; }
        if(legsAt[key] >= TF_MAX_LEGS) continue;
        var isOrg = !!originKeys[key];
        patternCands(key, nodeName[key], parent[key] ? parent[key].svc : (legs1[0] ? legs1[0].svc : null),
          true, tt, isOrg, parent[key] ? parent[key].svc : null).forEach(function(en){
          var svc = en.svc;
          for(var j = en.idx + 1; j < svc.names.length; j++){
            if(svc.times[j] == null) continue;
            if(svc.times[j] > horizonF) break;
            var yk = tfSvcStopKey(svc, j);
            var nl = legsAt[key] + 1;
            var nc = svc.times[j] + nl * TF_LEG_PEN;
            if(costAt[yk] != null && (costAt[yk] < nc || (costAt[yk] === nc && (dist[yk] < svc.times[j] || (dist[yk] === svc.times[j] && legsAt[yk] <= nl))))) continue;
            dist[yk] = svc.times[j]; legsAt[yk] = nl; costAt[yk] = nc; nodeName[yk] = svc.names[j];
            parent[yk] = { svc: svc, fi: en.idx, ti: j, from: key, walk: en.walk, walkTo: svc.names[en.idx] };
            delete done[yk]; /* a cheaper-cost path may still improve its onward legs */
            heap.push([nc, svc.times[j], nl, yk]);
          }
        });
      }
      if(!destKey) return null;
      var edgesF = [], kk = destKey;
      while(parent[kk]){ var pf = parent[kk]; edgesF.unshift({ svc: pf.svc, fi: pf.fi, ti: pf.ti, walk: pf.walk, walkTo: pf.walkTo }); kk = pf.from; }
      return buildItin(edgesF);
    }
    /* Backward search for "arr" (arrive by tMins) and "last"
       (latest departure of the day): lim[k] is the latest time we
       may be at node k and still reach the destination. */
    var L0 = mode === "arr" ? tMins : 9999;
    var lim = {}, parR = {}, nodeNameR = {}, doneR = {}, destKeys = {};
    /* Mirror of the forward labels, with the same transfer
       penalty: cost = TF_LEG_PEN per boarding − time (cheapest
       wins; on a cost tie the later feasible time wins, then
       fewer boardings), so a through ride is never displaced
       by a fragmented one that merely ties it — or beats it
       by less than the penalty per extra boarding. */
    var legsR = {}, costRAt = {};
    var heapR = mkHeap(function(a, b){ return a[0] !== b[0] ? a[0] < b[0] : (a[1] !== b[1] ? a[1] > b[1] : a[2] < b[2]); });
    var seedSvcs = isDestSet
      ? tfCandSvcs(net, AI_DEST_SET_STOPS.map(function(s){ return tfKeyOf(s); }), [])
      : (dExact ? tfCandSvcs(net, tfPhraseCores(dBase), tfPhraseFulls(dBase)) : net.svcs);
    seedSvcs.forEach(function(svc){
      if(!opOk(svc)) return;
      svc.names.forEach(function(nm, ix){
        if(svc.times[ix] == null) return;
        if(nameIsDest(nm, svc)){
          var k = tfSvcStopKey(svc, ix);
          destKeys[k] = true; nodeNameR[k] = nm;
          if(lim[k] == null){ lim[k] = L0; legsR[k] = 0; costRAt[k] = -L0; heapR.push([-L0, L0, 0, k]); }
        }
      });
    });
    function originHit(key){
      var pr = parR[key];
      if(!pr) return false;
      return nameIsOrigin(nodeNameR[key], pr.svc);
    }
    var orgKey = null; guard = 0;
    var tStartR = Date.now(), horizonR = mode === "arr" ? tMins - 900 : -9999;
    while(heapR.size() && guard++ < 80000){
      if((guard & 511) === 0 && Date.now() - tStartR > TF_BUDGET_MS) break;
      var curR = heapR.pop(), lk = curR[3];
      if(doneR[lk]) continue;
      if(curR[0] !== costRAt[lk] || curR[1] !== lim[lk] || curR[2] !== legsR[lk]) continue; /* stale heap entry */
      doneR[lk] = true;
      if(originHit(lk)){ orgKey = lk; break; }
      var limY = lim[lk];
      if(legsR[lk] >= TF_MAX_LEGS) continue;
      patternCands(lk, nodeNameR[lk], parR[lk] ? parR[lk].svc : null,
        false, limY, false, parR[lk] ? parR[lk].svc : null).forEach(function(en){
        var svc = en.svc, c = en;
        /* Never board the same physical departure twice in one
           itinerary (the forward search above has the same rule):
           without it, the backward search chains a departure
           through its own terminus and buildItin merges the two
           rides into one impossible through leg. The case the user
           reported (2026-12-07): Tokyu 黒09 cannot be ridden
           through 目黒駅前 — every passenger alights there — but a
           黒09 loop departure chained through its 目黒駅前 terminus
           (arrive on the loop's last stop, "continue" on the same
           departure from its first stop) was presented as one
           direct ride spanning Meguro. (patternCands excludes
           the already-ridden departure.) */
        for(var i2 = 0; i2 < c.idx; i2++){
          if(svc.times[i2] == null) continue;
          if(svc.times[i2] < horizonR) continue;
          var xk = tfSvcStopKey(svc, i2);
          var nlR = legsR[lk] + 1;
          var ncR = nlR * TF_LEG_PEN - svc.times[i2];
          if(costRAt[xk] != null && (costRAt[xk] < ncR || (costRAt[xk] === ncR && (lim[xk] > svc.times[i2] || (lim[xk] === svc.times[i2] && legsR[xk] <= nlR))))) continue;
          lim[xk] = svc.times[i2]; legsR[xk] = nlR; costRAt[xk] = ncR; nodeNameR[xk] = svc.names[i2];
          parR[xk] = { svc: svc, fi: i2, ti: c.idx, to: lk, walkNext: en.walk };
          delete doneR[xk]; /* a cheaper-cost path may still improve its onward legs */
          heapR.push([ncR, svc.times[i2], nlR, xk]);
        }
      });
    }
    if(!orgKey) return null;
    var raw = [], k2 = orgKey;
    while(parR[k2]){ var pr2 = parR[k2]; raw.push({ svc: pr2.svc, fi: pr2.fi, ti: pr2.ti, walkNext: pr2.walkNext }); k2 = pr2.to; }
    var edgesR = raw.map(function(e, i){
      var w = i > 0 ? raw[i - 1].walkNext : 0;
      return { svc: e.svc, fi: e.fi, ti: e.ti, walk: w, walkTo: w ? e.svc.names[e.fi] : null };
    });
    return buildItin(edgesR);
  }
  /* One leg = its own block, boarding stop on the first line and
     alighting stop on the second — no arrow connectors anywhere in
     the transfer results (user request 2026-12-07: split the route
     display into one line per leg instead of chaining with →). */
  /* Fares (user request 2026-12-08): only amounts confirmed from
     official published fares or recorded in the collected data
     itself — never estimated. Flat-fare operators use their
     confirmed flat fare (cash and IC are kept separately —
     they differ for 東急バス); a fare printed in a service's collected via
     label (the Hitachi liners' 運賃大人230円, the K-bus 運賃100円)
     is read from that label; the Yamayuri-go amount and its
     cash-only rule come from the collected-data note the AI search
     already carries. Zone / distance-fare operators with no fare
     in the collected data stay 運賃不明. Late-night services
     charge double, as the boards themselves state. Airport /
     highway services are distance-priced with no fare in the
     data, so they stay unknown too. */
  /* Confirmed fares (user-provided, 2026-12-08):
     小田急バス 現金・ICとも250円、1日乗車券780円。
     東急バス IC 240円・現金 250円、1日乗車券560円。
     国際興業バス 東京都内は240円均一、埼玉県内は区間制で
     初乗り240円のみ判明 — 区間運賃が分からない区間は
     「運賃不明」とせず、初乗り額を下限として区間ごとに
     「240円以上」、合計でも下限として合算して「○○円以上」
     と表示する（ユーザー仕様 2026-12-08）。1日乗車券800円。
     赤21（赤羽駅発・鳩ヶ谷方面）は赤羽発でも東京都内均一では
     なく埼玉県内側の区間制として扱う（ユーザー訂正
     2026-12-08）。赤20（川口市立医療センター行）も埼玉県内へ
     入るため同様に区間制とする。
     川崎市バス 運賃220円（均一）、1日乗車券550円
     （ユーザー提供 2026-12-08）。
     Officially confirmed 2026-12-08 from operator / MLIT
     releases (all amounts adult, cash and IC are the same
     unless noted):
     川崎鶴見臨港バス 川崎市内・横浜市内の均一区間 240円
     (2025-03-18 revision, Keikyu Group release).
     横浜市営バス 均一 220円、バス1日乗車券 600円
     (Yokohama City Transportation Bureau). ベイサイドブルーは
     完全キャッシュレスで現金不可 (same source).
     京王バス 都区内地区 均一 230円 (2024-03-16 revision,
     Keio Bus release); IC都区内一日乗車券 600円.
     京急バス (2026-03-18 revision, Keikyu release): route 110
     is the Yokohama-city flat section, 240円; 川76・川77 are
     the Keihin (Kawasaki) flat section, 250円. Its airport /
     highway services stay unknown.
     Zone (distance) operators — only the official first-ride
     fare is confirmed, so they use the same lower-bound
     「○○円以上」spec as Kokusai's Saitama services:
     神奈川中央交通 対キロ初乗り 230円 (2026-04-04 revision,
     Kanachu release; its Yokohama flat block is 240円, so 230
     is a safe lower bound for every Kanachu leg),
     相鉄バス 対キロ初乗り 220円 (2025-03-15 revision, Sotetsu
     release; its Yokohama flat section is 240円, likewise a
     safe lower bound), 東武バス 埼玉県内 初乗り 200円
     (2023-07-22 revision, Tobu Bus Group release).
     稲城市iバス (Aコース・南観光交通) 200円・現金のみ
     (Inagi City official guide). Services whose collected via
     label says 無料 (日の丸 丸の内シャトル, JR竹芝水素シャトルバス) cost 0円.
     西武バス has no collected services yet; its official
     figures (Seibu release: 都区内均一 230円 from 2025-06-01,
     多摩・埼玉県内は区間制で初乗り 200円) are registered by
     name above so any future Seibu leg prices at the 200円
     lower bound instead of 不明.
     京急バスの残りの一般路線は対キロ区間制で初乗り 220円
     (2026-03-18 revision, Keikyu release) を下限とする。
     Still unknown (no officially confirmable single amount in
     the collected scope): JRバス高速便 (distance fares), the
     あじさい号 community bus, airport limousines. */
  var TF_OP_FARES = {
    odakyu: { cash: 250, ic: 250 },
    tokyu: { cash: 250, ic: 240 },
    toei: { cash: 210, ic: 210 },
    city: { cash: 220, ic: 220 },
    rinko: { cash: 240, ic: 240 },
    yokocity: { cash: 220, ic: 220 },
    keio: { cash: 230, ic: 230 },
    kbus: { cash: 100, ic: 100 },
    brt: { cash: 220, ic: 220 },
    km: { cash: 220, ic: 220 }
  };
  var TF_FARE_BY_NAME = {
    "小田急バス": { cash: 250, ic: 250 },
    "東急バス": { cash: 250, ic: 240 },
    "都営バス": { cash: 210, ic: 210 },
    "川崎市バス": { cash: 220, ic: 220 },
    "臨港バス": { cash: 240, ic: 240 },
    "横浜市営バス": { cash: 220, ic: 220 },
    "京王バス": { cash: 230, ic: 230 },
    "Kバス": { cash: 100, ic: 100 },
    "東京BRT": { cash: 220, ic: 220 }
  };
  /* Zone-fare operators whose official first-ride fare is
     confirmed: a leg is priced at that lower bound and shown
     as 「○○円以上」 (same spec as Kokusai Saitama). */
  var TF_OP_ZONE_FIRST = { kanachu: 230, sotetsu: 220, tobu: 200, enoden: 240 };
  var TF_ZONE_FIRST_BY_NAME = { "神奈川中央交通": 230, "相鉄バス": 220, "東武バス": 200, "西武バス": 200, "江ノ電バス": 240 };
  var TF_KOKUSAI_TOKYO = { cash: 240, ic: 240 };
  var TF_KOKUSAI_FIRST = 240;
  /* 国際興業バスの埼玉県内（区間制）系統かどうか。川口・
     西川口・岩槻を拠点とする 川／西川／岩 系統は埼玉県内の
     区間制。赤羽発でも埼玉県内へ入る 赤20・赤21 も区間制。
     それ以外の国際興業バス（池・高・練・光・その他の赤系統）
     は東京都内均一240円。 */
  function tfKokusaiZone(s){
    if(s.opKey !== "kokusai" && s.opName !== "国際興業バス") return false;
    var r = s.route || "";
    if(/^(川|西川|岩)/.test(r)) return true;
    if(/^赤2[01](-.*)?$/.test(r)) return true;
    return false;
  }
  /* Day passes with a confirmed price. When one operator's
     legs alone cost more than its day pass, the result says
     the pass is cheaper. Zone-fare legs count at their
     first-ride lower bound （初乗り額×乗車回数）: the note only
     fires when even that lower bound already exceeds the pass
     price, so the claim never rests on an unconfirmed fare. */
  var TF_DAY_PASSES = {
    toei: { name: "都営バス一日乗車券", price: 500 },
    tokyu: { name: "東急バス一日乗車券", price: 560 },
    odakyu: { name: "小田急バス一日乗車券", price: 780 },
    city: { name: "川崎市バス一日乗車券", price: 550 },
    yokocity: { name: "横浜市営バス1日乗車券", price: 600 },
    keio: { name: "京王バス IC都区内一日乗車券", price: 600 },
    kokusai: { name: "国際興業バス一日乗車券", price: 800 },
    enoden: { name: "江ノ電バスのり旅きっぷ", price: 800 }
  };
  var TF_DAY_PASS_BY_NAME = {
    "都営バス": { name: "都営バス一日乗車券", price: 500 },
    "東急バス": { name: "東急バス一日乗車券", price: 560 },
    "小田急バス": { name: "小田急バス一日乗車券", price: 780 },
    "川崎市バス": { name: "川崎市バス一日乗車券", price: 550 },
    "横浜市営バス": { name: "横浜市営バス1日乗車券", price: 600 },
    "京王バス": { name: "京王バス IC都区内一日乗車券", price: 600 },
    "国際興業バス": { name: "国際興業バス一日乗車券", price: 800 },
    "江ノ電バス": { name: "江ノ電バスのり旅きっぷ", price: 800 }
  };
  function tfLegFare(s, leg){
    if(s.airport) return null;
    var f = null;
    if(s.route === "山ゆり号") f = { cash: 280, ic: null };
    else if(s.route === "直通" && /川崎病院/.test(s.via || ""))
      f = { cash: 100, ic: 100 }; /* 川崎病院線ワンコインバス */
    else if(s.opKey === "rinko" && s.route === "空84" && leg && s.names){
      /* 羽田連絡線: 川崎市内〜羽田空港第3ターミナル 300円、
         それ以外（天空橋駅〜羽田等）240円 (2024-09-01改定). */
      var haneda = s.names.indexOf("羽田空港（第3ターミナル）");
      var bound = s.names.indexOf("キングスカイフロント東");
      var a = Math.min(leg.fi, leg.ti), b = Math.max(leg.fi, leg.ti);
      var toHaneda = haneda >= 0 && bound >= 0 &&
        ((a <= bound && b === haneda) || (b >= bound && a === haneda));
      f = toHaneda ? { cash: 300, ic: 300 } : { cash: 240, ic: 240 };
    }
    else if(isHachiRoute(s.route)) f = { cash: 100, ic: 100 };
    else if(/無料/.test(s.via || "")) f = { cash: 0, ic: 0 };
    else if(s.route === "iバス") f = { cash: 200, ic: null };
    else if(s.route === "東武動物公園シャトルバス") f = { cash: 220, ic: 220 };
    else if(s.route === "ズーラシア園内バス") f = { cash: 200, ic: null };
    else if(s.route === "アニ丸ぶ～ぶ～") f = { cash: 200, ic: null };
    else if(s.route === "ベイサイドブルー") f = { cash: null, ic: 220 };
    else if(s.opKey === "keikyu" || s.opName === "京急バス"){
      if(s.route === "110") f = { cash: 240, ic: 240 };
      else if(/^川7[67]/.test(s.route || "") || /^空51/.test(s.route || "")) f = { cash: 250, ic: 250 };
      else return { zone: true, first: 220, note: "区間制" };
    }
    else {
      var vm = /運賃(?:大人)?(\d+)円/.exec(s.via || "");
      if(vm){
        var amt = +vm[1];
        f = /現金不可|完全キャッシュレス/.test(s.via) ? { cash: null, ic: amt } : { cash: amt, ic: amt };
      } else if(s.opKey === "kokusai" || s.opName === "国際興業バス"){
        if(tfKokusaiZone(s)) return { zone: true, first: TF_KOKUSAI_FIRST, note: "埼玉県内・区間制" };
        f = { cash: TF_KOKUSAI_TOKYO.cash, ic: TF_KOKUSAI_TOKYO.ic };
      } else {
        var zf = TF_OP_ZONE_FIRST[s.opKey] != null ? TF_OP_ZONE_FIRST[s.opKey] : TF_ZONE_FIRST_BY_NAME[s.opName];
        if(zf != null) return { zone: true, first: zf, note: "区間制" };
        var flat = TF_OP_FARES[s.opKey] != null ? TF_OP_FARES[s.opKey] : TF_FARE_BY_NAME[s.opName];
        if(flat != null) f = { cash: flat.cash, ic: flat.ic };
      }
    }
    if(!f) return null;
    if(s.night) f = { cash: f.cash == null ? null : f.cash * 2, ic: f.ic == null ? null : f.ic * 2 };
    return f;
  }
  /* Route total per payment method. A method total is null when
     some leg cannot be paid that way at all (a cashless leg for
     cash, the cash-only Yamayuri-go for IC); unknown marks a leg
     whose fare has no confirmed amount at all. Zone-fare legs
     （国際興業バス埼玉県内）are different: their first-ride fare
     is a confirmed LOWER bound, so it is added into the total
     and the total is shown as 「○○円以上」 (zone flag) instead
     of 運賃不明 — per-leg they likewise show 「240円以上」. */
  function tfItinFare(it){
    var cash = 0, ic = 0, unknown = false, plainUnknown = false, zone = false, anyKnown = false, cashNg = false, icNg = false;
    it.legs.forEach(function(leg){
      var f = tfLegFare(leg.svc, leg);
      if(!f){ unknown = true; plainUnknown = true; return; }
      if(f.zone){
        zone = true; anyKnown = true;
        cash += f.first; ic += f.first;
        return;
      }
      anyKnown = true;
      if(f.cash == null) cashNg = true; else cash += f.cash;
      if(f.ic == null) icNg = true; else ic += f.ic;
    });
    return { cash: cashNg ? null : cash, ic: icNg ? null : ic, unknown: unknown, plainUnknown: plainUnknown, zone: zone, anyKnown: anyKnown };
  }
  function tfFareLineHtml(it){
    var f = tfItinFare(it);
    if(!f.anyKnown) return '<div class="tf-fare-line">運賃 <span class="tf-fare-unk">不明</span></div>';
    var over = f.zone ? '以上' : '';
    var h = '<div class="tf-fare-line">運賃 現金 ' + (f.cash == null ? '<span class="tf-fare-unk">不可</span>' : f.cash + '円' + over) +
      ' ・ IC ' + (f.ic == null ? '<span class="tf-fare-unk">不可</span>' : f.ic + '円' + over);
    if(f.plainUnknown) h += ' <span class="tf-fare-unk">（＋運賃不明の区間）</span>';
    return h + '</div>';
  }
  function tfLegFareText(s, leg){
    var f = tfLegFare(s, leg);
    if(!f) return "運賃不明";
    if(f.zone) return "運賃 現金" + f.first + "円以上 ・ IC " + f.first + "円以上（" + (f.note || "区間制") + "）";
    return "運賃 " + (f.cash == null ? "現金不可" : "現金" + f.cash + "円") + " ・ " + (f.ic == null ? "IC不可" : "IC " + f.ic + "円");
  }
  function tfPassNoteHtml(it){
    var subs = {};
    it.legs.forEach(function(leg){
      var s = leg.svc;
      var p = TF_DAY_PASSES[s.opKey] || TF_DAY_PASS_BY_NAME[s.opName];
      if(!p) return;
      var f = tfLegFare(s);
      if(!f) return;
      var sub = subs[p.name] || (subs[p.name] = { pass: p, cash: 0, ic: 0, cashNg: false, icNg: false });
      if(f.zone){ sub.cash += f.first; sub.ic += f.first; return; }
      if(f.cash == null) sub.cashNg = true; else sub.cash += f.cash;
      if(f.ic == null) sub.icNg = true; else sub.ic += f.ic;
    });
    var h = "";
    Object.keys(subs).forEach(function(k){
      var sub = subs[k];
      if((!sub.cashNg && sub.cash > sub.pass.price) || (!sub.icNg && sub.ic > sub.pass.price))
        h += '<div class="tf-pass-note">' + esc(sub.pass.name) + '（' + sub.pass.price + '円）を買う方が安くなります</div>';
    });
    return h;
  }
  /* Result ordering (user request 2026-12-08): 早い = earliest
     arrival, 安い = lowest confirmed fare total (a route with any
     unconfirmed leg sorts last), 楽 = fewest transfers. null keeps
     the search's own order. Session-only UI state. */
  var tfSortMode = null;
  function tfApplySort(list){
    var out = list.slice();
    if(tfSortMode === "fast") out.sort(function(a, b){ return (a.arr - b.arr) || (a.dep - b.dep); });
    else if(tfSortMode === "easy") out.sort(function(a, b){ return (a.legs.length - b.legs.length) || (a.arr - b.arr) || (a.dep - b.dep); });
    else if(tfSortMode === "cheap") out.sort(function(a, b){
      function key(it){
        var f = tfItinFare(it);
        if(f.unknown || !f.anyKnown) return Infinity;
        var vs = [];
        if(f.cash != null) vs.push(f.cash);
        if(f.ic != null) vs.push(f.ic);
        return vs.length ? Math.min.apply(null, vs) : Infinity;
      }
      var ka = key(a), kb = key(b);
      if(ka !== kb) return ka - kb;
      return (a.arr - b.arr) || (a.dep - b.dep);
    });
    return out;
  }
  function tfLegHtml(leg){
    var s = leg.svc;
    return '<div class="tf-leg"><div class="tf-leg-row"><span class="route-badge ' + s.cls + '">' + esc(routeDisp(s.route)) + '</span>' +
      '<span class="tf-stop">' + esc(tfDispName(s, s.names[leg.fi])) + stopNoteHtml(s.names[leg.fi], s.opKey) + '</span> <span class="tf-t mono">' + fmtMins(s.times[leg.fi]) + ' 発</span></div>' +
      '<div class="tf-leg-row"><span class="tf-stop">' + esc(tfDispName(s, s.names[leg.ti])) + stopNoteHtml(s.names[leg.ti], s.opKey) + '</span> <span class="tf-t mono">' + fmtMins(s.times[leg.ti]) + ' 着</span></div></div>';
  }
  var tfLastRes = null, tfOpenIdx = -1, tfOpenLeg = -1;
  /* Saved itineraries (user request 2026-12-08): 「保存する」 keeps a
     searched route in tfSaved so it can be looked back at later.
     Session-only, in memory — nothing is written to storage, so the
     saved routes last while this page stays open (the saved section
     says so next to its heading). */
  var tfSaved = [], tfSavedOpen = -1, tfSavedSeq = 0, tfLastQuery = null;
  function tfDiaNoteHtml(res){
    if(!res || !res.dia) return "";
    return '<div class="tf-dia-note">' + esc(res.dateLabel || "") + " ・ " + esc(diaLabel(res.dia)) + (res.holName ? "（" + esc(res.holName) + "）" : "") + "</div>" + (res.nyText ? '<div class="tf-dia-note">' + esc(res.nyText) + "</div>" : "")
      + (res.yamaOff ? '<div class="tf-dia-note">山ゆり号は' + esc(res.yamaOffDay || "この日") + 'は運休です（月・火・木・金のみ運行）</div>' : "");
  }
  function tfRender(res, oTxt, dTxt, mode){
    var box = document.getElementById("tfResults");
    if(!box) return;
    tfLastRes = null; tfOpenIdx = -1; tfOpenLeg = -1;
    /* A fresh search starts on 早い for departure searches — that
       ordering is exactly the order tfSearch already returns, so
       nothing moves; the other modes keep the search's own order
       until the user picks a sort. */
    tfSortMode = mode === "dep" ? "fast" : null;
    if(res.error === "ambig"){
      var ambSide = res.ambigSide === "dest" ? "目的地" : "出発のバス停";
      box.innerHTML = tfDiaNoteHtml(res) + '<div class="tf-msg">「' + esc(res.ambigName) + '」が複数あります。' + ambSide + 'はどちらですか？</div>' +
        '<div class="tf-ambig">' + res.ambigCands.map(function(c){
          return '<button type="button" class="tf-ambig-btn" data-tfambig="' + esc(res.ambigSide) + '" data-tfambigval="' + esc(c) + '">' + esc(aiDisp(c)) + '</button>';
        }).join("") + '</div>';
      return;
    }
    if(res.error){
      var msg = res.error === "same" ? '出発と目的地が同じバス停（' + esc(oTxt) + '）です。'
        : res.error === "origin" ? '出発のバス停「' + esc(oTxt) + '」が見つかりません（未収録）'
        : res.error === "dest" ? '目的地「' + esc(dTxt) + '」が見つかりません（未収録）'
        : 'この時刻では ' + esc(oTxt) + ' から ' + esc(dTxt) + ' への便がありません。本日は運行終了の時間帯か、時刻の指定をご確認ください（「始発」「終バス」でも調べられます）。';
      box.innerHTML = tfDiaNoteHtml(res) + '<div class="tf-msg">' + msg + '</div>';
      return;
    }
    tfLastRes = res;
    tfLastQuery = { from: oTxt, to: dTxt, mode: mode };
    tfRenderList();
  }
  function tfRenderList(){
    var box = document.getElementById("tfResults");
    if(!box || !tfLastRes) return;
    var res = tfLastRes, html = tfDiaNoteHtml(res);
    if(res.list.length >= 1){
      html += '<div class="tf-sort" role="group" aria-label="経路の並び替え"><span class="tf-sort-label">並び替え</span>' +
        [["fast", "早い（到着順）"], ["cheap", "安い（運賃順）"], ["easy", "楽（乗り換え回数が少ない順）"]].map(function(o){
          var on = tfSortMode === o[0];
          return '<button type="button" class="tf-sort-btn' + (on ? ' active' : '') + '" data-tfsort="' + o[0] + '" aria-pressed="' + (on ? "true" : "false") + '">' + o[1] + '</button>';
        }).join("") + '</div>';
    }
    tfApplySort(res.list).forEach(function(it, ii){
      html += '<div class="tf-itin" data-tfitin="' + ii + '" role="button" tabindex="0" aria-expanded="' + (tfOpenIdx === ii ? "true" : "false") + '"><div class="tf-itin-head">' +
        '<span class="tf-kind' + (it.legs.length > 1 ? '' : ' direct') + '">' + (it.legs.length > 1 ? '乗換' + (it.legs.length - 1) + '回' : '直行') + '</span>' +
        '<span class="tf-sum mono">' + fmtMins(it.dep) + ' 発 ・ ' + fmtMins(it.arr) + ' 着</span>' +
        '<span class="tf-dur">所要 ' + (it.arr - it.dep) + '分</span></div>' +
        tfFareLineHtml(it) + tfPassNoteHtml(it) +
        tfLegHtml(it.legs[0]);
      for(var li2 = 1; li2 < it.legs.length; li2++){
        var xf = (it.xfers && it.xfers[li2 - 1]) || { name: it.xfer, wait: it.wait, walk: it.walk, walkTo: it.walkTo };
        if(xf.walk){
          html += '<div class="tf-wait">' + esc(tfDispName(it.legs[li2 - 1].svc, xf.name)) + stopNoteHtml(xf.name, it.legs[li2 - 1].svc.opKey) + ' で降車 ・ 徒歩 ' + xf.walk + '分 ・ ' + esc(tfDispName(it.legs[li2].svc, xf.walkTo)) + stopNoteHtml(xf.walkTo, it.legs[li2].svc.opKey) + ' で乗り換え ・ 待ち ' + xf.wait + '分</div>';
        } else {
          html += '<div class="tf-wait">' + esc(tfDispName(it.legs[li2 - 1].svc, xf.name)) + stopNoteHtml(xf.name, it.legs[li2 - 1].svc.opKey) + ' で乗り換え ・ 待ち ' + xf.wait + '分</div>';
        }
        html += tfLegHtml(it.legs[li2]);
      }
      if(tfOpenIdx === ii) html += tfDetailHtml(it);
      var isSv = tfIsSaved(it);
      html += '<div class="tf-card-foot"><span class="tf-more">' + (tfOpenIdx === ii ? '詳細を閉じる' : 'タップで詳細') + '</span>' +
        '<button type="button" class="tf-save-btn' + (isSv ? ' is-saved' : '') + '" data-tfsave="' + ii + '"' + (isSv ? ' disabled' : '') + '>' + (isSv ? '保存済み' : '保存する') + '</button></div></div>';
    });
    if(res.past) html += '<div class="tf-note">本日の最終便は発車済みです</div>';
    if(res.pastFirst) html += '<div class="tf-note">本日の始発は発車済みです</div>';
    box.innerHTML = html;
    box.querySelectorAll(".tfd-stops").forEach(function(el){ gradSlice(el, ".tfd-srow", ".tfd-dot"); });
  }
  /* ===== Saved itineraries （保存した経路） ===== */
  function tfSaveSig(q, it){
    if(!q || !it) return "";
    var parts = [q.from, q.to, it.dep, it.arr];
    it.legs.forEach(function(leg){
      var s = leg.svc;
      parts.push(s.route + "@" + s.times[leg.fi] + ":" + s.names[leg.fi] + ">" + s.names[leg.ti]);
    });
    return parts.join("|");
  }
  function tfIsSaved(it){
    var sig = tfSaveSig(tfLastQuery, it);
    if(!sig) return false;
    return tfSaved.some(function(sv){ return sv.sig === sig; });
  }
  /* Legs + transfer waits of one itinerary, the same summary the
     result cards show — shared by the saved cards. */
  function tfItinLegsHtml(it){
    var html = tfLegHtml(it.legs[0]);
    for(var li2 = 1; li2 < it.legs.length; li2++){
      var xf = (it.xfers && it.xfers[li2 - 1]) || { name: it.xfer, wait: it.wait, walk: it.walk, walkTo: it.walkTo };
      if(xf.walk){
        html += '<div class="tf-wait">' + esc(tfDispName(it.legs[li2 - 1].svc, xf.name)) + stopNoteHtml(xf.name, it.legs[li2 - 1].svc.opKey) + ' で降車 ・ 徒歩 ' + xf.walk + '分 ・ ' + esc(tfDispName(it.legs[li2].svc, xf.walkTo)) + stopNoteHtml(xf.walkTo, it.legs[li2].svc.opKey) + ' で乗り換え ・ 待ち ' + xf.wait + '分</div>';
      } else {
        html += '<div class="tf-wait">' + esc(tfDispName(it.legs[li2 - 1].svc, xf.name)) + stopNoteHtml(xf.name, it.legs[li2 - 1].svc.opKey) + ' で乗り換え ・ 待ち ' + xf.wait + '分</div>';
      }
      html += tfLegHtml(it.legs[li2]);
    }
    return html;
  }
  function tfRenderSaved(){
    var box = document.getElementById("tfSavedBox");
    if(!box) return;
    if(!tfSaved.length){ box.innerHTML = ""; return; }
    var html = '<div class="tf-saved-head"><span class="tf-saved-title">保存した経路</span><span class="tf-saved-count">' + tfSaved.length + '件</span><span class="tf-saved-note">このページを開いている間だけ</span></div>';
    tfSaved.forEach(function(sv, si){
      var it = sv.it;
      html += '<div class="tf-itin tf-saved-card" data-tfsavedcard="' + si + '" role="button" tabindex="0" aria-expanded="' + (tfSavedOpen === si ? "true" : "false") + '">' +
        '<div class="tf-saved-route">' + esc(sv.q.from) + ' → ' + esc(sv.q.to) + '</div>' +
        (sv.dateLabel ? '<div class="tf-saved-date">' + esc(sv.dateLabel) + (sv.dia ? ' ・ ' + esc(diaLabel(sv.dia)) : '') + (sv.holName ? '（' + esc(sv.holName) + '）' : '') + '</div>' : '') +
        '<div class="tf-itin-head"><span class="tf-kind' + (it.legs.length > 1 ? '' : ' direct') + '">' + (it.legs.length > 1 ? '乗換' + (it.legs.length - 1) + '回' : '直行') + '</span>' +
        '<span class="tf-sum mono">' + fmtMins(it.dep) + ' 発 ・ ' + fmtMins(it.arr) + ' 着</span>' +
        '<span class="tf-dur">所要 ' + (it.arr - it.dep) + '分</span></div>' +
        tfFareLineHtml(it) + tfPassNoteHtml(it) +
        tfItinLegsHtml(it) +
        (tfSavedOpen === si ? tfDetailHtml(it) : '') +
        '<div class="tf-card-foot"><span class="tf-more">' + (tfSavedOpen === si ? '詳細を閉じる' : 'タップで詳細') + '</span>' +
        '<button type="button" class="tf-del-btn" data-tfdel="' + esc(sv.id) + '">削除</button></div></div>';
    });
    box.innerHTML = html;
    box.querySelectorAll(".tfd-stops").forEach(function(el){ gradSlice(el, ".tfd-srow", ".tfd-dot"); });
  }
  /* NAVITIME-style vertical timeline for one itinerary (user request
     2026-12-07): origin stop + departure time, then per leg the
     operator ・ route ・ destination (the originーterminus
     parenthetical was dropped by user request 2026-12-07) with a
     [始発] mark for services starting at the boarding stop and the
     departure platform when the collected data has one for THAT
     stop, the stops-ridden count and ride minutes; the transfer
     stop shows arrival AND departure times; the final stop carries
     the 着 mark. Tapping a leg's ○駅目 box expands that leg's stops
     with their times. Platform numbers come only from the collected
     board data — never shown for a stop they were not recorded at. */
  /* Operator colour for the detail timeline rail, matching the
     in-vehicle monitor: Odakyu red, Kawasaki City Bus blue, Tokyu
     pink, Toei yellow-green; anything else keeps red (as the
     monitor does). Returned as an inline CSS variable. */
  function tfRailVar(s){
    var c = hachiColorForCls(s.cls) || (typeof RMAP_RAIL !== "undefined" && RMAP_RAIL[s.opKey]) || "#e60012";
    return ' style="--tfd-rail:' + c + '"';
  }
  function tfDetailHtml(it){
    var h = '<div class="tfd">';
    it.legs.forEach(function(leg, li){
      var s = leg.svc;
      if(li === 0){
        h += '<div class="tfd-stop"' + tfRailVar(s) + '><span class="tfd-time mono">' + fmtMins(s.times[leg.fi]) + '</span><span class="tfd-name">' + esc(tfDispName(s, s.names[leg.fi])) + stopNoteHtml(s.names[leg.fi], s.opKey) + '</span></div>';
      }
      var atBoard = tfKeyOf(s.boardName) === tfKeyOf(s.names[leg.fi]);
      var isStart = leg.fi === 0 || (s.startHere && atBoard);
      var cnt = leg.ti - leg.fi, mins = s.times[leg.ti] - s.times[leg.fi];
      h += '<div class="tfd-leg"' + tfRailVar(s) + '><button type="button" class="tfd-count" data-tfdleg="' + li + '" aria-expanded="' + (tfOpenLeg === li ? "true" : "false") + '">' + cnt + '駅目<span class="tfd-mins">' + mins + '分</span><span class="tfd-hint">' + (tfOpenLeg === li ? 'タップで閉じる' : 'タップで途中停留所を表示') + '</span></button>' +
        '<div class="tfd-main"><div class="tfd-route">' + esc(s.route === "た83" ? s.opName + "便" : s.opName) + '・' + esc(routeDisp(s.route)) + '・' + esc(aiDisp(s.dest)) + '行' + (isStart ? ' <span class="tfd-start">[始発]</span>' : '') + '</div>' +
        (s.platNum && atBoard ? '<span class="tfd-plat">発 <b>' + s.platNum + '</b> のりば</span>' : '') +
        '<div class="tfd-fare">' + esc(tfLegFareText(s, leg)) + '</div>' +
        '</div></div>' +
        /* The expanded stop list spans the timeline's full width
           (outside the narrow leg column) so readings and stop
           names do not wrap mid-word. */
        (tfOpenLeg === li ? '<div class="tfd-legstops"' + tfRailVar(s) + '>' + tfLegStopsHtml(leg) + '</div>' : '');
      if(li === it.legs.length - 1){
        h += '<div class="tfd-stop"' + tfRailVar(s) + '><span class="tfd-time mono"><span class="tfd-chaku">着</span>' + fmtMins(s.times[leg.ti]) + '</span><span class="tfd-name">' + esc(tfDispName(s, s.names[leg.ti])) + stopNoteHtml(s.names[leg.ti], s.opKey) + '</span></div>';
      } else {
        var nleg = it.legs[li + 1];
        h += '<div class="tfd-stop"' + tfRailVar(nleg.svc) + '><span class="tfd-time mono">' + fmtMins(s.times[leg.ti]) + '<br>' + fmtMins(nleg.svc.times[nleg.fi]) + '</span><span class="tfd-name">' + esc(tfDispName(s, s.names[leg.ti])) + stopNoteHtml(s.names[leg.ti], s.opKey) + '</span></div>';
      }
    });
    return h + '</div>';
  }
  /* Expanded stop list in the in-vehicle monitor's route-map style
     (user request 2026-12-07): a vertical line with ring markers on
     the left, each stop's reading in small type above its name, and
     the passing time on the right — compact rows. Readings come
     from STOP_YOMI (the monitor's furigana dictionary); a stop with
     no recorded reading shows its name only. */
  function tfLegStopsHtml(leg){
    var s = leg.svc, h = '<div class="tfd-stops op-' + esc(s.opKey || "default") + hachiClsSuffix(s.cls) + '">';
    for(var i = leg.fi; i <= leg.ti; i++){
      var nm = s.names[i];
      var yomi = STOP_YOMI[nm] || STOP_YOMI[aiNameCore(nm)] || "";
      h += '<div class="tfd-srow' + (i === leg.fi ? ' is-b' : '') + (i === leg.ti ? ' is-t' : '') + '"><span class="tfd-dot" aria-hidden="true"></span><span class="tfd-smain">' + (yomi ? '<span class="tfd-yomi">' + plainYomiHtml(nm, yomi) + '</span>' : '') + '<span class="tfd-sname">' + esc(tfDispName(s, nm)) + stopNoteHtml(nm, s.opKey) + '</span></span><span class="tfd-stime mono">' + (s.times[i] == null ? '' : fmtMins(s.times[i])) + '</span></div>';
    }
    return h + '</div>';
  }
  /* Close button (user request 2026-12-08), mirroring the AI bar
     and the route map: clears the transfer guide's inputs,
     suggestions, results and open-detail state. */
  function tfClearSearch(){
    ["tfFrom", "tfTo"].forEach(function(id){
      var el = document.getElementById(id);
      cancelSugRender(el);
      if(el) el.value = "";
    });
    ["tfFromSug", "tfToSug", "tfResults"].forEach(function(id){
      var el = document.getElementById(id);
      if(el) el.innerHTML = "";
    });
    tfLastRes = null; tfOpenIdx = -1; tfOpenLeg = -1; tfSortMode = null;
  }
  /* Searching state (user report 2026-12-12: the transfer guide
     gave no sign of life for seconds — the search itself is
     synchronous, so without yielding first the browser never
     painted anything and the tap looked dead). tfRun paints
     the searching message and disables the button, then runs
     the search on the next frame. A submit that arrives while
     a search is running is not lost: it re-runs once with the
     latest inputs. */
  var tfSearching = false, tfRunAgain = false, tfRetriedOnce = false;
  /* Maintenance display (user request 2026-12-12): set
     TF_MAINTENANCE to true when a fatal transfer-guide bug is
     known, and the guide shows the maintenance notice and stops
     offering searches until it is fixed. A search that still
     fails after every lighter retry (see tfSearch) switches the
     display on by itself instead of telling the user to press
     the button again into the same failure. */
  var TF_MAINTENANCE = false;
  var tfMaintenanceOn = false;
  function tfMaintenanceHtml(){
    return '<div class="tf-msg">バス専用乗換案内はメンテナンス中です。' +
      '<button type="button" class="tf-ambig-btn" data-tfalt="1" style="margin-left:8px">時刻表検索で調べる</button></div>';
  }
  function tfSetMaintenance(on){
    tfMaintenanceOn = !!on;
    var banner = document.getElementById("tfMaintenance");
    if(banner) banner.hidden = !tfMaintenanceOn;
    /* The menu item itself carries a 準備中 badge while maintenance
       is on (2026-12-24 review fix: the item sits in a prominent
       menu spot, so its state must be visible before tapping
       through to the banner above). */
    var menuItem = document.querySelector('[data-hmenu-target="tfBar"]');
    if(menuItem){
      menuItem.classList.toggle("is-maintenance", tfMaintenanceOn);
      var badge = menuItem.querySelector(".hmenu-badge");
      if(badge) badge.hidden = !tfMaintenanceOn;
    }
    var goBtn = document.querySelector("#tfForm .tf-go");
    if(goBtn){
      goBtn.disabled = tfMaintenanceOn;
      goBtn.textContent = tfMaintenanceOn ? "メンテナンス中" : "乗換を調べる";
    }
  }
  function tfRun(){
    if(tfMaintenanceOn){
      var mBox = document.getElementById("tfResults");
      if(mBox) mBox.innerHTML = tfMaintenanceHtml();
      return;
    }
    var fromEl = document.getElementById("tfFrom"), toEl = document.getElementById("tfTo"), timeEl = document.getElementById("tfTime");
    var box = document.getElementById("tfResults");
    var oTxt = fromEl ? fromEl.value.trim() : "", dTxt = toEl ? toEl.value.trim() : "";
    cancelSugRender(fromEl); cancelSugRender(toEl);
    ["tfFromSug", "tfToSug"].forEach(function(id){ var s = document.getElementById(id); if(s) s.innerHTML = ""; });
    if(!oTxt || !dTxt){ if(box) box.innerHTML = '<div class="tf-msg">出発のバス停と目的地の両方を入力してください。</div>'; return; }
    if(tfSearching){ tfRunAgain = true; return; }
    tfSearching = true;
    var goBtn = document.querySelector("#tfForm .tf-go");
    if(goBtn){ goBtn.disabled = true; goBtn.textContent = "調べています…"; }
    /* Progress bar while searching (user request 2026-12-15):
       the search is synchronous with no countable progress, so
       the bar slides; its transform animation keeps moving even
       while the main thread is busy searching. */
    if(window.__waitTop) window.__waitTop.start("tf");
    if(box) box.innerHTML = '<div class="tf-msg" role="status">乗換を調べています…' + (window.__waitBarHtml ? window.__waitBarHtml() : "") + '</div>';
    var bar0 = document.getElementById("tfBar");
    if(bar0) bar0.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(function(){
      /* Only the search group (GTFS departures), never the full
         data group: the pole database / map catalogues in it cost
         the phone memory the search itself needs, and loading them
         first is what left every query failing on the real device
         (user report 2026-12-24). */
      if(window.__ensureSearch) window.__ensureSearch(function(){ tfRunSearch(oTxt, dTxt, timeEl, goBtn); });
      else if(window.__ensureData) window.__ensureData(function(){ tfRunSearch(oTxt, dTxt, timeEl, goBtn); });
      else tfRunSearch(oTxt, dTxt, timeEl, goBtn);
    }, 30);
  }
  function tfRunSearch(oTxt, dTxt, timeEl, goBtn){
    var now = new Date();
    var targetDate = tfSelectedDate();
    var targetIsToday = tfIsTodayDate(targetDate);
    var isDestSet = false;
    var tMins;
    if(tfMode === "dep"){
      /* No time given: today searches from now; any other date
         searches from the start of that day. */
      tMins = timeEl && timeEl.value ? toMins(timeEl.value) : (targetIsToday ? now.getHours()*60 + now.getMinutes() + now.getSeconds()/60 : 0);
    } else if(tfMode === "arr"){
      tMins = timeEl && timeEl.value ? toMins(timeEl.value) : 1439;
    } else tMins = 0;
    /* The whole search runs against the SELECTED date, so
       date-limited extras （臨時便） join the network exactly on
       their service dates. */
    var prevRef = RINJI_REF_DATE;
    RINJI_REF_DATE = targetDate;
    var res = null, failed = false;
    try {
      res = tfSearch(aiDisp(oTxt), isDestSet ? "" : aiDisp(dTxt), isDestSet, tfMode, tMins, targetDate);
    } catch(e){
      /* Every lighter retry inside tfSearch failed too: this is
         a fatal failure, so the guide switches to its
         maintenance display (user request 2026-12-12) instead
         of asking for another press into the same failure. */
      failed = true;
    }
    RINJI_REF_DATE = prevRef;
    tfSearching = false;
    if(window.__waitTop) window.__waitTop.done("tf");
    if(failed){
      /* A failed search is not automatically a fatal bug: data
         may still have been loading. Retry once after the data
         group lands; only the TF_MAINTENANCE flag (a known fatal
         bug) shows the maintenance display (user report
         2026-12-17: 直通区間で便なし→メンテナンス固定). */
      if(!tfRetriedOnce && (window.__ensureSearch || window.__ensureData)){
        tfRetriedOnce = true;
        (window.__ensureSearch || window.__ensureData)(function(){ tfRunSearch(oTxt, dTxt, timeEl, goBtn); });
        return;
      }
      tfRetriedOnce = false;
      tfRunAgain = false;
      if(goBtn){ goBtn.disabled = false; goBtn.textContent = "乗換を調べる"; }
      var box2 = document.getElementById("tfResults");
      if(box2) box2.innerHTML = '<div class="tf-msg">乗換を調べられませんでした。もう一度お試しください。' +
        '<button type="button" class="tf-ambig-btn" data-tfalt="1" style="margin-left:8px">時刻表検索で調べる</button></div>';
      return;
    }
    tfRetriedOnce = false;
    try {
      if(res) tfRender(res, oTxt, dTxt, tfMode);
    } catch(e2){
      tfRunAgain = false;
      if(goBtn){ goBtn.disabled = false; goBtn.textContent = "乗換を調べる"; }
      var box3 = document.getElementById("tfResults");
      if(box3) box3.innerHTML = '<div class="tf-msg">結果を表示できませんでした。もう一度お試しください。' +
        '<button type="button" class="tf-ambig-btn" data-tfalt="1" style="margin-left:8px">時刻表検索で調べる</button></div>';
      return;
    }
    if(goBtn && !tfMaintenanceOn){ goBtn.disabled = false; goBtn.textContent = "乗換を調べる"; }
    if(tfRunAgain){ tfRunAgain = false; tfRun(); }
  }
  (function(){
    document.addEventListener("click", function(e){
      var altBtn = e.target && e.target.closest ? e.target.closest("[data-tfalt]") : null;
      if(!altBtn) return;
      var aiBar = document.getElementById("aiBar");
      if(aiBar) aiBar.scrollIntoView({ behavior: "smooth", block: "start" });
      var aiInp = document.getElementById("aiInput");
      if(aiInp) setTimeout(function(){ aiInp.focus(); }, 350);
    });
    var resEl = document.getElementById("tfResults");
    if(resEl) resEl.addEventListener("click", function(e){
      var ambBtn = e.target && e.target.closest ? e.target.closest("[data-tfambig]") : null;
      if(ambBtn){
        var ambEl = document.getElementById(ambBtn.getAttribute("data-tfambig") === "dest" ? "tfTo" : "tfFrom");
        if(ambEl){ ambEl.value = ambBtn.getAttribute("data-tfambigval"); tfRun(); }
        return;
      }
      var saveBtn = e.target && e.target.closest ? e.target.closest("[data-tfsave]") : null;
      if(saveBtn){
        if(!saveBtn.disabled && tfLastRes && tfLastQuery){
          var sii = +saveBtn.getAttribute("data-tfsave");
          var sit = tfApplySort(tfLastRes.list)[sii];
          if(sit && !tfIsSaved(sit)){
            tfSaved.unshift({
              id: "sv" + (++tfSavedSeq),
              sig: tfSaveSig(tfLastQuery, sit),
              q: { from: tfLastQuery.from, to: tfLastQuery.to },
              dateLabel: tfLastRes.dateLabel || "", dia: tfLastRes.dia || null, holName: tfLastRes.holName || "",
              it: sit
            });
            tfSavedOpen = -1;
            tfRenderSaved();
            tfRenderList();
          }
        }
        return;
      }
      var sortBtn = e.target && e.target.closest ? e.target.closest("[data-tfsort]") : null;
      if(sortBtn){
        tfSortMode = sortBtn.getAttribute("data-tfsort");
        tfOpenIdx = -1; tfOpenLeg = -1;
        tfRenderList();
        return;
      }
      var legBtn = e.target && e.target.closest ? e.target.closest("[data-tfdleg]") : null;
      if(legBtn){
        var li = +legBtn.getAttribute("data-tfdleg");
        tfOpenLeg = tfOpenLeg === li ? -1 : li;
        tfRenderList();
        return;
      }
      var card = e.target && e.target.closest ? e.target.closest("[data-tfitin]") : null;
      if(card){
        var ii = +card.getAttribute("data-tfitin");
        tfOpenIdx = tfOpenIdx === ii ? -1 : ii;
        tfOpenLeg = -1;
        tfRenderList();
      }
    });
    /* Saved-cards interactions: 削除 removes one entry, a leg's
       ○駅目 box expands its stops (the shared tfOpenLeg state the
       detail timeline reads), and tapping the card toggles its
       detail — same behaviour as the live result cards. */
    var savedEl = document.getElementById("tfSavedBox");
    if(savedEl) savedEl.addEventListener("click", function(e){
      var del = e.target && e.target.closest ? e.target.closest("[data-tfdel]") : null;
      if(del){
        var did = del.getAttribute("data-tfdel");
        tfSaved = tfSaved.filter(function(sv){ return sv.id !== did; });
        tfSavedOpen = -1; tfOpenLeg = -1;
        tfRenderSaved();
        if(tfLastRes) tfRenderList();
        return;
      }
      var sLegBtn = e.target && e.target.closest ? e.target.closest("[data-tfdleg]") : null;
      if(sLegBtn){
        var sli = +sLegBtn.getAttribute("data-tfdleg");
        tfOpenLeg = tfOpenLeg === sli ? -1 : sli;
        tfRenderSaved();
        return;
      }
      var sCard = e.target && e.target.closest ? e.target.closest("[data-tfsavedcard]") : null;
      if(sCard){
        var ssi = +sCard.getAttribute("data-tfsavedcard");
        tfSavedOpen = tfSavedOpen === ssi ? -1 : ssi;
        tfOpenLeg = -1;
        tfRenderSaved();
      }
    });
    var form = document.getElementById("tfForm");
    if(!form) return;
    if(TF_MAINTENANCE) tfSetMaintenance(true);
    var timeEl = document.getElementById("tfTime");
    var now0 = new Date();
    if(timeEl) timeEl.value = pad(now0.getHours()) + ":" + pad(now0.getMinutes());
    /* Date picker: defaults to today; changing it re-labels the
       diagram （平日 / 土曜 / 休日） the guide will use. */
    var dateEl = document.getElementById("tfDate");
    if(dateEl){
      dateEl.value = tfDateValue(now0);
      dateEl.addEventListener("change", tfUpdateDiaInfo);
      dateEl.addEventListener("input", tfUpdateDiaInfo);
    }
    tfUpdateDiaInfo();
    var todayBtn = document.getElementById("tfTodayBtn");
    if(todayBtn) todayBtn.addEventListener("click", function(){
      var dEl = document.getElementById("tfDate");
      if(dEl) dEl.value = tfDateValue(new Date());
      tfUpdateDiaInfo();
    });
    form.addEventListener("submit", function(e){ e.preventDefault(); tfRun(); });
    var swap = document.getElementById("tfSwapBtn");
    if(swap) swap.addEventListener("click", function(){
      var f = document.getElementById("tfFrom"), t = document.getElementById("tfTo");
      var v = f.value; f.value = t.value; t.value = v;
      cancelSugRender(f); cancelSugRender(t);
      tfSug(f, document.getElementById("tfFromSug")); tfSug(t, document.getElementById("tfToSug"));
    });
    var tfClose = document.getElementById("tfCloseBtn");
    if(tfClose) tfClose.addEventListener("click", tfClearSearch);
    document.querySelectorAll("[data-tfmode]").forEach(function(btn){
      btn.addEventListener("click", function(){
        tfMode = btn.getAttribute("data-tfmode");
        document.querySelectorAll("[data-tfmode]").forEach(function(b){
          var on = b === btn;
          b.classList.toggle("active", on);
          b.setAttribute("aria-selected", on ? "true" : "false");
        });
        var row = document.getElementById("tfTimeRow"), lab = document.getElementById("tfTimeLabel");
        if(row) row.style.display = (tfMode === "last" || tfMode === "first") ? "none" : "";
        if(lab) lab.textContent = tfMode === "arr" ? "到着時刻" : "出発時刻";
      });
    });
    function tfSug(input, sugEl){
      if(!input || !sugEl) return;
      var v = input.value.trim();
      /* Candidates from a single character (user request
         2026-12-19): 原 alone offers 原, like はら already did. */
      if(v.length < 1){ sugEl.innerHTML = ""; return; }
      /* Transfer-guide candidates are REAL stops only (user request
         2026-12-07): the text search's candidate list also contains
         spot / facility / area names and abbreviations from its
         search keys （ミュージアム, 生田緑地, キャンパス…), which are
         not stops you can board at. Canonical names — board stop
         names and stop-sequence names — are exactly the real stops. */
      var cands = aiCandidatesFor(v).filter(function(nm){
        /* The operator-qualified 溝口／溝の口 south exits are real
           stops even before the name index registers 溝の口駅南口. */
        return !!AI_CANON_KEYS[aiNameCore(aiNorm(nm))] ||
          nm === "溝口駅南口（市バス）" || nm === "溝の口駅南口（東急バス）" ||
          nm === "溝口駅前（市バス）" || nm === "溝の口駅（東急バス）";
      });
      /* Hiragana (reading) input also finds stops (user request
         2026-12-07), using the collected furigana dictionary
         (STOP_YOMI, the same readings the in-bus monitor shows).
         Katakana input is folded to hiragana for the comparison.
         Only canonical (real) stop names are offered, as above. */
      var kana = v.replace(/[ァ-ヶ]/g, function(ch){ return String.fromCharCode(ch.charCodeAt(0) - 0x60); });
      if(kana.length >= 1 && /^[ぁ-ゖー・]+$/.test(kana)){
        var seen = {};
        cands.forEach(function(nm){ seen[aiNameCore(aiNorm(nm))] = true; });
        var byYomi = [];
        ensureTfYomiEntries();
        var yomiPool = (tfYomiBuckets && tfYomiBuckets[kana.slice(0, 2)]) || [];
        /* Contains matches outside the prefix bucket still count
           (reading contains the query mid-name); they are scanned
           only when the bucket found nothing, keeping the common
           prefix case fast. */
        if(!yomiPool.length) yomiPool = tfYomiEntries;
        yomiPool.forEach(function(en){
          if(seen[en.k]) return;
          if(en.yomi && en.yomi.indexOf(kana) >= 0){ seen[en.k] = true; byYomi.push(en.nm); }
        });
        byYomi.sort(function(a, b){
          var ay = STOP_YOMI[a] || STOP_YOMI[aiNameCore(a)] || "", by = STOP_YOMI[b] || STOP_YOMI[aiNameCore(b)] || "";
          var as = ay.indexOf(kana) === 0 ? 0 : 1, bs = by.indexOf(kana) === 0 ? 0 : 1;
          return as !== bs ? as - bs : ay.length - by.length;
        });
        cands = cands.concat(byYomi);
      }
      /* Same-name stops in different places are offered as separate
         ward-qualified candidates （三田一丁目（多摩区） / 三田一丁目
         （目黒区）) so the user picks the place they mean. Any raw
         variant of the name (including the Shibuya71 sequences'
         already-suffixed 洗足学園前（目黒区）) is normalised into
         exactly the qualified forms. */
      /* むさしこすぎ (reading input) must offer the 小杉駅 stops too
         (user 2026-12-21); their readings start こすぎ, so the
         reading scan above never finds them. */
      if(kana.indexOf("むさしこすぎ") >= 0){
        var kosugiFront = ["小杉駅前", "小杉駅東口", "小杉駅入口グランツリー前",
          "横須賀線小杉駅", "東横線小杉駅"];
        var kosugiSeen = {};
        kosugiFront.forEach(function(nm){ kosugiSeen[nm] = true; });
        cands = kosugiFront.concat(cands.filter(function(nm){ return !kosugiSeen[nm]; }));
      }
      var exp = [], expSeen = {};
      cands.forEach(function(nm){
        var core = aiNameCore(aiNorm(nm));
        var wards = TF_AMBIG_WARDS[core];
        /* Core only: a canonical spelling that already carries its
           qualifier （蔵敷（宮前区）) must not gain a second one. */
        var dispNm = aiNameCore(AI_CANON_KEYS[core] || nm);
        /* 蔵敷 (2026-12-13): offer every operator form, with the
           city-bus Josuijo-dori pole spelled 蔵敷［浄水場通り］
           （市バス） — 鷺32 shows on BOTH the Odakyu/Tokyu side and
           the city-bus side, so both boards must be reachable from
           the suggestions, never the bare 蔵敷［浄水場通り］. */
        /* 新橋 (2026-12-19): 都営 and 東京BRT poles are separate
           stops — never one merged 新橋（都営バス・東京BRT）
           candidate (user screenshot). */
        if(core === "溝口駅南口" || core === "溝の口駅南口" ||
           core === "溝口駅前" || core === "溝の口駅"){
          /* Operator-qualified 溝口／溝の口 stops (user 2026-12-21). */
          var mzNm = core === "溝口駅南口" ? "溝口駅南口（市バス）"
            : core === "溝の口駅南口" ? "溝の口駅南口（東急バス）"
            : core === "溝口駅前" ? "溝口駅前（市バス）" : "溝の口駅（東急バス）";
          if(!expSeen[mzNm]){ expSeen[mzNm] = true; exp.push(mzNm); }
        } else if(core === "新橋"){
          ["新橋（都営）", "新橋（東京BRT）", "新橋（相鉄バス）"].forEach(function(v){
            if(!expSeen[v]){ expSeen[v] = true; exp.push(v); }
          });
        } else if(core === "蔵敷" || core === "蔵敷[浄水場通り]"){
          (core === "蔵敷"
            ? ["蔵敷（市バス）", "蔵敷（小田急バス）",
               "蔵敷［浄水場通り］（市バス）", "蔵敷（東大和市）"]
            : ["蔵敷［浄水場通り］（市バス）"]).forEach(function(v){
            if(!expSeen[v]){ expSeen[v] = true; exp.push(v); }
          });
        } else if(wards){
          wards.forEach(function(w){
            var v = dispNm + "（" + w + "）";
            if(!expSeen[v]){ expSeen[v] = true; exp.push(v); }
          });
        } else if(TF_PLACE_CLUSTERS[core] && tfUnpinnableCluster(core)){
          /* Same merged board whichever label was picked: offer
             the bare name once, never a qualified candidate that
             cannot be pinned to a place. */
          if(!expSeen[dispNm]){ expSeen[dispNm] = true; exp.push(dispNm); }
        } else if(TF_PLACE_CLUSTERS[core]){
          TF_PLACE_CLUSTERS[core].forEach(function(c){
            var v = dispNm + "（" + c[2] + "）";
            if(!expSeen[v]){ expSeen[v] = true; exp.push(v); }
          });
        } else if(!expSeen[nm]){ expSeen[nm] = true; exp.push(nm); }
      });
      cands = exp;
      if(!cands.length && !window.__bgNamesLoaded && !window.__bgDataLoaded){
        /* No candidate yet may only mean the stop-name index is
           still on its way (user report 2026-12-20: 馬場町と
           入れても全然候補が出てこない) — say so instead of
           showing nothing; the list refreshes when it lands. */
        sugEl.innerHTML = '<span class="tf-sug-note">候補を読み込み中…' +
          (window.__waitBarHtml ? window.__waitBarHtml() : "") + '</span>';
        return;
      }
      sugEl.innerHTML = cands.slice(0, 8).map(function(nm){ return '<button type="button" data-tfsug="' + esc(nm) + '">' + esc(aiDisp(nm)) + stopNoteHtml(nm) + '</button>'; }).join("");
    }
    [["tfFrom", "tfFromSug"], ["tfTo", "tfToSug"]].forEach(function(pair){
      var input = document.getElementById(pair[0]), sugEl = document.getElementById(pair[1]);
      if(!input || !sugEl) return;
      bindSugInput(input, function(){ tfSug(input, sugEl); }, sugEl);
      sugEl.addEventListener("click", function(e){
        var b = e.target && e.target.closest ? e.target.closest("[data-tfsug]") : null;
        if(!b) return;
        cancelSugRender(input);
        input.value = b.getAttribute("data-tfsug");
        sugEl.innerHTML = "";
        input.focus();
      });
    });
    /* The AI search input shows the same stop candidates as the
       transfer guide (user request 2026-12-07): real stops only,
       and hiragana (reading) input works too — both are tfSug's
       behaviour. Tapping a candidate fills the input and runs the
       search for that stop right away. */
    var aiInpEl = document.getElementById("aiInput"), aiSugEl = document.getElementById("aiSug");
    if(aiInpEl && aiSugEl){
      bindSugInput(aiInpEl, function(){ tfSug(aiInpEl, aiSugEl); }, aiSugEl);
      aiSugEl.addEventListener("click", function(e){
        var b = e.target && e.target.closest ? e.target.closest("[data-tfsug]") : null;
        if(!b) return;
        cancelSugRender(aiInpEl);
        aiInpEl.value = b.getAttribute("data-tfsug");
        aiSugEl.innerHTML = "";
        /* A tapped candidate is already the chosen stop: open its
           timetable directly — board stops via aiOpenStop, every
           other candidate via its custom board, keeping the
           tapped spelling so same-name places stay apart. Running
           a search instead left candidates whose buses do not run
           today/tomorrow （生田駅前（小田急バス） is Saturday-only)
           or whose place label cannot be pinned （はるみらい) at a
           fuzzy picker with the exact stop removed, so the
           candidate could never reach its timetable (user reports
           2026-12-20). The board-id guard mirrors the picker pick
           handler: a core-resolved board in a different place
           （大久保 vs 大久保（さいたま市）, 新橋（相鉄バス） vs the
           Tokyo BRT board) never opens; the custom board for the
           tapped spelling does. */
        var sugName = aiInpEl.value;
        /* A stop only the name index knows （馬場町 etc.) has no
           departures until the timetable data lands: wait for
           that load (urgent — the user has tapped) instead of
           opening an empty board. Built-in stops open at once,
           as before. */
        var sugCore = aiNameCore(aiNorm(sugName));
        if(!window.__bgDataLoaded && window.__ensureSearch &&
           window.__indexOnlyStopCores && window.__indexOnlyStopCores[sugCore]){
          window.__ensureSearch(function(){
            if(aiInpEl.value === sugName) openSugCandidate(sugName);
          });
          return;
        }
        openSugCandidate(sugName);
        function openSugCandidate(name){
          var sugExact = null;
          try { sugExact = aiExactStop(name); } catch(e){}
          if(sugExact){
            var sugWq = null;
            try { sugWq = aiWardQualifier(name); } catch(e){}
            if(sugExact.board &&
               (stopNameFor(sugExact.board) === name ||
                !(sugWq && tfPlaceQualOf(stopNameFor(sugExact.board)) !== sugWq.ward)) &&
               !(!sugWq && tfPlaceQualOf(stopNameFor(sugExact.board)) &&
                 aiNameCore(aiNorm(name)) === aiNameCore(aiNorm(stopNameFor(sugExact.board))) &&
                 !tfVariantSamePlace(aiNameCore(aiNorm(name))))){
              aiOpenStop(sugExact.board); return;
            }
            aiOpenCustomStop(name); return;
          }
          aiPickedQuery = aiNorm(name);
          aiRun(name);
        }
      });
    }
    /* Operator filter checkboxes (user request 2026-12-07): one per
       company that actually runs a collected service, ALL checked
       at first — the guidance uses every company until the user
       unchecks one. The unchecked names live in tfOpOff, which
       tfSearch reads; nothing is persisted. */
    var opsEl = document.getElementById("tfOpsList");
    if(opsEl){
      var opOrder = ["小田急バス", "川崎市バス", "東急バス", "都営バス", "京王バス", "西武バス", "京急バス", "京成バス", "相鉄バス・上田バス", "相鉄バス", "横浜市営バス", "フジエクスプレス", "空港バス", "あじさい号", "山ゆり号", "神奈川中央交通", "国際興業バス", "江ノ電バス"];
      /* Rebuilt when the GTFS all-route data registers (it loads
         lazily), so operators that only exist there （西武バス
         etc.) get their checkbox too; unchecked state survives. */
      function buildTfOps(){
        var opSeen = {}, opNames = [];
        ROUTES.forEach(function(r){
          var nm = opInfoForDep({ op: r.op || null, platform: r.platform }).name;
          if(nm && !opSeen[nm]){ opSeen[nm] = true; opNames.push(nm); }
        });
        if(!opSeen["山ゆり号"] && ROUTES.some(function(r){ return r.route==="山ゆり号"; })) opNames.push("山ゆり号");
        /* Seibu only exists in the lazily-registered GTFS data, but
           its checkbox belongs in the picker from the start. */
        if(!opSeen["西武バス"]) opNames.push("西武バス");
        /* Nishi Tokyo / Kanto Bus likewise live in the lazily-
           registered GTFS data (2026-12-23 realtime). */
        if(!opSeen["西東京バス"]) opNames.push("西東京バス");
        if(!opSeen["関東バス"]) opNames.push("関東バス");
        opNames.sort(function(a, b){
          var ia = opOrder.indexOf(a), ib = opOrder.indexOf(b);
          return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
        });
        opsEl.innerHTML = opNames.map(function(nm){
          return '<label class="tf-op"><input type="checkbox" data-tfop="' + esc(nm) + '"' +
            (tfOpOff.has(nm) ? "" : " checked") + '>' + esc(nm) + '</label>';
        }).join("");
        /* 対応会社 chips (user request 2026-12-12, replacing the old
           対応エリア area chips): this same operator list, so the
           first-screen box can never drift from the companies the
           transfer guide actually offers — with display-only
           adjustments (user request 2026-12-17): the generic
           コミュニティバス chip is dropped （山ゆり号 already names
           that service), 南観光交通 is shown as iバス, the
           service it runs here, and 空港バス is shown as
           羽田･成田空港バス. Operators with realtime positions
           (rtChipNames below: 小田急・川崎市・東急・都営・
           京王・西武・相鉄・横浜市営・国際興業・東京BRT・
           臨港・江ノ電） also carry a tiny
           リアルタイム対応 line under the name inside the chip,
           small but readable, without adding a row. The
           transfer-guide checkboxes above keep the operator
           names unchanged. The static HTML carries the same
           chips as a no-JS fallback. */
        var chipsEl = document.getElementById("opsChips");
        if(chipsEl){
          var chipPalette = ["#ff6b6b","#57b6ea","#c084fc","#a3e635","#e879f9","#3ddc84","#60a5fa","#38bdf8","#fbbf24","#e8e8e0","#fb7185","#facc15","#fde68a","#fb923c","#2dd4bf","#f97316","#7dd3fc","#00a0e9","#f59e0b","#4ade80","#fda4af","#93c5fd","#fca5a5","#6ee7b7","#f472b6"];
          var rtChipNames = ["小田急バス", "川崎市バス", "東急バス", "都営バス", "京王バス", "西武バス", "相鉄バス", "横浜市営バス", "国際興業バス", "東京BRT", "臨港バス", "江ノ電バス", "京急バス", "神奈川中央交通", "西東京バス", "関東バス"];
          var chipList = opNames.map(function(nm, i){
            return { nm: nm === "南観光交通" ? "iバス" : nm === "空港バス" ? "羽田･成田空港バス" : nm === "山ゆり号" ? "山ゆり号（麻生区）" : nm === "あじさい号" ? "あじさい号（多摩区）" : nm, i: i, drop: nm === "コミュニティバス", rt: rtChipNames.indexOf(nm) >= 0 };
          }).filter(function(c){ return !c.drop; })
          /* Realtime-supported companies first (user request
             2026-12-18); stable sort keeps the usual order
             within each group. Chips only — the transfer-guide
             checkboxes keep the operator order above. */
          .sort(function(a, b){ return (b.rt ? 1 : 0) - (a.rt ? 1 : 0); });
          /* 山ゆり号（麻生区）over あじさい号（多摩区）in the same
             column of the two-row chip grid (user request
             2026-12-24): pull the pair out and re-insert it at
             the first even index after the realtime chips, so
             山ゆり号 lands on the top row and あじさい号 right
             under it, whatever the realtime count is. */
          (function(){
            var yama = null, aji = null, rest = [];
            chipList.forEach(function(c){
              if(c.nm === "山ゆり号（麻生区）") yama = c;
              else if(c.nm === "あじさい号（多摩区）") aji = c;
              else rest.push(c);
            });
            if(!yama || !aji) return;
            var rtCount = rest.filter(function(c){ return c.rt; }).length;
            var pos = rtCount % 2 === 0 ? rtCount
              : (rest.length > rtCount ? rtCount + 1 : Math.max(0, rtCount - 1));
            rest.splice(pos, 0, yama, aji);
            chipList = rest;
          })();
          /* The 全N社 note counts the chips on screen (2026-12-24
             review fix: the static note said 全25社 while the
             operator info said 全24社 and 27 chips were shown;
             deriving the number here keeps every mention in step
             with the list itself). */
          var opsNote = document.getElementById("opsCountNote");
          if(opsNote) opsNote.textContent = "全" + chipList.length +
            "社のバスに対応しています。対応会社でも、非対応の停留所･系統があります";
          chipsEl.innerHTML = '<span class="ai-areas-label">対応会社</span>' + chipList
          .map(function(c){
            return '<span class="area-chip' + (c.rt ? ' has-rt' : '') + '" style="--ac:' + chipPalette[c.i % chipPalette.length] + '">' + esc(c.nm) +
              (c.rt ? '<span class="chip-rt">リアルタイム対応</span>' : '') + '</span>';
          }).join("");
        }
        updateTfOpsSummary();
      }
      /* Selection summary on the folded toggle row, so the current
         filter is visible without opening the picker. */
      function updateTfOpsSummary(){
        var sumEl = document.getElementById("tfOpsSummary");
        if(!sumEl) return;
        var boxes = opsEl.querySelectorAll("input[data-tfop]");
        var on = 0;
        boxes.forEach(function(cb){ if(cb.checked) on++; });
        sumEl.textContent = boxes.length === 0 ? "" :
          on === boxes.length ? "全" + boxes.length + "社を選択中" :
          on + "／" + boxes.length + "社を選択中";
      }
      /* Fold / unfold the company chips (starts folded). */
      var opsToggle = document.getElementById("tfOpsToggle");
      var opsPanel = document.getElementById("tfOpsPanel");
      if(opsToggle && opsPanel) opsToggle.addEventListener("click", function(){
        var open = opsToggle.getAttribute("aria-expanded") !== "true";
        opsToggle.setAttribute("aria-expanded", open ? "true" : "false");
        opsPanel.style.display = open ? "" : "none";
      });
      buildTfOps();
      window.addEventListener("gtfs-routes-registered", buildTfOps);
      opsEl.addEventListener("change", function(e){
        var cb = e.target;
        if(!cb || !cb.getAttribute || !cb.getAttribute("data-tfop")) return;
        if(cb.checked) tfOpOff.delete(cb.getAttribute("data-tfop"));
        else tfOpOff.add(cb.getAttribute("data-tfop"));
        updateTfOpsSummary();
      });
      /* 「全部外す」 (user request 2026-12-08): unchecks every company
         at once — the same tfOpOff state the individual checkboxes
         maintain, so the next search runs with no company selected
         until the user checks companies again one by one. */
      var opsClearBtn = document.getElementById("tfOpsClearBtn");
      if(opsClearBtn) opsClearBtn.addEventListener("click", function(){
        opsEl.querySelectorAll("input[data-tfop]").forEach(function(cb){
          cb.checked = false;
          tfOpOff.add(cb.getAttribute("data-tfop"));
        });
        updateTfOpsSummary();
      });
    }
  })();


  /* ===== Route map search （路線図検索） =====
     Entrance on the pick-a-stop screen, under the transfer guide
     (user request 2026-12-07). Picking a route shows its route map
     in the in-vehicle monitor's format: stops stacked vertically, a
     rail with ring markers on the left, readings above the names.
     Directions switch via tabs; tapping a stop name opens that
     stop's departure board (the same aiOpenStop / aiOpenCustomStop
     pair the text search uses); the small chips under a stop name
     are the OTHER routes calling at that stop and open that route's
     diagram at this stop. The catalogue is built lazily on first
     use from the collected stop sequences only (seqForDep over the
     real board departures, exactly like the transfer guide's
     tfServices): a route with no collected sequence never appears. */
  var rmapCatalog = null;
  var rmapRoute = null;
  var rmapDir = 0;
  /* Whether the 乗換 chips (other routes calling at the same stop)
     are shown under each stop name in the route diagram — the
     表示する / 表示しない toggle at the top of the diagram flips
     this (user request 2026-12-11). Session-only, and starts
     HIDDEN (user request 2026-12-14: 「路線図の乗換表示、初期
     表示は表示しないにしておいて欲しい」) — the chips appear
     only once the user taps 表示する. */
  var rmapShowChips = false;
  /* Whether OTHER routes' bus positions (the small is-other icons
     on shared segments) are drawn on the diagram — the
     他路線のバス 表示する / 表示しない toggle next to the 乗換
     one flips this (user request 2026-12-18: 「路線図でいま
     乗り換えの表示・非表示を選べるけど、他路線のバスの位置の
     表示も表示・非表示を切り替えられるようにしてください。
     初期は非表示でお願いします」). Session-only, starts HIDDEN;
     the opened route's own buses (both directions on a merged
     page, every branch / loop pattern of the same catalogue
     entry — e.g. To05's Washigamine and Miyamae Ward Office workings
     on the Sugao page, user report 2026-12-21: 「自路線のバスが
     他路線のバスとして表示される」 — and every route of an
     allMain linked diagram) always show as main buses; the
     toggle governs genuinely other routes only. While hidden,
     rmapCollectBuses scans just the page's own route(s) instead
     of the whole catalogue. */
  var rmapShowOtherBuses = false;
  var rmapHlName = null;
  var RMAP_RAIL = { odakyu:"#e60012", city:"#3aa7e8", tokyu:"#ff3b2f", toei:"#a3d426", brt:"#00a0e9", yokocity:"#1256a8", sotetsu:"#1b6ac9", tobu:"#f39800", kbus:"#2e9e5b", kanachu:"#f6a21c", kokusai:"#2dd4bf", keikyu:"#5b9bd5", km:"#26a69a", keio:"#9c27b0", seibu:"#009944", airport:"#b5822e", jrbus:"#0068b7", hitachi:"#009b77", rinko:"#0068b7", enoden:"#e8760c", nishitokyo:"#009944", kanto:"#43a047", default:"#e60012" };
  function rmapNorm(s){
    return String(s == null ? "" : s).replace(/[Ａ-Ｚａ-ｚ０-９]/g, function(ch){ return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); }).toLowerCase().replace(/\s+/g, "");
  }
  function rmapBuildCatalog(){
    if(rmapCatalog) return rmapCatalog;
    var stopIds = {}, sidList = [];
    ROUTES.forEach(function(r){ var s = r.stop || "shinyuri"; if(!stopIds[s]){ stopIds[s] = true; sidList.push(s); } });
    AI_STOP_IDS.forEach(function(s){ if(!stopIds[s]){ stopIds[s] = true; sidList.push(s); } });
    var dias = ["weekday", "sat", "hol"];
    var records = [];
    var prevCatR = CATALOGUE_REF; CATALOGUE_REF = true;
    sidList.forEach(function(sid){
      dias.forEach(function(dia){
        var groups = {};
        buildList(dia, sid).forEach(function(d){
          var gk = d.route + "|" + d.dest + "|" + (d.via || "") + "|" + (d.op || "");
          (groups[gk] = groups[gk] || []).push(d);
        });
        Object.keys(groups).forEach(function(gk){
          var g = groups[gk];
          /* Probe a spread of departures per (route, destination,
             via, operator, diagram): seqForDep can depend on the
             departure time (e.g. Shin13's two loop directions), so
             one probe per group is not always enough. */
          var picks = [g[0]];
          if(g.length > 1){
            [Math.floor(g.length / 3), Math.floor(2 * g.length / 3), g.length - 1].forEach(function(ix){
              if(picks.indexOf(g[ix]) < 0) picks.push(g[ix]);
            });
          }
          picks.forEach(function(d){
            var seq = seqForDep(d);
            if(!seq || !seq.names || seq.names.length < 2) return;
            /* Operator name only when it is actually known: an
               explicit op, or the Shin-Yurigaoka platform rule the
               rest of the app uses. (operatorForPlat's fallback is
               a Shin-Yurigaoka rule — never let it invent a company
               for a stop elsewhere.) */
            var opName = "";
            if(d.op || (d.stop || sid) === "shinyuri") opName = opInfoForDep(d).name || "";
            records.push({ route: d.route, opName: opName, opKey: opInfoForDep(d).key || "default", cls: d.cls, seq: seq, dest: d.dest, via: d.via || "", sid: sid });
          });
        });
      });
    });
    CATALOGUE_REF = prevCatR;
    /* Records with no known operator take the route's majority
       operator so they never form a phantom entry of their own. */
    var routeOps = {}, routeOpCount = {};
    records.forEach(function(rec){
      if(!rec.opName) return;
      (routeOps[rec.route] = routeOps[rec.route] || {})[rec.opName] = true;
      var c = routeOpCount[rec.route] || (routeOpCount[rec.route] = {});
      c[rec.opName] = (c[rec.opName] || 0) + 1;
    });
    function effOpName(rec){
      if(rec.opName) return rec.opName;
      var c = routeOpCount[rec.route];
      if(!c) return "";
      var best = "", bn = -1;
      Object.keys(c).forEach(function(nm){ if(c[nm] > bn){ bn = c[nm]; best = nm; } });
      return best;
    }
    /* Joint operations （共同運行） share ONE route map per route
       (user request 2026-12-07): when several operators run the
       same physical route, their records merge into a single
       catalogue entry and the entry's operator label lists every
       operator; the per-operator colours stay where they already
       live — the departure board's operator boxes are per
       departure. The only split kept is a route NUMBER reused by
       different operators in different areas whose collected stop
       sets never touch (e.g. 川11: 国際興業 / 東武）: an operator
       whose stops share no stop name with the route's main cluster
       keeps its own entry. */
    var routeOpStops = {};
    records.forEach(function(rec){
      var nm = effOpName(rec);
      if(!nm) return;
      var m = routeOpStops[rec.route] || (routeOpStops[rec.route] = {});
      var s = m[nm] || (m[nm] = {});
      rec.seq.names.forEach(function(x){
        /* Same-name stops in different places (TF_AMBIG_WARDS)
           must never bridge two operators' stop sets into one
           cluster: index them ward-qualified, exactly like the
           transfer-chip index below. (貝塚 — Kawaguchi City vs
           Kawasaki Ward — bridged 川25's two areas into a single
           merged entry before this; user report 2026-12-07.) */
        s[tfPlaceKeyFor(effOpName(rec), rec.route, x)] = true;
      });
    });
    var routeSplitOps = {};
    Object.keys(routeOpStops).forEach(function(route){
      var m = routeOpStops[route], ops = Object.keys(m);
      if(ops.length < 2) return;
      var clusters = [];
      ops.forEach(function(op){
        var placed = false;
        for(var ci = 0; ci < clusters.length && !placed; ci++){
          var cl = clusters[ci], share = false;
          Object.keys(m[op]).forEach(function(x){ if(cl.stops[x]) share = true; });
          if(share){ cl.ops.push(op); Object.keys(m[op]).forEach(function(x){ cl.stops[x] = true; }); placed = true; }
        }
        if(!placed){ var st = {}; Object.keys(m[op]).forEach(function(x){ st[x] = true; }); clusters.push({ ops: [op], stops: st }); }
      });
      if(clusters.length < 2) return;
      clusters.sort(function(a, b){ return b.ops.length - a.ops.length; });
      var main = {};
      clusters[0].ops.forEach(function(op){ main[op] = true; });
      var sp = {};
      ops.forEach(function(op){ if(!main[op]) sp[op] = true; });
      routeSplitOps[route] = sp;
    });
    function keyFor(rec){
      /* 岩11-3 and 岩11-3S are shown as ONE route map (user request
         2026-12-07): the S (short) services share the 岩11-3 entry. */
      if(rec.route === "岩11-3S") return "岩11-3";
      /* Enoden F1 + F11 are ONE system / one route map (user
         request 2026-12-11): F1 Fujisawa -> Kamakura via Kawana
         (daytime), F11 Kamakura -> Fujisawa via Fujimigaoka and
         the Fujisawa -> Kamakura night departures. All three
         collected patterns share the single F1・F11 entry. */
      if(rec.opKey === "enoden" && (rec.route === "F1" || rec.route === "F11")) return "F1・F11";
      var nm = effOpName(rec);
      if(nm && routeSplitOps[rec.route] && routeSplitOps[rec.route][nm]) return rec.route + "\u0001" + nm;
      return rec.route;
    }
    var routesByKey = {};
    records.forEach(function(rec){
      var key = keyFor(rec);
      var R = routesByKey[key];
      if(!R){
        R = routesByKey[key] = { key: key, route: rec.route, opName: "", opKey: rec.opKey, cls: rec.cls, recs: [] };
      }
      R.recs.push(rec);
    });
    var routes = [];
    Object.keys(routesByKey).forEach(function(key){
      var R = routesByKey[key];
      var bySig = {};
      R.recs.forEach(function(rec){
        var sig = rec.seq.names.join("\u0002");
        if(!bySig[sig]) bySig[sig] = rec;
      });
      /* Directions are told apart by their endpoints; where several
         collected patterns share the endpoints (via variants,
         diagram-specific offsets), the fullest stop pattern stands
         as that direction's route map. */
      var groups = {};
      Object.keys(bySig).forEach(function(sig){
        var rec = bySig[sig], names = rec.seq.names;
        var gk = names[0] + "\u0001" + names[names.length - 1];
        /* F1・F11: the two Fujisawa -> Kamakura patterns (F1 via
           Kawana, F11 via Fujimigaoka at night) share endpoints
           but are both real patterns of the one system, so they
           are kept as separate directions of the merged entry
           instead of the fullest-pattern rule dropping F11. */
        if(R.key === "F1・F11") gk += "\u0001" + sig;
        /* Tokyo BRT: the Senshumura rapid （新橋 -> HARUMI FLAG,
           skipping 晴海ふ頭公園） shares its endpoints with the
           all-stops pattern, so the fullest-pattern rule dropped
           it entirely and no tab ever showed the rapid (user
           report 2026-12-20: 東京BRTの路線図のタブもよく分からない).
           Keying BRT directions by via as well keeps the rapid as
           its own direction/tab, labelled 快速 below. */
        if(R.route === "東京BRT") gk += "\u0001" + (rec.via || "");
        if(!groups[gk] || names.length > groups[gk].seq.names.length) groups[gk] = rec;
      });
      var dirs = Object.keys(groups).map(function(gk){
        var rec = groups[gk], names = rec.seq.names;
        /* cls rides along per direction: a merged entry can span
           several badge colours (Tokyo BRT's four routes share one
           entry), and the route map colours each direction's line
           by its own cls. */
        return { seq: rec.seq, dest: rec.dest, from: names[0], to: names[names.length - 1], cls: rec.cls, route: rec.route, via: rec.via || "" };
      });
      dirs.sort(function(a, b){ return b.seq.names.length - a.seq.names.length; });
      var labelCount = {};
      dirs.forEach(function(dr){ if(dr.from !== dr.to) labelCount[dr.to] = (labelCount[dr.to] || 0) + 1; });
      dirs.forEach(function(dr){
        dr.label = dr.from === dr.to ? dr.from + "発着・循環" : dr.to + "ゆき" + (labelCount[dr.to] > 1 ? "（" + dr.from + "発）" : "");
      });
      /* Harumi Liner (user request 2026-12-07): ONE loop with three
         terminal patterns — name each tab by its terminal so the
         loop reads correctly at first glance. */
      if(R.route === "晴海ライナー"){
        dirs.forEach(function(dr){
          if(dr.from === "晴海トリトンスクエア" && dr.to === "晴海二丁目") dr.label = "晴海二丁目ゆき（循環・トリトン発）";
          else if(dr.from === "晴海トリトンスクエア" && dr.to === "晴海トリトンスクエア") dr.label = "晴海トリトンスクエアゆき（循環・ちょうど1周）";
          else if(dr.from === "晴海トリトンスクエア" && dr.to === "有楽町駅前") dr.label = "有楽町駅前ゆき（トリトン発）";
          else if(dr.from === "東京駅八重洲北口" && dr.to === "晴海二丁目") dr.label = "晴海二丁目ゆき（東京駅発）";
          else if(dr.from === "東京駅八重洲北口" && dr.to === "晴海トリトンスクエア") dr.label = "晴海トリトンスクエアゆき（東京駅発）";
        });
      }
      /* Operator label: every operator running this (merged)
         entry, in first-seen order — a jointly operated route
         names all of its operators on the one shared map. */
      var opSeen = [], opSeenSet = {};
      R.recs.forEach(function(rec){
        var nm = effOpName(rec);
        if(nm && !opSeenSet[nm]){ opSeenSet[nm] = true; opSeen.push(nm); }
      });
      if(opSeen.length) R.opName = opSeen.join("・");
      /* 岩11-3・岩11-3S merged entry (see keyFor): canonical route
         name 岩11-3, both names kept searchable, joint label shown. */
      if(R.key === "岩11-3"){ R.route = "岩11-3"; R.altRoutes = ["岩11-3S"]; R.label = "岩11-3・岩11-3S"; }
      /* F1・F11 merged entry (see keyFor): one system, both names
         searchable, each direction labelled with its own route
         number and via so the Kawana / Fujimigaoka split and the
         night-only F11 outbound stay readable. */
      if(R.key === "F1・F11"){
        R.route = "F1・F11"; R.altRoutes = ["F1", "F11"]; R.label = "F1・F11";
        dirs.forEach(function(dr){
          if(dr.from === "藤沢駅南口" && dr.seq.names.indexOf("日ノ出町") >= 0) dr.label = "鎌倉駅東口ゆき（F1・川名経由）";
          else if(dr.from === "藤沢駅南口") dr.label = "鎌倉駅東口ゆき（F11・富士見ヶ丘経由・夜間）";
          else if(dr.from === "鎌倉駅東口") dr.label = "藤沢駅南口ゆき（F11・富士見ヶ丘経由）";
        });
      }
      /* Inagi City i-bus (user reports 2026-12-14): ONE entry for
         the whole i-bus, but every direction carries its course
         name — Aコース （南多摩駅⇄稲城・府中メモリアルパーク),
         Bコース （はるひ野駅⇄南多摩駅), Cコース （平尾団地循環） —
         so the diagram tabs, the direction line and search never
         show a bare 「iバス」 with no course. The feed names
         新Bコース / 新Cコース stay searchable as aliases. */
      if(R.route === "iバス"){
        R.altRoutes = ["Aコース", "Bコース", "Cコース", "新Bコース", "新Cコース"];
        dirs.forEach(function(dr){
          var nm = dr.seq.names;
          dr.course = dr.from === dr.to ? "Cコース"
            : (nm.indexOf("稲城・府中メモリアルパーク") >= 0 ? "Aコース" : "Bコース");
          dr.label = dr.course + "・" + dr.label;
        });
        dirs.sort(function(a, b){
          if(a.course !== b.course) return a.course < b.course ? -1 : 1;
          return b.seq.names.length - a.seq.names.length;
        });
      }
      /* Tokyo BRT (user report 2026-12-20: 東京BRTの路線図のタブも
         よく分からない): ONE catalogue entry spans the official
         four routes — 幹線ルート / 晴海・豊洲ルート / 選手村ルート /
         東京駅・選手村ルート — plus the 車庫便 from 2026-12-25, and
         every collected pattern was checked against them. All of
         them are real workings (no slice with a fake origin like
         Shin12 at Denmae): the tabs were 10 endpoint pairs with no
         route name on any of them, in stop-count order, so e.g.
         虎ノ門ヒルズ ⇄ 国際展示場 (Kansen) sat next to
         虎ノ門ヒルズ ⇄ 豊洲 (Harumi-Toyosu) with nothing telling
         them apart, and the Senshumura rapid had no tab at all.
         Two Harumi-Toyosu workings have no opposite direction —
         虎ノ門ヒルズ -> 晴海BRTターミナル (1-2/day) and
         豊洲 -> 新橋 (06:00 only) — so the generic pairing grafted
         them onto the full-length pattern and their tabs opened a
         diagram running past their terminus to ミチノテラス豊洲.
         Every direction carries its official route name in
         dr.course, with ・区間便 for a short/partial working of
         that route and ・快速 for the Senshumura rapid. The
         区間便 workings get NO tab of their own (user follow-up
         2026-12-20: 区間便は通常便と区間が同じだから路線図に
         要らない。通常のルートだけ残して): they fold into their
         route's normal tab as members of its diagram (see
         rmapFoldMap), leaving one tab per official route, plus
         the 選手村ルート・快速 tab (a different stopping pattern,
         not a 区間便） and the 車庫便 tab (a different route).
         Directions are ordered by route （幹線 -> 晴海・豊洲 ->
         選手村 -> 東京駅・選手村 -> 車庫便）, main pattern first
         within a route, which is also the tab order. */
      if(R.route === "東京BRT"){
        R.altRoutes = ["幹線ルート", "晴海・豊洲ルート", "選手村ルート", "東京駅・選手村ルート"];
        dirs.forEach(function(dr){
          var via = dr.via || "";
          var ends = [dr.from, dr.to].sort().join("\u0001");
          var SHIN = "新橋（東京BRT）", KOKU = "国際展示場", TORA = "虎ノ門ヒルズ";
          var HARU = "HARUMI FLAG（晴海五丁目ターミナル）";
          var MICH = "ミチノテラス豊洲（豊洲市場前）";
          function pair(a, b){ return ends === [a, b].sort().join("\u0001"); }
          dr.brtFold = false;
          if(via.indexOf("車庫便") >= 0){ dr.course = "車庫便"; dr.brtOrder = 40; }
          else if(via.indexOf("東京駅・選手村ルート") >= 0){ dr.course = "東京駅・選手村ルート"; dr.brtOrder = 30; }
          else if(via.indexOf("選手村ルート") >= 0){
            if(via.indexOf("快速") >= 0){ dr.course = "選手村ルート・快速"; dr.brtOrder = 21; }
            else { dr.course = "選手村ルート"; dr.brtOrder = 20; }
          }
          else if(via.indexOf("晴海・豊洲ルート") >= 0){
            if(pair(TORA, MICH)){ dr.course = "晴海・豊洲ルート"; dr.brtOrder = 10; }
            else if(pair(TORA, "豊洲")){ dr.course = "晴海・豊洲ルート・区間便"; dr.brtOrder = 11; dr.brtFold = true; }
            else { dr.course = "晴海・豊洲ルート・区間便"; dr.brtOrder = 12; dr.brtFold = true; }
          }
          else { /* 幹線ルート */
            if(pair(SHIN, KOKU)){ dr.course = "幹線ルート"; dr.brtOrder = 0; }
            else if(pair(TORA, KOKU)){ dr.course = "幹線ルート・区間便"; dr.brtOrder = 1; dr.brtFold = true; }
            else if(pair(SHIN, "東京テレポート")){ dr.course = "幹線ルート・区間便"; dr.brtOrder = 2; dr.brtFold = true; }
            else { dr.course = "幹線ルート・区間便"; dr.brtOrder = 3; dr.brtFold = true; }
          }
          dr.label = dr.course + "・" + dr.label;
        });
        dirs.sort(function(a, b){
          if(a.brtOrder !== b.brtOrder) return a.brtOrder - b.brtOrder;
          /* Outbound (away from the city end) first within a pair,
             so the tab points at it and the diagram opens with
             虎ノ門ヒルズ / 新橋 / HARUMI FLAG on top. */
          var city = { "虎ノ門ヒルズ": 0, "新橋（東京BRT）": 1, "HARUMI FLAG（晴海五丁目ターミナル）": 2, "葛西臨海営業所": 3 };
          var ca = city[a.from] == null ? 9 : city[a.from];
          var cb = city[b.from] == null ? 9 : city[b.from];
          if(ca !== cb) return ca - cb;
          return b.seq.names.length - a.seq.names.length;
        });
      }
      R.dirs = dirs;
      delete R.recs;
      if(dirs.length) routes.push(R);
    });
    /* Stop name -> the routes calling there (for the transfer chips
       under each stop name in the diagram). Keyed by the exact
       sequence name, so same-name stops in different places (whose
       sequence names carry their qualifier) never merge. */
    var stopRoutes = {};
    records.forEach(function(rec){
      var key = keyFor(rec);
      rec.seq.names.forEach(function(nm){
        /* Same-name stops in different wards (TF_AMBIG_WARDS — e.g.
           三田一丁目 in Tama Ward on Iku01/02/03 vs Meguro Ward on
           the Sanma bus) are DIFFERENT stops: index them under the
           ward-qualified key of the route calling there, so the
           transfer chips never join the two places (user report
           2026-12-07). Names that already carry a qualifier in the
           sequence itself (中の橋（川口市）) are left as-is. */
        var sk = tfPlaceKeyFor(effOpName(rec), rec.route, nm);
        var m = stopRoutes[sk] || (stopRoutes[sk] = {});
        m[key] = true;
      });
    });
    /* 環七 combined entry (user request 2026-12-07, extended the
       same day to 足立区役所）: the Kan-nana corridor 王49 （足立区役所
       ⇄北区神谷町, Toei) + 王78 （北区神谷町⇄高円寺陸橋, Toei) +
       宿91 （高円寺陸橋⇄新代田駅前, Toei) + 森91 （新代田駅前⇄
       大森操車所, Tokyu Bus Tsurumaki depot — NOT Toei) as ONE
       searchable route-map entry. The 王49⇄王78 join is 北区神谷町,
       the one stop both collected routes serve: the 王49 chain
       arrives there via 環七新田, and the 王78 chain leaves it for
       神谷一丁目 (its next stop), exactly the order the user
       described. The stop chains and offsets below are built ONLY
       from the four routes' collected sequences, rebased at the
       three joins （北区神谷町・高円寺陸橋・新代田駅前, each appearing
       once); no through timetable is implied — every segment keeps
       its own services, and the merged page's members are the four
       real directions (see rmapKan7Model). The up direction's 宿91
       does not stop at 高円寺陸橋 in the collected data, so the
       reverse chain joins 王78 at 東高円寺駅前 (served by both) and
       still passes 高円寺陸橋 on the 王78 segment. */
    (function(){
      var R49 = routesByKey["王49"], R78 = routesByKey["王78"], R91 = routesByKey["宿91"], RM91 = routesByKey["森91"];
      if(!R49 || !R78 || !R91 || !RM91) return;
      function dirOf(R, from, to){ for(var i = 0; i < R.dirs.length; i++){ if(R.dirs[i].from === from && R.dirs[i].to === to) return R.dirs[i]; } return null; }
      var d49in = dirOf(R49, "足立区役所", "王子駅前"), d49out = dirOf(R49, "王子駅前", "足立区役所");
      var d78in = dirOf(R78, "王子駅前", "新宿駅西口"), d91out = dirOf(R91, "新宿駅西口", "新代田駅前"), dMout = dirOf(RM91, "新代田駅前", "大森操車所");
      var d78out = dirOf(R78, "新宿駅西口", "王子駅前"), d91in = dirOf(R91, "新代田駅前", "新宿駅西口"), dMin = dirOf(RM91, "大森操車所", "新代田駅前");
      if(!d49in || !d49out || !d78in || !d91out || !dMout || !d78out || !d91in || !dMin) return;
      function seg(seq, a, b){
        var ia = seq.names.indexOf(a), ib = seq.names.indexOf(b);
        if(ia < 0 || ib < 0 || ib < ia) return null;
        return { names: seq.names.slice(ia, ib + 1), offs: seq.offs.slice(ia, ib + 1) };
      }
      function join(segs){
        var names = [], offs = [], base = 0;
        for(var s = 0; s < segs.length; s++){
          var sg = segs[s]; if(!sg) return null;
          for(var i = (s === 0 ? 0 : 1); i < sg.names.length; i++){
            names.push(sg.names[i]);
            offs.push(sg.offs[i] == null || sg.offs[0] == null ? null : base + sg.offs[i] - sg.offs[0]);
          }
          if(sg.offs[0] == null || sg.offs[sg.offs.length - 1] == null) return null;
          base += sg.offs[sg.offs.length - 1] - sg.offs[0];
        }
        return { names: names, offs: offs };
      }
      var fwdSeq = join([seg(d49in.seq, "足立区役所", "北区神谷町"), seg(d78in.seq, "北区神谷町", "高円寺陸橋"), seg(d91out.seq, "高円寺陸橋", "新代田駅前"), seg(dMout.seq, "新代田駅前", "大森操車所")]);
      var revSeq = join([seg(dMin.seq, "大森操車所", "新代田駅前"), seg(d91in.seq, "新代田駅前", "東高円寺駅前"), seg(d78out.seq, "東高円寺駅前", "北区神谷町"), seg(d49out.seq, "北区神谷町", "足立区役所")]);
      if(!fwdSeq || !revSeq) return;
      var R7 = { key: "環七", route: "環七", label: "環七（王49・王78・宿91・森91）", opName: "都営バス・東急バス", opKey: R78.opKey, cls: R78.cls, kan7: true, dirs: [
        { seq: fwdSeq, dest: "大森操車所", from: "足立区役所", to: "大森操車所", cls: R78.cls, label: "大森操車所ゆき" },
        { seq: revSeq, dest: "足立区役所", from: "大森操車所", to: "足立区役所", cls: R78.cls, label: "足立区役所ゆき" }
      ] };
      routesByKey["環七"] = R7;
      routes.push(R7);
    })();
    routes.sort(function(a, b){
      if(a.route !== b.route) return a.route < b.route ? -1 : 1;
      return a.opName < b.opName ? -1 : a.opName > b.opName ? 1 : 0;
    });
    /* R.id is only the position in THIS build of the catalogue.
       It must never be used as a candidate's identity in the DOM:
       registering the deferred GTFS routes invalidates the
       catalogue, the rebuild sorts in more routes, and every
       position shifts — a candidate button rendered before that
       then opened a different route than the one tapped (user
       report 2026-12-14). DOM identity is R.key (unique per
       entry, stable across rebuilds), carried URI-encoded. */
    routes.forEach(function(R, i){ R.id = i; });
    /* Normalised search fields, computed once here: rmapSearch
       used to re-normalise every route / label / operator /
       endpoint on every keystroke (user report 2026-12-14,
       typing lag). */
    routes.forEach(function(R){
      R._nRoute = rmapNorm(R.route);
      R._nLabel = R.label ? rmapNorm(R.label) : "";
      R._nOp = R.opName ? rmapNorm(R.opName) : "";
      R._nAlt = R.altRoutes ? R.altRoutes.map(function(a){ return rmapNorm(a); }) : null;
      R._nEnds = R.dirs.map(function(dr){ return [rmapNorm(dr.from), rmapNorm(dr.to)]; });
    });
    /* Boarding stops each entry's patterns were probed from —
       rmapEnrouteFor scans these in addition to the route's own
       ROUTES stops, because many boards (e.g. every Shin-Yurigaoka
       outbound pattern) exist only as buildList expansions at
       stops the route has no ROUTES entry of its own for; without
       them those directions never showed an estimated bus. */
    var routeSids = {};
    records.forEach(function(rec){
      if(!rec.sid) return;
      var m = routeSids[keyFor(rec)] || (routeSids[keyFor(rec)] = {});
      m[rec.sid] = true;
    });
    rmapCatalog = { routes: routes, byKey: routesByKey, stopRoutes: stopRoutes, routeSids: routeSids };
    return rmapCatalog;
  }
  function rmapSearch(q){
    var cat = rmapBuildCatalog();
    var nq = rmapNorm(q);
    if(!nq) return [];
    var scored = [];
    cat.routes.forEach(function(R){
      var rn = R._nRoute != null ? R._nRoute : rmapNorm(R.route), score = -1;
      if(rn === nq) score = 0;
      /* Merged-in aliases (岩11-3S on the 岩11-3 entry) and the
         joint label stay searchable under both names. */
      if(R._nAlt) R._nAlt.forEach(function(a){
        if(a === nq) score = 0;
        else if(score < 0 && a.indexOf(nq) >= 0) score = 2;
      });
      /* Exact matches (score 0, set above) must not fall through to
         the prefix rule below — that demoted F1 to a tie with F11
         and the direction-count tiebreak opened F11 for "F1"
         (found 2026-12-11 when the Enoden routes were added). */
      if(score < 0 && R._nLabel && R._nLabel.indexOf(nq) >= 0) score = 2;
      else if(score < 0 && rn.indexOf(nq) === 0) score = 1;
      else if(score < 0 && rn.indexOf(nq) >= 0) score = 2;
      else if(score < 0 && R._nOp && R._nOp.indexOf(nq) >= 0) score = 3;
      else if(score < 0 && R._nEnds) {
        for(var i = 0; i < R._nEnds.length; i++){
          if(R._nEnds[i][0].indexOf(nq) >= 0 || R._nEnds[i][1].indexOf(nq) >= 0){ score = 4; break; }
        }
      }
      if(score >= 0) scored.push({ R: R, score: score });
    });
    scored.sort(function(a, b){
      if(a.score !== b.score) return a.score - b.score;
      if(a.R.dirs.length !== b.R.dirs.length) return b.R.dirs.length - a.R.dirs.length;
      return a.R.route < b.R.route ? -1 : 1;
    });
    return scored.slice(0, 10).map(function(s){ return s.R; });
  }
  /* Resolve a candidate's DOM identity back to its catalogue
     entry by stable key, never by position (see R.id above). */
  function rmapRouteByAttr(cat, attr){
    if(!cat || attr == null || attr === "") return null;
    var key = attr;
    try { key = decodeURIComponent(attr); } catch(e){}
    if(cat.byKey && cat.byKey[key]) return cat.byKey[key];
    var n = +attr;
    return (!isNaN(n) && cat.routes[n]) ? cat.routes[n] : null;
  }
  /* Ta83's route-map entry is the one shared joint map: its operator
     label says so outright （東急バス・川崎市バス 共同運行） instead of
     leaving the pair to be read as one company or the other. */
  function rmapOpDisp(R){
    var nm = (R && R.opName) || "";
    return (R && R.route === "た83" && nm.indexOf("・") >= 0) ? nm + " 共同運行" : nm;
  }
  function rmapRenderSug(){
    var inp = document.getElementById("rmapInput"), sug = document.getElementById("rmapSug");
    if(!inp || !sug) return;
    var q = inp.value.trim();
    if(!q){ sug.innerHTML = ""; return; }
    var hits = rmapSearch(q);
    if(!hits.length){
      sug.innerHTML = '<div class="rmap-msg">「' + esc(q) + '」に合う系統は未収録です（例：新17・溝11・都02）</div>';
      return;
    }
    sug.innerHTML = hits.map(function(R){
      var ends = R.route === "iバス"
        ? "Aコース 南多摩駅〜稲城・府中メモリアルパーク / Bコース はるひ野駅〜南多摩駅 / Cコース 平尾団地循環"
        : R.route === "東京BRT"
        ? "幹線ルート / 晴海・豊洲ルート / 選手村ルート / 東京駅・選手村ルート"
        : R.dirs.slice(0, 2).map(function(dr){ return esc(dr.from) + "〜" + esc(dr.to); }).join(" / ");
      return '<button type="button" class="rmap-sug-btn" data-rmaproute="' + esc(encodeURIComponent(R.key)) + '">' +
        '<span class="route-badge ' + esc(R.cls) + '">' + esc(routeDisp(R.label || R.route)) + '</span>' +
        /* Route name once: the badge already says it, so the
           text line carries only the operator (2026-12-12). */
        '<span class="rmap-sug-main">' + (R.opName ? '<span class="rmap-sug-route"><span class="rmap-sug-op">' + esc(rmapOpDisp(R)) + '</span></span>' : '') +
        '<span class="rmap-sug-sub">' + ends + (R.route !== "iバス" && R.route !== "東京BRT" && R.dirs.length > 2 ? ' ・ ほか' + (R.dirs.length - 2) + '方向' : '') + '</span></span>' +
        '<span class="rmap-sug-arrow" aria-hidden="true">›</span></button>';
    }).join("");
  }
  /* Close the route map search completely (user request
     2026-12-07, mirroring the AI search's 閉じる button): input
     and suggestions are blanked and any open route map closes. */
  function rmapClearSearch(){
    var inp = document.getElementById("rmapInput");
    cancelSugRender(inp);
    if(inp) inp.value = "";
    var sug = document.getElementById("rmapSug");
    if(sug) sug.innerHTML = "";
    document.documentElement.classList.remove("rmap-on");
    rmapRoute = null;
    rmapMergedModel = null;
    rmapSelBusKey = null;
    var body = document.getElementById("rmapViewBody");
    if(body) body.innerHTML = "";
  }
  /* Open the route map for a departure-board bus (the board's
     路線図を見る button, user request 2026-12-07): the catalogue
     entry for the bus's route, opened on the direction whose
     pattern is the bus's own sequence when collected, with the
     boarding stop highlighted. */
  function rmapOpenForDep(d){
    if(!d || !d.route) return;
    var cat = rmapBuildCatalog();
    var cands = cat.routes.filter(function(R){ return rmapRouteMatches(R, d.route); });
    if(!cands.length) return;
    var seq = seqForDep(d);
    var sig = seq && seq.names ? seq.names.join("\u0002") : null;
    var stopNm = stopNameFor(d.stop || currentStop);
    var best = null, bestDir = 0;
    cands.forEach(function(R){
      R.dirs.forEach(function(dr, di){
        if(sig && dr.seq.names.join("\u0002") === sig){ if(!best){ best = R; bestDir = di; } }
      });
    });
    if(!best){
      cands.forEach(function(R){
        R.dirs.forEach(function(dr, di){
          if(!best && stopNm && dr.seq.names.indexOf(stopNm) >= 0){ best = R; bestDir = di; }
        });
      });
    }
    if(!best){ best = cands[0]; bestDir = 0; }
    var hl = null;
    if(stopNm && best.dirs[bestDir].seq.names.indexOf(stopNm) >= 0) hl = stopNm;
    rmapOpen(best, bestDir, hl);
  }
  /* ===== Route-diagram favourites (user request 2026-12-21:
     「バス路線図(位置情報)にもお気に入り機能ほしい」) =====
     Favourite routes （系統）, registered from the opened
     diagram's ☆ button and pinned under the route-map
     search, beside the stop favourites' pattern: same
     storage style, same 並び替え･削除 edit mode (◀ ▶ moves
     and the ✕ live there; normal chips have no ✕).
     A favourite stores the catalogue entry's stable key
     (never its positional id, which shifts when the
     catalogue rebuilds) plus display fields, so the chip
     still reads correctly before the catalogue exists. A
     key that no longer resolves says so in the bar instead
     of opening the wrong route. */
  var RMAP_FAV_KEY = "busBoard.favoriteRoutes.v1";
  var rmapFavEditMode = false;
  var rmapFavMsg = "";
  function rmapFavLoad(){
    try {
      var raw = localStorage.getItem(RMAP_FAV_KEY);
      var list = raw ? JSON.parse(raw) : [];
      if(!Array.isArray(list)) return [];
      return list.filter(function(f){
        return f && typeof f.key === "string" && f.key;
      });
    } catch(e){ return []; }
  }
  function rmapFavSave(list){
    try { localStorage.setItem(RMAP_FAV_KEY, JSON.stringify(list)); } catch(e){}
  }
  function rmapFavIsOn(R){
    if(!R || !R.key) return false;
    return rmapFavLoad().some(function(f){ return f.key === R.key; });
  }
  function rmapFavToggle(R){
    if(!R || !R.key) return;
    var list = rmapFavLoad();
    var ix = -1;
    list.forEach(function(f, i){ if(f.key === R.key) ix = i; });
    if(ix >= 0) list.splice(ix, 1);
    else list.push({ key: R.key, route: R.route || "",
                     label: R.label || R.route || "",
                     opName: R.opName || "", cls: R.cls || "" });
    rmapFavSave(list);
    rmapFavMsg = "";
    renderRmapFavBar();
    /* Anonymous route-favourite counting (public edition only;
       window.__countRouteFav is undefined in the main app, so
       the owner's own taps are never counted). Deferred to the
       next task so nothing delays the ★ flip, like the stop
       favourite toggle. The counted name is the display label
       (系統名); stillOn covers two entries sharing one label
       (a route number split by operator), as with stop labels. */
    var favLabel = R.label || R.route || "";
    var stillOn = list.some(function(f){
      return (f.label || f.route || "") === favLabel;
    });
    setTimeout(function(){
      if(window.__countRouteFav) window.__countRouteFav(favLabel, stillOn);
    }, 0);
  }
  function renderRmapFavBar(){
    var bar = document.getElementById("rmapFavBar");
    if(!bar) return;
    var list = rmapFavLoad();
    if(!list.length) rmapFavEditMode = false;
    bar.hidden = false;
    var html = '<div class="fav-head"><span class="fav-title">★ お気に入り系統</span>' +
      (list.length >= 1
        ? '<button type="button" class="fav-edit-btn' +
          (rmapFavEditMode ? ' on' : '') + '" data-rmapfav-edit="1" aria-pressed="' +
          (rmapFavEditMode ? 'true' : 'false') + '">' +
          (rmapFavEditMode ? '完了' : '並び替え･削除') + '</button>'
        : '') +
      '</div>';
    if(!list.length){
      html += '<p class="fav-empty">路線図を開いて☆ お気に入り系統で登録すると、ここからすぐ開けます。</p>';
    } else {
      html += '<div class="fav-list">' + list.map(function(f, i){
        /* No operator name on the chip (user request 2026-12-21:
           お気に入り系統のとこ、バス社名はいらない) — the route
           badge alone; opName stays in storage, unshown. */
        var chip = '<span class="route-badge ' + esc(f.cls || "") + '">' +
          esc(f.label || f.route || "") + '</span>';
        if(rmapFavEditMode){
          return '<span class="fav-item">' +
            '<button type="button" class="fav-move" data-rmapfav-move="' + i + ':-1"' +
              (i === 0 ? ' disabled' : '') +
              ' aria-label="' + esc(f.label || f.route || "") + 'を前に移動">◀</button>' +
            '<span class="fav-chip rmap-fav-chip">★ ' + chip + '</span>' +
            '<button type="button" class="fav-move" data-rmapfav-move="' + i + ':1"' +
              (i === list.length - 1 ? ' disabled' : '') +
              ' aria-label="' + esc(f.label || f.route || "") + 'を後ろに移動">▶</button>' +
            '<button type="button" class="fav-del" data-rmapfav-del="' + i +
              '" aria-label="' + esc(f.label || f.route || "") + 'をお気に入り系統から外す">✕</button></span>';
        }
        return '<span class="fav-item">' +
          '<button type="button" class="fav-chip rmap-fav-chip" data-rmapfav-open="' + i +
            '" aria-label="' + esc(f.label || f.route || "") + 'の路線図を開く">★ ' + chip + '</button></span>';
      }).join("") + '</div>';
    }
    if(rmapFavMsg)
      html += '<p class="rmap-fav-msg" role="status">' + esc(rmapFavMsg) + '</p>';
    bar.innerHTML = html;
  }
  function rmapFavMove(idx, dir){
    var list = rmapFavLoad();
    var j = idx + dir;
    if(idx < 0 || idx >= list.length || j < 0 || j >= list.length) return;
    var tmp = list[idx]; list[idx] = list[j]; list[j] = tmp;
    rmapFavSave(list);
    renderRmapFavBar();
    var sel = '#rmapFavBar [data-rmapfav-move="';
    var btn = document.querySelector(sel + j + ':' + dir + '"]');
    if(!btn || btn.disabled)
      btn = document.querySelector(sel + j + ':' + (-dir) + '"]');
    if(btn && !btn.disabled) btn.focus({ preventScroll: true });
  }
  function rmapFavOpen(f){
    if(!f) return;
    var cat = rmapBuildCatalog();
    var R = cat.byKey ? cat.byKey[f.key] : null;
    if(!R){
      rmapFavMsg = "「" + (f.label || f.route || "") +
        "」は今の路線一覧で見つかりませんでした。";
      renderRmapFavBar();
      return;
    }
    rmapFavMsg = "";
    rmapOpen(R, 0, null);
  }
  /* ===== Route-diagram orientation (user request 2026-12-15,
     generalising 百01 2026-12-07 and 新17 earlier the same day:
     「新17路線図、新百合が上になるようにしよう」 then 「新17だけで
     なく路線図全般の向きをそろえてください：駅が終点・始点の系統
     は駅が上になる向きにしてください。駅から駅への系統は、より
     東京駅に近い方の駅が上になる向きにしてください」): every
     vertical route diagram is oriented the same way, however it
     was opened — a route with a station at one end puts that
     station at the TOP; a station-to-station route puts the
     station nearer Tokyo Station at the top. The opened
     direction is swapped for its opposite when that is what the
     rule requires, so the merged page's stop order, the bus
     icons' travel direction (right rail down the page, left rail
     up) and the per-stop ○/✕ serving marks all follow from the
     one chosen main direction exactly as before. Loop directions
     (same start/end) and pairs with no station end keep the
     opened orientation. A station end is a terminus name
     carrying 駅 （新百合ヶ丘駅, 目黒駅前, 渋谷駅(西口), …).
     Station coordinates below are the first measured point of
     each 駅-named stop in the pattern feeds (assets/
     odakyu-gtfs-routes.js, toei-gtfs-routes.js, catalog-
     patterns.js), baked in at build time 2026-12-15 because the
     feeds load deferred and a diagram opened from the departure
     board must orient correctly before they arrive; same-name
     points in the feeds all sit within ~0.3 km of each other, so
     the first point orders Tokyo-Station distances correctly. */
  var RMAP_TOKYO_STATION = [35.6812, 139.7671];
  var RMAP_STATION_COORDS = {
    "JR王子駅":[35.7546,139.7368],"JR田端駅":[35.7384,139.7596],"JR駒込駅":[35.7360,139.7474],"あざみ野駅":[35.5683,139.5531],
    "お台場海浜公園駅前":[35.6296,139.7779],"たまプラーザ駅":[35.5778,139.5593],"たまプラーザ駅（終点）":[35.5778,139.5593],"つつじヶ丘駅南口":[35.6578,139.5756],
    "とうきょうスカイツリー駅入口":[35.7089,139.8092],"とうきょうスカイツリー駅前":[35.7103,139.8086],"ときわ台駅":[35.7591,139.6894],"ときわ台駅入口":[35.7559,139.6867],
    "はるひ野駅":[35.6183,139.4644],"はるひ野駅入口":[35.6193,139.4679],"りんかい線天王洲アイル駅前":[35.6202,139.7510],"スーパー三和前（駅方面）":[35.6064,139.5150],
    "センター北駅":[35.5540,139.5770],"センター南駅":[35.5453,139.5761],"テレコムセンター駅前":[35.6174,139.7789],"一之江駅前":[35.6861,139.8835],
    "三ツ境駅":[35.4685,139.5029],"三ノ輪駅前":[35.7294,139.7911],"三河島駅前":[35.7333,139.7788],"三軒茶屋駅":[35.6437,139.6720],
    "三鷹台駅":[35.6918,139.5885],"三鷹駅":[35.7021,139.5608],"三鷹駅北口":[35.7033,139.5601],"上町駅":[35.6428,139.6468],
    "上野毛駅":[35.6122,139.6389],"上野駅":[35.7121,139.7785],"上野駅前":[35.7120,139.7771],"下北沢駅前":[35.6607,139.6691],
    "不動前駅入口":[35.6270,139.7146],"世田谷駅前":[35.6427,139.6498],"両国駅入口":[35.6944,139.7931],"両国駅前":[35.6953,139.7920],
    "中原駅入口":[35.5805,139.6381],"中原駅前":[35.5818,139.6416],"中山駅":[35.5144,139.5396],"中延駅前":[35.6056,139.7139],
    "中板橋駅入口":[35.7583,139.6943],"中浦和駅":[35.8529,139.6382],"中目黒駅":[35.6439,139.6993],"中野駅北口":[35.7077,139.6652],
    "久地駅":[35.6108,139.5923],"久地駅前":[35.6108,139.5923],"亀戸駅前":[35.6979,139.8260],"亀戸駅通り":[35.6967,139.8249],
    "二俣川駅北口":[35.4641,139.5326],"二俣川駅南口":[35.4626,139.5318],"二子玉川駅":[35.6117,139.6286],"五反田駅":[35.6263,139.7245],
    "井土ケ谷駅前":[35.4343,139.6014],"京成上野駅":[35.7114,139.7742],"京王よみうりランド駅":[35.6325,139.5164],"京王よみうりランド駅入口":[35.6328,139.5151],
    "仙川駅":[35.6620,139.5852],"仙川駅入口":[35.6591,139.5858],"代々木上原駅":[35.6693,139.6797],"代々木八幡駅入口":[35.6697,139.6880],
    "代々木駅":[35.6822,139.7020],"代官山駅":[35.6486,139.7038],"代官山駅入口":[35.6488,139.7020],"伊勢佐木長者町駅":[35.4411,139.6327],
    "住吉駅前":[35.6889,139.8149],"保土ケ谷駅東口":[35.4457,139.5998],"信濃町駅前":[35.6815,139.7193],"信濃町駅南口":[35.6795,139.7196],
    "光が丘駅":[35.7588,139.6301],"八幡山駅":[35.6695,139.6172],"六本木一丁目駅前":[35.6663,139.7377],"六本木駅前":[35.6629,139.7331],
    "勝どき駅前":[35.6597,139.7780],"北千住駅前":[35.7499,139.8046],"北山田駅":[35.5611,139.5925],"北戸田駅":[35.8278,139.6601],
    "北赤羽駅入口":[35.7854,139.7070],"十条駅":[35.7594,139.7221],"千川駅":[35.7388,139.6886],"千歳烏山駅北口":[35.6696,139.5999],
    "千歳烏山駅北口（降車場）":[35.6696,139.6001],"千歳烏山駅南口":[35.6668,139.6015],"千歳船橋駅":[35.6473,139.6215],"千種駅前":[35.1698,136.9314],
    "千駄ヶ谷駅前":[35.6805,139.7122],"千駄ヶ谷駅（東京体育館）":[35.6808,139.7109],"南万騎が原駅":[35.4513,139.5260],"南千住駅東口":[35.7335,139.7999],
    "南千住駅西口":[35.7330,139.7986],"南多摩駅":[35.6494,139.4895],"南多摩駅入口":[35.6469,139.4889],"南砂町駅入口":[35.6677,139.8302],
    "南砂町駅前":[35.6692,139.8313],"南鳩ヶ谷駅":[35.8163,139.7361],"南鳩ヶ谷駅入口":[35.8167,139.7379],"原宿駅入口":[35.6682,139.7018],
    "原宿駅前":[35.6705,139.7029],"台場駅前":[35.6260,139.7714],"吉祥寺駅":[35.7023,139.5793],"吉祥寺駅中央口（降車場）":[35.7030,139.5806],
    "吉野町駅前":[35.4357,139.6185],"名古屋駅（新幹線口）":[35.1727,136.8831],"向ヶ丘遊園駅":[35.6180,139.5645],"向ヶ丘遊園駅入口":[35.6152,139.5660],
    "向ヶ丘遊園駅南口":[35.6168,139.5648],"向丘遊園駅入口":[35.6152,139.5658],"向丘遊園駅北口":[35.6214,139.5662],"向丘遊園駅南口":[35.6167,139.5652],
    "向河原駅入口":[35.5737,139.6688],"和泉多摩川駅":[35.6268,139.5730],"品川シーサイド駅":[35.6091,139.7498],"品川シーサイド駅前":[35.6091,139.7496],
    "品川駅東口":[35.6295,139.7372],"品川駅港南口":[35.6285,139.7415],"品川駅高輪口":[35.6274,139.7378],"喜多見駅":[35.6371,139.5877],
    "喜多見駅入口":[35.6349,139.5927],"四谷駅":[35.6864,139.7301],"四谷駅前":[35.6856,139.7317],"国際展示場駅入口":[35.6336,139.7939],
    "国際展示場駅前":[35.6336,139.7916],"国領駅":[35.6498,139.5583],"地下鉄関内駅":[35.4453,139.6367],"多摩川駅":[35.5869,139.6696],
    "多磨駅":[35.6765,139.5173],"多磨駅入口":[35.6773,139.5189],"大久保駅前":[35.7018,139.6963],"大井町駅":[35.6064,139.7342],
    "大井町駅東口":[35.6062,139.7355],"大井町駅（大井町トラックス）":[35.6085,139.7335],"大和町（板橋本町駅）":[35.7621,139.7086],"大塚駅前":[35.7309,139.7292],
    "大塚駅前（東京都）":[35.7308,139.7292],"大宮駅東口":[35.9066,139.6259],"大島駅前":[35.6896,139.8336],"大崎駅":[35.6195,139.7290],
    "大崎駅西口":[35.6183,139.7287],"大崎駅西口バスターミナル":[35.6212,139.7356],"大森駅〔山王口〕":[35.5909,139.7277],"大門駅前":[35.6575,139.7546],
    "天空橋駅":[35.5482,139.7547],"宮前平駅":[35.5851,139.5822],"宮崎台駅":[35.5871,139.5914],"宿河原駅入口":[35.6161,139.5778],
    "富士山駅":[35.4838,138.7957],"小岩駅入口":[35.7245,139.8832],"小岩駅前":[35.7325,139.8820],"小岩駅通り":[35.7256,139.8832],
    "小平駅入口":[35.7315,139.4877],"小平駅前":[35.7370,139.4882],"小杉駅入口グランツリー前":[35.5725,139.6607],"小杉駅前":[35.5768,139.6594],
    "小杉駅東口":[35.5758,139.6604],"尾久駅前":[35.7469,139.7552],"山手駅前":[35.4276,139.6459],"岩本町駅前":[35.6957,139.7764],
    "岩槻駅":[35.9500,139.6936],"川口元郷駅":[35.8012,139.7306],"川口駅東口":[35.8021,139.7190],"川口駅西口":[35.8017,139.7170],
    "川崎駅":[35.5311,139.6994],"川崎駅ラゾーナ広場":[35.5328,139.6981],"川崎駅西口":[35.5312,139.6954],"巣鴨駅前":[35.7341,139.7381],
    "巣鴨駅南口":[35.7322,139.7404],"市が尾駅":[35.5517,139.5410],"市ヶ谷駅前":[35.6914,139.7368],"市場前駅前":[35.6464,139.7870],
    "市民プラザ線溝口駅":[35.5966,139.6129],"希望ヶ丘駅":[35.4603,139.5145],"幡ヶ谷駅":[35.6772,139.6762],"幡ヶ谷駅前":[35.6769,139.6764],
    "平井駅前":[35.7068,139.8418],"平井駅南口":[35.7064,139.8430],"平和台駅":[35.7582,139.6532],"平間駅入口":[35.5614,139.6693],
    "平間駅前":[35.5612,139.6711],"広尾駅前（広尾橋）":[35.6503,139.7225],"御嶽駅前":[35.8013,139.1836],"御徒町駅前":[35.7078,139.7756],
    "御殿場駅":[35.3004,138.9352],"御茶ノ水駅前":[35.7004,139.7643],"志木駅東口":[35.8237,139.5740],"志村三丁目駅":[35.7788,139.6860],
    "恵比寿駅":[35.6474,139.7088],"恵比寿駅入口":[35.6454,139.7080],"恵比寿駅前":[35.6470,139.7094],"恵比寿駅東口":[35.6473,139.7112],
    "成城学園前駅":[35.6397,139.5990],"成城学園前駅南口":[35.6393,139.5993],"成城学園前駅西口":[35.6397,139.5978],"成増駅北口":[35.7781,139.6326],
    "戸塚安行駅":[35.8591,139.7526],"戸田公園駅西口":[35.8076,139.6776],"戸田駅入口":[35.8162,139.6703],"戸部駅前":[35.4572,139.6189],
    "扇大橋駅前":[35.7629,139.7710],"押上駅前":[35.7108,139.8136],"文化園前（吉祥寺駅向け日曜祝日を除く7-10、16-19は通過）":[35.7004,139.5728],"新三河島駅前":[35.7376,139.7735],
    "新中野駅前":[35.6975,139.6685],"新丸子駅西口":[35.5801,139.6616],"新井宿駅":[35.8427,139.7388],"新井薬師前駅":[35.7158,139.6713],
    "新井薬師前駅北口降車場":[35.7166,139.6720],"新代田駅前":[35.6629,139.6605],"新城駅前":[35.5868,139.6298],"新城駅前(北口)":[35.5868,139.6298],
    "新城駅前〔北口〕":[35.5868,139.6298],"新大久保駅前":[35.7016,139.6996],"新宿駅東口":[35.6925,139.7012],"新宿駅西口":[35.6926,139.6980],
    "新小岩駅前":[35.7164,139.8583],"新小岩駅北口":[35.7183,139.8578],"新小平駅前":[35.7303,139.4707],"新小金井駅":[35.6944,139.5262],
    "新川崎駅":[35.5518,139.6719],"新御徒町駅前":[35.7072,139.7811],"新日本橋駅":[35.6882,139.7731],"新木場駅前":[35.6456,139.8263],
    "新木場駅前（明治通り）":[35.6456,139.8255],"新木場駅前（構内）":[35.6453,139.8265],"新横浜駅":[35.5079,139.6170],"新橋駅前":[35.6669,139.7585],
    "新橋駅北口":[35.6681,139.7569],"新江古田駅前":[35.7336,139.6712],"新百合ヶ丘駅":[35.6032,139.5078],"新百合ヶ丘駅〔南口〕":[35.6032,139.5078],
    "新百合ヶ丘駅入口":[35.6056,139.5061],"新綱島駅":[35.5361,139.6362],"新豊洲駅前":[35.6483,139.7885],"新馬場駅前":[35.6168,139.7400],
    "日ノ出町駅前":[35.4458,139.6274],"日吉駅":[35.5528,139.6467],"日暮里駅前":[35.7284,139.7717],"日本大通り駅県庁前":[35.4467,139.6428],
    "明治神宮前駅":[35.6693,139.7038],"明治神宮（原宿駅）":[35.6695,139.7021],"春日駅前":[35.7086,139.7525],"春日駅前〔都営バス〕":[35.7083,139.7525],
    "昭和駅前":[35.5059,139.7249],"月島駅前":[35.6653,139.7859],"有楽町駅前":[35.6754,139.7627],"木場駅前":[35.6699,139.8058],
    "木更津駅東口":[35.3813,139.9273],"本蓮沼駅":[35.7686,139.7023],"本郷三丁目駅前":[35.7066,139.7608],"東京テレポート駅前":[35.6272,139.7791],
    "東京ビッグサイト駅前":[35.6304,139.7914],"東京国際クルーズターミナル駅前":[35.6223,139.7722],"東京駅丸の内北口":[35.6823,139.7651],"東京駅丸の内南口":[35.6809,139.7647],
    "東京駅八重洲北口":[35.6822,139.7701],"東京駅八重洲北口（鉄鋼ビル）":[35.6822,139.7701],"東京駅八重洲南口":[35.6804,139.7690],"東京駅八重洲口":[35.6798,139.7683],
    "東京駅南口":[35.6812,139.7646],"東京駅日本橋口":[35.6822,139.7701],"東大和市駅前":[35.7347,139.4349],"東大島駅入口":[35.6900,139.8448],
    "東大島駅前":[35.6901,139.8459],"東小金井駅北口":[35.7019,139.5245],"東山田駅入口":[35.5556,139.6022],"東川口駅北口":[35.8759,139.7443],
    "東川口駅南口":[35.8749,139.7441],"東戸塚駅西口":[35.4306,139.5559],"東新宿駅前":[35.6972,139.7072],"東日本橋駅前":[35.6912,139.7839],
    "東横線小杉駅":[35.5736,139.6583],"東武浅草駅前":[35.7114,139.7977],"東浦和駅":[35.8646,139.7047],"東神奈川駅西口":[35.4785,139.6328],
    "東銀座駅":[35.6689,139.7678],"東長崎駅通り":[35.7282,139.6819],"東陽町駅前":[35.6697,139.8171],"東雲駅前":[35.6410,139.8046],
    "東青梅駅前":[35.7897,139.2722],"東青梅駅北口":[35.7910,139.2719],"東高円寺駅前":[35.6981,139.6575],"柿生駅入口":[35.5913,139.4962],
    "柿生駅前":[35.5892,139.4992],"柿生駅北口":[35.5894,139.4968],"柿生駅南口":[35.5891,139.4993],"栗平駅":[35.6067,139.4814],
    "根岸駅前":[35.4161,139.6348],"根津駅前":[35.7176,139.7656],"桜台駅前":[35.7371,139.6606],"桜新町駅":[35.6317,139.6443],
    "桜木町駅":[35.4516,139.6320],"桜木町駅前":[35.4514,139.6316],"桜木町駅前（市役所口）":[35.4496,139.6325],"梅ヶ丘駅":[35.6561,139.6531],
    "梅島駅前":[35.7745,139.7976],"梶が谷駅":[35.5943,139.6049],"森下駅前":[35.6881,139.7991],"椎名町駅北口":[35.7275,139.6963],
    "椎名町駅南口":[35.7252,139.6948],"横浜本牧駅":[35.4184,139.6703],"横浜駅":[35.4654,139.6244],"横浜駅前":[35.4650,139.6246],
    "横浜駅改札口前":[35.4655,139.6235],"横浜駅西口":[35.4674,139.6196],"横浜駅（YCAT）":[35.4654,139.6235],"横浜駅（東口）":[35.4649,139.6249],
    "横須賀線小杉駅":[35.5734,139.6629],"武蔵境駅北口":[35.7025,139.5437],"武蔵境駅南口":[35.7016,139.5448],"武蔵小山駅":[35.6199,139.7036],
    "水道橋駅前":[35.7012,139.7555],"江北駅前":[35.7741,139.7709],"江田駅":[35.5588,139.5512],"江田駅北":[35.5622,139.5496],
    "池尻大橋駅":[35.6508,139.6846],"池袋駅東口":[35.7291,139.7120],"池袋駅東口（⑩のりば）":[35.7315,139.7141],"池袋駅東口（国際興業バス）":[35.7295,139.7137],
    "池袋駅西口":[35.7312,139.7089],"沢井駅入口":[35.8046,139.1931],"河口湖駅":[35.4987,138.7688],"河辺駅入口":[35.7886,139.2861],
    "河辺駅北口":[35.7846,139.2851],"河辺駅南口":[35.7841,139.2844],"洗足駅":[35.6102,139.6943],"洗足駅入口":[35.6090,139.6936],
    "浅草橋駅前":[35.6979,139.7868],"浅草駅":[35.7114,139.7983],"浜川崎駅前":[35.5091,139.7105],"浜松町駅前":[35.6567,139.7566],
    "浜松駅":[34.7046,137.7340],"浦和美園駅":[35.8944,139.7277],"浦和美園駅西口":[35.8939,139.7273],"浦和駅西口":[35.8586,139.6560],
    "清澄白河駅前":[35.6826,139.7988],"渋谷駅":[35.6587,139.7002],"渋谷駅(西口)":[35.6584,139.6986],"渋谷駅ハチ公口":[35.6586,139.7005],
    "渋谷駅前":[35.6587,139.7021],"渋谷駅東口":[35.6602,139.7022],"渋谷駅西口":[35.6600,139.7008],"渋谷駅（渋谷フクラス）":[35.6584,139.6986],
    "溝の口駅":[35.5997,139.6105],"溝口駅前":[35.5996,139.6109],"溝口駅南口":[35.5989,139.6101],"潮見駅前":[35.6585,139.8170],
    "牛込柳町駅前":[35.6996,139.7252],"牛込神楽坂駅前":[35.7016,139.7376],"狛江駅北口":[35.6330,139.5774],"狛江駅南口":[35.6317,139.5771],
    "玉川学園前駅":[35.5632,139.4629],"玉川学園前駅南口":[35.5634,139.4637],"玉川学園前駅西":[35.5615,139.4619],"王子駅":[35.7543,139.7374],
    "王子駅前":[35.7539,139.7372],"生田駅":[35.6147,139.5404],"生田駅前":[35.6154,139.5415],"用賀駅":[35.6266,139.6336],
    "田園調布駅":[35.5981,139.6673],"田町駅前":[35.6467,139.7465],"田町駅東口":[35.6446,139.7482],"田町駅東口前":[35.6444,139.7495],
    "田端駅前":[35.7382,139.7602],"町屋駅前":[35.7422,139.7801],"登戸駅多摩川口":[35.6211,139.5699],"登戸駅［生田緑地口］":[35.6205,139.5701],
    "白石駅前":[35.5019,139.7059],"白金台駅前":[35.6379,139.7258],"白金高輪駅前":[35.6431,139.7337],"百合ヶ丘駅":[35.6085,139.5160],
    "百合ヶ丘駅入口":[35.6096,139.5164],"目白駅前":[35.7216,139.7066],"目白駅前〔川村学園〕":[35.7219,139.7065],"目黒駅前":[35.6340,139.7166],
    "目黒駅東口":[35.6336,139.7168],"矢野口駅":[35.6416,139.5203],"砧総合支所（成城学園前駅入口）":[35.6413,139.6003],"磯子駅":[35.4002,139.6178],
    "磯子駅前":[35.4003,139.6175],"祐天寺駅":[35.6378,139.6917],"祖師ヶ谷大蔵駅":[35.6432,139.6091],"神田駅前":[35.6939,139.7709],
    "神谷町駅前":[35.6636,139.7455],"秋葉原駅前":[35.6991,139.7737],"稲城駅":[35.6359,139.5009],"稲田堤駅入口":[35.6322,139.5343],
    "稲田堤駅入口（中央通り東）":[35.6318,139.5350],"稲田堤駅入口（中央通り西）":[35.6325,139.5337],"竹の塚駅前":[35.7944,139.7912],"笹塚駅":[35.6746,139.6674],
    "笹塚駅前":[35.6746,139.6672],"築地駅前":[35.6675,139.7716],"篠崎駅前":[35.7060,139.9040],"経堂駅":[35.6516,139.6366],
    "経堂駅入口":[35.6523,139.6385],"綱島駅":[35.5371,139.6352],"綱島駅入口":[35.5359,139.6350],"練馬春日町駅":[35.7506,139.6399],
    "練馬駅":[35.7386,139.6541],"羽沢（新桜台駅）":[35.7415,139.6694],"自由が丘駅入口":[35.6071,139.6667],"舎人公園駅":[35.7959,139.7688],
    "舎人駅":[35.8053,139.7689],"船堀駅前":[35.6834,139.8643],"芦花公園駅前":[35.6708,139.6091],"花小金井駅北口":[35.7265,139.5131],
    "若林駅前":[35.6447,139.6609],"若葉台駅":[35.6202,139.4721],"茗荷谷駅前":[35.7176,139.7372],"茗荷谷駅前〔都営バス〕":[35.7176,139.7372],
    "草加駅西口":[35.8284,139.8030],"菊名駅前":[35.5118,139.6319],"菊川駅前":[35.6885,139.8054],"落合南長崎駅":[35.7226,139.6840],
    "落合南長崎駅前":[35.7226,139.6831],"葛西臨海公園駅前":[35.6439,139.8624],"葛西駅前":[35.6632,139.8727],"葛西駅通り":[35.6610,139.8694],
    "蒔田駅前":[35.4299,139.6099],"蔵前駅前":[35.7056,139.7926],"蕨駅東口":[35.8287,139.6918],"藤沢駅南口":[35.3380,139.4877],
    "表参道駅":[35.6658,139.7129],"袖ヶ浦駅":[35.4316,139.9581],"西台駅":[35.7865,139.6742],"西大島駅前":[35.6889,139.8265],
    "西川口駅東口":[35.8158,139.7049],"西川口駅西口":[35.8154,139.7038],"西新井大師西駅":[35.7830,139.7701],"西新井駅":[35.7762,139.7902],
    "西新井駅入口":[35.7763,139.7846],"西新井駅前":[35.7762,139.7902],"西日暮里駅前":[35.7321,139.7661],"西葛西駅前":[35.6641,139.8592],
    "西谷駅前":[35.4785,139.5663],"西馬込駅前":[35.5862,139.7057],"西高島平駅":[35.7915,139.6459],"要町駅":[35.7332,139.6992],
    "見沼代親水公園駅前":[35.8143,139.7703],"読売ランド前駅":[35.6148,139.5296],"読売ランド前駅西口":[35.6151,139.5262],"読売ランド前駅西口（降車専用）":[35.6151,139.5262],
    "読売ランド前駅（小田急線）":[35.6149,139.5296],"調布駅入口":[35.6488,139.5431],"調布駅北口":[35.6525,139.5438],"調布駅南口":[35.6512,139.5438],
    "谷在家駅":[35.7903,139.7684],"豊洲駅前":[35.6550,139.7951],"赤羽岩淵駅":[35.7831,139.7199],"赤羽橋駅前":[35.6544,139.7443],
    "赤羽駅東口":[35.7792,139.7216],"赤羽駅西口":[35.7774,139.7200],"赤羽駅西口（駅前通り降車場）":[35.7774,139.7200],"足立小台駅前":[35.7549,139.7701],
    "軍畑駅入口":[35.8054,139.2062],"軽井沢駅":[36.3430,138.6369],"辰巳駅前":[35.6469,139.8122],"都営両国駅前":[35.6975,139.7973],
    "都営浅草駅":[35.7090,139.7948],"都営飯田橋駅前":[35.7039,139.7468],"都立大学駅北口":[35.6186,139.6760],"野方駅入口":[35.7162,139.6540],
    "野方駅北口":[35.7212,139.6539],"野方駅南口":[35.7169,139.6539],"金町駅前":[35.7692,139.8714],"錦糸町駅":[35.6974,139.8136],
    "錦糸町駅前":[35.6959,139.8145],"鎌倉駅東口":[35.3194,139.5512],"長浦駅北口":[35.3935,139.9373],"関内駅北口":[35.4443,139.6349],
    "阿佐ヶ谷駅前":[35.7045,139.6364],"隅田川貨物駅前":[35.7303,139.8007],"青井駅":[35.7720,139.8200],"青山一丁目駅前":[35.6739,139.7236],
    "青梅街道駅前":[35.7305,139.4756],"青梅駅前":[35.7902,139.2580],"青海駅前":[35.6249,139.7812],"静岡駅":[34.9728,138.3888],
    "飯田橋駅前":[35.7015,139.7460],"馬車道駅前":[35.4502,139.6376],"馬込駅前":[35.5973,139.7122],"駅入口（草加駅）":[35.8286,139.8000],
    "駅前通り（岩槻駅）":[35.9487,139.6950],"駅前通り（西川口駅）":[35.8176,139.7074],"駒沢大学駅前":[35.6337,139.6619],"駒込駅南口":[35.7358,139.7472],
    "高円寺駅入口":[35.7049,139.6549],"高円寺駅北口":[35.7057,139.6504],"高島平駅":[35.7896,139.6602],"高津駅前":[35.6030,139.6166],
    "高田馬場駅前":[35.7129,139.7048],"高田馬場駅通り":[35.7097,139.7036],"高田駅":[35.5502,139.6202],"高田駅前":[35.5498,139.6203],
    "高輪台駅前":[35.6313,139.7295],"鳩ヶ谷駅西口":[35.8306,139.7355],"鳩ヶ谷駅（ＪＡ前）":[35.8314,139.7369],"鶯谷駅前":[35.7224,139.7794],
    "鶴ヶ峰駅":[35.4762,139.5477],"鶴ヶ峰駅北口":[35.4753,139.5460],"鶴ヶ峰駅南口":[35.4742,139.5496],"鶴川駅":[35.5838,139.4824],
    "鶴見駅東口":[35.5079,139.6778],"鷺沼駅":[35.5793,139.5733],"麻布十番駅前":[35.6557,139.7370]
  };
  function rmapIsStationEnd(nm){ return /駅/.test(String(nm || "")); }
  function rmapStationDist2(nm){
    var c = RMAP_STATION_COORDS[nm] ||
      RMAP_STATION_COORDS[String(nm || "").replace(/［[^］]*］/g, "")] ||
      RMAP_STATION_COORDS[aiNameCore(nm)] ||
      RMAP_STATION_COORDS[rmapBaseName(nm)];
    if(!c) return null;
    var dx = (c[1] - RMAP_TOKYO_STATION[1]) * 0.81, dy = c[0] - RMAP_TOKYO_STATION[0];
    return dx * dx + dy * dy;
  }
  /* Index of the direction of R's up/down pair containing idx
     that the orientation rule puts on top (idx itself when the
     opened direction already complies, or when the rule does
     not decide: loop, no opposite, no station end, unknown
     station coordinates, or the opposite direction does not
     actually start at the end that belongs on top). */
  function rmapPreferredDir(R, idx){
    var dr = R && R.dirs[idx];
    if(!dr || dr.from === dr.to) return idx;
    var oi = rmapOppositeIdx(R, idx);
    if(oi < 0) return idx;
    var opp = R.dirs[oi];
    var fromSt = rmapIsStationEnd(dr.from), toSt = rmapIsStationEnd(dr.to);
    if(fromSt && !toSt) return idx;
    if(!fromSt && toSt) return opp.from === dr.to ? oi : idx;
    if(fromSt && toSt){
      var dFrom = rmapStationDist2(dr.from), dTo = rmapStationDist2(dr.to);
      if(dFrom == null || dTo == null || dFrom <= dTo) return idx;
      return opp.from === dr.to ? oi : idx;
    }
    return idx;
  }
  function rmapOpen(R, dirIdx, hlName){
    if(!R) return;
    rmapRoute = R;
    rmapDir = dirIdx || 0;
    /* 百01 is displayed flipped (user request 2026-12-07):
       百合ヶ丘駅 comes at the TOP of the diagram, so always open
       on the pattern that starts at 百合ヶ丘駅. Every other route
       follows the general orientation rule above (which puts
       新百合ヶ丘駅 on top for 新17, including when opened from a
       新百合ヶ丘駅-bound departure). */
    if(R.route === "百01"){
      for(var y01i = 0; y01i < R.dirs.length; y01i++){
        if(R.dirs[y01i].seq && R.dirs[y01i].seq.names[0] === "百合ヶ丘駅"){ rmapDir = y01i; break; }
      }
    } else {
      rmapDir = rmapPreferredDir(R, rmapDir);
    }
    rmapHlName = hlName || null;
    document.documentElement.classList.add("rmap-on");
    rmapRenderView();
    if(rmapHlName){
      var stops = document.querySelectorAll("#rmapViewBody .rmap-stop");
      for(var i = 0; i < stops.length; i++){
        if(stops[i].getAttribute("data-rmapstopname") === rmapHlName){
          stops[i].scrollIntoView({ block: "center" });
          break;
        }
      }
    } else {
      window.scrollTo(0, 0);
    }
  }
  /* ===== Merged route map model （合体路線図） =====
     ONLY the UP and DOWN directions of the SAME route are merged
     onto one page (user request 2026-12-07): merging DIFFERENT
     routes onto one page (e.g. 新17+新19, 新25+新20) was removed
     at the user's request as confusing — a merged page never
     carries another route. The merged stop order follows the
     opened direction; the opposite direction's stops are spliced
     in by inserting its REVERSED stop list (its own order flipped
     back into the opened direction's orientation). Side
     assignment is by TRAVEL DIRECTION: the opened direction
     rides the RIGHT rail, the opposite direction the LEFT rail
     (swapped 2026-12-07 at the user's request, matching
     left-hand traffic: down-page travel keeps to the right).
     A merged segment (between two neighbouring merged stops) is
     covered by a side when that side's direction runs from one
     to the other with no other served stop of theirs in between
     in merged order. Routes with no opposite direction keep
     their single-direction page (no merged view). */
  var rmapMergedModel = null;
  /* Index of a stop name in a displayed list, tolerating a trailing
     qualifier difference （稲荷台 vs 稲荷台（東京都）, 鍋屋横丁 vs
     鍋屋横丁〔都営バス〕): the collected up/down sequences of some
     routes (e.g. Toei 王78) spell the SAME physical stop with and
     without the qualifier, and exact matching showed it twice on
     the merged route map (user report 2026-12-07). Exact match
     wins; the qualifier-stripped match is used only when it is
     unique in the list, so two genuinely different stops that
     happen to share a base name never merge. */
  function rmapBaseName(nm){
    return String(nm || "").replace(/（[^）]*）$/, "").replace(/〔[^〕]*〕$/, "").replace(/\([^)]*\)$/, "");
  }
  function rmapNameIdx(list, nm){
    var j = list.indexOf(nm);
    if(j >= 0) return j;
    var b = rmapBaseName(nm);
    var f = -1;
    for(var i = 0; i < list.length; i++){
      if(rmapBaseName(list[i]) === b){ if(f >= 0) return -1; f = i; }
    }
    return f;
  }
  function rmapInsertSeq(merged, seqNames){
    for(var i = 0; i < seqNames.length; i++){
      var nm = seqNames[i];
      if(rmapNameIdx(merged, nm) >= 0) continue;
      var prevMergedIdx = -1, prevIdx = -1;
      for(var j = i - 1; j >= 0; j--){
        var pm = rmapNameIdx(merged, seqNames[j]);
        if(pm >= 0){ prevMergedIdx = pm; prevIdx = j; break; }
      }
      if(prevMergedIdx >= 0){
        merged.splice(prevMergedIdx + (i - prevIdx), 0, nm);
        continue;
      }
      var nextMergedIdx = -1;
      for(var k = i + 1; k < seqNames.length; k++){
        var nx = rmapNameIdx(merged, seqNames[k]);
        if(nx >= 0){ nextMergedIdx = nx; break; }
      }
      if(nextMergedIdx >= 0) merged.splice(nextMergedIdx, 0, nm);
      else merged.push(nm);
    }
  }
  /* Index of the direction of route R that runs OPPOSITE to
     R.dirs[idx] (its endpoints swapped), or -1 when the route has
     no collected opposite direction. An exact endpoint swap wins;
     otherwise a direction that heads back to this direction's
     origin (or leaves from its terminus) with at least 2 shared
     stops is accepted. Loop directions never pair. */
  function rmapOppositeIdx(R, idx){
    var dr = R.dirs[idx];
    if(!dr || dr.from === dr.to) return -1;
    var best = -1, bestScore = -1;
    R.dirs.forEach(function(dr2, j){
      if(j === idx || dr2.from === dr2.to) return;
      var common = 0;
      dr2.seq.names.forEach(function(nm){ if(rmapNameIdx(dr.seq.names, nm) >= 0) common++; });
      var score = -1;
      if(dr2.from === dr.to && dr2.to === dr.from) score = 10000 + common;
      else if(dr2.to === dr.from && common >= 2) score = 1000 + common;
      else if(dr2.from === dr.to && common >= 2) score = 500 + common;
      if(score > bestScore){ bestScore = score; best = j; }
    });
    return best;
  }
  /* Short workings （区間便） get no route-map tab of their own
     when they run on the SAME route as a longer/normal pattern
     (user requests 2026-12-20: 区間便は通常便と区間が同じだから
     路線図に要らない。通常のルートだけ残して — for Tokyo BRT
     first, then every route; and the limit: ルートが違う区間便は
     残して). A direction folds into a keeper direction when its
     whole stop sequence is a contiguous slice of the keeper's
     sequence (same stops, same order, no skipped stop — so a
     rapid/express pattern, whose sequence is NOT a contiguous
     slice, keeps its tab) and its opposite direction likewise
     slices into the keeper's opposite. A branch or via variant
     serving different stops is never a slice, so it keeps its
     tab. Folded directions ride the keeper tab's diagram as
     members (their buses still show), and opening the diagram
     from a folded departure lands on the keeper page.
     Tokyo BRT's normal pattern per official route is named in
     dr.course (see rmapBuildCatalog): its 区間便 fold into that
     route's normal tab even where the short working runs past
     the normal pattern's terminus （虎ノ門ヒルズ / 東京テレポート /
     HARUMI FLAG workings of the Kansen route), because they are
     the same official route. The Senshumura rapid and the depot
     workings are not 区間便 and keep their tabs.
     Routes with their own integrated page or named terminal
     patterns （黒09 / 渋32 / 生01 / F1・F11 / さんま / 環七 /
     晴海ライナー / 綾瀬ライナー） are left exactly as they are. */
  function rmapSeqSliceOf(short, long){
    if(!short || !long || short.length >= long.length) return false;
    for(var s = 0; s + short.length <= long.length; s++){
      var ok = true;
      for(var i = 0; i < short.length; i++){
        if(rmapBaseName(short[i]) !== rmapBaseName(long[s + i])){ ok = false; break; }
      }
      if(ok) return true;
    }
    return false;
  }
  function rmapFoldMap(R){
    if(!R || !R.dirs) return {};
    if(R._foldMap) return R._foldMap;
    var map = {};
    if(R.route === "東京BRT"){
      R.dirs.forEach(function(dr, i){
        if(!dr.brtFold || !dr.course) return;
        var base = dr.course.replace(/・区間便$/, "");
        for(var j = 0; j < R.dirs.length; j++){
          if(R.dirs[j].course === base){ map[i] = j; break; }
        }
      });
    } else if(["黒09", "渋32", "生01", "F1・F11", "さんま", "晴海ライナー", "綾瀬ライナー"].indexOf(R.route) < 0 && !R.kan7){
      R.dirs.forEach(function(dr, i){
        if(dr.from === dr.to) return;
        var oi = rmapOppositeIdx(R, i);
        var best = -1, bestLen = -1;
        R.dirs.forEach(function(k, j){
          if(j === i || j === oi || k.from === k.to) return;
          /* A different named course is a different route. */
          if((dr.course || "") !== (k.course || "")) return;
          if(!rmapSeqSliceOf(dr.seq.names, k.seq.names)) return;
          if(oi >= 0){
            var ko = rmapOppositeIdx(R, j);
            /* The return direction may be the keeper's own return
               direction shared by both patterns (e.g. Shin17
               盛源寺行き out, the full 聖マリアンナ医科大学 return
               back): that is the same route, not a different one. */
            if(ko < 0 || (oi !== ko &&
               !rmapSeqSliceOf(R.dirs[oi].seq.names, R.dirs[ko].seq.names))) return;
          }
          if(k.seq.names.length > bestLen){ bestLen = k.seq.names.length; best = j; }
        });
        if(best >= 0) map[i] = best;
      });
      /* Resolve chains (A slices into B, B into C): A folds
         straight into C, the longest pattern. */
      Object.keys(map).forEach(function(i){
        var seen = {}, cur = map[i];
        while(map[cur] != null && !seen[cur]){ seen[cur] = true; cur = map[cur]; }
        if(cur !== +i) map[i] = cur;
      });
    }
    R._foldMap = map;
    return map;
  }
  function rmapMergedFor(R, dr){
    if(!dr || dr.from === dr.to) return null;
    var idx = R.dirs.indexOf(dr);
    if(idx < 0) return null;
    var oi = rmapOppositeIdx(R, idx);
    var opp = oi >= 0 ? R.dirs[oi] : null;
    /* Only the same route's up/down pair merges. No opposite
       direction means no merged page at all — unless this
       direction is a folded short working （区間便， see
       rmapFoldMap) or a keeper with folded workings, whose page
       is the keeper pair's merged diagram below. */
    if(!opp){
      var fm0 = rmapFoldMap(R);
      var hasFold = fm0[idx] != null || Object.keys(fm0).some(function(i){ return fm0[i] === idx; });
      if(!hasFold) return null;
    }
    if(R.route === "黒09"){
      /* Kuro09 integrated map (user request 2026-12-07): the
         Meguro <-> Nozawa-Ryuunji main pattern AND the Shimouma
         depot services form ONE route map — patterns are not kept
         apart. Whichever direction was opened, the page is the
         same: right rail = from Meguro, left rail = towards
         Meguro. The direction-switch point (the bottom of the
         merged diagram) is Nozawa-Ryuunji — the user's standing
         specification, re-reported 2026-12-08 after a regression:
         the depot pattern used to be spliced in FIRST, in its own
         forward order, which appended Nakamaru / Setagaya-Kannon
         / Saichoji (Nishisumidera) past Nozawa-Ryuunji and left
         Saichoji at the bottom as the switch point. The inbound
         pattern is therefore spliced in FIRST (reversed, like
         every merged pair): its Nozawa-side stops land beside
         Shimouma 1-chome, and the depot patterns then add no new
         stop names at all, so the merged list ends exactly at
         Nozawa-Ryuunji. */
      var kOut = null, kBack = null, kShimo = null, kIn = null, kNzShimo = null;
      R.dirs.forEach(function(d2){
        if(d2.from === "目黒駅前" && d2.to === "野沢龍雲寺") kOut = d2;
        else if(d2.from === "野沢龍雲寺" && d2.to === "目黒駅前") kBack = d2;
        else if(d2.from === "目黒駅前" && d2.to === "下馬営業所") kShimo = d2;
        else if(d2.from === "下馬営業所" && d2.to === "目黒駅前") kIn = d2;
        else if(d2.from === "野沢龍雲寺" && d2.to === "下馬営業所") kNzShimo = d2;
      });
      if(kOut && kBack){
        var kMembers = [{ R: R, dr: kOut, main: true, side: "r" }, { R: R, dr: kBack, main: false, side: "l", pair: true }];
        if(kShimo) kMembers.push({ R: R, dr: kShimo, main: false, side: "r" });
        if(kIn) kMembers.push({ R: R, dr: kIn, main: false, side: "l", pair: true });
        /* The Nozawa-Ryuunji -> Shimouma depot short workings
           (added to the Nozawa board 2026-12-08) ride the return
           leg only as far as the depot: a member of this same
           integrated map, never a separate switch point. */
        if(kNzShimo) kMembers.push({ R: R, dr: kNzShimo, main: false, side: "l" });
        var kMerged = kOut.seq.names.slice();
        rmapInsertSeq(kMerged, kBack.seq.names.slice().reverse());
        if(kShimo) rmapInsertSeq(kMerged, kShimo.seq.names);
        if(kIn) rmapInsertSeq(kMerged, kIn.seq.names.slice().reverse());
        var kModel = rmapMergedFinish(R, dr, kMembers, kMerged, kBack);
        kModel.mainDr = kOut;
        kModel.oppDr = kBack;
        kModel.note = "下馬営業所発着便を含む";
        return kModel;
      }
    }
    if(R.route === "渋32"){
      /* Shib32 integrated map (user specification 2026-12-08):
         like Kuro09 above, the direction-switch point is
         Nozawa-Ryuunji. The Shibuya <-> Nozawa-Ryuunji main pair
         forms the one route map, and the Mishuku short workings
         (which run through Nozawa-Ryuunji and turn at Mishuku)
         are members of the same page — they must not become a
         separate tab whose merged diagram switches direction at
         Mishuku. Every stop the Mishuku pattern serves is already
         on the main pair's merged list, so splicing it in adds
         nothing and the merged list ends at Nozawa-Ryuunji. */
      var sOut = null, sBack = null, sMi = null, sMiNz = null;
      R.dirs.forEach(function(d2){
        if(d2.from === "渋谷駅(西口)" && d2.to === "野沢龍雲寺") sOut = d2;
        else if(d2.from === "野沢龍雲寺" && d2.to === "渋谷駅(西口)") sBack = d2;
        else if(d2.from === "渋谷駅(西口)" && d2.to === "三宿") sMi = d2;
        else if(d2.from === "野沢龍雲寺" && d2.to === "三宿") sMiNz = d2;
      });
      if(sOut && sBack && (dr === sOut || dr === sBack || dr === sMi || dr === sMiNz)){
        var sMembers = [{ R: R, dr: sOut, main: true, side: "r" }, { R: R, dr: sBack, main: false, side: "l", pair: true }];
        if(sMi) sMembers.push({ R: R, dr: sMi, main: false, side: "r" });
        /* The same Mishuku short workings seen from Nozawa-Ryuunji
           (added to the Nozawa board 2026-12-08): the return leg
           as far as Mishuku — a member of this integrated map. */
        if(sMiNz) sMembers.push({ R: R, dr: sMiNz, main: false, side: "l" });
        var sMerged = sOut.seq.names.slice();
        rmapInsertSeq(sMerged, sBack.seq.names.slice().reverse());
        if(sMi) rmapInsertSeq(sMerged, sMi.seq.names);
        var sModel = rmapMergedFinish(R, dr, sMembers, sMerged, sBack);
        sModel.mainDr = sOut;
        sModel.oppDr = sBack;
        sModel.note = "三宿ゆき（区間便）を含む";
        return sModel;
      }
    }
    if(R.route === "生01"){
      /* Iku01 integrated map (user request 2026-12-07): the
         Ikuta <-> Miyamae Ward Office segment and the
         Miyamaedaira <-> Ikuta segment form ONE route map — the
         line runs Ikuta -> Miyamaedaira -> the ward office on
         the right rail and comes back to Ikuta (via Dobashi) on
         the left rail, switching direction at the ward office.
         The Washigamine depot branch keeps its own separate page
         (it has no opposite direction, so it never reaches this
         branch). */
      var iOut = null, iBack = null, iMp = null, iMpBack = null;
      R.dirs.forEach(function(d2){
        if(d2.from === "生田駅" && d2.to === "宮前区役所前") iOut = d2;
        else if(d2.from === "宮前区役所前" && d2.to === "生田駅") iBack = d2;
        else if(d2.from === "生田駅" && d2.to === "宮前平駅") iMp = d2;
        else if(d2.from === "宮前平駅" && d2.to === "生田駅") iMpBack = d2;
      });
      if(iOut && iBack && (dr === iOut || dr === iBack || dr === iMp || dr === iMpBack)){
        var iMembers = [{ R: R, dr: iOut, main: true, side: "r" }, { R: R, dr: iBack, main: false, side: "l", pair: true }];
        if(iMp) iMembers.push({ R: R, dr: iMp, main: false, side: "r" });
        if(iMpBack) iMembers.push({ R: R, dr: iMpBack, main: false, side: "l", pair: true });
        var iMerged = iOut.seq.names.slice();
        rmapInsertSeq(iMerged, iBack.seq.names.slice().reverse());
        if(iMpBack) rmapInsertSeq(iMerged, iMpBack.seq.names.slice().reverse());
        var iModel = rmapMergedFinish(R, dr, iMembers, iMerged, iBack);
        iModel.mainDr = iOut;
        iModel.oppDr = iBack;
        return iModel;
      }
    }
    if(R.route === "F1・F11"){
      /* Enoden F1・F11 integrated map (user request 2026-12-11):
         ONE system, one page. Orientation flipped 2026-12-15
         under the general rule (station-to-station: the station
         nearer Tokyo Station on top — Kamakura is nearer than
         Fujisawa), so Kamakura is at the TOP: right rail =
         Kamakura -> Fujisawa (F11 via Fujimigaoka, which does
         not call at Geba-Yotsukado), left rail = Fujisawa ->
         Kamakura (F1 via Kawana in the daytime AND the F11 night
         pattern via Fujimigaoka — both are members, so each
         branch's segments, ○/✕ marks and buses show on the side
         they travel). Whichever pattern was opened, the page is
         the same. */
      var eF1 = null, eF11Out = null, eF11In = null;
      R.dirs.forEach(function(d2){
        if(d2.from === "藤沢駅南口" && d2.seq.names.indexOf("日ノ出町") >= 0) eF1 = d2;
        else if(d2.from === "藤沢駅南口") eF11Out = d2;
        else if(d2.from === "鎌倉駅東口") eF11In = d2;
      });
      if(eF1 && eF11In){
        var eMembers = [{ R: R, dr: eF11In, main: true, side: "r" },
                        { R: R, dr: eF1, main: false, side: "l", pair: true }];
        if(eF11Out) eMembers.push({ R: R, dr: eF11Out, main: false, side: "l" });
        var eMerged = eF11In.seq.names.slice();
        rmapInsertSeq(eMerged, eF1.seq.names.slice().reverse());
        if(eF11Out) rmapInsertSeq(eMerged, eF11Out.seq.names.slice().reverse());
        var eModel = rmapMergedFinish(R, eF11In, eMembers, eMerged, eF1);
        eModel.mainDr = eF11In;
        eModel.oppDr = eF1;
        eModel.note = "藤沢発は日中F1・夜間F11";
        return eModel;
      }
    }
    if(R.route === "さんま"){
      /* Sanma integrated map (user reports 2026-12-14): the two
         directions are a loop, not mirror images — the Meguro-
         ekimae direction calls at Nakazatobashi twice (via
         Tado-fureaikan-mae), and the ward-office direction alone
         serves Kamiosaki 2-chome / Mita-koen-mae / Nakame-
         koenbashi-mae / Meguro-police-station-mae / Tokyo-kyosai-
         byoin-mae. The generic splice misplaced those one-way
         stops （上大崎２丁目 landed between 厚生中央病院前 and
         恵比寿ガーデンプレイス南） and collapsed the second
         Nakazatobashi call. Whichever direction was opened, the
         page is the same: the official Meguro-ward leaflet order
         (2025-10 revision) REVERSED, so the station end
         Meguro-ekimae is at the TOP under the general
         orientation rule (2026-12-15) — right rail =
         Meguro-ekimae -> ward office, left rail = ward office
         -> Meguro-ekimae, one-way stops spliced at their
         official positions relative to the shared stops.
         Serving (○/✕) is resolved per occurrence in
         rmapMergedFinish; both Nakazatobashi rows are ○ on the
         ward-office -> Meguro-ekimae (left) side only, as that
         direction calls there twice and the other not at all. */
      var sOut = null, sBack = null;
      R.dirs.forEach(function(d2){
        if(d2.from === "目黒区総合庁舎" && d2.to === "目黒駅前") sOut = d2;
        else if(d2.from === "目黒駅前" && d2.to === "目黒区総合庁舎") sBack = d2;
      });
      if(sOut && sBack){
        var sMembers = [{ R: R, dr: sBack, main: true, side: "r" }, { R: R, dr: sOut, main: false, side: "l", pair: true }];
        var sMerged = ["目黒区総合庁舎", "目黒区総合庁舎前", "東京共済病院前", "目黒警察署前",
          "正覚寺前", "東京共済病院", "中目黒スクエア前", "中里橋（目黒区）", "なかめ公園橋前",
          "田道ふれあい館前", "中里橋（目黒区）", "茶屋坂", "恵比寿南一公園前", "厚生中央病院前",
          "恵比寿ガーデンプレイス南", "三田一丁目", "目黒三田会館前", "目黒一丁目", "三田公園前",
          "上大崎２丁目", "目黒駅前"].reverse();
        var sModel = rmapMergedFinish(R, sBack, sMembers, sMerged, sOut);
        sModel.mainDr = sBack;
        sModel.oppDr = sOut;
        return sModel;
      }
    }
    if(R.kan7){
      /* 環七 combined map (user request 2026-12-07): the ONE
         sanctioned cross-route merged page — 王49 + 王78 + 宿91 + 森91
         chained at 高円寺陸橋・新代田駅前 into a single line (see
         rmapKan7Model). */
      var k7Model = rmapKan7Model(R, dr);
      if(k7Model) return k7Model;
    }
    /* Folded short workings （区間便， see rmapFoldMap) ride the
       keeper pattern's page as members: whichever direction of
       the pair — keeper, its opposite, or a folded working — was
       opened, the page is the keeper pair's diagram, with the
       folded workings' stops spliced in (Tokyo BRT's Kansen page
       therefore runs 虎ノ門ヒルズ to 東京テレポート with the
       HARUMI FLAG branch spliced in at 豊洲市場前） and their
       buses drawn on the side they travel. */
    var foldMap = rmapFoldMap(R);
    var drIdx = R.dirs.indexOf(dr);
    var keeperIdx = foldMap[drIdx] != null ? foldMap[drIdx] : drIdx;
    var keeper = R.dirs[keeperIdx];
    var keeperOi = rmapOppositeIdx(R, keeperIdx);
    var foldedIdx = Object.keys(foldMap).map(Number).filter(function(i){
      return foldMap[i] === keeperIdx ||
        (keeperOi >= 0 && foldMap[i] === keeperOi);
    });
    /* The opened direction stays main when it is one of the
       keeper pair (orientation rule already applied by
       rmapOpen); a folded working opens on the keeper itself. */
    var mainDr = (dr === keeper || (keeperOi >= 0 && dr === R.dirs[keeperOi])) ? dr : keeper;
    var oppDr = mainDr === keeper
      ? (keeperOi >= 0 ? R.dirs[keeperOi] : opp)
      : keeper;
    if(!oppDr) return null;
    var members = [{ R: R, dr: mainDr, main: true, side: "r" },
                   { R: R, dr: oppDr, main: false, side: "l", pair: true }];
    var merged = mainDr.seq.names.slice();
    rmapInsertSeq(merged, oppDr.seq.names.slice().reverse());
    foldedIdx.forEach(function(i){
      var fd = R.dirs[i];
      /* Orientation against the stops already on the page: if
         the folded working meets them in reverse order it
         travels up the page (left rail), else down (right). */
      var firstPos = -1, lastPos = -1;
      fd.seq.names.forEach(function(nm){
        var pos = rmapNameIdx(merged, nm);
        if(pos >= 0){ if(firstPos < 0) firstPos = pos; lastPos = pos; }
      });
      var up = firstPos >= 0 && lastPos >= 0 && firstPos > lastPos;
      rmapInsertSeq(merged, up ? fd.seq.names.slice().reverse() : fd.seq.names);
      members.push({ R: R, dr: fd, main: false, side: up ? "l" : "r", pair: up });
    });
    var genModel = rmapMergedFinish(R, mainDr, members, merged, oppDr);
    genModel.mainDr = mainDr;
    genModel.oppDr = oppDr;
    if(foldedIdx.length){
      genModel.note = R.route === "東京BRT" && mainDr.course === "幹線ルート"
        ? "虎ノ門ヒルズ・東京テレポート・HARUMI FLAG発着の区間便を含む"
        : R.route === "東京BRT" && mainDr.course === "晴海・豊洲ルート"
        ? "豊洲・晴海BRTターミナル止まり、豊洲発新橋ゆきの区間便を含む"
        : "区間便を含む";
    }
    /* Senshumura rapid: one-way only （新橋発）, skipping
       晴海ふ頭公園 — the ✕ on the right rail shows the skip, and
       the note says the return direction is all-stops. */
    if(R.route === "東京BRT" && dr.course && dr.course.indexOf("快速") >= 0){
      genModel.note = "快速は新橋発のみ・晴海ふ頭公園は通過（HARUMI FLAG発は各停）";
    }
    return genModel;
  }
  /* 環七 merged model: members are the four REAL routes'
     directions (their own catalog entries), so each segment's
     estimated buses come from that route's own timetable exactly
     like any other merged page (user request 2026-12-07: bus icons
     included). The displayed stop list is the synthetic chained
     sequence of the opened direction; serving/segment coverage is
     recomputed with qualifier-tolerant name matching, because the
     collected 王78 up/down sequences spell a few shared stops
     differently （稲荷台 vs 稲荷台（東京都） etc.) — they are the
     same physical stops and must not split or show as non-stop.
     Interior coverage gaps on a side are filled: at the joins a
     side's coverage passes from one route's segment to the next
     (the up 宿91 runs セシオン杉並前→東高円寺駅前 without stopping
     at 高円寺陸橋， while the up 王78 starts there), so the line
     itself is continuous even where no single bus runs through. */
  function rmapKan7Model(R, dr){
    var cat = rmapCatalog || rmapBuildCatalog();
    if(!cat || !cat.byKey) return null;
    var R49 = cat.byKey["王49"], R78 = cat.byKey["王78"], R91 = cat.byKey["宿91"], RM91 = cat.byKey["森91"];
    if(!R49 || !R78 || !R91 || !RM91) return null;
    function dirOf(Rx, from, to){ for(var i = 0; i < Rx.dirs.length; i++){ if(Rx.dirs[i].from === from && Rx.dirs[i].to === to) return Rx.dirs[i]; } return null; }
    var d49in = dirOf(R49, "足立区役所", "王子駅前"), d49out = dirOf(R49, "王子駅前", "足立区役所");
    var d78in = dirOf(R78, "王子駅前", "新宿駅西口"), d91out = dirOf(R91, "新宿駅西口", "新代田駅前"), dMout = dirOf(RM91, "新代田駅前", "大森操車所");
    var d78out = dirOf(R78, "新宿駅西口", "王子駅前"), d91in = dirOf(R91, "新代田駅前", "新宿駅西口"), dMin = dirOf(RM91, "大森操車所", "新代田駅前");
    if(!d49in || !d49out || !d78in || !d91out || !dMout || !d78out || !d91in || !dMin) return null;
    var fwd = dr.from === "足立区役所";
    var other = null;
    R.dirs.forEach(function(d2){ if(d2 !== dr) other = d2; });
    if(!other) return null;
    var members = fwd
      ? [{ R: R49, dr: d49in, main: true, side: "r" }, { R: R78, dr: d78in, main: false, side: "r" }, { R: R91, dr: d91out, main: false, side: "r" }, { R: RM91, dr: dMout, main: false, side: "r" },
         { R: R49, dr: d49out, main: false, side: "l", pair: true }, { R: R78, dr: d78out, main: false, side: "l", pair: true }, { R: R91, dr: d91in, main: false, side: "l", pair: true }, { R: RM91, dr: dMin, main: false, side: "l", pair: true }]
      : [{ R: RM91, dr: dMin, main: true, side: "r" }, { R: R91, dr: d91in, main: false, side: "r" }, { R: R78, dr: d78out, main: false, side: "r" }, { R: R49, dr: d49out, main: false, side: "r" },
         { R: RM91, dr: dMout, main: false, side: "l", pair: true }, { R: R91, dr: d91out, main: false, side: "l", pair: true }, { R: R78, dr: d78in, main: false, side: "l", pair: true }, { R: R49, dr: d49in, main: false, side: "l", pair: true }];
    var names = dr.seq.names.slice();
    var model = rmapMergedFinish(R, dr, members, names, other);
    /* Qualifier-tolerant serving / segment recompute. */
    function baseName(nm){ return nm.replace(/（[^）]*）$/, "").replace(/〔[^〕]*〕$/, ""); }
    function idxIn(nm){
      var j = names.indexOf(nm); if(j >= 0) return j;
      var b = baseName(nm); if(b === nm) return -1;
      var f = -1;
      for(var i = 0; i < names.length; i++){ if(baseName(names[i]) === b){ if(f >= 0) return -1; f = i; } }
      return f;
    }
    model.stopServes = names.map(function(){ return []; });
    members.forEach(function(m, mi){
      var seenIx = {};
      m.dr.seq.names.forEach(function(nm){
        var ix = idxIn(nm);
        if(ix >= 0 && !seenIx[ix]){ seenIx[ix] = true; model.stopServes[ix].push(mi); }
      });
    });
    function sideSegsA(side){
      var segs = [];
      for(var i = 0; i + 1 < names.length; i++) segs.push(false);
      members.forEach(function(m){
        if(m.side !== side) return;
        var idxs = [];
        m.dr.seq.names.forEach(function(nm){ var ix = idxIn(nm); if(ix >= 0 && idxs.indexOf(ix) < 0) idxs.push(ix); });
        idxs.sort(function(a, b){ return a - b; });
        for(var s = 0; s + 1 < idxs.length; s++) for(var g = idxs[s]; g < idxs[s + 1]; g++) segs[g] = true;
      });
      /* Fill interior gaps so the line is continuous across the
         joins (see the header comment). */
      var first = -1, last = -1;
      segs.forEach(function(v, i){ if(v){ if(first < 0) first = i; last = i; } });
      if(first >= 0) for(var k = first; k <= last; k++) segs[k] = true;
      return segs;
    }
    model.segL = sideSegsA("l");
    model.segR = sideSegsA("r");
    /* Operator colour per segment (user request 2026-12-07): the
       operator changes at 新代田駅前 — 王49・王78・宿91 are Toei,
       森91 is Tokyu — so the line colour switches there. A segment
       is Tokyu only when BOTH endpoints are on the 森91 chain and
       it is not also a 王78/宿91 segment (the only shared stop is
       新代田駅前 itself, so the first 森91 segment out of it already
       counts as Tokyu). */
    var m91Names = {};
    [dMout, dMin].forEach(function(dd){ dd.seq.names.forEach(function(nm){ m91Names[nm] = true; }); });
    var otherNames = {};
    [d49in, d49out, d78in, d78out, d91out, d91in].forEach(function(dd){ dd.seq.names.forEach(function(nm){ otherNames[nm] = true; }); });
    model.segRail = [];
    for(var sg = 0; sg + 1 < names.length; sg++){
      var na = names[sg], nb = names[sg + 1];
      var isTokyu = !!(m91Names[na] && m91Names[nb] && !(otherNames[na] && otherNames[nb]));
      model.segRail.push(isTokyu ? (RMAP_RAIL.tokyu || "#ff3b2f") : (RMAP_RAIL.toei || "#a3d426"));
    }
    model.mainDr = dr;
    model.oppDr = other;
    model.kan7 = true;
    model.allMain = true;
    model.note = "王49・王78・宿91・森91の連結路線図";
    return model;
  }
  function rmapMergedFinish(R, dr, members, merged, opp){
    /* Per-stop serving members and per-segment side coverage.
       Serving is resolved with rmapNameIdx (qualifier-tolerant),
       so a direction that spells a shared stop with a qualifier
       （稲荷台（東京都）) still counts as serving the merged stop
       （稲荷台） — same dedup rule as rmapInsertSeq. */
    var memberIdx = members.map(function(m){
      var set = {};
      var occ = {};
      m.dr.seq.names.forEach(function(nm){
        if(R.route === "さんま"){
          /* Sanma only (user report 2026-12-14): the Meguro-
             ekimae direction genuinely calls at Nakazatobashi
             TWICE （中目黒スクエア前→中里橋→田道ふれあい館前→
             中里橋→茶屋坂）, so the merged list carries the name
             twice. Name-only resolution (rmapNameIdx) collapses
             both calls onto the FIRST merged row and left the
             second row ✕ on both rails. Resolve the k-th call
             in the direction's own sequence to the k-th merged
             row of that name instead; a call with no matching
             merged row marks nothing rather than collapsing onto
             the first row. (The merged list runs Meguro-ekimae
             -> ward office since 2026-12-15, so that direction's
             two calls still mark both rows, on the left rail.) */
          occ[nm] = (occ[nm] || 0) + 1;
          var seen = 0, nth = -1;
          for(var q = 0; q < merged.length; q++){
            if(merged[q] === nm){ seen++; if(seen === occ[nm]){ nth = q; break; } }
          }
          if(nth >= 0){ set[nth] = true; return; }
          if(occ[nm] > 1) return;
        }
        var ix = rmapNameIdx(merged, nm);
        if(ix >= 0) set[ix] = true;
      });
      return set;
    });
    var stopServes = merged.map(function(nm, ix){
      var list = [];
      members.forEach(function(m, mi){
        if(memberIdx[mi][ix]) list.push(mi);
      });
      return list;
    });
    function sideSegs(side){
      var segs = [];
      for(var i = 0; i + 1 < merged.length; i++) segs.push(false);
      members.forEach(function(m, mi){
        if(m.side !== side) return;
        var servedIdx = [];
        merged.forEach(function(nm, ix){ if(memberIdx[mi][ix]) servedIdx.push(ix); });
        for(var s = 0; s + 1 < servedIdx.length; s++){
          for(var g = servedIdx[s]; g < servedIdx[s + 1]; g++) segs[g] = true;
        }
      });
      return segs;
    }
    var segL = sideSegs("l"), segR = sideSegs("r");
    /* Distinct route list for the header. */
    var routeList = [], routeSeen = {};
    members.forEach(function(m){
      if(routeSeen[m.R.key]) return;
      routeSeen[m.R.key] = true;
      routeList.push(m.R);
    });
    return { members: members, names: merged, stopServes: stopServes, segL: segL, segR: segR, routeList: routeList, dest: dr.to, opp: opp, hasPair: true, extraRoutes: [] };
  }
  /* Map-type diagram （マップ型路線図） integration (user request
     2026-12-08, extended to every operator 2026-12-10): the
     geographic map is fed by the ODPT GTFS route patterns
     (assets/odakyu-gtfs-routes.js / toei-gtfs-routes.js) plus the
     catalogue patterns generated from this app's own collected
     sequences (assets/catalog-patterns.js), which cover every
     other operator. EVERY vertical route diagram offers the jump
     to the same route drawn on the map (user request
     2026-12-10: 全部の路線同じに — the link on every route, the
     line on the roads). With several patterns for the number, the
     one sharing the most stop names with the direction on screen
     wins — and even a lone candidate must share at least 3 stop
     names and a quarter of its stops with the direction, so a
     pattern is never borrowed on the route number alone.
     Catalogue rows carry their operator name in r[6], so
     a same-numbered route of a different operator in a different
     area (e.g. 川11) never matches by number alone. When no
     pattern passes that strict test, a same-route, same-operator
     pattern sharing at least 2 stop names still counts (a short
     working or a name-variant direction of a route whose map
     exists); and when the route has no pattern at all, one is
     synthesised on the spot from the direction's own stop
     sequence, each stop placed at its measured point from the
     pattern feeds (nearest cluster when a name exists in several
     places, interpolated between neighbours when it has no
     measured point) and registered with the map view — so the
     button is never missing. */
  /* Expressway / airport patterns deleted from the map diagrams
     (user request 2026-12-14: 「路線図の高速バスがまたバグって
     るからバグってるやつはもう消しちゃおう」「地図の路線図
     ね」): a pattern whose consecutive stops sit more than
     ~8 km apart is a highway/airport express working whose line
     kept falling back to straight stop-to-stop spokes on the
     maps (reports 2026-12-12 / 12-13 / 12-14), so assets/
     gmap.js and assets/allmap.js drop those patterns (same
     test) and this matcher withholds the 「この系統を地図で
     見る」 button for them instead of synthesising a straight-
     line replacement. The vertical diagram itself, timetables
     and search are untouched. */
  function rmapIsExpresswayPattern(g){
    var stops = (g && g[5]) || [];
    for(var i = 0; i + 1 < stops.length; i++){
      var a = stops[i], b = stops[i + 1];
      if(a[1] == null || a[2] == null || b[1] == null || b[2] == null) continue;
      var dx = (b[2] - a[2]) * 0.81, dy = b[1] - a[1];
      if(dx * dx + dy * dy > 0.072 * 0.072) return true;
    }
    return false;
  }
  function rmapGmapOpOk(R, g){
    var a = R.opName || "", b = g[6] || "";
    if(!b) return a.indexOf("小田急") >= 0; /* GTFS Odakyu rows leave r[6] empty */
    if(!a) return true;
    if(a === b) return true;
    var pa = a.split("・"), pb = b.split("・");
    for(var i = 0; i < pa.length; i++) for(var j = 0; j < pb.length; j++){
      if(pa[i] && pb[j] && (pa[i] === pb[j] || pa[i].indexOf(pb[j]) >= 0 || pb[j].indexOf(pa[i]) >= 0)) return true;
    }
    return false;
  }
  /* Stop-name -> measured points index over every pattern feed,
     built lazily for the synthesised-pattern fallback below.
     Points are de-duplicated to about 10 m; a name that exists in
     several places keeps one point per place. */
  var rmapStopCoordIdx = null;
  function rmapStopCoords(){
    if(rmapStopCoordIdx) return rmapStopCoordIdx;
    var idx = {};
    /* Pattern feeds load in the background; build from whatever
       has arrived but only cache once all three are in. */
    var feedsReady = !!(window.ODAKYU_GTFS_ROUTES && window.TOEI_GTFS_ROUTES && window.CATALOG_GTFS_ROUTES);
    [window.ODAKYU_GTFS_ROUTES, window.TOEI_GTFS_ROUTES, window.CATALOG_GTFS_ROUTES].forEach(function(feed){
      (feed || []).forEach(function(g){
        (g[5] || []).forEach(function(s){
          if(s[1] == null || s[2] == null) return;
          var list = idx[s[0]] || (idx[s[0]] = []);
          var dup = false;
          for(var i = 0; i < list.length; i++){
            if(Math.abs(list[i][0] - s[1]) < 0.0001 && Math.abs(list[i][1] - s[2]) < 0.0001){ dup = true; break; }
          }
          if(!dup) list.push([s[1], s[2]]);
        });
      });
    });
    if(feedsReady) rmapStopCoordIdx = idx;
    return idx;
  }
  function rmapCoordDist2(a, b){
    var dx = (a[1] - b[1]) * 0.81, dy = a[0] - b[0];
    return dx * dx + dy * dy;
  }
  /* Synthesised map pattern for a direction no feed pattern
     covers: the direction's own stops, each at its measured
     point (the cluster nearest the previous stop, so a same-name
     stop in another area is never picked), stops without a
     measured point interpolated between their measured
     neighbours in proportion to the timetable offsets. The row
     is registered with the map view once and cached, so every
     vertical diagram can offer the map jump. */
  var rmapGmapSynthCache = {};
  function rmapGmapSynth(R, dr){
    var names = dr.seq.names;
    if(!names || names.length < 2) return null;
    var key = R.route + "|" + (R.opName || "") + "|" + names.join(">");
    if(rmapGmapSynthCache[key]) return rmapGmapSynthCache[key];
    var idx = rmapStopCoords();
    function candsFor(nm){
      return idx[nm] || idx[aiNameCore(nm)] || null;
    }
    var chosen = names.map(function(){ return null; });
    var prev = null;
    for(var i = 0; i < names.length; i++){
      var cands = candsFor(names[i]);
      if(!cands || !cands.length) continue;
      var anchor = prev;
      if(!anchor){
        /* First measured stop: anchor on the next measured stop's
           nearest point so a same-name cluster far away loses. */
        for(var j = i + 1; j < names.length && !anchor; j++){
          var nc = candsFor(names[j]);
          if(nc && nc.length) anchor = nc[0];
        }
      }
      var bestC = cands[0], bestD = Infinity;
      cands.forEach(function(c){
        var d = anchor ? rmapCoordDist2(c, anchor) : 0;
        if(d < bestD){ bestD = d; bestC = c; }
      });
      /* A point implausibly far from the previous stop is a
         same-name stop somewhere else, not this one: leave the
         stop to interpolation instead of teleporting the line. */
      if(prev && bestD > 1) continue;
      chosen[i] = bestC;
      prev = bestC;
    }
    var known = [];
    chosen.forEach(function(c, i){ if(c) known.push(i); });
    if(!known.length) return null;
    var offs = dr.seq.offs || [];
    for(var k = 0; k < names.length; k++){
      if(chosen[k]) continue;
      var before = null, after = null;
      known.forEach(function(ki){
        if(ki < k) before = ki;
        if(ki > k && after == null) after = ki;
      });
      if(before != null && after != null){
        var f = 0.5;
        if(offs[before] != null && offs[after] != null && offs[k] != null && offs[after] > offs[before])
          f = Math.max(0, Math.min(1, (offs[k] - offs[before]) / (offs[after] - offs[before])));
        else f = (k - before) / (after - before);
        chosen[k] = [
          chosen[before][0] + (chosen[after][0] - chosen[before][0]) * f,
          chosen[before][1] + (chosen[after][1] - chosen[before][1]) * f
        ];
      } else if(before != null) chosen[k] = chosen[before];
      else chosen[k] = chosen[after];
    }
    var hash = 5381;
    for(var h = 0; h < key.length; h++) hash = ((hash << 5) + hash + key.charCodeAt(h)) >>> 0;
    var row = [
      "syn_" + hash.toString(36),
      R.route,
      names[0] + "〜" + names[names.length - 1],
      0, 1,
      names.map(function(nm, i){
        return [nm, Math.round(chosen[i][0] * 100000) / 100000, Math.round(chosen[i][1] * 100000) / 100000];
      }),
      R.opName || ""
    ];
    /* A synthesised expressway pattern would draw exactly the
       straight spokes deleted from the maps (2026-12-14). */
    if(rmapIsExpresswayPattern(row)) return null;
    if(window.__gmapRegisterRoute) window.__gmapRegisterRoute(row);
    rmapGmapSynthCache[key] = row;
    return row;
  }
  function rmapGmapMatch(R, dr){
    if(!R || !dr || !dr.seq) return null;
    var op = R.opName || "";
    var pool = [];
    if(op.indexOf("小田急") >= 0 && window.ODAKYU_GTFS_ROUTES) pool = pool.concat(window.ODAKYU_GTFS_ROUTES);
    if(op.indexOf("都営") >= 0 && window.TOEI_GTFS_ROUTES) pool = pool.concat(window.TOEI_GTFS_ROUTES);
    if(window.CATALOG_GTFS_ROUTES) pool = pool.concat(window.CATALOG_GTFS_ROUTES);
    if(!pool.length) return rmapGmapSynth(R, dr);
    var cands = [];
    for(var i = 0; i < pool.length; i++) if(pool[i][1] === R.route && rmapGmapOpOk(R, pool[i])) cands.push(pool[i]);
    if(!cands.length) return rmapGmapSynth(R, dr);
    var set = {};
    dr.seq.names.forEach(function(n){ set[n] = true; });
    var best = null, bestScore = 0, bestRatio = 0;
    cands.forEach(function(g){
      var sc = 0;
      for(var j = 0; j < g[5].length; j++) if(set[g[5][j][0]]) sc++;
      var ratio = g[5].length ? sc / g[5].length : 0;
      /* Most shared names wins; on a tie, the pattern the
         direction covers most completely (a short working's own
         short pattern beats the full-route pattern). */
      if(sc > bestScore || (sc === bestScore && ratio > bestRatio)){ bestScore = sc; bestRatio = ratio; best = g; }
    });
    /* Even a lone candidate must actually BE this direction:
       at least 3 shared stop names, covering either a quarter
       of the pattern or three fifths of the direction on screen
       (a short working wholly inside a long pattern counts), so
       a same-numbered pattern from another area never lends its
       map to this direction. */
    if(!best) return rmapGmapSynth(R, dr);
    /* A tiny direction (at most 3 stops) whose stops are ALL in
       an equally tiny pattern is that pattern, exactly. */
    /* Expressway patterns are deleted from the map diagrams
       (2026-12-14): no map-jump button, no synthesised line. */
    if(rmapIsExpresswayPattern(best)) return null;
    if(dr.seq.names.length <= 3 && best[5].length <= 3 && bestScore === dr.seq.names.length && bestScore >= 2) return best;
    if(bestScore >= 3 && (bestScore >= best[5].length * 0.25 || bestScore >= dr.seq.names.length * 0.6)) return best;
    /* Same route number, operator-compatible, at least 2 shared
       stop names: this route's map, even when the direction on
       screen is a short working or a name variant the strict
       test above rejected. Below that, synthesise the direction's
       own pattern rather than leaving the diagram without the
       map jump every other route has. */
    if(bestScore >= 2) return best;
    return rmapGmapSynth(R, dr);
  }
  function rmapRenderView(){
    var body = document.getElementById("rmapViewBody");
    if(!body || !rmapRoute) return;
    rmapSelBusKey = null;
    var R = rmapRoute, cat = rmapCatalog;
    if(rmapDir >= R.dirs.length) rmapDir = 0;
    var dr = R.dirs[rmapDir];
    /* Merged （合体） view: ONLY the same route's up/down pair on
       one page — different routes are never merged onto it. The
       direction tabs collapse to ONE tab per up/down pair;
       directions with no opposite keep their own tab. */
    var merged = rmapMergedFor(R, dr);
    rmapMergedModel = merged;
    var railL = hachiColorForCls(R.cls) || RMAP_RAIL[R.opKey] || "#e60012";
    /* BOTH rails use the SAME colour (user request 2026-12-07):
       up and down are told apart by the direction chevrons on
       each rail, never by colour. */
    var railR = railL;
    /* Gradient rail lines (user request 2026-12-07): Kawasaki
       Rinko Bus lines are a red-to-blue gradient, and Tokyo BRT
       lines carry the same per-route rainbow gradients as their
       badges and ride monitor (the vertical form, so the colours
       flow along the line). The gradient feeds ONLY the line
       backgrounds (--rmap-rail-bg); stop dots, chevrons and the
       ✕ badges keep the solid --rmap-rail colour, which a
       gradient cannot paint. */
    var railGrad = null;
    if(R.opKey === "rinko") railGrad = "linear-gradient(180deg,#e60012,#0068b7)";
    else if(R.opKey === "brt"){
      var brtGrads = { rBRT1: "linear-gradient(180deg,#e60012,#f39800 28%,#009944 55%,#0068b7 80%,#920783)", rBRT2: "linear-gradient(180deg,#0068b7,#00a0e9 30%,#009944 58%,#f39800)", rBRT3: "linear-gradient(180deg,#920783,#e60012 30%,#f39800 58%,#fff100)", rBRT4: "linear-gradient(180deg,#009944,#00a0e9 32%,#0068b7 62%,#920783)" };
      railGrad = brtGrads[dr.cls || R.cls] || "linear-gradient(180deg,#e60012,#f39800 28%,#009944 55%,#0068b7 80%,#920783)";
    }
    var gradVar = railGrad ? ";--rmap-rail-img:" + railGrad : "";
    /* A loop direction starts and ends at the same stop: its page
       never uses the merged view. The line is drawn as ONE plain
       line down the left side — it does NOT run across the bottom
       and back up the right side (user request 2026-12-07: the
       squared return path looked wrong, e.g. on Asahi23). */
    var isLoop = false;
    var isCirc = !merged && dr.from === dr.to;
    var favOn = rmapFavIsOn(R);
    var h = '<div class="rmap-view-head"><span class="route-badge ' + esc(R.cls) + '">' + esc(routeDisp(R.label || R.route)) + '</span>' +
      (R.opName ? '<span class="rmap-view-op">' + esc(rmapOpDisp(R)) + '</span>' : '') +
      /* Route-diagram favourites (user request 2026-12-21):
         register this route from the diagram itself; the
         pinned chips live under the route-map search. */
      '<button type="button" class="rmap-fav-toggle' + (favOn ? ' on' : '') +
        '" data-rmapfav="1" aria-pressed="' + (favOn ? 'true' : 'false') +
        '" aria-label="' + esc(R.label || R.route || "") +
        (favOn ? 'をお気に入り系統から外す' : 'をお気に入り系統に登録') + '">' +
        (favOn ? '★ お気に入り系統登録済み' : '☆ お気に入り系統') + '</button></div>';
    if(rtOnlyCatalogKeys(R).length) h += '<div class="rmap-rtnote" id="rmapRtNote" style="display:none"></div>';
    var gMatch = rmapGmapMatch(R, dr);
    if(gMatch) h += '<button type="button" class="rmap-gmap-btn" data-rmapgmap="' + esc(gMatch[0]) + '">この系統を地図で見る（マップ型路線図）›</button>';
    h += '<div class="rmap-chiptoggle" role="group" aria-label="乗換と他路線のバスの表示">' +
      '<span class="rmap-chiptoggle-label">乗換</span>' +
      '<button type="button" class="rmap-chiptoggle-btn' + (rmapShowChips ? ' active' : '') + '" data-rmapchips="show" aria-pressed="' + (rmapShowChips ? 'true' : 'false') + '">表示する</button>' +
      '<button type="button" class="rmap-chiptoggle-btn' + (!rmapShowChips ? ' active' : '') + '" data-rmapchips="hide" aria-pressed="' + (!rmapShowChips ? 'true' : 'false') + '">表示しない</button>' +
      '<span class="rmap-chiptoggle-label" style="margin-left:.45em">他路線の<br>バス</span>' +
      '<button type="button" class="rmap-chiptoggle-btn' + (rmapShowOtherBuses ? ' active' : '') + '" data-rmapother="show" aria-pressed="' + (rmapShowOtherBuses ? 'true' : 'false') + '">表示する</button>' +
      '<button type="button" class="rmap-chiptoggle-btn' + (!rmapShowOtherBuses ? ' active' : '') + '" data-rmapother="hide" aria-pressed="' + (!rmapShowOtherBuses ? 'true' : 'false') + '">表示しない</button>' +
      '</div>';
    if(R.dirs.length > 1){
      var pairSeen = {}, pairTabs = [];
      if(R.route === "黒09"){
        /* One integrated map (see rmapMergedFor): no pattern tabs. */
        pairTabs.push({ idx: rmapDir, oi: -1, label: "目黒駅前 ⇄ 野沢龍雲寺・下馬営業所" });
      }
      if(R.route === "F1・F11"){
        /* One integrated F1・F11 map (see rmapMergedFor): the
           three patterns share the single page, no pattern tabs. */
        pairTabs.push({ idx: rmapDir, oi: -1, label: "鎌倉駅東口 ⇄ 藤沢駅南口（F1・F11）" });
      }
      if(R.route === "渋32"){
        /* One integrated map (see rmapMergedFor): the switch
           point is Nozawa-Ryuunji, the Mishuku short workings
           included — no pattern tabs. */
        pairTabs.push({ idx: rmapDir, oi: -1, label: "渋谷駅(西口) ⇄ 野沢龍雲寺" });
      }
      if(R.route === "生01"){
        /* One integrated map for the Miyamaedaira / ward-office
           segments (see rmapMergedFor); the Washigamine depot
           pattern keeps its own tab below. */
        var iMainIdx = 0, iGrp = [];
        R.dirs.forEach(function(d2, i){
          if(d2.from === "生田駅" && d2.to === "宮前区役所前") iMainIdx = i;
          if((d2.from === "生田駅" && (d2.to === "宮前区役所前" || d2.to === "宮前平駅")) ||
             (d2.to === "生田駅" && (d2.from === "宮前区役所前" || d2.from === "宮前平駅"))) iGrp.push(i);
        });
        pairTabs.push({ idx: iMainIdx, oi: -1, grp: iGrp, label: "生田駅 ⇄ 宮前平駅・宮前区役所前" });
      }
      /* Folded short workings （区間便 on the same route as a
         longer/normal pattern, see rmapFoldMap) get no tab of
         their own — on Tokyo BRT or any other route. They join
         the keeper tab's grp below so it lights up when the
         diagram was opened from a folded departure. A short
         working on a different route is not folded and keeps
         its tab. */
      var foldMap = rmapFoldMap(R);
      var foldIdx = [];
      R.dirs.forEach(function(d2, i){
        if(R.route === "黒09") return;
        if(foldMap[i] != null){ foldIdx.push(i); return; }
        if(R.route === "F1・F11") return;
        if(R.route === "渋32") return;
        if(R.route === "生01" && ((d2.from === "生田駅" && (d2.to === "宮前区役所前" || d2.to === "宮前平駅")) ||
           (d2.to === "生田駅" && (d2.from === "宮前区役所前" || d2.from === "宮前平駅")))) return;
        if(pairSeen[i]) return;
        var oi2 = rmapOppositeIdx(R, i);
        pairSeen[i] = true;
        if(oi2 >= 0) pairSeen[oi2] = true;
        /* A pair tab always points at (and is labelled from) the
           direction the orientation rule puts on top — station
           end first, nearer-Tokyo-Station station first between
           two stations — so tapping it can never flip the diagram
           the other way up (user request 2026-12-15; see
           rmapPreferredDir). */
        var tabIdx = oi2 >= 0 ? rmapPreferredDir(R, i) : i;
        var tabOi = tabIdx === i ? oi2 : i;
        var tabDir = R.dirs[tabIdx];
        pairTabs.push({ idx: tabIdx, oi: tabOi,
          /* The Senshumura rapid shares its return direction with
             the all-stops tab; only the all-stops tab lights up
             for that return direction, never both at once. */
          noOiActive: !!(tabDir.course && tabDir.course.indexOf("快速") >= 0),
          label: tabOi >= 0
          ? (tabDir.course ? tabDir.course + " " : "") + tabDir.from + " ⇄ " + tabDir.to
          : d2.label });
      });
      foldIdx.forEach(function(i){
        var keeperIdx = foldMap[i];
        pairTabs.forEach(function(t){
          if(t.idx === keeperIdx || t.oi === keeperIdx ||
             (t.grp && t.grp.indexOf(keeperIdx) >= 0)){
            t.grp = (t.grp || [t.idx, t.oi]).concat([i]);
          }
        });
      });
      /* Identical-label tabs collapse to the first one, for
         every route (user request 2026-12-20: 「新百合ヶ丘駅 ⇄
         鷲ヶ峰営業所前」が2つ重複して出てる。一番上だけでいい。
         同じ表示の重複タブは1つにまとめて — all routes, not
         just Shin12). Slice patterns can yield two direction
         pairs with the same endpoints and therefore the same
         label; the duplicate's direction indices fold into the
         kept tab's grp so it still lights up as active when the
         diagram on screen came from the duplicate pair. */
      var dedupTabs = [], dedupByLabel = {};
      pairTabs.forEach(function(t){
        var prev = dedupByLabel[t.label];
        if(!prev){ dedupByLabel[t.label] = t; dedupTabs.push(t); return; }
        prev.grp = (prev.grp || [prev.idx, prev.oi]).concat([t.idx, t.oi], t.grp || []);
      });
      pairTabs = dedupTabs;
      if(pairTabs.length > 1){
        h += '<div class="rmap-dirtabs" role="tablist" aria-label="方向の切り替え">' + pairTabs.map(function(t){
          var active = t.idx === rmapDir || (t.oi === rmapDir && !t.noOiActive) || (t.grp && t.grp.indexOf(rmapDir) >= 0);
          return '<button type="button" class="rmap-dirtab' + (active ? ' active' : '') + '" data-rmapdir="' + t.idx + '" role="tab" aria-selected="' + (active ? 'true' : 'false') + '">' + esc(t.label) + '</button>';
        }).join("") + '</div>';
      }
    }
    if(R.route === "晴海ライナー"){
      h += '<div class="rmap-liner-note"><div class="rmap-liner-note-title">循環ルート・終点は便ごとに3種類</div></div>';
    }
    if(R.route === "晴海ライナー" || R.route === "綾瀬ライナー"){
      h += '<div class="rmap-liner-fare">完全キャッシュレス（現金不可）・運賃大人230円</div>';
    }
    if(merged){
      var opp = merged.opp;
      var mFrom = merged.mainDr ? merged.mainDr.from : dr.from;
      var mTo = merged.mainDr ? merged.mainDr.to : dr.to;
      var oFrom = merged.oppDr ? merged.oppDr.from : opp.from;
      var oTo = merged.oppDr ? merged.oppDr.to : opp.to;
      h += '<div class="rmap-dirinfo">' + (dr.course ? esc(dr.course) + ' ・ ' : '') + esc(mFrom) + ' ⇄ ' + esc(mTo) + (merged.note ? ' ・ ' + esc(merged.note) : '') + '</div>';
      /* The ○/✕ legend row below is shown only when some stop is
         actually served by one side only (a ✕ badge appears in
         the diagram); when both directions stop at every stop
         there is nothing for it to explain (user request
         2026-12-15). */
      var mergedHasNostop = merged.stopServes.some(function(serves){
        var hasL = false, hasR = false;
        serves.forEach(function(mi){ if(merged.members[mi].side === "l") hasL = true; else hasR = true; });
        return !(hasL && hasR);
      });
      h += '<div class="rmap-merged-head"><div class="rmap-merged-title">' + (merged.kan7 ? '連結路線図' : '路線図') + '</div>' +
        '<div class="rmap-merged-routes">' + merged.routeList.map(function(mR){
          return '<span class="route-badge ' + esc(mR.cls) + '">' + esc(routeDisp(mR.route)) + '</span>';
        }).join("") + '</div>' +
        '<div class="rmap-merged-legend">' +
        '<span class="lg-row"><span class="lg-line" style="--lgc:' + railL + ';border-top-color:' + railL + '"></span><span>左：' + esc(oFrom) + ' → ' + esc(oTo) + '</span></span>' +
        '<span class="lg-row"><span class="lg-line" style="--lgc:' + railR + ';border-top-color:' + railR + '"></span><span>右：' + esc(mFrom) + ' → ' + esc(mTo) + '</span></span>' +
        (merged.kan7 ? '<span class="lg-row"><span class="lg-line" style="--lgc:' + RMAP_RAIL.toei + ';border-top-color:' + RMAP_RAIL.toei + '"></span><span>足立区役所〜新代田駅前は都営バス（王49・王78・宿91）</span></span>' +
        '<span class="lg-row"><span class="lg-line" style="--lgc:' + RMAP_RAIL.tokyu + ';border-top-color:' + RMAP_RAIL.tokyu + '"></span><span>新代田駅前〜大森操車場は東急バス（森91）</span></span>' : '') +
        (mergedHasNostop ? '<span class="lg-row"><span class="lg-pair"><span class="lg-dot" style="--lgc:' + railL + ';border-color:' + railL + '"></span><span>＝ その側が停まる</span></span><span class="lg-pair"><span class="lg-nostop" style="--lgc:' + railL + '">' + RMAP_NOSTOP_SVG + '</span><span>＝ その側は止まらない</span></span></span>' : '') +
        '</div></div>';
      h += '<div class="rmap-diagram is-merged" style="--rmap-rail:' + railL + ';--rmap-rail-l:' + railL + ';--rmap-rail-r:' + railR + gradVar + '">';
    } else if(isCirc){
      h += '<div class="rmap-dirinfo">' + (dr.course ? esc(dr.course) + ' ・ ' : '') + esc(dr.from) + ' 発着・循環</div>';
      h += '<div class="rmap-diagram" style="--rmap-rail:' + railL + gradVar + '">';
    } else {
      h += '<div class="rmap-dirinfo">' + (dr.course ? esc(dr.course) + ' ・ ' : '') + esc(dr.from) + ' → ' + esc(dr.to) + '</div>';
      h += '<div class="rmap-diagram" style="--rmap-rail:' + railL + gradVar + '">';
    }
    var dispNames = merged ? merged.names : dr.seq.names;
    var mergedKeys = {};
    if(merged) merged.members.forEach(function(m){ mergedKeys[m.R.key] = true; });
    dispNames.forEach(function(nm, i){
      var first = i === 0, last = i === dispNames.length - 1;
      var yomi = STOP_YOMI[nm] || STOP_YOMI[aiNameCore(nm)] || "";
      var jt = stopJumpFor(nm, { route: R.route, opName: R.opName });
      var nameHtml = jt
        ? '<button type="button" class="rmap-sname" data-rmapjump="' + (jt.id ? 'id:' + esc(jt.id) : 'name:' + esc(jt.name)) + '" title="' + esc(nm) + 'の時刻表を開く">' + esc(jt.disp || nm) + '<span class="s-jump-mark" aria-hidden="true">›</span></button>'
        : '<span class="rmap-sname">' + esc(nm) + '</span>';
      nameHtml += stopNoteHtml(nm, R.opKey || R.opName);
      var chips = "";
      /* Transfer chips: the OTHER routes calling at this stop, PLUS
         the routes calling at a stop paired with it in TF_WALK_PAIRS
         (walking transfer — e.g. 田園調布学園大学キャンパス ⇄
         田園調布学園大学, the same place under two names; user
         request 2026-12-07). Each chip remembers the stop name it
         opens at: this stop for same-stop routes, the paired stop's
         name for walk-transfer routes, so the tapped route's diagram
         highlights the stop it actually calls at. */
      var chipList = [], chipSeen = {};
      function addChipsFor(stopNm){
        /* Look the stop up under the ward of THIS page's route when
           the name is one of the ambiguous same-name stops, matching
           the ward-keyed catalog index — the other ward's routes
           (a different physical stop) never appear as chips. */
        var sk = tfPlaceKeyFor(R.opName, R.route, stopNm);
        if(!cat || !cat.stopRoutes[sk]) return;
        Object.keys(cat.stopRoutes[sk]).forEach(function(k){
          if(k === R.key || mergedKeys[k] || chipSeen[k]) return;
          chipSeen[k] = true;
          chipList.push({ key: k, stop: stopNm, walk: stopNm !== nm });
        });
      }
      if(cat && rmapShowChips){
        addChipsFor(nm);
        tfWalkPairsFor(nm).forEach(function(wp){
          /* Same endpoint-place guard as the transfer guide: the
             船33 diagram's 坂口(神奈川県鎌倉市) must not offer the
             Kawaguchi 末広一丁目 routes as a walking transfer, and
             末広一丁目 must not offer the Kamakura / Hiratsuka 坂口
             routes (user report 2026-12-24). Cluster index keys
             （坂口|@0) carry their place in the suffix, so their
             centroid is distance-checked against the endpoint. */
          if(!tfWalkEndpointOk(wp.from, nm)) return;
          Object.keys(cat.stopRoutes).forEach(function(otherNm){
            if(tfKeyOf(otherNm).split("|")[0] !== wp.core) return;
            if(!tfWalkEndpointOk(wp.to, otherNm)) return;
            var cm = /\|@(\d+)$/.exec(otherNm);
            if(cm && TF_PLACE_CLUSTERS[wp.core] && TF_PLACE_CLUSTERS[wp.core][+cm[1]]){
              var ec = tfWalkEndCoord(wp.to);
              if(ec && tfCoordDistM(ec, TF_PLACE_CLUSTERS[wp.core][+cm[1]]) > 1500) return;
            }
            addChipsFor(otherNm);
          });
        });
        tfWalkPairsFullFor(nm).forEach(function(wp){ addChipsFor(wp.name); });
      }
      chipList.sort(function(a, b){
        var ra = cat.byKey[a.key], rb = cat.byKey[b.key];
        var sa = ra ? ra.route : a.key, sb = rb ? rb.route : b.key;
        return sa < sb ? -1 : sa > sb ? 1 : 0;
      });
      if(chipList.length){
        /* ALL transfer routes are shown from the start — never
           truncated behind a "ほかN系統" label (user request
           2026-12-07). The chips wrap onto as many rows as they
           need (.rmap-chips is flex-wrap). */
        chips = '<span class="rmap-chips"><span class="rmap-chips-label">乗換</span>' + chipList.map(function(c){
          var oR = cat.byKey[c.key];
          if(!oR) return "";
          return '<button type="button" class="rmap-chip" data-rmapchip="' + esc(encodeURIComponent(oR.key)) + '" data-rmapchipstop="' + esc(c.stop) + '" title="' + esc(routeDisp(oR.route)) + (oR.opName ? '（' + esc(rmapOpDisp(oR)) + '）' : '') + 'の路線図を開く' + (c.walk ? '（' + esc(c.stop) + 'で乗り換え）' : '') + '"><span class="route-badge ' + esc(oR.cls) + '">' + esc(routeDisp(oR.route)) + '</span></button>';
        }).join("") + '</span>';
      }
      if(merged){
        /* Merged row: stop name in the middle, a rail on each side.
           Ring dot = that side's direction stops here; bold ✕
           badge = that side's direction does NOT stop here (its
           line runs through the stop, or does not reach it at
           all — the greyed is-noline badge), so the stopping
           side and the non-stopping side read at a glance (user
           request 2026-12-07; the old tiny hollow pass dot was
           too easy to mistake for a stop dot).
           Both sides are the SAME route (up / down) — no per-stop
           route badges are shown. */
        var serves = merged.stopServes[i];
        var hasL = false, hasR = false;
        serves.forEach(function(mi){ if(merged.members[mi].side === "l") hasL = true; else hasR = true; });
        var upL = i > 0 && merged.segL[i - 1], downL = i + 1 < merged.names.length && merged.segL[i];
        var upR = i > 0 && merged.segR[i - 1], downR = i + 1 < merged.names.length && merged.segR[i];
        /* Per-segment operator colours （環七 only, merged.segRail):
           the stop dot takes the colour of the segment above it
           (or below it at the top stop), and each half-line takes
           its own segment's colour, so the line switches colour
           exactly at the operator boundary stop. */
        var segStyleL = "", segStyleR = "";
        if(merged.segRail){
          var upC = i > 0 ? merged.segRail[i - 1] : null;
          var dnC = i < merged.segRail.length ? merged.segRail[i] : null;
          var dotC = upC || dnC;
          if(dotC){
            var segVars = "--seg-up:" + (upC || dotC) + ";--seg-dn:" + (dnC || dotC);
            segStyleL = ' style="--rmap-rail-l:' + dotC + ";" + segVars + '"';
            segStyleR = ' style="--rmap-rail-r:' + dotC + ";" + segVars + '"';
          }
        }
        function railHtml(side, has, up, down, styleStr){
          var isFirstStop = has && !up, isLastStop = has && !down;
          var inner = has
            ? '<span class="rmap-dot" aria-hidden="true"></span>'
            : '<span class="rmap-nostop' + ((up || down) ? '' : ' is-noline') + '" aria-hidden="true">' + RMAP_NOSTOP_SVG + '</span>';
          /* Direction chevron at the cell edge, midway to the next
             stop: the LEFT rail travels up the page, the RIGHT
             rail travels down it (the rails share one colour, so
             the arrows carry the direction). */
          var arrow = '';
          if(side === "l" && up) arrow = '<span class="rmap-dirarrow is-up"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 6.8 L5 3.2 L8 6.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
          else if(side === "r" && down) arrow = '<span class="rmap-dirarrow is-down"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.2 L5 6.8 L8 3.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
          return '<span class="rmap-rail rail-' + side + (up ? ' has-up' : '') + (down ? ' has-down' : '') + (isFirstStop ? ' is-first' : '') + (isLastStop ? ' is-last' : '') + '"' + (styleStr || '') + ' aria-hidden="true">' + inner + arrow + '</span>';
        }
        h += '<div class="rmap-stop is-merged' + (first ? ' is-first' : '') + (last ? ' is-last' : '') + (rmapHlName === nm ? ' is-hl' : '') + '" data-rmapstopname="' + esc(nm) + '">' +
          railHtml("l", hasL, upL, downL, segStyleL) +
          '<span class="rmap-smain">' + (yomi ? '<span class="rmap-yomi">' + plainYomiHtml(nm, yomi) + '</span>' : '') + nameHtml + chips + '</span>' +
          railHtml("r", hasR, upR, downR, segStyleR) +
          '</div>';
        return;
      }
      h += '<div class="rmap-stop' + (first ? ' is-first' : '') + (last ? ' is-last' : '') + (rmapHlName === nm ? ' is-hl' : '') + '" data-rmapstopname="' + esc(nm) + '">' +
        '<span class="rmap-dot" aria-hidden="true"></span>' +
        '<span class="rmap-smain">' + (yomi ? '<span class="rmap-yomi">' + plainYomiHtml(nm, yomi) + '</span>' : '') + nameHtml + chips + '</span>' +
        (first && !last ? '<span class="rmap-tag start">始発</span>' : (last && !first ? (isLoop ? '<span class="rmap-tag start">始発へ戻る</span>' : '<span class="rmap-tag term">終点</span>') : '')) +
        /* Loop return line: a rail cell on the right of EVERY row,
           so the return line runs up the whole right side of the
           diagram back to the origin (see the is-loop CSS). The
           first row carries the up chevron. */
        (isLoop ? '<span class="rmap-looprail" aria-hidden="true">' + (first ? '<span class="rmap-looparrow"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 6.8 L5 3.2 L8 6.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' : '') + '</span>' : '') +
        '</div>';
    });
    if(isLoop){
      /* Loop turn at the very bottom (user request 2026-12-07,
         revised the same day): NO curve. The rail runs down past
         the last stop (its ::before reaches into this footer),
         turns right along this footer's horizontal segment
         (.rmap-loopbottom, with a right chevron), and the return
         line runs up the right side of the diagram (the per-row
         .rmap-looprail cells) back to the origin stop — a squared
         下→右→上 path of straight segments. */
      h += '<div class="rmap-loopfoot"><span class="rmap-loopbottom" aria-hidden="true"><span class="rmap-loopchev"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M3.2 2 L6.8 5 L3.2 8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></span>' +
        '<span class="rmap-loopfoot-label">終点ではありません（<strong>' + esc(dr.from) + '</strong>へ戻る循環）</span></div>';
    }
    h += '</div>';
    body.innerHTML = h;
    if(rtOnlyCatalogKeys(R).length){ rtOnlyKickFor(R, dr); rmapRenderRtNote(); }
    if(window.requestAnimationFrame) requestAnimationFrame(function(){ rmapPlaceBuses(); });
    else rmapPlaceBuses();
  }

  /* ===== Vehicle search （車両検索） (user request 2026-12-15:
     「車両番号などで検索すると、その車両が今どこを走っているか
     （系統・行き先・位置・遅れなど）が分かる機能」) =====
     Searches the realtime vehicle feeds the app already reads —
     Toei (ODPT GTFS-RT, last-passed-stop positions) and the relay
     operators Yokohama City / Kawasaki City / Seibu / Keio (GPS)
     — by fleet number (VehicleDescriptor id and label; Keio's
     label is the displayed number, e.g. id 0002 = car 21302,
     verified live 2026-12-15). Route / destination / position are
     identified from the feed's own route identity plus the app
     catalogue patterns (projection onto the stop polyline, the
     same relayProject the assignment uses); a vehicle on a route
     the app does not carry still shows its nearest known stop.
     Tokyu Bus and Sotetsu Bus are NOT in this search (user
     instruction 2026-12-22: 「東急バスと相鉄バスは車番検索
     から消して」「時刻表だけに表示しよう」): their hub
     scans only ever saw a fraction of the fleet, so their
     vehicle numbers are shown on the timetable / route
     diagram rows only (the NAVITIME vehicle-number blocks
     below), never searched here.
     Operators whose vehicle positions are not published at all
     are named as unsupported in the bar itself. */
  var vehSearchSeq = 0;
  var vehAutoTimer = null;
  function vehNorm(s){
    return String(s == null ? "" : s)
      .replace(/[Ａ-Ｚａ-ｚ０-９]/g, function(ch){ return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); })
      .toUpperCase().replace(/[\s\-ー・]/g, "");
  }
  function vehNormNum(s){
    var n = vehNorm(s);
    return /^\d+$/.test(n) ? String(parseInt(n, 10)) : n;
  }
  function vehMatchScore(q, v){
    var ids = [v.veh, v.vehLabel].filter(function(x){ return x; });
    var best = -1;
    ids.forEach(function(id){
      var n = vehNorm(id);
      if(!n) return;
      if(n === q) best = 0;
      else if(vehNormNum(id) === vehNormNum(q)) { if(best < 0 || best > 1) best = 1; }
      else if(q.length >= 2 && n.indexOf(q) === 0) { if(best < 0 || best > 2) best = 2; }
      else if(q.length >= 2 && n.indexOf(q) >= 0) { if(best < 0) best = 3; }
    });
    return best;
  }
  function vehDistM(lat1, lon1, lat2, lon2){
    var kx = 111320 * Math.cos(lat1 * Math.PI / 180), ky = 110540;
    return Math.hypot((lon2 - lon1) * kx, (lat2 - lat1) * ky);
  }
  function vehNearestStop(opKey, lat, lon){
    var dict = RELAY_STOP_COORDS[opKey] || {};
    var best = null;
    Object.keys(dict).forEach(function(nm){
      var c = dict[nm];
      if(!c) return;
      var d = vehDistM(lat, lon, c[0], c[1]);
      if(!best || d < best.d) best = { name: nm, d: d };
    });
    return best && best.d < 900 ? best : null;
  }
  function vehRouteMatch(routeName, cand){
    if(!routeName || !cand) return false;
    var a = vehNorm(routeName), b = vehNorm(cand);
    if(a === b) return true;
    /* Branch / night variants file under the base route in the
       catalogue （荻12-1 -> 荻12, 川24南町 -> 川24): the same
       normalisation the assignment guard uses. */
    try {
      return vehNorm(relayRouteNorm(routeName)) ===
        vehNorm(relayRouteNorm(cand));
    } catch(e){ return false; }
  }
  /* Project onto a stop polyline, scoring segments by distance
     plus — when the feed gives the next stop's sequence number —
     how far the segment sits from that sequence. On a loop route
     the same street is traversed twice; distance alone picks the
     wrong lap, the sequence number tells the laps apart. */
  function vehProject(lat, lon, coords, seqHint){
    var kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
    var px = lon * kx, py = lat * ky, best = null;
    for(var i = 0; i + 1 < coords.length; i++){
      var a = coords[i], b = coords[i + 1];
      if(!a || !b) continue;
      var ax = a[1] * kx, ay = a[0] * ky, bx = b[1] * kx, by = b[0] * ky;
      var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
      var t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
      t = t < 0 ? 0 : (t > 1 ? 1 : t);
      var ddx = px - (ax + t * dx), ddy = py - (ay + t * dy);
      var dist = Math.sqrt(ddx * ddx + ddy * ddy);
      var pos = i + t;
      var score = dist;
      if(seqHint != null && seqHint >= 1){
        /* current_stop_sequence is the next (or current) stop:
           the bus sits between seq-2 and seq-1 in 0-based index. */
        var seqDiff = Math.abs(pos + 1.5 - seqHint);
        if(seqDiff > 2) score += Math.min(600, (seqDiff - 2) * 60);
      }
      if(!best || score < best.score)
        best = { dist: dist, pos: pos, score: score,
                 segLen: Math.sqrt(l2),
                 segBearing: (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360 };
    }
    return best;
  }
  /* Position wording from a projection, by metres to the segment's
     stops rather than by stop-index fraction (a long segment's
     first fifth is still hundreds of metres from the stop). */
  function vehPosText(names, pr, status){
    var pos = Math.max(0, Math.min(names.length - 1, pr.pos));
    var i0 = Math.floor(pos), frac = pos - i0;
    if(i0 >= names.length - 1)
      return { text: names[names.length - 1] +
                 (status === 1 ? "に停車中" : "付近"),
               hl: names[names.length - 1] };
    var dA = pr.segLen ? frac * pr.segLen : null;
    var dB = pr.segLen ? (1 - frac) * pr.segLen : null;
    if((dA != null && dA < 130) || (dA == null && frac < 0.18))
      return { text: names[i0] + (status === 1 ? "に停車中" : "付近"),
               hl: names[i0] };
    if((dB != null && dB < 130) || (dB == null && frac > 0.82))
      return { text: names[i0 + 1] +
                 (status === 1 ? "に停車中" : "付近"),
               hl: names[i0 + 1] };
    return { text: names[i0] + "〜" + names[i0 + 1] +
               "間（次は" + names[i0 + 1] + "）",
             hl: frac < 0.5 ? names[i0] : names[i0 + 1] };
  }
  function vehDelayOf(v, seq, pos, originMin){
    if(v.tuDelaySec != null && v.tuTs &&
       Date.now() / 1000 - v.tuTs < 600){
      var dm = Math.floor(v.tuDelaySec / 60);
      return { delayMin: dm,
               delayText: v.tuDelaySec >= 60
                 ? "+" + dm + "分遅れ" : "遅れなし" };
    }
    var start = v.startMin != null ? v.startMin : originMin;
    if(start != null && seq && seq.offs){
      var off = relayOffAtPos(seq, pos);
      if(off != null){
        var now = new Date();
        var nowMin = now.getHours() * 60 + now.getMinutes() +
          now.getSeconds() / 60;
        var implied = relayMinDiff(nowMin, start + off);
        if(implied > -6 && implied < 61){
          var dm2 = Math.max(0, Math.floor(implied));
          return { delayMin: dm2,
                   delayText: implied >= 1
                     ? "約+" + dm2 + "分遅れ" : "遅れなし" };
        }
      }
    }
    return { delayMin: null, delayText: "遅れ情報なし" };
  }
  /* Exact trip identification: the feed's trip_id against the
     trip_ids grafted onto the catalogue entries from the static
     GTFS. This is the operator's own identification of the exact
     working — route, destination, origin time and stop sequence
     all follow from it, no guessing from GPS. Keio in particular
     sends no route_id, so without this its buses were matched to
     whichever route's polyline happened to lie nearest on a
     shared corridor (user report 2026-12-21: 車番検索で出てくる
     バスの現在地がなんかおかしい). */
  var vehTripIdx = null, vehTripIdxLen = -1;
  function vehTripExact(opKey, opName, v){
    if(!v || !v.trip || v.lat == null) return null;
    try {
      if(!vehTripIdx || vehTripIdxLen !== ROUTES.length){
        vehTripIdx = {};
        vehTripIdxLen = ROUTES.length;
        ROUTES.forEach(function(r){
          ["weekday", "sat", "hol"].forEach(function(dia){
            var ids = r[dia + "TripIds"];
            if(!ids || !ids.length) return;
            var times = r[dia] || [], dests = r[dia + "Dest"] || [];
            ids.forEach(function(id, i){
              if(!id || !times[i]) return;
              var list = vehTripIdx[id] || (vehTripIdx[id] = []);
              if(list.length < 8)
                list.push({ r: r, dia: dia, time: times[i],
                            dest: dests[i] || r.dest });
            });
          });
        });
      }
    } catch(e){ return null; }
    /* A joint working's entry may carry the other operator (or
       none) while its via line names this one; the trip_id itself
       is still this operator's exact identification. */
    var list = (vehTripIdx[v.trip] || []).filter(function(x){
      return !x.r.op || x.r.op === opKey ||
        (opName && x.r.via && x.r.via.indexOf(opName) >= 0);
    });
    if(!list.length) return null;
    var today = null;
    try { today = dayType(new Date()); } catch(e){}
    var todays = list.filter(function(x){ return x.dia === today; });
    if(todays.length) list = todays;
    var best = null;
    list.slice(0, 6).forEach(function(x){
      var dep = { route: x.r.route, dest: x.dest, via: x.r.via,
        viaKey: x.r.viaKey || null, cls: x.r.cls, time: x.time,
        mins: toMins(x.time), dia: x.dia,
        platform: x.r.platform, dir: x.r.dir || null,
        op: x.r.op || opKey, stop: x.r.stop, tripId: v.trip,
        aiOnly: !!x.r.aiOnly, gtfs: !!x.r._gtfs };
      var seq = null;
      try { seq = seqForDep(dep); } catch(e){}
      if(!seq || !seq.names || seq.names.length < 2) return;
      var cc = relayCoordsForSeq(opKey, seq);
      if(!cc) return;
      var pr = vehProject(v.lat, v.lon, cc.coords, v.seq);
      if(!pr || pr.dist > 350) return;
      var bi = -1;
      try { bi = boardingIndex(dep, seq); } catch(e){}
      var originMin = (bi >= 0 && seq.offs && seq.offs[bi] != null)
        ? dep.mins - seq.offs[bi] : null;
      if(!best || pr.score < best.pr.score)
        best = { route: x.r.route, dest: x.dest, seq: seq, pr: pr,
                 coords: cc.coords, originMin: originMin };
    });
    return best;
  }
  /* Catalogue direction for the route-map button, matched to an
     identified sequence by its endpoints (and exact stop list
     when the catalogue carries it). */
  function vehCatalogForSeq(opKey, routeName, seq, v){
    var cat;
    try { cat = rmapBuildCatalog(); } catch(e){ return null; }
    if(!cat || !seq) return null;
    var sig = seq.names.join("\u0002");
    var first = rtBaseName(seq.names[0]);
    var last = rtBaseName(seq.names[seq.names.length - 1]);
    var best = null;
    cat.routes.forEach(function(R){
      if(relayOpKeyForCatalog(R) !== opKey) return;
      if(routeName && !vehRouteMatch(routeName, R.route) &&
         !(R.altRoutes || []).some(function(a){
             return vehRouteMatch(routeName, a); })) return;
      R.dirs.forEach(function(dr, di){
        var names = dr.seq.names;
        var score = 0;
        if(names.join("\u0002") === sig) score += 10;
        if(rtBaseName(names[0]) === first) score += 3;
        if(rtBaseName(names[names.length - 1]) === last) score += 3;
        if(score < 6) return;
        if(!best || score > best.score)
          best = { R: R, dr: dr, di: di, score: score };
      });
    });
    if(best && v && v.lat != null){
      var cc = relayCoordsForSeq(opKey, best.dr.seq);
      best.pr = cc ? vehProject(v.lat, v.lon, cc.coords, v.seq) : null;
      best.dist = best.pr ? best.pr.dist : 1e9;
    }
    return best;
  }
  /* Best catalogue direction for a vehicle whose trip could not be
     identified exactly. Distance to the stop polyline alone
     CANNOT tell the two directions apart: both directions share
     the same stop coordinates, so their polylines are the same
     segments reversed and every projection distance ties — the
     old code therefore always showed the first direction in the
     catalogue, whatever way the bus was actually running (wrong
     destination, wrong segment order, wrong delay). Score by
     heading alignment, next-stop sequence, and the delay implied
     by the scheduled origin departure as well. */
  function vehCatalogDir(opKey, routeName, v){
    var cat;
    try { cat = rmapBuildCatalog(); } catch(e){ return null; }
    if(!cat || !v || v.lat == null) return null;
    var now = new Date();
    var nowMin = now.getHours() * 60 + now.getMinutes() +
      now.getSeconds() / 60;
    var tuMin = (v.tuDelaySec != null && v.tuTs &&
                 Date.now() / 1000 - v.tuTs < 600)
      ? v.tuDelaySec / 60 : null;
    function scan(routeFilter){
      var best = null;
      cat.routes.forEach(function(R){
        if(relayOpKeyForCatalog(R) !== opKey) return;
        if(routeFilter && routeName &&
           !vehRouteMatch(routeName, R.route) &&
           !(R.altRoutes || []).some(function(a){
               return vehRouteMatch(routeName, a); })) return;
        R.dirs.forEach(function(dr, di){
          var cc = relayCoordsForSeq(opKey, dr.seq);
          if(!cc) return;
          var pr = vehProject(v.lat, v.lon, cc.coords, v.seq);
          if(!pr || pr.dist > 300) return;
          var score = pr.score;
          /* Heading vs segment direction. */
          if(v.bearing != null && pr.segLen > 60){
            var dAng = Math.abs(((v.bearing - pr.segBearing) % 360 + 540) % 360 - 180);
            score += (1 - Math.cos(dAng * Math.PI / 180)) * 150;
          }
          /* Implied delay from the scheduled origin departure:
             the opposite direction's offsets put the bus wildly
             early or late unless it is near the route's middle. */
          if(v.startMin != null && dr.seq.offs){
            var off = relayOffAtPos(dr.seq, pr.pos);
            if(off != null){
              var implied = relayMinDiff(nowMin, v.startMin + off);
              if(implied < -10 || implied > 75) score += 300;
              else if(tuMin != null)
                score += Math.min(240, Math.abs(implied - tuMin) * 8);
              else score += implied < 0
                ? Math.min(200, -implied * 10)
                : Math.min(120, implied * 2);
            }
          }
          /* Sparse stop coordinates make the projection (and the
             segment names it yields) unreliable. */
          var found = 0;
          cc.coords.forEach(function(c){ if(c) found++; });
          score += (1 - found / cc.coords.length) * 200;
          if(!best || score < best.score)
            best = { R: R, dr: dr, di: di, pr: pr,
                     dist: pr.dist, score: score };
        });
      });
      return best;
    }
    var best = scan(true);
    /* Feed route name the catalogue spells differently beyond
       normalisation: fall back to every route of the operator,
       still scored by heading / sequence / origin time. */
    if(!best && routeName) best = scan(false);
    return best;
  }
  /* Toei catalogue direction: the one whose endpoints match the
     GTFS pattern the vehicle is actually running. The old code
     took the catalogue's first (longest) direction regardless, so
     half the buses opened the route map in the wrong direction
     and read their delay off the wrong direction's offsets. */
  function vehToeiCatalogDir(routeName, pat, stopName){
    var cat;
    try { cat = rmapBuildCatalog(); } catch(e){ return null; }
    if(!cat || !pat || !pat.length) return null;
    var first = rtBaseName(pat[0][0]);
    var last = rtBaseName(pat[pat.length - 1][0]);
    var best = null;
    cat.routes.forEach(function(R){
      if(!(R.opName && R.opName.indexOf("都営") >= 0)) return;
      if(routeName && vehNorm(R.route) !== vehNorm(routeName) &&
         !(R.altRoutes || []).some(function(a){
             return vehNorm(a) === vehNorm(routeName); })) return;
      R.dirs.forEach(function(dr, di){
        var names = dr.seq.names;
        var score = 0;
        if(rtBaseName(names[0]) === first) score += 3;
        if(rtBaseName(names[names.length - 1]) === last) score += 3;
        if(stopName && rtNameIdx(names, stopName) >= 0) score += 1;
        if(score >= 4 && (!best || score > best.score))
          best = { R: R, dr: dr, di: di, pr: null, dist: 0, score: score };
      });
    });
    return best;
  }
  function vehIdentify(opKey, opName, v){
    var out = { opKey: opKey, opName: opName, v: v, routeName: null,
      dest: null, from: null, posText: null, delayText: null,
      delayMin: null, cat: null, hlStop: null, idle: !!v.idle || !v.trip };
    if(opKey === "toei"){
      var idx = toeiRtBuildIdx();
      var entry = idx.byId[v.routeId] ||
        idx.byId[String(parseInt(v.routeId, 10))];
      if(entry) out.routeName = entry.name;
      var pat = toeiRtPattern(v.routeId, v.dir);
      var stopName = toeiRtStopName(v);
      if(pat && pat.length){
        out.from = pat[0][0];
        out.dest = pat[pat.length - 1][0];
        if(stopName){
          out.hlStop = stopName;
          /* Loop patterns pass the same stop twice: take the call
             nearest the feed's own stop sequence. */
          var si = -1, siDiff = Infinity;
          pat.forEach(function(s2, i){
            if(s2[0] !== stopName) return;
            var diff = v.seq >= 1 ? Math.abs(i - (v.seq - 1)) : i;
            if(diff < siDiff){ siDiff = diff; si = i; }
          });
          out.posText = stopName + (si === 0 ? "を発車" : "を通過") +
            (si >= 0 && si + 1 < pat.length ? "（次は" + pat[si + 1][0] + "）" : "");
        }
      }
      out.cat = vehToeiCatalogDir(out.routeName, pat, stopName);
      if(out.cat && out.cat.dr && stopName){
        var ix = rtNameIdx(out.cat.dr.seq.names, stopName);
        if(ix >= 0){
          out.hlStop = stopName;
          if(v.origin != null && out.cat.dr.seq.offs &&
             out.cat.dr.seq.offs[ix] != null && v.ts){
            var dm = toeiRtDelayMin(v, out.cat.dr.seq.offs, ix);
            out.delayMin = dm;
            out.delayText = dm > 0 ? "+" + dm + "分遅れ" : "遅れなし";
          }
        }
      }
      if(!out.delayText) out.delayText = "遅れ情報なし";
      return out;
    }
    /* Relay operators (GPS). */
    if(v.routeId && RELAY_ROUTE_IDS[opKey]){
      String(v.routeId).split("/").forEach(function(id){
        if(!out.routeName && RELAY_ROUTE_IDS[opKey][id])
          out.routeName = RELAY_ROUTE_IDS[opKey][id];
      });
    }
    if(!out.routeName && opKey === "yokocity" && v.routeHint != null)
      out.routeName = String(v.routeHint);
    if(out.idle){
      var nearIdle = (v.lat != null) ? vehNearestStop(opKey, v.lat, v.lon) : null;
      out.posText = nearIdle
        ? nearIdle.name + "付近（約" + Math.round(nearIdle.d) + "m）"
        : "位置不明";
      out.delayText = "運行中の便に割り当てなし（待機中など）";
      return out;
    }
    /* Exact trip first; scored catalogue match only as fallback. */
    var exact = vehTripExact(opKey, opName, v);
    if(exact){
      out.routeName = exact.route;
      out.from = exact.seq.names[0];
      out.dest = exact.dest || exact.seq.names[exact.seq.names.length - 1];
      var pt = vehPosText(exact.seq.names, exact.pr, v.status);
      out.posText = pt.text;
      out.hlStop = pt.hl;
      out.cat = vehCatalogForSeq(opKey, exact.route, exact.seq, v);
      var dl = vehDelayOf(v, exact.seq, exact.pr.pos, exact.originMin);
      out.delayMin = dl.delayMin;
      out.delayText = dl.delayText;
      return out;
    }
    var cat = vehCatalogDir(opKey, out.routeName, v);
    if(cat && cat.pr && cat.dist < 300){
      out.cat = cat;
      if(!out.routeName) out.routeName = cat.R.route;
      out.from = cat.dr.from;
      out.dest = cat.dr.to;
      var pt2 = vehPosText(cat.dr.seq.names, cat.pr, v.status);
      out.posText = pt2.text;
      out.hlStop = pt2.hl;
      var dl2 = vehDelayOf(v, cat.dr.seq, cat.pr.pos, null);
      out.delayMin = dl2.delayMin;
      out.delayText = dl2.delayText;
    } else {
      var near = (v.lat != null) ? vehNearestStop(opKey, v.lat, v.lon) : null;
      out.posText = near
        ? near.name + "付近（約" + Math.round(near.d) + "m）"
        : "位置不明";
      var dl3 = vehDelayOf(v, null, 0, null);
      out.delayMin = dl3.delayMin;
      out.delayText = dl3.delayText;
    }
    if(!out.delayText) out.delayText = "遅れ情報なし";
    return out;
  }
  function vehOps(){
    var ops = [{ key: "toei", name: "都営バス",
      vehicles: (typeof toeiRt !== "undefined" && toeiRt) ? toeiRt.vehicles : null,
      fetching: !!(typeof toeiRt !== "undefined" && toeiRt && toeiRt.fetching),
      err: !!(typeof toeiRt !== "undefined" && toeiRt && toeiRt.err),
      at: (typeof toeiRt !== "undefined" && toeiRt) ? toeiRt.at : 0 }];
    ["yokocity", "city", "seibu", "keio", "rinko", "nishitokyo", "kanto"].forEach(function(k){
      var st = relayState()[k];
      ops.push({ key: k, name: st.name, vehicles: st.vehicles,
                 fetching: st.fetching, err: st.err, at: st.at });
    });
    return ops;
  }

  function vehRender(q, opFilter){
    var box = document.getElementById("vehResults");
    if(!box) return;
    var ops = vehOps().filter(function(o){
      return !opFilter || o.key === opFilter;
    });
    var hits = [];
    ops.forEach(function(o){
      (o.vehicles || []).forEach(function(v){
        var score = vehMatchScore(q, v);
        if(score >= 0) hits.push({ op: o, v: v, score: score });
      });
    });
    /* One vehicle, one card: the feeds keep a finished trip's
       entity beside the current one for a while (hours, in
       Yokohama's case), and showing both put the same car in two
       places at once. Keep the freshest entity per vehicle. */
    var byVeh = {};
    hits.forEach(function(h2){
      var k = h2.op.key + "|" + vehNorm(h2.v.veh || h2.v.vehLabel);
      var cur = byVeh[k];
      if(!cur || h2.score < cur.score ||
         (h2.score === cur.score && (h2.v.ts || 0) > (cur.v.ts || 0)))
        byVeh[k] = h2;
    });
    hits = Object.keys(byVeh).map(function(k){ return byVeh[k]; });
    hits.sort(function(a, b){
      return a.score - b.score || (b.v.ts || 0) - (a.v.ts || 0);
    });
    var exact = hits.filter(function(h){ return h.score <= 1; });
    var show = (exact.length ? exact : hits).slice(0, 24);
    if(!show.length){
      var status = ops.map(function(o){
        return o.name + "：" + (o.vehicles
          ? o.vehicles.length + "台の位置を取得済み"
          : (o.err ? "取得できませんでした" : "取得中"));
      }).join(" ／ ");
      box.innerHTML = '<div class="rmap-msg">車番「' + esc(q) +
        '」の車両は見つかりませんでした（未運行か車番違い）。<br>' +
        '<span class="veh-op">' + esc(status) + '</span></div>';
      return;
    }
    var h = "";
    if(!exact.length)
      h += '<div class="rmap-msg">「' + esc(q) + '」を含む候補</div>';
    show.forEach(function(hit, hi){
      var info = vehIdentify(hit.op.key, hit.op.name, hit.v);
      var v = hit.v;
      /* The label is the displayed fleet number only when it
         looks like one: Yokohama files the operating company's
         name there for its contracted buses, and that was shown
         as the car number. */
      var labelIsNum = v.vehLabel &&
        /^[A-Z0-9][A-Z0-9-]{0,9}$/.test(vehNorm(v.vehLabel));
      var num = labelIsNum && vehNorm(v.vehLabel) !== vehNorm(v.veh)
        ? v.vehLabel : v.veh;
      var idNote = labelIsNum && vehNorm(v.vehLabel) !== vehNorm(v.veh) &&
        /^\d+$/.test(vehNorm(v.vehLabel))
        ? "（車両ID " + v.veh + "）" : "";
      h += '<div class="veh-card">';
      h += '<div class="veh-card-top"><span class="veh-num">' + esc(num) +
        '</span><span class="veh-op">' + esc(hit.op.name) + esc(idNote) +
        '</span></div>';
      if(info.routeName){
        h += '<div class="veh-route">' + esc(info.routeName) +
          (info.dest ? "　" + esc(info.dest) + "ゆき" : "") +
          (info.from && info.dest ? '<span class="veh-op">（' +
            esc(info.from) + "発）</span>" : "") + '</div>';
      } else if(!info.idle){
        h += '<div class="veh-route">系統は特定できませんでした</div>';
      }
      var ageSec = v.ts ? Date.now() / 1000 - v.ts : 0;
      var stale = ageSec > 600;
      h += '<div class="veh-meta">' +
        (stale ? Math.round(ageSec / 60) + "分前の位置：" : "現在位置：") +
        '<b>' + esc(info.posText || "位置不明") + '</b>' +
        (stale ? '<br><span class="veh-delay">位置情報が古いため、' +
                 '今の場所とは限りません</span>' : "") + '<br>';
      var delayCls = info.delayMin > 0 ? "veh-delay"
        : (info.delayText === "遅れなし" ? "veh-ontime" : "");
      h += '遅れ：<span class="' + delayCls + '">' +
        esc(info.delayText || "遅れ情報なし") + '</span>';
      if(v.ts){
        var age = Math.max(0, Math.round(Date.now() / 1000 - v.ts));
        h += '　<span class="veh-op">位置更新 ' + esc(toeiRtHMS(v.ts)) +
          "（" + (age < 90 ? age + "秒前" : Math.round(age / 60) + "分前") +
          "）</span>";
      }
      h += '</div>';
      if(info.cat && info.cat.R){
        h += '<div class="veh-actions">' +
          '<button type="button" class="veh-btn" data-vehmap="' + hi +
          '">路線図で見る</button>';
        var gMatch = null;
        try { gMatch = rmapGmapMatch(info.cat.R, info.cat.dr); } catch(e){}
        if(gMatch)
          h += '<button type="button" class="veh-btn" data-vehgmap="' +
            esc(gMatch[0]) + '">マップで見る</button>';
        h += '</div>';
      }
      h += '</div>';
      hit._info = info;
    });
    box.innerHTML = h;
    box._vehHits = show;
  }
  function vehSearch(rawQ, isAuto){
    var box = document.getElementById("vehResults");
    if(!box) return;
    var raw = String(rawQ || "").trim();
    if(!raw){ box.innerHTML = ""; return; }
    /* Operator keyword in the query narrows the search; an
       unsupported operator is answered explicitly. */
    /* Tokyu / Sotetsu vehicle numbers are timetable-only
       (user instruction 2026-12-22), so naming either here
       is answered explicitly instead of silently searching
       the other operators for the same digits. */
    if(raw.indexOf("東急") >= 0 || raw.indexOf("相鉄") >= 0){
      if(vehAutoTimer){ clearInterval(vehAutoTimer); vehAutoTimer = null; }
      box.innerHTML = '<div class="rmap-msg">' +
        '東急バス・相鉄バスは車両検索に対応していません。' +
        '車番は時刻表で確認できます。</div>';
      return;
    }
    var opFilter = null;
    var opWords = [["都営", "toei"], ["横浜", "yokocity"],
      ["川崎", "city"], ["西武", "seibu"], ["京王", "keio"],
      ["臨港", "rinko"], ["西東京", "nishitokyo"], ["関東", "kanto"]];
    opWords.forEach(function(ow){
      if(raw.indexOf(ow[0]) >= 0){
        opFilter = ow[1];
        raw = raw.replace(ow[0], " ").replace(/バス/g, " ");
      }
    });
    var q = vehNorm(raw);
    if(!q){
      box.innerHTML = '<div class="rmap-msg">車番を入力してください（例：H854 / 21302）。</div>';
      return;
    }
    var seq = ++vehSearchSeq;
    if(!isAuto)
      box.innerHTML = '<div class="rmap-msg">リアルタイム車両位置を取得中…</div>';
    toeiRtFetch();
    ["yokocity", "city", "seibu", "keio", "rinko", "nishitokyo", "kanto"].forEach(function(k){ relayFetch(k); });
    var started = Date.now();
    function poll(){
      if(seq !== vehSearchSeq) return;
      var ops = vehOps();
      var pending = ops.some(function(o){ return o.fetching; });
      var anyData = ops.some(function(o){ return o.vehicles; });
      if((pending && Date.now() - started < 15000) ||
         (!anyData && Date.now() - started < 6000)){
        setTimeout(poll, 400);
        return;
      }
      var done = function(){ if(seq === vehSearchSeq) vehRender(q, opFilter); };
      if(window.__ensureData) window.__ensureData(done);
      else done();
    }
    poll();
    /* Keep the result live while it is on screen. */
    if(vehAutoTimer) clearInterval(vehAutoTimer);
    vehAutoTimer = setInterval(function(){
      var bar = document.getElementById("vehBar");
      var inp = document.getElementById("vehInput");
      if(!bar || !inp || !inp.value.trim() ||
         document.documentElement.classList.contains("rmap-on") ||
         document.documentElement.classList.contains("gmap-on")){
        return;
      }
      vehSearch(inp.value, true);
    }, 45000);
  }
  (function vehWire(){
    var form = document.getElementById("vehForm");
    var inp = document.getElementById("vehInput");
    var box = document.getElementById("vehResults");
    var closeBtn = document.getElementById("vehCloseBtn");
    if(!form || !inp || !box) return;
    form.addEventListener("submit", function(e){
      e.preventDefault();
      vehSearch(inp.value, false);
    });
    if(closeBtn) closeBtn.addEventListener("click", function(){
      inp.value = "";
      box.innerHTML = "";
      vehSearchSeq++;
      if(vehAutoTimer){ clearInterval(vehAutoTimer); vehAutoTimer = null; }
    });
    box.addEventListener("click", function(e){
      var t = e.target;
      var gm = t.closest ? t.closest("[data-vehgmap]") : null;
      if(gm){
        if(window.__gmapOpenRouteId)
          window.__gmapOpenRouteId(gm.getAttribute("data-vehgmap"));
        return;
      }
      var btn = t.closest ? t.closest("[data-vehmap]") : null;
      if(!btn || !box._vehHits) return;
      var hit = box._vehHits[+btn.getAttribute("data-vehmap")];
      if(hit && hit._info && hit._info.cat && hit._info.cat.R)
        rmapOpen(hit._info.cat.R, hit._info.cat.di, hit._info.hlStop);
    });
  })();

  /* ===== Estimated bus positions on the route map =====
     "If the buses run exactly to the timetable, the bus is here
     now": for the displayed route + direction, today's departures
     whose collected sequence is exactly the displayed pattern are
     turned into origin departures; a bus whose origin departure +
     sequence offsets bracket the current time is en route, and its
     position is interpolated between the bracketing stops by
     scheduled time. Positions come only from collected timetable /
     offset data — nothing is estimated beyond that interpolation. */
  var RMAP_BUS_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4S4 2.5 4 6v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM18 11H6V6h12v5z"/></svg>';
  /* Bold ✕ glyph for the merged map's "does NOT stop" badge
     (user request 2026-12-07): drawn in the rail colour via
     currentColor inside a dark disc (.rmap-nostop). */
  var RMAP_NOSTOP_SVG = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2.2 2.2 L7.8 7.8 M7.8 2.2 L2.2 7.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  /* En-route buses for ONE catalogue route + direction (the
     displayed one, or any other route whose direction is probed for
     shared-segment buses). Returns raw buses in that direction's own
     sequence coordinates: pos is interpolated between the bracketing
     known-offset stops segA..segB. */
  /* Route-name match for a catalogue entry: the canonical name,
     plus any merged-in aliases (岩11-3S lives on the 岩11-3 entry). */
  function rmapRouteMatches(R, rn){
    if(rn === R.route) return true;
    return !!(R.altRoutes && R.altRoutes.indexOf(rn) >= 0);
  }
  /* Is a an in-order subsequence of b (every stop of a appears in
     b, in the same order)? Used to recognise short-turn /
     destination-variant workings of the displayed direction
     (e.g. Shin17 盛源寺ゆき inside the 聖マリアンナ医科大学 direction). */
  function rmapSeqSubseq(a, b){
    var j = 0;
    for(var i = 0; i < b.length && j < a.length; i++){ if(b[i] === a[j]) j++; }
    return j === a.length;
  }
  /* expand (relay realtime only): also return trips whose
     scheduled window has just ended / not yet begun — a delayed
     bus is still running past its scheduled terminus time, and
     relayAssign needs it as a candidate. Such records carry
     _enroute=false and are never drawn as estimates. */
  function rmapEnrouteFor(R, dr, expand){
    if(!R || !dr || !dr.seq || !dr.seq.offs || dr.seq.names.length < 2) return [];
    var sig = dr.seq.names.join("\u0002");
    var now = new Date();
    var nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    var dia = dayType(now);
    /* Boarding stops that carry this route in the collected board
       data. The same physical bus is listed at several of them, so
       services are deduped by origin departure time + destination. */
    var sidSeen = {}, sidList = [];
    ROUTES.forEach(function(r){ if(rmapRouteMatches(R, r.route) && r.stop && !sidSeen[r.stop]){ sidSeen[r.stop] = true; sidList.push(r.stop); } });
    /* Plus every stop the catalogue probed this entry's patterns
       from (see routeSids in rmapBuildCatalog): boards that exist
       only as buildList expansions — all Shin-Yurigaoka outbound
       patterns among them — otherwise contribute no candidates and
       their directions never show an estimated bus. */
    var cat0 = rmapCatalog || rmapBuildCatalog();
    if(cat0 && cat0.routeSids && cat0.routeSids[R.key]){
      Object.keys(cat0.routeSids[R.key]).forEach(function(sid){ if(!sidSeen[sid]){ sidSeen[sid] = true; sidList.push(sid); } });
    }
    var cands = [];
    sidList.forEach(function(sid){
      buildList(dia, sid).forEach(function(d){
        if(!rmapRouteMatches(R, d.route)) return;
        var seq = seqForDep(d);
        if(!seq || !seq.offs) return;
        var isMain = seq.names.join("\u0002") === sig;
        if(!isMain){
          /* Sibling pattern (user report 2026-12-07, Iku01): same
             endpoints, a different via — e.g. Miyamaedaira -> Ikuta
             via Dobashi-jinja-mae, while the displayed direction is
             the ward-office pattern. Its buses run the same
             corridor and belong on this map; they are re-based onto
             the displayed pattern by stop name when positioned. */
          var sameEnds = seq.names[0] === dr.from && seq.names[seq.names.length - 1] === dr.to;
          /* Destination-variant workings (user request 2026-12-08):
             a short-turn service whose terminus is a stop ON this
             direction (e.g. Shin17 for 盛源寺, ending two stops
             before 聖マリアンナ医科大学) must not be dropped just
             because its endpoints differ — and when the displayed
             direction is itself the short one, full-length services
             over the same corridor belong here too. Either sequence
             is an in-order subsequence of the other; the bus is
             re-based by stop name below and only shows where the
             two patterns actually share the road. (The opposite
             direction's sequence is in reverse order, so it is
             never a subsequence and stays excluded.) */
          if(!sameEnds && !rmapSeqSubseq(seq.names, dr.seq.names) && !rmapSeqSubseq(dr.seq.names, seq.names)) return;
        }
        var bi = boardingIndex(d, seq);
        if(bi < 0 || seq.offs[bi] == null) return;
        var origin = d.mins - seq.offs[bi];
        /* Trip_id graft lookup, as on the board path: Keio's feed
           carries neither start_time nor route_id, so without the
           exact trip_id no vehicle can ever be assigned and the
           diagram showed 0台を実位置で表示中 forever (audit
           2026-12-12, Shibu66). */
        cands.push({ origin: origin, dest: d.dest, bi: bi, seq: seq, sib: !isMain,
          op: d.op || null, route: d.route || null,
          tripId: d.tripId || relayTripIdLookup(d.route, dia, origin, d.dest, d.op) });
      });
    });
    /* The same physical bus can still surface twice with origin
       times a couple of minutes apart: each stop's board times were
       collected independently, and one board can sit a minute or two
       off the sequence offsets (e.g. the Hachiko Bus 渋谷駅西口
       board runs 2 min behind SEQ_HACHI_YU). Cluster origins within
       2 minutes per destination, keeping the candidate seen from the
       most upstream stop (smallest boarding index). */
    cands.sort(function(x, y){ return (x.bi - y.bi) || (x.origin - y.origin); });
    /* Exact-origin dedupe AFTER the sort, keeping the most
       upstream sighting (user report 2026-12-10, Shin17 ghost:
       the 22:12 Seigenji bus plus a phantom 22:16). Deduping
       during collection let whichever board was scanned first
       claim the origin|dest key — for Shin17 the Mochizaka
       sighting (bi 13, implied origin 22:12) claimed it before
       the Shinyurigaoka origin board was scanned, so NO bi === 0
       anchor ever entered the candidate list and the
       origin-anchored dedupe below had nothing to anchor on;
       the Haraten-mae sighting (board times derived as
       Mochizaka + 2, although outbound Haraten-mae sits 2 min
       BEFORE Mochizaka in the sequence) implied origin 22:16,
       4 minutes off, beyond the 2-minute cluster, and drew as a
       second bus. Keeping the smallest-bi sighting per exact
       origin lets the origin board's own departure in as the
       anchor that absorbs the skewed mid-route sightings. */
    var seenOrigin = {};
    cands = cands.filter(function(c){
      /* The origin STOP is part of the identity: two buses of
         one route leaving different origins in the same minute
         for the same destination are two buses (Tokyo BRT
         新橋 / HARUMI FLAG workings, user report 2026-12-20). */
      var key = c.seq.names[0] + "|" + c.origin + "|" + c.dest;
      if(seenOrigin[key]) return false;
      seenOrigin[key] = true;
      return true;
    });
    /* Origin-anchored dedupe (user report 2026-12-10, Iku01:
       two same-direction buses a couple of stops apart on the
       Miyamaedaira -> Ikuta diagram). The same physical bus was
       counted twice: the Miyamaedaira terminus board puts its
       departure at 8:59, while the Nagasawa-JHS board's collected
       times for the same bus imply an 8:53 origin — the boards
       were collected independently and disagree by ~6 minutes on
       this corridor, beyond the 2-minute cluster below. A
       departure actually listed at the sequence's ORIGIN stop
       (bi === 0) is the ground truth for that service family
       (same origin stop, sequences related by subsequence — the
       through-service variants included): any mid-route sighting
       whose implied origin falls within 8 minutes of an anchored
       departure of the same family is that same bus, and the
       anchored candidate (sorted first, smallest bi) is the one
       that gets drawn. Sightings with no anchor nearby keep the
       existing behaviour — many directions have no origin board
       in the collected data at all. */
    var anchors = cands.filter(function(c){ return c.bi === 0; });
    if(anchors.length){
      cands = cands.filter(function(c){
        if(c.bi === 0) return true;
        for(var ai = 0; ai < anchors.length; ai++){
          var an = anchors[ai];
          if(an.seq.names[0] !== c.seq.names[0]) continue;
          if(Math.abs(an.origin - c.origin) > 8) continue;
          if(an.seq === c.seq || rmapSeqSubseq(an.seq.names, c.seq.names) || rmapSeqSubseq(c.seq.names, an.seq.names)) return false;
        }
        return true;
      });
    }
    var accepted = [], buses = [];
    cands.forEach(function(c){
      for(var i = 0; i < accepted.length; i++){
        if(accepted[i].dest === c.dest &&
           accepted[i].seq.names[0] === c.seq.names[0] &&
           Math.abs(accepted[i].origin - c.origin) <= 2) return;
      }
      accepted.push(c);
      var seq = c.seq, known = [];
      seq.offs.forEach(function(o, i){ if(o != null) known.push(i); });
      if(known.length < 2) return;
      var el = nowMin - c.origin;
      var lastOff = seq.offs[known[known.length - 1]];
      var enroute = el >= 0 && el <= lastOff;
      if(!enroute && !(expand && el >= -expand.before && el <= lastOff + expand.after)) return;
      var pos = null, segA = -1, segB = -1;
      for(var k = 0; k + 1 < known.length; k++){
        var a = known[k], b = known[k + 1];
        if(el >= seq.offs[a] && el <= seq.offs[b]){
          pos = seq.offs[b] === seq.offs[a] ? a : a + (b - a) * (el - seq.offs[a]) / (seq.offs[b] - seq.offs[a]);
          segA = a; segB = b;
          break;
        }
      }
      if(pos == null){
        if(!expand) return;
        pos = relayPosAtEl(seq, el);
        if(pos == null) return;
        segA = Math.max(0, Math.min(seq.names.length - 1, Math.floor(pos)));
        segB = pos > segA ? Math.min(seq.names.length - 1, segA + 1) : segA;
      }
      /* dpos = the position in the DISPLAYED pattern's coordinates
         (pos stays in the bus's own sequence coordinates, which the
         name-based mappers use). For the main pattern they agree;
         a sibling-pattern bus is re-based by stop name — its
         bracketing stops must both exist on the displayed pattern
         (a segment only the sibling runs, like the ward-office
         detour itself, shows no bus). */
      var dpos = pos;
      if(c.sib){
        var jA = dr.seq.names.indexOf(seq.names[segA]), jB = dr.seq.names.indexOf(seq.names[segB]);
        if(jA < 0 || jB < 0) return;
        var fr = segB > segA ? (pos - segA) / (segB - segA) : 0;
        dpos = jA + (jB - jA) * fr;
      }
      buses.push({ pos: pos, dpos: dpos, origin: c.origin, dest: c.dest, seq: seq, segA: segA, segB: segB, sib: !!c.sib, op: c.op || null, tripId: c.tripId || null, _enroute: enroute });
    });
    buses.sort(function(x, y){ return x.pos - y.pos; });
    return buses;
  }
  function rmapEnrouteBuses(){
    if(!rmapRoute) return [];
    return rmapEnrouteFor(rmapRoute, rmapRoute.dirs[rmapDir]);
  }
  /* Detail record for one en-route bus, in display terms: dpos is
     its position along the DISPLAYED direction's stop list, and the
     segment / next-stop fields come from the bus's own sequence. */
  function rmapBusDetail(b, R, dpos, isMain){
    var seq = b.seq, names = seq.names;
    var frac = b.segB > b.segA ? (b.pos - b.segA) / (b.segB - b.segA) : 0;
    var atIdx = -1, atStop = null;
    if(frac <= 0){ atIdx = b.segA; atStop = names[b.segA]; }
    else if(frac >= 1){ atIdx = b.segB; atStop = names[b.segB]; }
    /* Next-stop / terminus times are predictions, so a realtime
       bus's delay is added — showing the scheduled minute beside
       a +23分遅れ row put the next stop in the past (user report
       2026-12-20, sanma detail: 次の停留所 14:21着予定 at 14:41
       with +23分遅れ). Estimates carry no rt delay and keep the
       scheduled minute. */
    var rtDelay = (b.rt && b.rt.delay >= 1) ? b.rt.delay : 0;
    var nextName = null, nextTime = null;
    if(atStop){
      if(atIdx + 1 < names.length){
        nextName = names[atIdx + 1];
        if(seq.offs[atIdx + 1] != null) nextTime = b.origin + seq.offs[atIdx + 1] + rtDelay;
      }
    } else {
      nextName = names[b.segB];
      if(seq.offs[b.segB] != null) nextTime = b.origin + seq.offs[b.segB] + rtDelay;
    }
    var lastKnown = -1;
    for(var i = names.length - 1; i >= 0; i--){ if(seq.offs[i] != null){ lastKnown = i; break; } }
    /* This bus's own operator when the candidate carries it (joint
       routes like Ta83 alternate companies trip by trip): the detail
       names 東急バス便 / 川崎市バス便 for THIS bus, not the joint pair. */
    var busOp = b.op ? opInfoForDep({ op: b.op, route: R.route }) : null;
    return {
      key: R.key + "|" + b.origin + "|" + b.dest,
      route: R.route, cls: R.cls,
      opName: busOp ? (busOp.name + (R.route === "た83" ? "便" : "")) : (R.opName || ""),
      opKey: busOp ? busOp.key : (R.opKey || ""), routeKey: R.key,
      isMain: !!isMain, dest: b.dest, origin: b.origin,
      originName: names[0], seqNames: names, seqOffs: seq.offs,
      dpos: dpos, atStop: atStop, atIdx: atIdx,
      segFrom: names[b.segA], segTo: names[b.segB],
      nextName: nextName, nextTime: nextTime,
      termName: lastKnown >= 0 ? names[lastKnown] : names[names.length - 1],
      termTime: lastKnown >= 0 ? b.origin + seq.offs[lastKnown] + rtDelay : null,
      atTerm: !!atStop && atIdx === names.length - 1
    };
  }
  /* Map a bus travelling its own sequence (between the bracketing
     stops segA..segB) onto the displayed stop list: the two stops
     must sit next to each other on the displayed diagram, in the
     displayed direction's order — a bus running the shared stretch
     the other way is NOT shown (user request 2026-12-07). Returns
     the display position, or null when the bus is not on a stretch
     this diagram shows in this direction. */
  function rmapMapToDisplay(b, dNames){
    var sA = b.seq.names[b.segA], sB = b.seq.names[b.segB];
    var frac = b.segB > b.segA ? (b.pos - b.segA) / (b.segB - b.segA) : 0;
    if(frac <= 0){ var j0 = dNames.indexOf(sA); return j0 < 0 ? null : j0; }
    if(frac >= 1){ var j1 = dNames.indexOf(sB); return j1 < 0 ? null : j1; }
    for(var j = 0; j + 1 < dNames.length; j++){
      if(dNames[j] === sA && dNames[j + 1] === sB) return j + frac;
    }
    return null;
  }
  /* All buses to draw on the displayed diagram: the displayed
     route's own buses, PLUS buses of other routes that are right
     now on a segment this diagram shows (user request 2026-12-07).
     Only buses travelling in the SAME direction as the displayed
     one are drawn — opposite-direction buses never appear, for the
     displayed route (only the displayed direction is probed) and
     for other routes alike (user request 2026-12-07). Candidate
     directions are pre-filtered to those sharing a consecutive
     stop pair, in the displayed direction's order, (in the
     known-offset stop chain) with the displayed direction, so the
     per-refresh scan stays small. */
  /* Index of a stop name in a displayed list, tolerating a
     trailing qualifier difference （稲荷台 vs 稲荷台（東京都）): the
     collected up/down sequences of some routes spell the same
     physical stop differently. Only used when the exact name is
     absent, and only when the unqualified match is unique, so it
     can never move a bus onto a different stop. */
  function rmapAliasIdx(list, nm){
    var base = nm.replace(/（[^）]*）$/, "").replace(/〔[^〕]*〕$/, "");
    if(base === nm) return -1;
    var f = -1;
    for(var i = 0; i < list.length; i++){
      var li = list[i].replace(/（[^）]*）$/, "").replace(/〔[^〕]*〕$/, "");
      if(li === base){ if(f >= 0) return -1; f = i; }
    }
    return f;
  }
  function rmapMapToMerged(b, mNames){
    var sA = b.seq.names[b.segA], sB = b.seq.names[b.segB];
    var frac = b.segB > b.segA ? (b.pos - b.segA) / (b.segB - b.segA) : 0;
    var jA = mNames.indexOf(sA), jB = mNames.indexOf(sB);
    if(jA < 0) jA = rmapAliasIdx(mNames, sA);
    if(jB < 0) jB = rmapAliasIdx(mNames, sB);
    if(jA < 0 || jB < 0) return null;
    if(frac <= 0) return jA;
    if(frac >= 1) return jB;
    return jA + frac * (jB - jA);
  }
  /* Identity key of one realtime bus on the diagram. Approach-
     information buses (Odakyu approach buses) carry no vehicle
     number (rt.veh is ""), so keying them by vehicle alone gave
     EVERY such bus the same key "rtodakyu-百01|" — the glide
     capture then held one shared start spot and every icon
     transitioned diagonally from that spot to its own target
     (user report 2026-12-14: 「百01の路線図バスが斜めに移動
     しててバグってる」), the detail map overwrote itself, and
     the non-merged diagram deduped all of them down to one bus.
     A vehicle-less realtime bus is identified by its trip
     (scheduled origin minute + destination) instead, the same
     identity the map bridge already uses. */
  function rmapRtKey(b){
    var rt = b.rt || {};
    return "rt" + (rt.rid || "148") + "|" +
      (rt.veh ? rt.veh : b.origin + "|" + b.dest);
  }
  /* Is det the same physical bus as one already collected?
     Merged pages collect every member direction, and a folded
     short working's member re-draws the keeper's buses: Toei
     realtime pseudo-buses carry the member's own destination,
     so the origin|dest key never matched and one bus showed
     two or three times (user report 2026-12-20). A vehicle
     number settles it outright; vehicle-less approach buses
     are the same bus when route, last passed stop and its
     scheduled minute agree and one sequence contains the
     other (short working inside the keeper pattern). */
  function rmapSamePhysicalBus(det, out){
    for(var i = 0; i < out.length; i++){
      var o = out[i];
      var dv = det.rt && det.rt.veh, ov = o.rt && o.rt.veh;
      if(dv && ov){
        if(dv === ov && det.opKey === o.opKey) return true;
        continue;
      }
      if(det.route !== o.route || !det.atStop || det.atStop !== o.atStop)
        continue;
      if(!det.seqNames || !o.seqNames) continue;
      if(!rmapSeqSubseq(det.seqNames, o.seqNames) &&
         !rmapSeqSubseq(o.seqNames, det.seqNames)) continue;
      var di2 = det.seqNames.indexOf(det.atStop);
      var oi2 = o.seqNames.indexOf(o.atStop);
      if(di2 < 0 || oi2 < 0) continue;
      var dOff = det.seqOffs && det.seqOffs[di2];
      var oOff = o.seqOffs && o.seqOffs[oi2];
      if(dOff == null || oOff == null) continue;
      if(det.origin + dOff === o.origin + oOff) return true;
    }
    return false;
  }
  /* Which rail a bus rides on a merged page, from the direction
     it actually travels along the merged stop list: down the
     page = right rail, up the page = left rail. The bracketing
     segment decides; an approach bus sitting exactly on a stop
     (segA === segB) is judged by the stop it heads to next.
     Null when either stop is not on the merged list. */
  function rmapTravelSide(b, mNames){
    var names = b.seq.names, a = b.segA, c = b.segB;
    if(a === c){ if(c + 1 < names.length) c++; else if(a > 0) a--; }
    var jA = rmapNameIdx(mNames, names[a]), jB = rmapNameIdx(mNames, names[c]);
    if(jA < 0 || jB < 0 || jA === jB) return null;
    return jB < jA ? "l" : "r";
  }
  function rmapCollectBuses(){
    if(!rmapRoute) return [];
    var R = rmapRoute, dr = R.dirs[rmapDir];
    if(!dr || !dr.seq) return [];
    var out = [], seenBus = {};
    if(rmapMergedModel){
      /* Merged page: buses of every merged member, positioned in
         merged-stop coordinates, each on the rail of the direction
         it travels (right = the opened direction, left = the
         opposite). Buses of the opened route itself — BOTH
         directions — count as main buses. Other routes sharing a
         merged segment (in either direction) are drawn too, on the
         rail matching their travel direction along the page. */
      var mm = rmapMergedModel, mNames = mm.names;
      mm.members.forEach(function(m){
        /* Other routes' buses stay off the diagram until the
           他路線のバス toggle is switched to 表示する (initially
           hidden, user request 2026-12-18). */
        if(!rmapShowOtherBuses && m.R !== R && !mm.allMain) return;
        rmapBusesFor(m.R, m.dr).forEach(function(b){
          var key = m.R.key + "|" + b.origin + "|" + b.dest;
          if(seenBus[key]) return;
          var dpos = rmapMapToMerged(b, mNames);
          if(dpos == null) return;
          var det = rmapBusDetail(b, m.R, dpos, m.R === R || !!mm.allMain);
          if(b.rt){ det.key = rmapRtKey(b); det.rt = b.rt; }
          if(rmapSamePhysicalBus(det, out)) return;
          seenBus[key] = true;
          det.side = m.side;
          /* A sibling-pattern bus collected through a member
             direction does not always travel that member's way:
             To05's Miyamae Ward Office bus is a sibling of both Sugao
             directions, and on its return leg it travels UP the
             page — the member's side put it on the right rail
             going the wrong way. Judge sibling buses by their
             actual travel direction along the merged list. */
          if(b.seq.names.join("\u0002") !== m.dr.seq.names.join("\u0002")){
            var ts = rmapTravelSide(b, mNames);
            if(ts) det.side = ts;
          }
          out.push(det);
        });
      });
      var pairSetM = {};
      for(var pj = 0; pj + 1 < mNames.length; pj++){
        pairSetM[mNames[pj] + "\u0002" + mNames[pj + 1]] = true;
        pairSetM[mNames[pj + 1] + "\u0002" + mNames[pj]] = true;
      }
      var memberDirKeys = {}, memberRouteKeys = {};
      mm.members.forEach(function(m){
        memberDirKeys[m.R.key + "|" + m.dr.seq.names.join("\u0002")] = true;
        memberRouteKeys[m.R.key] = true;
      });
      /* Non-member patterns of the page's OWN route are main
         buses, never 他路線のバス (user report 2026-12-21,
         To05): the merged page's members are only one branch
         pair (Sugao out/in), so the Washigamine branch and the
         Miyamae Ward Office workings fell into this shared-segment scan and
         were drawn as small is-other icons, hidden until the
         他路線のバス toggle was switched on. Identity is the
         catalogue key, so a same-numbered route of another
         operator / area (a split entry) stays an other route;
         on an allMain linked page every composing route counts
         as its own. While the toggle is hidden only the page's
         own route(s) are scanned, not the whole catalogue. */
      function isSelfRouteM(R2){
        return R2.key === R.key || (!!mm.allMain && !!memberRouteKeys[R2.key]);
      }
      var scanRoutesM;
      if(rmapShowOtherBuses) scanRoutesM = rmapBuildCatalog().routes;
      else {
        scanRoutesM = [];
        var seenRK = {};
        mm.members.concat([{ R: R }]).forEach(function(m){
          if(seenRK[m.R.key]) return;
          seenRK[m.R.key] = true;
          if(isSelfRouteM(m.R)) scanRoutesM.push(m.R);
        });
      }
      scanRoutesM.forEach(function(R2){
        var selfM = isSelfRouteM(R2);
        R2.dirs.forEach(function(dr2){
          if(memberDirKeys[R2.key + "|" + dr2.seq.names.join("\u0002")]) return;
          if(!dr2.seq || !dr2.seq.offs) return;
          var knownNames = [];
          dr2.seq.names.forEach(function(nm, ix){ if(dr2.seq.offs[ix] != null) knownNames.push(nm); });
          var shares = false;
          for(var k = 0; k + 1 < knownNames.length; k++){
            if(pairSetM[knownNames[k] + "\u0002" + knownNames[k + 1]]){ shares = true; break; }
          }
          if(!shares) return;
          rmapBusesFor(R2, dr2).forEach(function(b){
            var key = R2.key + "|" + b.origin + "|" + b.dest;
            if(seenBus[key]) return;
            var dpos = rmapMapToMerged(b, mNames);
            if(dpos == null) return;
            var det = rmapBusDetail(b, R2, dpos, selfM);
            if(b.rt){ det.key = rmapRtKey(b); det.rt = b.rt; }
            if(rmapSamePhysicalBus(det, out)) return;
            seenBus[key] = true;
            det.side = rmapTravelSide(b, mNames) || "r";
            out.push(det);
          });
        });
      });
      out.sort(function(x, y){ return x.dpos - y.dpos; });
      return out;
    }
    /* Trip identity of the opened direction's buses (origin
       stop + origin minute + destination), so the same-route
       scan below never re-draws a bus this collection already
       placed — a realtime bus's det.key is its vehicle key,
       not the origin key the scan dedupes by. */
    var seenSelfTrip = {};
    rmapBusesFor(R, dr).forEach(function(b){
      var det = rmapBusDetail(b, R, b.dpos != null ? b.dpos : b.pos, true);
      if(b.rt){ det.key = rmapRtKey(b); det.rt = b.rt; }
      if(seenBus[det.key]) return;
      if(rmapSamePhysicalBus(det, out)) return;
      seenBus[det.key] = true;
      seenSelfTrip[R.key + "|" + b.seq.names[0] + "|" + b.origin + "|" + b.dest] = true;
      out.push(det);
    });
    var dNames = dr.seq.names;
    var pairSet = {};
    for(var j = 0; j + 1 < dNames.length; j++){
      pairSet[dNames[j] + "\u0002" + dNames[j + 1]] = true;
    }
    /* Same rule as the merged page (user report 2026-12-21,
       To05): the opened route's other patterns sharing this
       diagram's stretch in this direction are main buses and
       always show — on To05's Miyamae Ward Office tab the Sugao / Washigamine
       workings used to be skipped entirely here, and only the
       ward-office workings' own buses drew. Genuinely other routes still wait
       for the 他路線のバス toggle; while it is hidden only the
       opened route itself is scanned. */
    var scanRoutes = rmapShowOtherBuses ? rmapBuildCatalog().routes : [R];
    var openedSig = dr.seq.names.join("\u0002");
    scanRoutes.forEach(function(R2){
      var self = R2.key === R.key;
      R2.dirs.forEach(function(dr2){
        if(self && dr2.seq && dr2.seq.names.join("\u0002") === openedSig) return;
        if(!dr2.seq || !dr2.seq.offs) return;
        var knownNames = [];
        dr2.seq.names.forEach(function(nm, ix){ if(dr2.seq.offs[ix] != null) knownNames.push(nm); });
        var shares = false;
        for(var k = 0; k + 1 < knownNames.length; k++){
          if(pairSet[knownNames[k] + "\u0002" + knownNames[k + 1]]){ shares = true; break; }
        }
        if(!shares) return;
        rmapBusesFor(R2, dr2).forEach(function(b){
          var key = R2.key + "|" + b.origin + "|" + b.dest;
          if(seenBus[key]) return;
          if(self && seenSelfTrip[R2.key + "|" + b.seq.names[0] + "|" + b.origin + "|" + b.dest]) return;
          var dpos = rmapMapToDisplay(b, dNames);
          if(dpos == null) return;
          var det2 = rmapBusDetail(b, R2, dpos, self);
          if(b.rt){ det2.key = rmapRtKey(b); det2.rt = b.rt; }
          if(rmapSamePhysicalBus(det2, out)) return;
          seenBus[key] = true;
          if(self) seenSelfTrip[R2.key + "|" + b.seq.names[0] + "|" + b.origin + "|" + b.dest] = true;
          out.push(det2);
        });
      });
    });
    out.sort(function(x, y){ return x.dpos - y.dpos; });
    return out;
  }
  var rmapBusData = {};
  var rmapSelBusKey = null;
  var rmapBusTimesOpen = false;
  /* The tapped bus's detail is a small popup card floating in the
     bus layer, right next to the tapped bus icon (user request
     2026-12-07) — not a full-width card under the diagram. The
     popup is rebuilt on every call so the 30-second refresh keeps
     it glued to the bus's current spot; it vanishes when nothing
     is selected, when the bus leaves the diagram, or when there is
     no bus layer to host it. */
  function rmapRenderBusDetail(){
    var old = document.getElementById("rmapBusDetail");
    if(old && old.parentNode) old.parentNode.removeChild(old);
    var det = rmapSelBusKey ? rmapBusData[rmapSelBusKey] : null;
    if(!det) return;
    var body = document.getElementById("rmapViewBody");
    if(!body) return;
    var diagram = body.querySelector(".rmap-diagram");
    var layer = body.querySelector(".rmap-buslayer");
    if(!diagram || !layer) return;
    var btn = null, allB = layer.querySelectorAll(".rmap-bus");
    for(var bi = 0; bi < allB.length; bi++){
      if(allB[bi].getAttribute("data-rmapbus") === rmapSelBusKey){ btn = allB[bi]; break; }
    }
    if(!btn) return;
    var posHtml;
    if(det.rt){
      posHtml = det.atTerm
        ? "<strong>" + esc(det.atStop) + "</strong>（終点）に到着したところ（リアルタイム）"
        : (det.atStop
          ? "<strong>" + esc(det.atStop) + "</strong> を" + (det.atIdx === 0 ? "発車" : "通過") + "したところ（リアルタイム）"
          : "<strong>" + esc(det.segFrom) + "</strong> 〜 <strong>" + esc(det.segTo) + "</strong> の間を走行中（リアルタイム）");
    } else if(det.atStop){
      posHtml = det.atTerm
        ? "<strong>" + esc(det.atStop) + "</strong>（終点）に到着したところ（推定）"
        : "<strong>" + esc(det.atStop) + "</strong> に停車中（推定）";
    } else {
      posHtml = "<strong>" + esc(det.segFrom) + "</strong> 〜 <strong>" + esc(det.segTo) + "</strong> の間を走行中（推定）";
    }
    var nextHtml;
    if(det.atTerm) nextHtml = "終点です";
    else if(det.nextName) nextHtml = "<strong>" + esc(det.nextName) + "</strong>" + (det.nextTime != null ? "（" + rmapFmtMins(det.nextTime) + " 着予定）" : "");
    else nextHtml = "—";
    var detOpName = det.opName;
    if(det.rt && det.rt.opName && detOpName && detOpName.indexOf("・") >= 0)
      detOpName = det.rt.opName + (det.route === "た83" ? "便" : "");
    var h = '<div class="rmap-bd-head"><span class="route-badge ' + esc(det.cls) + '">' + esc(routeDisp(det.route)) + '</span>' +
      '<span class="rmap-bd-title">' + esc(routeDisp(det.route)) + '</span>' +
      (detOpName ? '<span class="rmap-bd-op">' + esc(detOpName) + '</span>' : '') +
      (det.isMain ? '' : '<span class="rmap-bd-shared">同じ区間を走行中</span>') +
      '<button type="button" class="rmap-bd-close" data-rmapbusclose="1" aria-label="バスの詳細を閉じる">✕</button></div>';
    h += '<div class="rmap-bd-rows">' +
      '<span class="rmap-bd-k">行き先</span><span class="rmap-bd-v"><strong>' + esc(det.dest) + '</strong> ゆき</span>' +
      '<span class="rmap-bd-k">始発</span><span class="rmap-bd-v">' + esc(det.originName) + ' <strong>' + rmapFmtMins(det.origin) + '発</strong></span>' +
      '<span class="rmap-bd-k">現在位置</span><span class="rmap-bd-v">' + posHtml + '</span>' +
      '<span class="rmap-bd-k">次の停留所</span><span class="rmap-bd-v">' + nextHtml + '</span>' +
      (det.termTime != null && !det.atTerm ? '<span class="rmap-bd-k">終点到着</span><span class="rmap-bd-v">' + esc(det.termName) + ' <strong>' + rmapFmtMins(det.termTime) + '</strong> 予定</span>' : '') +
      (det.rt && det.rt.delay >= 1 ? '<span class="rmap-bd-k">遅れ</span><span class="rmap-bd-v"><span class="rt-delay">+' + det.rt.delay + '分</span></span>' : '') +
      (det.rt ? '<span class="rmap-bd-k">車両</span><span class="rmap-bd-v">' + esc(det.rt.veh || "—") + '</span>' +
        '<span class="rmap-bd-k">データ</span><span class="rmap-bd-v">' + esc(toeiRtHMS(det.rt.ts)) + ' 時点</span>' : '') +
      '</div>';
    /* 「このバスに乗ってる」 (user request 2026-12-08): opens the
       in-vehicle monitor for THIS bus, built from the detail's own
       sequence and origin time. Hidden once the bus has reached its
       terminus — there is nothing left to ride. The button sits
       RIGHT UNDER the info rows, not at the popup's tail (bug fix
       2026-12-08, user report 「モニター開かない」): the popup is
       tall, and anchored beside a bus in the diagram's upper half
       its tail — the times toggle, the note and this button — fell
       below the phone's fold, so the button could not be reached
       and the monitor never opened. */
    if(!det.atTerm) h += '<button type="button" class="rmap-bd-ride" data-rmapbusride="' + esc(det.key) + '">▶ このバスに乗ってる</button>';
    if(!det.isMain) h += '<button type="button" class="rmap-bd-open" data-rmapbusopen="' + esc(det.key) + '">' + esc(routeDisp(det.route)) + ' の路線図を見る ›</button>';
    /* Collapsible per-stop timetable for THIS bus (user request
       2026-12-07): every stop of its run with the scheduled time,
       stops already passed dimmed. The open state survives the
       30-second popup rebuild via rmapBusTimesOpen. */
    h += '<button type="button" class="rmap-bd-times-toggle" data-rmapbustimes="1" aria-expanded="' + (rmapBusTimesOpen ? "true" : "false") + '">停留所と時刻 <span aria-hidden="true">' + (rmapBusTimesOpen ? "▾" : "▸") + '</span></button>';
    if(rmapBusTimesOpen && det.seqOffs){
      var nowD2 = new Date();
      var nowM2 = nowD2.getHours() * 60 + nowD2.getMinutes();
      var th = '<div class="rmap-bd-times">';
      for(var si = 0; si < det.seqNames.length; si++){
        var st = det.seqOffs[si] != null ? det.origin + det.seqOffs[si] : null;
        var cls2 = "rmap-bd-trow" + (st != null && st < nowM2 ? " past" : "") + (det.atStop === det.seqNames[si] && st != null ? " here" : "");
        th += '<div class="' + cls2 + '"><span class="rmap-bd-tname">' + esc(det.seqNames[si]) + '</span><span class="rmap-bd-ttime mono">' + (st != null ? rmapFmtMins(st) : "—") + '</span></div>';
      }
      th += '</div>';
      h += th;
    }
    h += '<p class="rmap-bd-note">' + (det.rt ? (det.rt.approach
      ? '接近情報による位置（停留所単位）'
      : (det.rt.gps
      ? esc(det.rt.opName || "") + ' リアルタイム位置（GPS）'
        : '都営バス リアルタイム位置（最後に通過した停留所）')) : '時刻表からの推定位置') + '</p>';
    var panel = document.createElement("div");
    panel.id = "rmapBusDetail";
    panel.className = "rmap-busdetail" + (det.isMain ? "" : " is-other");
    panel.innerHTML = h;
    panel.style.visibility = "hidden";
    layer.appendChild(panel);
    /* Anchor the popup beside the bus icon: to its right when
       there is room, flipped to its left near the diagram's right
       edge, vertically centred on the bus and clamped so the whole
       card stays inside the diagram. */
    var dRect = diagram.getBoundingClientRect();
    var bRect = btn.getBoundingClientRect();
    var cx = bRect.left + bRect.width / 2 - dRect.left - diagram.clientLeft;
    var cy = bRect.top + bRect.height / 2 - dRect.top - diagram.clientTop;
    var dw = diagram.clientWidth, dh = diagram.clientHeight;
    var pw = panel.offsetWidth, ph = panel.offsetHeight;
    var left = cx + 25;
    if(left + pw > dw - 6) left = cx - 25 - pw;
    if(left < 6) left = Math.max(6, Math.min(cx + 25, dw - pw - 6));
    var top = cy - ph / 2;
    if(top < 6) top = 6;
    if(top + ph > dh - 6) top = Math.max(6, dh - ph - 6);
    panel.style.left = left + "px";
    panel.style.top = top + "px";
    panel.style.visibility = "";
  }
  /* Start the in-vehicle monitor for a bus picked on the route map
     (user request 2026-12-08). The board's ride buttons go through
     startRide(), which re-derives the sequence from a board
     departure; here the detail record already carries the bus's own
     sequence and origin time, so the ride state is built directly
     from them — boarding index = the first stop with a known offset
     (normally the origin itself), and dep.mins = the scheduled time
     at that stop, which is exactly the shape renderRideMonitor
     expects. The route map stays open underneath; ending the ride
     returns to it. */
  function rmapStartRide(det){
    if(!det || !det.seqNames || !det.seqOffs || !det.seqOffs.length) return;
    var offs = det.seqOffs, bi = 0;
    if(offs[0] == null){
      for(var i = 0; i < offs.length; i++){ if(offs[i] != null){ bi = i; break; } }
    }
    if(offs[bi] == null) return;
    var opMap = { jrbus: "jrbusk", sotetsu: "sotetsu_b" };
    var dep = {
      route: det.route, dest: det.dest, cls: det.cls,
      mins: det.origin + offs[bi], time: fmtMins(det.origin + offs[bi]),
      op: opMap[det.opKey] || det.opKey || null, platform: null, stop: null,
      _fromRmap: true
    };
    var seq = { names: det.seqNames.slice(), offs: offs.slice() };
    gpsStop();
    rideState = { dep: dep, seq: seq, bi: bi, startedAt: Date.now(), voiceOn: false, voiceIdx: null, voiceName: "", voiceErr: "", departUntil: 0, voiceAt: 0, voiceHeard: "", voiceHeardAt: 0, voiceLastAt: 0, voiceRetry: 0, voiceLastErr: "", voiceSince: 0, voiceSpawnAt: 0, voiceGot: false, voiceFastEnds: 0, voiceLive: false, gpsOn: false, gpsIdx: null, gpsFrac: null, gpsAt: 0, gpsErr: "", gpsLat: null, gpsLng: null, gpsAcc: null, gpsDist: null, gpsDelay: 0 };
    rmapSelBusKey = null;
    rmapBusTimesOpen = false;
    document.documentElement.classList.add("ride-on");
    rmKickMapLoad();
    gpsStart();
    renderRideMonitor(true);
  }
  function rmapFmtMins(m){ return Math.floor(m / 60) + ":" + ("0" + (m % 60)).slice(-2); }

  /* ===== Ride detection (user request 2026-12-17:
     「現在地と進んでる方向から今乗ってるバスを割り出してモニターに
     出す機能ほしい」) =====
     One tap on the compact bar above the transfer guide starts a
     short GPS track (watchPosition, in-memory only, stopped as
     soon as the bus is identified, cancelled, or 90 s pass).
     Candidate trips are the timetable services en route right now
     (rmapEnrouteFor, with a delay allowance) on the route patterns
     whose stop polyline passes near the rider; each is scored by
     distance from its route line, agreement between the rider's
     direction of travel and the segment direction at the
     projected position, the delay the projected position implies
     against the timetable, and whether the track actually
     progresses along the stop sequence. A clear winner opens the
     SAME in-vehicle monitor as 「このバスに乗ってる」 at once,
     seeded with the latest fix so 「つぎは」 is right from the
     first paint; an ambiguous field (frequent headways, a bus
     still standing at the terminus) is listed ranked for one tap
     instead of guessing. Nothing is stored. */
  var rdet = null;            /* active tracking state, or null */
  var rdetLastScored = [];    /* candidates currently listed (tap targets) */
  var rdetCoordCache = {};    /* route|op|seq -> resolved stop coords */
  var rdetGrid = null;        /* spatial index over pattern rows */
  function rdetEl(id){ return document.getElementById(id); }
  function rdetSetStatus(t){
    var el = rdetEl("rideDetectStatus");
    if(el && el.textContent !== t) el.textContent = t;
  }
  function rdetDistM(lat1, lng1, lat2, lng2){
    var kx = 111320 * Math.cos(lat1 * Math.PI / 180), ky = 110540;
    var dx = (lng2 - lng1) * kx, dy = (lat2 - lat1) * ky;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function rdetBearing(lat1, lng1, lat2, lng2){
    var dx = (lng2 - lng1) * Math.cos(lat1 * Math.PI / 180), dy = lat2 - lat1;
    return (Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360;
  }
  function rdetAngDiff(a, b){
    var d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
  }
  /* Project a fix onto a stop polyline (bridging stops whose
     coordinates are unknown, like gpsProject): fractional stop
     index, distance in metres, and the direction of travel of
     the segment it lands on. */
  function rdetProject(coords, lat, lng){
    var pts = [];
    for(var i = 0; i < coords.length; i++)
      if(coords[i]) pts.push({ i: i, lat: coords[i][0], lng: coords[i][1] });
    if(pts.length < 2) return null;
    var kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
    var px = lng * kx, py = lat * ky, best = null;
    for(var s = 0; s + 1 < pts.length; s++){
      var a = pts[s], b = pts[s + 1];
      var ax = a.lng * kx, ay = a.lat * ky, bx = b.lng * kx, by = b.lat * ky;
      var dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
      var t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
      t = Math.max(0, Math.min(1, t));
      var ddx = px - (ax + dx * t), ddy = py - (ay + dy * t);
      var dist = Math.sqrt(ddx * ddx + ddy * ddy);
      if(!best || dist < best.distM){
        best = { frac: a.i + (b.i - a.i) * t, distM: dist,
          bearing: rdetBearing(a.lat, a.lng, b.lat, b.lng),
          segA: a.i, segB: b.i };
      }
    }
    return best;
  }
  function rdetOpCode(opKey){
    if(!opKey || opKey === "default") return null;
    if(opKey === "jrbus") return "jrbusk";
    if(opKey === "sotetsu") return "sotetsu_b";
    return opKey;
  }
  /* Stop coordinates for one sequence, resolved exactly as the
     ride monitor resolves them (rmMapDataFor) and cached per
     sequence for the session. Detection only runs with no ride
     active, so rmMapDataFor's ride cache is never touched. */
  function rdetCoordsFor(route, seq, op, cls){
    var key = route + "|" + (op || "") + "|" + seq.names.join("\u0002");
    if(rdetCoordCache[key]) return rdetCoordCache[key];
    var coords = null;
    try {
      var data = rmMapDataFor({ route: route, cls: cls || "", op: op || null }, seq);
      coords = data && data.coords;
    } catch(e){}
    if(!coords) coords = seq.names.map(function(){ return null; });
    rdetCoordCache[key] = coords;
    return coords;
  }
  /* Spatial index over every pattern row (catalogue + Odakyu +
     Toei): segments are sampled every ~250 m into ~550 m cells,
     so the routes passing near the rider are found without
     scanning all ~2000 patterns per fix. Rebuilt if the pattern
     pools grow (GTFS rows appended after a first detection). */
  function rdetBuildGrid(){
    var rows = [];
    [window.CATALOG_GTFS_ROUTES, window.ODAKYU_GTFS_ROUTES,
     window.TOEI_GTFS_ROUTES].forEach(function(pool){
      if(pool) rows = rows.concat(pool);
    });
    if(rdetGrid && rdetGrid.rows.length === rows.length) return rdetGrid;
    var grid = {};
    function cellKey(lat, lng){
      return Math.floor(lat / 0.005) + ":" + Math.floor(lng / 0.006);
    }
    rows.forEach(function(row, ri){
      var stops = row[5] || [], seen = {};
      function add(lat, lng){
        var k = cellKey(lat, lng);
        if(seen[k]) return;
        seen[k] = true;
        (grid[k] = grid[k] || []).push(ri);
      }
      for(var i = 0; i < stops.length; i++){
        add(stops[i][1], stops[i][2]);
        if(i + 1 < stops.length){
          var a = stops[i], b = stops[i + 1];
          var steps = Math.min(40,
            Math.floor(rdetDistM(a[1], a[2], b[1], b[2]) / 250));
          for(var s = 1; s <= steps; s++){
            var t = s / (steps + 1);
            add(a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
          }
        }
      }
    });
    rdetGrid = { rows: rows, grid: grid };
    return rdetGrid;
  }
  function rdetNearRoutes(lat, lng){
    var g = rdetBuildGrid();
    var ci = Math.floor(lat / 0.005), cj = Math.floor(lng / 0.006);
    var rowSeen = {}, routes = {};
    for(var di = -1; di <= 1; di++) for(var dj = -1; dj <= 1; dj++){
      var cell = g.grid[(ci + di) + ":" + (cj + dj)] || [];
      cell.forEach(function(ri){
        if(rowSeen[ri]) return;
        rowSeen[ri] = true;
        var row = g.rows[ri];
        if(!row[1]) return;
        var coords = (row[5] || []).map(function(s){ return [s[1], s[2]]; });
        var pr = rdetProject(coords, lat, lng);
        if(pr && pr.distM <= 450) routes[row[1]] = true;
      });
    }
    return routes;
  }
  /* Summarise the track so far: displacement, direction of
     travel (from the fix at least 60 m back, else the device's
     own heading at speed), and speed. */
  function rdetTrack(){
    var fixes = rdet.fixes;
    if(!fixes.length) return null;
    var last = fixes[fixes.length - 1], first = fixes[0];
    var heading = null, headingMoved = 0, i, d;
    for(i = fixes.length - 2; i >= 0; i--){
      d = rdetDistM(fixes[i].lat, fixes[i].lng, last.lat, last.lng);
      if(d >= 60){
        heading = rdetBearing(fixes[i].lat, fixes[i].lng, last.lat, last.lng);
        headingMoved = d;
        break;
      }
    }
    if(heading == null && last.heading != null &&
       last.speed != null && last.speed >= 3){
      heading = last.heading;
      headingMoved = 60;
    }
    var speedKmh = null;
    if(last.speed != null && isFinite(last.speed) && last.speed >= 0){
      speedKmh = last.speed * 3.6;
    } else {
      for(i = fixes.length - 2; i >= 0; i--){
        var dt = (last.ts - fixes[i].ts) / 1000;
        if(dt >= 4){
          speedKmh = rdetDistM(fixes[i].lat, fixes[i].lng,
            last.lat, last.lng) / dt * 3.6;
          break;
        }
      }
    }
    return { last: last, first: first,
      moved: rdetDistM(first.lat, first.lng, last.lat, last.lng),
      heading: heading, headingMoved: headingMoved,
      speedKmh: speedKmh, elapsedS: (last.ts - first.ts) / 1000 };
  }
  /* Candidate trips: en-route timetable services (departing
     within 8 min, or up to 35 min past their scheduled terminus
     for a delayed bus) on every direction whose route line
     passes near the rider and does not run against the
     direction of travel. */
  function rdetCollect(track){
    var lat = track.last.lat, lng = track.last.lng;
    var near = rdetNearRoutes(lat, lng);
    var cat = rmapBuildCatalog();
    var out = [], seen = {};
    cat.routes.forEach(function(R){
      if(R.kan7) return;
      var hit = near[R.route] ||
        (R.altRoutes || []).some(function(a){ return near[a]; });
      if(!hit) return;
      R.dirs.forEach(function(dr){
        if(!dr.seq || !dr.seq.offs) return;
        var op = rdetOpCode(R.opKey);
        var coords = rdetCoordsFor(R.route, dr.seq, op, dr.cls || R.cls);
        var pr = rdetProject(coords, lat, lng);
        if(!pr || pr.distM > 450) return;
        if(track.heading != null && track.headingMoved >= 80 &&
           rdetAngDiff(track.heading, pr.bearing) > 95) return;
        var buses = [];
        try { buses = rmapEnrouteFor(R, dr, { before: 8, after: 35 }); }
        catch(e){}
        buses.forEach(function(b){
          var key = R.key + "|" + b.origin + "|" + b.dest + "|" +
            b.seq.names.join("\u0002");
          if(seen[key]) return;
          seen[key] = true;
          out.push({ R: R, dr: dr, b: b, route: R.route, dest: b.dest,
            origin: b.origin, seq: b.seq, op: b.op || op,
            cls: dr.cls || R.cls, tripId: b.tripId || null });
        });
      });
    });
    return out;
  }
  function rdetOffAtFrac(seq, frac){
    var offs = seq.offs, known = [];
    for(var i = 0; i < offs.length; i++) if(offs[i] != null) known.push(i);
    if(known.length < 2) return null;
    if(frac <= known[0]) return offs[known[0]];
    var lastK = known[known.length - 1];
    if(frac >= lastK) return offs[lastK];
    for(var k = 0; k + 1 < known.length; k++){
      var a = known[k], b = known[k + 1];
      if(frac >= a && frac <= b)
        return offs[a] + (offs[b] - offs[a]) * (frac - a) / (b - a);
    }
    return null;
  }
  /* Score one candidate against the track (lower is better), or
     null when it cannot be this bus: too far from its route
     line, running against the direction of travel, or at a
     position its timetable cannot explain (well before departure
     yet mid-route, or implausibly late). The delay term is the
     timetable agreement: a bus a few minutes late is ordinary,
     one running early or very late is not. */
  function rdetScore(cand, track, nowMin){
    var coords = rdetCoordsFor(cand.route, cand.seq, cand.op, cand.cls);
    var pr = rdetProject(coords, track.last.lat, track.last.lng);
    if(!pr) return null;
    if(pr.distM > Math.max(420, (track.last.acc || 30) * 3)) return null;
    var off = rdetOffAtFrac(cand.seq, pr.frac);
    if(off == null) return null;
    var delay = nowMin - (cand.origin + off);
    if(delay < -10 || delay > 40) return null;
    if(delay < -3 && pr.frac > 1.5) return null;
    var headDiff = track.heading != null
      ? rdetAngDiff(track.heading, pr.bearing) : null;
    if(headDiff != null && track.headingMoved >= 80 && headDiff > 100)
      return null;
    var score = pr.distM / 45;
    if(headDiff != null) score += Math.pow(headDiff / 32, 2) * 1.4;
    if(delay < -2) score += 0.875 + (-2 - delay) * 1.1;
    else if(delay > 7) score += 1.375 + (delay - 7) * 0.55;
    else score += Math.abs(delay - 1.5) * 0.25;
    if(track.moved >= 100){
      var pr0 = rdetProject(coords, track.first.lat, track.first.lng);
      if(pr0){
        var dFrac = pr.frac - pr0.frac;
        if(dFrac < -0.25) return null;
        if(dFrac < 0.03) score += 2.5;
      }
    }
    var lastIdx = cand.seq.names.length - 1;
    if(pr.frac >= lastIdx - 0.3 && delay > 12) score += 3;
    /* Standing at a terminus, buses that have just ARRIVED there
       share the spot with the departures the rider is boarding;
       rank the arrivals below the departures while stationary.
       A moving rider near the terminus is unaffected. */
    else if(pr.frac >= lastIdx - 0.3 && track.moved < 100 &&
            (track.speedKmh == null || track.speedKmh < 8)) score += 3;
    return { cand: cand, score: score, distM: pr.distM, frac: pr.frac,
      headDiff: headDiff, delay: delay };
  }
  function rdetDelayLabel(s){
    if(s.delay < -0.5)
      return s.frac < 1
        ? "発車まで約" + Math.max(1, Math.round(-s.delay)) + "分"
        : "定刻より早め";
    if(s.delay <= 1.5) return "定刻どおり";
    return "約" + Math.round(s.delay) + "分遅れ";
  }
  function rdetRender(track, scored){
    var moving = track.moved >= 100 ||
      (track.speedKmh != null && track.speedKmh >= 12 &&
       track.heading != null);
    var status;
    if(!scored.length){
      status = track.elapsedS < 12
        ? "進む方向を確認しています…"
        : "近くを走る候補が見つかりません。バスが動いているときに試してください";
    } else if(moving){
      status = "候補が複数あります。乗っているバスをタップしてください";
    } else {
      status = "止まっている間は候補から選べます。動き出すと自動で見つけます";
    }
    var top = scored.slice(0, 5);
    var sig = status + "|" + top.map(function(s){
      return s.cand.route + "|" + s.cand.origin + "|" + s.cand.dest +
        "|" + Math.round(s.delay) + "|" + Math.floor(s.frac);
    }).join(";");
    if(rdet && rdet.renderSig === sig) return;
    if(rdet) rdet.renderSig = sig;
    rdetSetStatus(status);
    rdetLastScored = top;
    var res = rdetEl("rideDetectResults");
    if(!res) return;
    res.innerHTML = top.map(function(s, i){
      var names = s.cand.seq.names, lastIdx = names.length - 1;
      var nextIdx = Math.min(lastIdx, Math.floor(s.frac) + 1);
      var where = s.frac >= lastIdx - 0.2
        ? names[lastIdx] + "（終点）付近"
        : "次は " + names[nextIdx];
      var sub = fmtMins(s.cand.origin) + " " + names[0] + "発 ・ " +
        where + " ・ " + rdetDelayLabel(s) +
        (s.headDiff != null && s.headDiff <= 35 ? " ・ 進む方向が一致" : "");
      return '<button type="button" class="rdet-cand" data-rdet-idx="' + i +
        '"><span class="route-badge ' + esc(s.cand.cls || "") + '">' +
        esc(routeDisp(s.cand.route)) + '</span><span class="rdet-cand-main">' +
        '<span class="rdet-cand-title">' + esc(s.cand.dest) + 'ゆき</span>' +
        '<span class="rdet-cand-sub">' + esc(sub) + '</span></span>' +
        '<span class="rdet-cand-arrow" aria-hidden="true">›</span></button>';
    }).join("");
  }
  function rdetEvaluate(){
    if(!rdet || !rdet.dataReady || !rdet.fixes.length) return;
    var track = rdetTrack();
    if(!track) return;
    if(!rdet.candidates || Date.now() - rdet.candAt > 45000 ||
       rdetDistM(rdet.candLat, rdet.candLng,
         track.last.lat, track.last.lng) > 1200){
      rdetSetStatus("候補のバスを絞っています…");
      rdet.candidates = rdetCollect(track);
      rdet.candAt = Date.now();
      rdet.candLat = track.last.lat;
      rdet.candLng = track.last.lng;
      rdet.renderSig = "";
    }
    var d = new Date();
    var nowMin = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
    var scored = [];
    rdet.candidates.forEach(function(c){
      var s = rdetScore(c, track, nowMin);
      if(s) scored.push(s);
    });
    scored.sort(function(a, b){ return a.score - b.score; });
    var ded = [];
    scored.forEach(function(s){
      var dup = ded.some(function(x){
        return x.cand.route === s.cand.route &&
          x.cand.dest === s.cand.dest &&
          Math.abs(x.cand.origin - s.cand.origin) <= 2;
      });
      if(!dup) ded.push(s);
    });
    var top = ded[0], second = ded[1];
    var moving = track.moved >= 100 ||
      (track.speedKmh != null && track.speedKmh >= 12 &&
       track.heading != null);
    /* Auto-open only on a clear winner while actually moving:
       standing at a terminus, several departures share the spot,
       and on a frequent headway the neighbouring bus is a real
       possibility — those stay a one-tap list. */
    if(top && moving && top.score <= 7 &&
       (!second || second.score - top.score >= 2.2)){
      rdetOpen(top);
      return;
    }
    rdetRender(track, ded);
  }
  function rdetOpen(scored){
    var cand = scored.cand;
    var lastFix = rdet && rdet.fixes.length
      ? rdet.fixes[rdet.fixes.length - 1] : null;
    rdetStop(false);
    rdetLastScored = [];
    var res = rdetEl("rideDetectResults");
    if(res) res.innerHTML = "";
    var det = rmapBusDetail(cand.b, cand.R,
      cand.b.dpos != null ? cand.b.dpos : cand.b.pos, true);
    det.route = cand.route;
    det.dest = cand.dest;
    det.cls = cand.cls;
    rmapStartRide(det);
    if(rideState){
      rideState.dep.dia = dayType(new Date());
      if(cand.tripId) rideState.dep.tripId = cand.tripId;
      if(cand.op) rideState.dep.op = cand.op;
      rideState.dep._fromDetect = true;
      /* Seed the monitor's GPS pointer with the detection track's
         last fix, so 「つぎは」 is the real next stop from the
         first paint instead of the timetable estimate. */
      if(lastFix && gpsSupported()){
        gpsOnPos({ coords: { latitude: lastFix.lat,
            longitude: lastFix.lng, accuracy: lastFix.acc,
            speed: lastFix.speed, heading: lastFix.heading },
          timestamp: lastFix.ts });
      }
      renderRideMonitor(true);
    }
    rdetSetStatus(routeDisp(cand.route) + " " + cand.dest + "ゆきを見つけました");
  }
  function rdetStop(resetStatus){
    if(!rdet) return;
    if(rdet.watchId != null){
      try { navigator.geolocation.clearWatch(rdet.watchId); } catch(e){}
    }
    if(rdet.timer) clearTimeout(rdet.timer);
    rdet = null;
    var btn = rdetEl("rideDetectBtn");
    if(btn){ btn.textContent = "見つける"; btn.classList.remove("on"); }
    if(resetStatus){
      rdetLastScored = [];
      rdetSetStatus("現在地と進む方向からモニターを表示します");
      var res = rdetEl("rideDetectResults");
      if(res) res.innerHTML = "";
    }
  }
  function rdetTimeout(){
    if(!rdet) return;
    var had = rdetLastScored.length > 0;
    rdetStop(false);
    rdetSetStatus(had
      ? "候補から選んでください。もう一度探すこともできます"
      : "見つけられませんでした。バスが動いているときに、もう一度試してください");
  }
  function rdetOnPos(pos){
    if(!rdet || !pos || !pos.coords) return;
    var c = pos.coords;
    if(c.accuracy != null && c.accuracy > 200 && rdet.fixes.length) return;
    if(!rdet.fixes.length && window.__countArea)
      window.__countArea(c.latitude, c.longitude);
    rdet.fixes.push({ lat: c.latitude, lng: c.longitude,
      acc: c.accuracy || null,
      speed: (c.speed != null && isFinite(c.speed)) ? c.speed : null,
      heading: (c.heading != null && isFinite(c.heading)) ? c.heading : null,
      ts: pos.timestamp || Date.now() });
    if(rdet.fixes.length > 60) rdet.fixes.shift();
    if(!rdet.dataReady){
      rdetSetStatus("現在地を取得しました。路線データを読み込み中…");
      return;
    }
    if(Date.now() - rdet.lastEvalAt < 1200) return;
    rdet.lastEvalAt = Date.now();
    rdetEvaluate();
  }
  function rdetOnErr(e){
    if(!rdet) return;
    if(e && e.code === 1){
      rdetStop(false);
      rdetLastScored = [];
      var res = rdetEl("rideDetectResults");
      if(res) res.innerHTML = "";
      rdetSetStatus("位置情報が許可されていません。設定で許可してください");
    } else if(!rdet.fixes.length){
      rdetSetStatus("位置情報を取得しています…");
    }
  }
  function rdetStart(){
    if(rdet){ rdetStop(true); return; }
    if(rideState) return;
    if(!window.navigator || !navigator.geolocation){
      rdetSetStatus("この環境では位置情報が使えません");
      return;
    }
    rdet = { fixes: [], candidates: null, candAt: 0, candLat: 0,
      candLng: 0, dataReady: false, watchId: null, timer: null,
      lastEvalAt: 0, renderSig: "" };
    var btn = rdetEl("rideDetectBtn");
    if(btn){ btn.textContent = "やめる"; btn.classList.add("on"); }
    var res = rdetEl("rideDetectResults");
    if(res) res.innerHTML = "";
    rdetLastScored = [];
    rdetSetStatus("現在地を取得しています…");
    /* The pattern / timetable data group loads on this tap (the
       same on-demand group the route-map search uses); GPS fixes
       collect meanwhile and evaluation starts when it lands. */
    if(window.__ensureData){
      window.__ensureData(function(){
        if(!rdet) return;
        rdet.dataReady = true;
        rdet.lastEvalAt = Date.now();
        rdetEvaluate();
      });
    } else {
      rdet.dataReady = true;
    }
    try {
      rdet.watchId = navigator.geolocation.watchPosition(
        rdetOnPos, rdetOnErr,
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
    } catch(e){
      rdetStop(false);
      rdetSetStatus("位置情報を開始できませんでした");
      return;
    }
    rdet.timer = setTimeout(rdetTimeout, 90000);
  }
  (function bindRideDetect(){
    var btn = rdetEl("rideDetectBtn");
    if(btn) btn.addEventListener("click", rdetStart);
    var res = rdetEl("rideDetectResults");
    if(res) res.addEventListener("click", function(e){
      var t = e.target && e.target.closest
        ? e.target.closest("[data-rdet-idx]") : null;
      if(!t) return;
      var s = rdetLastScored[+t.getAttribute("data-rdet-idx")];
      if(s) rdetOpen(s);
    });
  })();

  /* Continuous operator gradients (user request 2026-12-07): a
     gradient rail is drawn per stop row, which restarted the
     gradient at every row and made the line look broken. Instead,
     each row's segment now shows its SLICE of one gradient spanning
     the whole list: --grad-len is the distance from the first stop's
     dot centre to the last stop's, and --grad-off shifts each row's
     slice into place (measured from the live layout). */
  function gradSlice(container, rowSel, dotSel){
    if(!container) return;
    var rows = container.querySelectorAll(rowSel);
    if(!rows.length) return;
    var centers = [];
    for(var i = 0; i < rows.length; i++){
      var d = rows[i].querySelector(dotSel);
      if(!d) return;
      var r = d.getBoundingClientRect();
      centers.push(r.top + r.height / 2);
    }
    var top = centers[0], len = centers[centers.length - 1] - top;
    if(len <= 0) return;
    container.style.setProperty("--grad-len", len + "px");
    for(var j = 0; j < rows.length; j++){
      var rr = rows[j].getBoundingClientRect();
      var segTop = (j === 0) ? top : rr.top;
      rows[j].style.setProperty("--grad-off", (-(segTop - top)) + "px");
    }
  }
  function rmapGradSlice(){
    var body = document.getElementById("rmapViewBody");
    if(!body) return;
    var diagram = body.querySelector(".rmap-diagram");
    if(!diagram) return;
    if(!diagram.classList.contains("is-merged")){ gradSlice(diagram, ".rmap-stop", ".rmap-dot"); return; }
    var rows = diagram.querySelectorAll(".rmap-stop");
    if(!rows.length) return;
    var firstDot = rows[0].querySelector(".rmap-rail .rmap-dot");
    var lastDot = rows[rows.length - 1].querySelector(".rmap-rail .rmap-dot");
    if(!firstDot || !lastDot) return;
    var fr = firstDot.getBoundingClientRect(), lr = lastDot.getBoundingClientRect();
    var top = fr.top + fr.height / 2, bot = lr.top + lr.height / 2;
    if(bot - top <= 0) return;
    diagram.style.setProperty("--grad-len", (bot - top) + "px");
    for(var i = 0; i < rows.length; i++){
      var rails = rows[i].querySelectorAll(".rmap-rail");
      for(var k = 0; k < rails.length; k++){
        var cell = rails[k], cr = cell.getBoundingClientRect();
        var dot = cell.querySelector(".rmap-dot");
        if(!dot) continue;
        var dr2 = dot.getBoundingClientRect(), cy = dr2.top + dr2.height / 2;
        cell.style.setProperty("--grad-off-a", (-((cr.top - 6) - top)) + "px");
        cell.style.setProperty("--grad-off-b", (-(cy - top)) + "px");
      }
    }
  }
  function rmapReducedMotion(){
    try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch(e){ return false; }
  }
  function rmapPlaceBuses(animate){
    var body = document.getElementById("rmapViewBody");
    if(!body || !rmapRoute) return;
    /* Smooth bus glide (user request 2026-12-09): on the 30-second
       refresh, remember where each bus icon is on screen right now
       (its mid-glide spot included), so the rebuilt layer below can
       start each surviving bus from that exact spot and glide it
       linearly to its new estimated position over the next refresh
       interval — the buses ride continuously instead of jumping
       every 30 seconds. First placements, resizes and full view
       re-renders pass no flag and snap as before. */
    var glideFrom = null;
    var oldLayer = body.querySelector(".rmap-buslayer");
    if(animate && oldLayer && !rmapReducedMotion()){
      var gDiagram = body.querySelector(".rmap-diagram");
      if(gDiagram){
        var gdRect = gDiagram.getBoundingClientRect();
        var gf = {};
        var oldBuses = oldLayer.querySelectorAll(".rmap-bus");
        for(var ob = 0; ob < oldBuses.length; ob++){
          var orc = oldBuses[ob].getBoundingClientRect();
          gf[oldBuses[ob].getAttribute("data-rmapbus")] = {
            x: orc.left + orc.width / 2 - gdRect.left - gDiagram.clientLeft,
            y: orc.top + orc.height / 2 - gdRect.top - gDiagram.clientTop
          };
        }
        if(Object.keys(gf).length) glideFrom = gf;
      }
    }
    if(oldLayer && oldLayer.parentNode) oldLayer.parentNode.removeChild(oldLayer);
    var diagram = body.querySelector(".rmap-diagram");
    if(!diagram){ rmapRenderBusDetail(); return; }
    rmapGradSlice();
    var buses = rmapCollectBuses();
    rmapBusData = {};
    buses.forEach(function(b){ rmapBusData[b.key] = b; });
    if(rmapSelBusKey && !rmapBusData[rmapSelBusKey]) rmapSelBusKey = null;
    if(!buses.length){ rmapRenderBusDetail(); return; }
    var rows = diagram.querySelectorAll(".rmap-stop");
    if(!rows.length){ rmapRenderBusDetail(); return; }
    var dRect = diagram.getBoundingClientRect();
    var isMergedDiagram = diagram.classList.contains("is-merged");
    function rowCenter(row, sel){
      var elc = row.querySelector(sel);
      if(!elc) return null;
      var r = elc.getBoundingClientRect();
      return { x: r.left + r.width / 2 - dRect.left - diagram.clientLeft, y: r.top + r.height / 2 - dRect.top - diagram.clientTop };
    }
    var centers = [], centersL = [], centersR = [];
    for(var i = 0; i < rows.length; i++){
      centers.push(rowCenter(rows[i], ".rmap-dot"));
      if(isMergedDiagram){
        /* Centre of each side's rail (stop dot, ✕ no-stop badge
           or the rail itself when neither is drawn). */
        centersL.push(rowCenter(rows[i], ".rmap-rail.rail-l .rmap-dot") || rowCenter(rows[i], ".rmap-rail.rail-l .rmap-nostop") || rowCenter(rows[i], ".rmap-rail.rail-l"));
        centersR.push(rowCenter(rows[i], ".rmap-rail.rail-r .rmap-dot") || rowCenter(rows[i], ".rmap-rail.rail-r .rmap-nostop") || rowCenter(rows[i], ".rmap-rail.rail-r"));
      }
    }
    var layer = document.createElement("div");
    layer.className = "rmap-buslayer";
    var items = [];
    buses.forEach(function(b){
      var useCenters = centers;
      if(isMergedDiagram && b.side) useCenters = b.side === "l" ? centersL : centersR;
      var i0 = Math.floor(b.dpos), i1 = Math.min(i0 + 1, useCenters.length - 1), f = b.dpos - i0;
      if(i0 < 0 || !useCenters[i0] || !useCenters[i1]) return;
      var y = useCenters[i0].y + (useCenters[i1].y - useCenters[i0].y) * f;
      items.push({ b: b, x: useCenters[i0].x, y: y, baseY: y });
    });
    /* De-overlap (user request 2026-12-07): buses sharing a rail
       column stack VERTICALLY (never sideways), and every pair
       keeps a minimum vertical gap so the icons never sit on top
       of each other. The gap is kept tight — just enough that the
       23px icons do not overlap, with only a few px between them
       (the earlier 42px gap spread stacked buses too far apart).
       Within a column the buses keep their timetable order: a
       downward pass enforces the gap, then the whole stack is
       shifted so its centre matches the centre of the buses'
       true positions. */
    var BUS_GAP = 23;
    var cols = {};
    items.forEach(function(it){ var k = Math.round(it.x); (cols[k] = cols[k] || []).push(it); });
    Object.keys(cols).forEach(function(k){
      var col = cols[k].sort(function(a, b2){ return a.y - b2.y; });
      if(col.length < 2) return;
      for(var i = 1; i < col.length; i++) if(col[i].y < col[i - 1].y + BUS_GAP) col[i].y = col[i - 1].y + BUS_GAP;
      var shift = (col[0].baseY + col[col.length - 1].baseY) / 2 - (col[0].y + col[col.length - 1].y) / 2;
      col.forEach(function(it){ it.y += shift; });
    });
    var placed = 0;
    var placedEls = [];
    items.forEach(function(it){
      var b = it.b;
      var el = document.createElement("button");
      el.type = "button";
      el.className = "rmap-bus" + (b.isMain ? "" : " is-other") + (b.rt ? " is-rt" : "") + (rmapSelBusKey === b.key ? " is-sel" : "");
      el.setAttribute("data-rmapbus", b.key);
      el.setAttribute("aria-label", b.route + " " + b.dest + "ゆき " + rmapFmtMins(b.origin) + "発のバスの詳細");
      el.title = b.route + " " + b.dest + "ゆき（" + rmapFmtMins(b.origin) + "発）";
      el.style.left = it.x + "px";
      el.style.top = it.y + "px";
      el.innerHTML = '<span class="rmap-bus-ico">' + RMAP_BUS_SVG + '</span>';
      layer.appendChild(el);
      placedEls.push({ el: el, key: b.key, x: it.x, y: it.y, approach: !!(b.rt && b.rt.approach) });
      placed++;
    });
    if(!placed){ rmapRenderBusDetail(); return; }
    diagram.appendChild(layer);
    rmapRenderBusDetail();
    /* Glide step of the smooth-glide above: the detail popup has
       already been anchored at each bus's TARGET spot; now rewind
       every surviving bus to its captured spot and let a 30-second
       linear transition carry it to the target, so at the next
       refresh the cycle continues seamlessly from wherever the
       icon has visibly reached. */
    if(glideFrom){
      /* Typical stop-row spacing, for the long-jump guard below. */
      var rowGap = 0;
      if(centers.length > 1 && centers[0] && centers[centers.length - 1])
        rowGap = Math.abs(centers[centers.length - 1].y - centers[0].y) / (centers.length - 1);
      placedEls.forEach(function(pe){
        var from = glideFrom[pe.key];
        if(!from) return;
        /* Approach-information buses (Odakyu) are placed at
           stop granularity — the icon sits ON the last passed
           stop and switches to the next stop when the data does,
           never interpolating between stops (user report
           2026-12-14: the icons moved diagonally). A jump of more
           than ~3 stop rows (a data correction, not travel) also
           snaps instead of sweeping along the rail. */
        if(pe.approach) return;
        if(rowGap > 0 && Math.abs(from.y - pe.y) > rowGap * 3) return;
        if(Math.abs(from.y - pe.y) < 1) return;
        /* Glide VERTICALLY along the rail only: the icon starts
           on its target rail column (left locked to pe.x) so the
           transition can never cut diagonally across the diagram
           when the captured spot sat on another column. */
        pe.el.style.transition = "none";
        pe.el.style.left = pe.x + "px";
        pe.el.style.top = from.y + "px";
        void pe.el.offsetWidth;
        pe.el.style.transition = "top 30s linear";
        pe.el.style.top = pe.y + "px";
      });
    }
  }
  (function(){
    var form = document.getElementById("rmapForm"), inp = document.getElementById("rmapInput"), sug = document.getElementById("rmapSug");
    var rmapCloseBtnEl = document.getElementById("rmapCloseBtn");
    if(rmapCloseBtnEl) rmapCloseBtnEl.addEventListener("click", function(){ rmapClearSearch(); });
    /* Route-diagram favourites bar (user request 2026-12-21):
       pinned under the search; chips open the diagram, the
       並び替え･削除 edit mode moves / removes them. */
    var rmapFavBarEl = document.getElementById("rmapFavBar");
    if(rmapFavBarEl){
      renderRmapFavBar();
      rmapFavBarEl.addEventListener("click", function(e){
        var t = e.target;
        if(!t || !t.closest) return;
        var edit = t.closest("[data-rmapfav-edit]");
        if(edit){
          rmapFavEditMode = !rmapFavEditMode;
          renderRmapFavBar();
          return;
        }
        var move = t.closest("[data-rmapfav-move]");
        if(move){
          var parts = String(move.getAttribute("data-rmapfav-move")).split(":");
          rmapFavMove(parseInt(parts[0], 10), parseInt(parts[1], 10));
          return;
        }
        var del = t.closest("[data-rmapfav-del]");
        if(del){
          var list = rmapFavLoad();
          var removed = list.splice(parseInt(del.getAttribute("data-rmapfav-del"), 10), 1)[0];
          rmapFavSave(list);
          /* Anonymous route-favourite counting, as in
             rmapFavToggle above. */
          if(removed && window.__countRouteFav){
            var removedLabel = removed.label || removed.route || "";
            window.__countRouteFav(removedLabel,
              list.some(function(f){
                return (f.label || f.route || "") === removedLabel;
              }));
          }
          rmapFavMsg = "";
          renderRmapFavBar();
          return;
        }
        var open = t.closest("[data-rmapfav-open]");
        if(open){
          var fav = rmapFavLoad()[parseInt(open.getAttribute("data-rmapfav-open"), 10)];
          if(window.__waitTop) window.__waitTop.start("rmap");
          setTimeout(function(){
            try { rmapFavOpen(fav); }
            finally { if(window.__waitTop) window.__waitTop.done("rmap"); }
          }, 30);
        }
      });
    }
    if(form && inp){
      bindSugInput(inp, rmapRenderSug, sug);
      form.addEventListener("submit", function(e){
        e.preventDefault();
        cancelSugRender(inp);
        /* Progress bar while the route map is built (user request
           2026-12-15): yield a frame so the bar paints before the
           synchronous catalogue build / diagram render. */
        var q = inp.value.trim();
        if(window.__waitTop) window.__waitTop.start("rmap");
        setTimeout(function(){
          try {
            var hits = rmapSearch(q);
            if(hits.length) rmapOpen(hits[0], 0, null);
            else rmapRenderSug();
          } finally {
            if(window.__waitTop) window.__waitTop.done("rmap");
          }
        }, 30);
      });
    }
    if(sug) sug.addEventListener("click", function(e){
      var b = e.target && e.target.closest ? e.target.closest("[data-rmaproute]") : null;
      if(!b) return;
      cancelSugRender(inp);
      var attr = b.getAttribute("data-rmaproute");
      if(window.__waitTop) window.__waitTop.start("rmap");
      setTimeout(function(){
        try {
          var cat = rmapBuildCatalog();
          var R = rmapRouteByAttr(cat, attr);
          if(R) rmapOpen(R, 0, null);
        } finally {
          if(window.__waitTop) window.__waitTop.done("rmap");
        }
      }, 30);
    });
    var view = document.getElementById("routeMapView");
    /* Route favourite-register button, same one-tap treatment as
       the stop board's ☆ (user report 2026-12-21): commit on
       pointerup under pointer capture so a diagram refresh
       shifting the button cannot swallow the tap, and update
       ONLY the button in place — the old handler rebuilt the
       whole diagram (rmapRenderView) for one ★ flip, which was
       the visible lag. Click stays for keyboard activation,
       suppressed after a pointerup commit. */
    var rmapFavPress = null, rmapFavSuppressClickUntil = 0;
    function rmapFavBtnCommit(favBtn){
      if(!rmapRoute) return;
      rmapFavToggle(rmapRoute);
      var on = rmapFavIsOn(rmapRoute);
      favBtn.classList.toggle("on", on);
      favBtn.setAttribute("aria-pressed", on ? "true" : "false");
      favBtn.textContent = on ? "★ お気に入り系統登録済み" : "☆ お気に入り系統";
      favBtn.setAttribute("aria-label",
        (rmapRoute.label || rmapRoute.route || "") +
        (on ? "をお気に入り系統から外す" : "をお気に入り系統に登録"));
    }
    if(view){
      view.addEventListener("pointerdown", function(e){
        if(e.isPrimary === false) return;
        if(e.pointerType === "mouse" && e.button !== 0) return;
        var b = e.target && e.target.closest ? e.target.closest("[data-rmapfav]") : null;
        if(!b) return;
        rmapFavPress = { id: e.pointerId, x: e.clientX, y: e.clientY, btn: b };
        try{ b.setPointerCapture(e.pointerId); }catch(err){}
      });
      view.addEventListener("pointerup", function(e){
        if(!rmapFavPress || e.pointerId !== rmapFavPress.id) return;
        var dx = e.clientX - rmapFavPress.x, dy = e.clientY - rmapFavPress.y;
        var b = rmapFavPress.btn;
        rmapFavPress = null;
        if(dx * dx + dy * dy > 24 * 24) return;
        rmapFavSuppressClickUntil = Date.now() + 700;
        rmapFavBtnCommit(b);
      });
      view.addEventListener("pointercancel", function(){ rmapFavPress = null; });
    }
    if(view) view.addEventListener("click", function(e){
      var t = e.target;
      if(!t || !t.closest) return;
      var busBtn = t.closest("[data-rmapbus]");
      if(busBtn){
        rmapSelBusKey = busBtn.getAttribute("data-rmapbus");
        rmapBusTimesOpen = false;
        var allB = view.querySelectorAll(".rmap-bus");
        for(var bi2 = 0; bi2 < allB.length; bi2++) allB[bi2].classList.toggle("is-sel", allB[bi2].getAttribute("data-rmapbus") === rmapSelBusKey);
        rmapRenderBusDetail();
        /* Bring the freshly opened popup into view (bug fix
           2026-12-08, user report 「モニター開かない」): the popup is
           anchored beside the bus deep inside the tall diagram, so
           without this scroll its 「このバスに乗ってる」 button often
           sat below the fold and could not be tapped. Only on this
           tap-open — the 30-second refresh rebuild must never yank
           the page while the user is reading.
           The scroll is INSTANT, never smooth (second fix
           2026-12-08, same user report): with a smooth animation
           the button keeps moving while the rider reaches for it,
           and a tap that lands mid-animation is swallowed by the
           scroll on phones — the button looked completely dead.
           An instant jump leaves it sitting still, tappable at
           once. */
        var detP = document.getElementById("rmapBusDetail");
        if(detP) detP.scrollIntoView({ block: "start", behavior: "auto" });
        return;
      }
      if(t.closest("[data-rmapbustimes]")){
        rmapBusTimesOpen = !rmapBusTimesOpen;
        rmapRenderBusDetail();
        return;
      }
      if(t.closest("[data-rmapbusclose]")){
        rmapSelBusKey = null;
        rmapBusTimesOpen = false;
        var selB = view.querySelectorAll(".rmap-bus.is-sel");
        for(var bi3 = 0; bi3 < selB.length; bi3++) selB[bi3].classList.remove("is-sel");
        rmapRenderBusDetail();
        return;
      }
      var rideBtn2 = t.closest("[data-rmapbusride]");
      if(rideBtn2){
        var rdet = rmapBusData[rideBtn2.getAttribute("data-rmapbusride")];
        /* Fallback (bug fix 2026-12-08, user report
           「このバスに乗ってる が無反応」): the popup only ever
           shows the SELECTED bus, so if the key that round-tripped
           through the popup's innerHTML attribute ever fails to
           match a live record, the selected bus's record is the
           same bus — use it instead of silently doing nothing. */
        if(!rdet && rmapSelBusKey) rdet = rmapBusData[rmapSelBusKey];
        if(rdet) rmapStartRide(rdet);
        return;
      }
      var openBtn = t.closest("[data-rmapbusopen]");
      if(openBtn){
        var det = rmapBusData[openBtn.getAttribute("data-rmapbusopen")];
        if(!det && rmapSelBusKey) det = rmapBusData[rmapSelBusKey];
        if(det){
          var cat3 = rmapBuildCatalog();
          var R3 = (cat3.byKey && cat3.byKey[det.routeKey]) || null;
          if(R3){
            var di3 = 0;
            for(var q = 0; q < R3.dirs.length; q++){
              if(R3.dirs[q].seq.names.join("\u0002") === det.seqNames.join("\u0002")){ di3 = q; break; }
            }
            rmapSelBusKey = null;
            rmapOpen(R3, di3, null);
          }
        }
        return;
      }
      var chip = t.closest("[data-rmapchip]");
      if(chip){
        var cat2 = rmapBuildCatalog();
        var oR = rmapRouteByAttr(cat2, chip.getAttribute("data-rmapchip"));
        if(oR){
          var hl = chip.getAttribute("data-rmapchipstop");
          var di = 0;
          if(hl) for(var i = 0; i < oR.dirs.length; i++){ if(oR.dirs[i].seq.names.indexOf(hl) >= 0){ di = i; break; } }
          rmapOpen(oR, di, hl);
        }
        return;
      }
      var gmBtn = t.closest("[data-rmapgmap]");
      if(gmBtn){
        var gid = gmBtn.getAttribute("data-rmapgmap");
        document.documentElement.classList.remove("rmap-on");
        rmapRoute = null;
        if(window.__gmapOpenRouteId) window.__gmapOpenRouteId(gid);
        return;
      }
      var jump = t.closest("[data-rmapjump]");
      if(jump){
        var v = jump.getAttribute("data-rmapjump");
        document.documentElement.classList.remove("rmap-on");
        rmapRoute = null;
        if(v.indexOf("id:") === 0) aiOpenStop(v.slice(3));
        else aiOpenCustomStop(v.slice(5));
        return;
      }
      var favBtn = t.closest("[data-rmapfav]");
      if(favBtn){
        if(Date.now() >= rmapFavSuppressClickUntil) rmapFavBtnCommit(favBtn);
        return;
      }
      var chipsBtn = t.closest("[data-rmapchips]");
      if(chipsBtn){
        var showChips = chipsBtn.getAttribute("data-rmapchips") === "show";
        if(showChips !== rmapShowChips){
          rmapShowChips = showChips;
          var keepY = window.scrollY || 0;
          rmapRenderView();
          window.scrollTo(0, keepY);
        }
        return;
      }
      var otherBtn = t.closest("[data-rmapother]");
      if(otherBtn){
        var showOther = otherBtn.getAttribute("data-rmapother") === "show";
        if(showOther !== rmapShowOtherBuses){
          rmapShowOtherBuses = showOther;
          var keepY2 = window.scrollY || 0;
          rmapRenderView();
          window.scrollTo(0, keepY2);
        }
        return;
      }
      var dirBtn = t.closest("[data-rmapdir]");
      if(dirBtn){
        rmapDir = +dirBtn.getAttribute("data-rmapdir");
        rmapHlName = null;
        rmapRenderView();
        window.scrollTo(0, 0);
        return;
      }
    });
    /* Keep the estimated bus positions fresh while the map is open.
       The refresh passes the glide flag: bus icons slide smoothly
       to their new spots over the interval instead of jumping. */
    setInterval(function(){
      deferWhileTyping("rmapRt", function(){
        if(rmapRoute) rtOnlyKickFor(rmapRoute, rmapRoute.dirs[rmapDir]);
        if(rmapRoute && document.documentElement.classList.contains("rmap-on")){ rmapPlaceBuses(true); rmapRenderRtNote(); }
      });
    }, 30000);
    window.addEventListener("resize", function(){
      if(rmapRoute && document.documentElement.classList.contains("rmap-on")) rmapPlaceBuses();
    });
  })();

      /* Export the bindings the main script references. */
      api.EN_COMP = EN_COMP;
      api.gpsStart = gpsStart;
      api.gpsStop = gpsStop;
      api.renderRideMonitor = renderRideMonitor;
      api.rmKickMapLoad = rmKickMapLoad;
      api.rmapBuildCatalog = rmapBuildCatalog;
      api.rmapBusDetail = rmapBusDetail;
      api.rmapCatalog = rmapCatalog;
      api.rmapCollectBuses = rmapCollectBuses;
      api.rmapDir = rmapDir;
      api.rmapEnrouteFor = rmapEnrouteFor;
      api.rmapHlName = rmapHlName;
      api.rmapMergedModel = rmapMergedModel;
      api.rmapOpen = rmapOpen;
      api.rmapOpenForDep = rmapOpenForDep;
      api.rmapPlaceBuses = rmapPlaceBuses;
      api.rmapRoute = rmapRoute;
      api.rmapRouteByAttr = rmapRouteByAttr;
      api.rmapStartRide = rmapStartRide;
      api.stepBackStop = stepBackStop;
      api.stepFwdStop = stepFwdStop;
      api.toggleGps = toggleGps;
      api.toggleRideView = toggleRideView;
      api.toggleVoice = toggleVoice;
      api.voiceStop = voiceStop;
    }
  });
})();
