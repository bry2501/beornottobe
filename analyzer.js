/* E-Prime analyzer. Pure functions: no DOM, no storage, no network.
   In the browser it defines window.EPrime; in Node, require() returns the same object. */
(function (root) {
  'use strict';

  /* ---------- Word lists from the spec ---------- */
  const BE = new Set(['be','am','is','are','was','were','been','being','art','wast','wert']);
  const S_PRON = new Set(['it','he','she','that','this','what','who','where','there','here','how','when','why','everyone','everybody','someone','somebody','nobody','nothing','something','everything','anything','anyone','one','which','whoever','whatever','life','today','tomorrow','name']);
  const HAS_NEXT = new Set(['been','got','gotten','had']);
  const POSS_NEXT_IS = new Set(['not','a','an','the','very','so','too','really','always','never','just','still','also','now','here','there','in','on','at','over','going','gonna','about','like','quite','rather','pretty','more','less','most','all','both','no','definitely','probably','certainly','clearly','currently','already','only','such','my','your','our','their','his','her']);
  const SUBJ = new Set(['i','you','he','she','it','we','they','this','that','these','those','there','anyone','everyone','someone','anything','everything','something']);
  const WH = new Set(['what','where','who','why','how','when','which','whose','whom']);
  const ADV = new Set(['not','never','always','often','sometimes','usually','also','still','just','really','only','even','already','probably','certainly','definitely','clearly','simply','actually','all','both','now','then','currently','ever','generally','truly','merely','perhaps','maybe','quite','so','too','very','rather','extremely','highly','completely','totally','fully','most','more','less','least','pretty','indeed','largely','mostly','nearly','almost','usually','frequently','rarely','seldom','hardly','barely','obviously','surely','likely','unlikely','absolutely','entirely','particularly','especially','increasingly','deeply','somewhat','fairly','no','longer','yet','again','once','finally','originally','initially','essentially','basically','apparently','supposedly','allegedly','necessarily','sometimes','therefore','thus','however']);
  const PLACE = new Set(['in','on','at','under','over','above','below','behind','beside','besides','near','inside','outside','between','among','within','from','here','there','home','away','upstairs','downstairs','across','around','into','off','out','up','down','abroad','nearby','next','by','beneath','underneath','alongside','atop','onto','throughout','upon','against','beyond','toward','towards','through','back']);
  const DET = new Set(['a','an','the','my','your','his','her','its','our','their','this','that','these','those','one','another','each','every','some','no','any','mine','yours','ours','theirs','hers','me','him','us','them','it','what','who','someone','everyone','nothing','something','everything','anyone','nobody','somebody','everybody','two','three','four','five','six','seven','eight','nine','ten','first','second','third','last','both','either','neither','whatever','whoever','myself','yourself','himself','herself','itself','ourselves','themselves','such','none','part','half','several','many','few','much','all']);
  const INGNOUN = new Set(['thing','something','nothing','everything','anything','king','ring','spring','string','sting','swing','wing','bring','sing','during','morning','evening','building','meeting','wedding','ceiling','feeling','being','darling','clothing','pudding','sibling','awning','herring','shilling','offspring','viking','earring','boring','interesting','amazing','exciting','charming','stunning','outstanding','surprising','disappointing','confusing','fascinating','annoying','terrifying','overwhelming','promising','willing','loving','caring','daring','thrilling','engaging','compelling','rewarding','demanding','challenging','misleading','worrying','alarming','striking','pleasing','soothing','inviting','refreshing','intimidating','inspiring','convincing','tiring','exhausting','frustrating','embarrassing','appealing','fitting','missing','lacking','living','existing','remaining','upcoming','ongoing','outgoing','entertaining','satisfying','worthwhile']);
  const PP = new Set(['known','given','taken','made','done','seen','written','broken','chosen','spoken','told','found','held','built','sent','paid','born','caught','taught','bought','brought','thought','left','lost','meant','kept','put','set','hit','cut','read','run','won','shown','grown','thrown','drawn','driven','eaten','fallen','forgotten','forgiven','frozen','gotten','hidden','ridden','risen','shaken','stolen','sworn','torn','worn','woken','begun','drunk','sung','sunk','swum','rung','sprung','struck','stuck','hung','led','fed','fled','bled','bred','laid','said','sold','sought','felt','dealt','heard','understood','stood','spent','lent','bent','bound','ground','wound','shot','spun','split','spread','shut','burst','cast','cost','hurt','rid','beaten','bitten','blown','flown','sewn','sown','mistaken','undertaken','overtaken','withdrawn','proven','got','beheld','forbidden','overcome','become','slain','sped','spilt','swept','wept','slept','crept','dug','clung','flung','stung','swung','wrung','overlooked','overheard','overthrown','upheld','withheld','misunderstood']);
  const EDADJ = new Set(['sacred','naked','wicked','hundred','rugged','ragged','wretched','crooked','speed','greed','creed','breed','steed','indeed','beloved','kindred','embed','proceed','succeed','exceed']);
  const WATCH = new Set(['seem','seems','seemed','become','becomes','became','becoming','remain','remains','remained']);
  const NOTLY = new Set(['family','only','early','ugly','holy','silly','friendly','lonely','lovely','likely','unlikely','costly','elderly','jolly','daily','weekly','monthly','yearly','lively','deadly','orderly','timely','fly','ally','reply','supply','apply','july','italy']);

  /* ---------- Additions to the spec's lists ---------- */
  // Also catches the contractions people type without an apostrophe.
  const NEG = new Set(["isn't", "aren't", "wasn't", "weren't", "ain't", 'isnt', 'arent', 'wasnt', 'werent', 'aint']);
  const BARE_CONTRACTION = new Set(['youre', 'theyre']);
  ['used', 'tied', 'owed', 'lit', 'woven', 'fought', 'foreseen', 'undone', 'strewn'].forEach(w => PP.add(w));
  // For these, 's marks possession as often as "is" (someone's car, today's news), so treat them like nouns.
  const POSSESSABLE = new Set(['everyone', 'everybody', 'someone', 'somebody', 'nobody', 'anyone', 'one', 'whoever', 'life', 'today', 'tomorrow', 'name']);
  // After a noun's, these mean "is" when no noun follows them (John's ready. / not: John's good friend).
  const PRED_ADJ = new Set(['fine', 'ready', 'happy', 'sad', 'sick', 'ill', 'late', 'early', 'busy', 'free', 'angry', 'afraid', 'alone', 'asleep', 'awake', 'alive', 'dead', 'good', 'bad', 'great', 'wrong', 'right', 'true', 'false', 'sure', 'able', 'due', 'closed', 'open', 'full', 'empty', 'hungry', 'cold', 'hot', 'gone', 'nice', 'safe', 'hard', 'easy', 'funny', 'friendly', 'lovely']);
  const LINKERS = new Set(['and', 'but', 'or', 'because', 'if', 'when', 'to', 'for', 'with', 'about', 'of', 'as', 'than', 'so', 'that', 'today', 'tomorrow', 'now', 'again']);
  const TITLES = new Set(['dr', 'mr', 'mrs', 'ms', 'mx', 'prof', 'st', 'gen', 'rep', 'sen', 'gov', 'capt', 'lt', 'col', 'sgt', 'rev', 'hon', 'vs', 'fig', 'approx']);
  const SOFT_ABBR = new Set(['etc', 'inc', 'ltd', 'co', 'corp', 'jr', 'sr', 'dept', 'est', 'al', 'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec']);
  const MODALS = new Set(['will', 'would', 'can', 'could', 'may', 'might', 'must', 'should', 'shall', "won't", "can't", "couldn't", "wouldn't", "shouldn't", 'has', 'have', 'had', "hasn't", "haven't", "hadn't", 'to', 'used', 'seems', 'seem', 'seemed', 'going', 'is', 'are', 'was', 'were']);
  const NOMINATIVE = new Set(['i', 'you', 'he', 'she', 'it', 'we', 'they', 'there']);
  // An adverb that ends the sentence leaves the verb with no complement: "No, it is not."
  const TRAILING_ADV = new Set(['not', 'never', 'always', 'often', 'sometimes', 'usually', 'also', 'still', 'too', 'probably', 'certainly', 'definitely', 'really', 'actually', 'indeed', 'though', 'however']);
  const BEING_NOUN_BEFORE = new Set(['human', 'living', 'supreme', 'sentient', 'conscious', 'mortal', 'divine', 'supernatural', 'intelligent', 'thinking', 'time', 'a', 'every', 'each', 'another', 'rational', 'social']);

  const norm = s => s.replace(/[’‘]/g, "'").toLowerCase();
  const isCap = s => /^\p{Lu}/u.test(s);
  const isShout = s => s.length > 1 && s === s.toUpperCase();

  /* ---------- Tokenizing ---------- */

  // Returns the index in `gap` where a new sentence begins, or -1 if the sentence carries on.
  function sentenceBreak(gap, prev, prev2, next) {
    const nl = gap.indexOf('\n');
    const m = /[.!?…]["'”’)\]]*\s+/.exec(gap);
    if (!m) return nl < 0 ? -1 : nl + 1;
    if (nl >= 0) return nl < m.index ? nl + 1 : m.index + m[0].length;
    if (/^\.\s+$/.test(gap)) {
      const w = prev.w;
      if (TITLES.has(w)) return -1;
      if (SOFT_ABBR.has(w) && !isCap(next)) return -1;
      if (/^\p{L}$/u.test(w)) {
        if (!isCap(next) || (prev2 && /^(e|i)$/.test(prev2.w) && /^(g|e)$/.test(w))) return -1; // U.S. policy, e.g. Ohio
        if (w !== 'i' && isCap(prev.raw) && (!prev2 || prev.first || (isCap(prev2.raw) && !/^\.$/.test(prev.gap)))) return -1; // J. K. Rowling
      }
    } else if (/^\.\s+\d/.test(gap) && /^(no|vol|ch|pp?|fig|sec)$/.test(prev.w)) return -1; // No. 5
    return m.index + m[0].length;
  }

  function tokenize(text) {
    const re = /\p{L}[\p{L}\p{M}]*(?:['’-]\p{L}[\p{L}\p{M}]*)*/gu;
    const skip = [];
    for (const m of text.matchAll(/(?:https?:\/\/|www\.)\S+|\S+@\S+\.\w+/gi)) skip.push([m.index, m.index + m[0].length]);
    const toks = [], sentences = [];
    let m, last = 0, s = 0;
    while ((m = re.exec(text))) {
      const start = m.index, end = start + m[0].length;
      const gap = text.slice(last, start);
      const prev = toks[toks.length - 1];
      let first = !prev;
      if (prev) {
        const at = sentenceBreak(gap, prev, toks[toks.length - 2], m[0]);
        if (at >= 0) {
          sentences[sentences.length - 1].end = last + at;
          sentences.push({ start: last + at, end: text.length });
          first = true;
        }
      } else sentences.push({ start: 0, end: text.length });
      while (s < skip.length && skip[s][1] <= start) s++;
      toks.push({ raw: m[0], w: norm(m[0]), start, end, gap, first, sent: sentences.length - 1, skip: s < skip.length && start >= skip[s][0] });
      last = end;
    }
    // Trim each range to its visible text, without list bullets or heading marks.
    for (const r of sentences) {
      const body = text.slice(r.start, r.end);
      const lead = /^\s*(?:(?:[-*•>#]+)\s+)*/.exec(body)[0].length;
      const nl = body.slice(lead).indexOf('\n');
      const stop = nl < 0 ? body.length : lead + nl;
      r.end = r.start + body.slice(0, stop).trimEnd().length;
      r.start += lead;
      r.question = /\?["'”’)\]]*$/.test(text.slice(r.start, r.end));
    }
    return { toks, sentences };
  }

  /* ---------- Classifying ---------- */

  const tail = w => (w.includes('-') ? w.split('-').pop() : w);
  const isIng = w => w === 'being' || (w.endsWith('ing') && w.length > 4 && !INGNOUN.has(w));
  const isPart = w => PP.has(w) || (/^(?:re|over|under|mis)/.test(w) && PP.has(w.replace(/^(?:re|over|under|mis)/, ''))) ||
    (w.endsWith('ed') && w.length > 4 && !EDADJ.has(w));
  const isAdv = w => ADV.has(w) || (w.endsWith('ly') && w.length > 4 && !NOTLY.has(w));
  const isPlural = w => /[^su]s$/.test(w) && !w.endsWith('is') && !w.includes("'") && w.length > 3 && !isAdv(w) && !PLACE.has(w);

  // Picks a category from the word at index j, the first one after the verb and any subject.
  function judge(toks, i, j) {
    const t = toks[i];
    const same = k => k < toks.length && toks[k].sent === t.sent;
    const start = j;
    while (same(j) && isAdv(toks[j].w) && same(j + 1) && !/\d/.test(toks[j + 1].gap)) {
      if (toks[j].w === 'no' && toks[j + 1].w !== 'longer') break; // "is no joke" names a thing
      j++;
    }
    const n = toks[j], w = tail(n.w), n2 = same(j + 1) ? toks[j + 1] : null;
    const out = category => ({ category, complement: j });
    if (/\d/.test(n.gap) && (j > start || j === i + 1)) return out('identity'); // is 40 miles
    if (TRAILING_ADV.has(w) && !n2) return out('existence');
    if (w === 'to') return out(n2 && (DET.has(n2.w) || PLACE.has(n2.w)) ? 'location' : 'modal');
    if ((w === 'going' || w === 'about') && n2 && n2.w === 'to') return out('modal');
    if (/^(?:or|and|but|nor)$/.test(w)) return out('existence'); // to be or not to be
    if (isIng(w)) return out('progressive');
    if (isPart(w)) return out('passive');
    if (w === 'like' || w === 'as') return out('predication');
    if (PLACE.has(w)) return out('location');
    if (DET.has(w) || WH.has(w) || w === 'whether' || w.endsWith("'s") || (isCap(n.raw) && n.w !== 'i' && !isShout(t.raw))) return out('identity');
    // Bare plurals name a class: "Whales are mammals", "They are good friends".
    if (/^(?:are|were|aren't|weren't)$|'re$/.test(t.w) &&
      (isPlural(w) || (n2 && n2.gap === ' ' && !PRED_ADJ.has(n2.w) && isPlural(n2.w)))) return out('identity');
    return out('predication');
  }

  // `wh` holds the question word when the verb hangs off it, as in "what's".
  function classify(toks, i, text, sentence, contraction, wh) {
    const t = toks[i];
    const same = k => k >= 0 && k < toks.length && toks[k].sent === t.sent;
    const prev = same(i - 1) ? toks[i - 1].w : null;
    const plain = (category, extra) => ({ category, complement: -1, inverted: false, ...extra });
    if (!contraction) {
      // "there are", "there really is", "there will not be", "there have been"
      let k = i - 1;
      while (same(k) && (isAdv(toks[k].w) || MODALS.has(toks[k].w))) k--;
      if (same(k) && (toks[k].w === 'there' || (toks[k].w === 'here' && k === i - 1))) return judgeRest('existence');
    }
    function judgeRest(category) {
      return same(i + 1) ? { ...judge(toks, i, i + 1), category, inverted: false } : plain(category);
    }

    if (!wh && !contraction && WH.has(prev)) wh = prev;
    const opens = !contraction && (t.first || /["“‘(]$/.test(t.gap));
    let j = i + 1, inverted = false;
    if (same(j) && SUBJ.has(toks[j].w) && toks[j].gap === ' ' &&
      (opens || (wh && (!contraction || NOMINATIVE.has(toks[j].w))) || (sentence.question && !contraction && NOMINATIVE.has(toks[j].w)))) {
      if (toks[j].w === 'there') return plain('existence', { inverted: true });
      j++; inverted = true;
    }

    const after = text.slice(t.end, t.end + 3);
    const stopsHere = !inverted && (/^\s*[.!?;)]/.test(after) || /^,["”]/.test(after));
    if (!same(j) || stopsHere) {
      if (/\d/.test(text.slice(toks[j - 1].end, sentence.end)) && !stopsHere) return plain('identity', { inverted }); // The total is 300.
      if (wh === 'where' || wh === 'when') return plain('location', { inverted });
      if (wh === 'how') return plain('predication', { inverted });
      return plain(wh || inverted ? 'identity' : 'existence', { inverted });
    }

    // Questions with a noun subject: look past the subject for the real complement.
    const n = toks[j];
    if (sentence.question && !inverted && (opens || wh) && (DET.has(n.w) || isCap(n.raw))) {
      let e = j;
      while (same(e + 1)) e++;
      if (wh) {
        const end = toks[e].w;
        if (e > j + 1 && (isIng(end) || isPart(end))) return { ...judge(toks, i, e), inverted: true };
        if (wh === 'where' || wh === 'when') return plain('location', { inverted: true });
      } else if (e > j) {
        for (let k = DET.has(n.w) ? j + 2 : j + 1; k <= e; k++) {
          const w = tail(toks[k].w);
          if (isIng(w) || isPart(w) || PLACE.has(w) || DET.has(w) || w === 'to') return { ...judge(toks, i, k), inverted: true };
        }
        return plain('predication', { inverted: true });
      }
    }
    return { ...judge(toks, i, j), inverted };
  }

  /* ---------- Deciding whether a word counts as "to be" ---------- */

  // Returns null for a word that isn't a form of "to be", else how sure we feel and why.
  function detect(toks, i, text) {
    const t = toks[i], w = t.w;
    const same = k => k >= 0 && k < toks.length && toks[k].sent === t.sent;
    const prev = same(i - 1) ? toks[i - 1] : null, next = same(i + 1) ? toks[i + 1] : null;
    const sure = extra => ({ confidence: 'sure', contraction: false, negative: false, ...extra });

    if (BE.has(w)) {
      if (w === 'art' || w === 'wast' || w === 'wert') { // "art" usually names paintings, not "thou art"
        return [i - 2, i - 1, i + 1, i + 2].some(k => same(k) && toks[k].w === 'thou') ? sure() : null;
      }
      if (w === 'am') { // 10 am, AM radio
        if (/\d\s?$/.test(t.gap)) return null;
        if (t.raw === 'AM' && !(prev && isShout(prev.raw)) && !(prev && prev.w === 'i') && !(next && next.w === 'i')) return null;
      }
      if (w === 'being' && prev && BEING_NOUN_BEFORE.has(prev.w) && !(next && isPart(next.w))) {
        return sure({ confidence: 'maybe', reason: 'noun' });
      }
      return sure();
    }
    if (NEG.has(w)) {
      if (/^ain'?t$/.test(w) && next && HAS_NEXT.has(next.w)) return null; // ain't got = hasn't got
      return sure({ negative: true });
    }
    if (w === 'tis' || w === 'twas') return /['’‘]$/.test(t.gap) ? sure({ contraction: true }) : null;
    if (/'(?:re|m)$/.test(w) && w !== "ma'm" || BARE_CONTRACTION.has(w)) return sure({ contraction: true });
    if (!w.endsWith("'s") || w === "let's") return null;

    // What follows an 's decides between is, has and possession.
    const base = w.slice(0, -2);
    let k = i + 1;
    if (WH.has(base) && same(k) && NOMINATIVE.has(toks[k].w)) k++;
    while (same(k) && isAdv(toks[k].w)) k++;
    const main = same(k) ? toks[k].w : '';
    if (HAS_NEXT.has(main) || main === 'become') return null; // it's always been = it has always been
    const yes = extra => sure({ contraction: true, ...extra });
    if (base === 'there' || base === 'here') return yes();
    if (S_PRON.has(base) && !POSSESSABLE.has(base)) {
      const obj = same(k + 1) && toks[k + 1].gap === ' ' ? toks[k + 1].w : '';
      // "She's written a book" probably means "has written".
      return isPart(main) && DET.has(obj) && !WH.has(base) ? yes({ confidence: 'maybe', reason: 'has' }) : yes();
    }
    if (!next || /[.!?,;:)]/.test(next.gap) || next.w === 'own') return null;
    const n = next.w;
    const maybe = yes({ confidence: 'maybe', reason: 's' });
    if (POSS_NEXT_IS.has(n)) return n === 'very' && same(i + 2) && toks[i + 2].w === 'own' ? null : maybe;
    if ((isIng(n) && n !== 'being') || (n.endsWith('ed') && n.length > 4 && !EDADJ.has(n))) return maybe;
    if (PRED_ADJ.has(n) || PP.has(n)) {
      const n2 = same(i + 2) ? toks[i + 2] : null;
      if (!n2 || /[^\s]/.test(n2.gap) || PLACE.has(n2.w) || LINKERS.has(n2.w)) return maybe;
    }
    return null;
  }

  /**
   * Finds every form of "to be" in `text`.
   * opts.watch: also report stand-ins (seems, becomes, remains).
   * Returns { hits, words, sentences, ranges }. Each hit has
   *   start, end, text, category, sentence (index into ranges),
   *   confidence: 'sure' | 'maybe' | 'watch',
   *   reason: why a "maybe" needs a check ('s', 'has' or 'noun'),
   * plus contraction, negative, inverted and complement (offset of the word it
   * was judged by, or -1), which the rewrite drafts use.
   */
  function analyze(text, opts = {}) {
    const { toks, sentences } = tokenize(text);
    const hits = [];
    toks.forEach((t, i) => {
      if (t.skip) return;
      const at = { start: t.start, end: t.end, text: t.raw, sentence: t.sent };
      const d = detect(toks, i, text);
      if (d) {
        const base = d.contraction ? t.w.replace(/'\w+$/, '') : '';
        const c = base === 'there' || base === 'here'
          ? { category: 'existence', complement: i + 1 < toks.length && toks[i + 1].sent === t.sent ? i + 1 : -1, inverted: false }
          : classify(toks, i, text, sentences[t.sent], d.contraction, WH.has(base) ? base : null);
        hits.push({ ...at, ...d, ...c, complement: c.complement < 0 ? -1 : toks[c.complement].start });
      } else if (opts.watch && WATCH.has(t.w)) {
        hits.push({ ...at, category: 'watch', confidence: 'watch', complement: -1 });
      }
    });
    return { hits, words: toks.length, sentences: sentences.length, ranges: sentences };
  }

  /* ---------- Rewrite drafts ---------- */

  // [he ___s, they ___, past, past participle, -ing]
  const VERBS = {
    serve: ['serves as', 'serve as', 'served as', 'served as', 'serving as'],
    count: ['counts as', 'count as', 'counted as', 'counted as', 'counting as'],
    look: ['looks', 'look', 'looked', 'looked', 'looking'],
    feel: ['feels', 'feel', 'felt', 'felt', 'feeling'],
    sound: ['sounds', 'sound', 'sounded', 'sounded', 'sounding'],
    exist: ['exists', 'exist', 'existed', 'existed', 'existing'],
    sit: ['sits', 'sit', 'sat', 'sat', 'sitting'],
    stay: ['stays', 'stay', 'stayed', 'stayed', 'staying'],
    lie: ['lies', 'lie', 'lay', 'lain', 'lying'],
    keep: ['keeps', 'keep', 'kept', 'kept', 'keeping'],
    get: ['gets', 'get', 'got', 'gotten', 'getting'],
  };
  const SWAPS = { identity: ['count', 'serve'], predication: ['look', 'feel', 'sound'], existence: ['exist'], location: ['sit', 'stay', 'lie'], progressive: ['keep'], passive: ['get'] };
  const FORM = { is: 0, "'s": 0, am: 1, are: 1, be: 1, "'re": 1, "'m": 1, was: 2, were: 2, been: 3, being: 4 };
  // Adverbs that move in front of the new verb: "is never crowded" -> "never gets crowded".
  const MOVES = new Set(['never', 'always', 'often', 'sometimes', 'usually', 'also', 'still', 'just', 'only', 'already', 'probably', 'certainly', 'definitely', 'clearly', 'simply', 'actually', 'now', 'currently', 'generally', 'rarely', 'seldom', 'frequently', 'finally', 'originally', 'initially', 'traditionally']);

  /**
   * Offers versions of the hit's sentence with a legal verb swapped in.
   * Returns [{ verb, sentence }]; empty when a plain swap would break the grammar
   * (questions, negatives, archaic forms).
   */
  function drafts(text, result, hit) {
    const range = result.ranges[hit.sentence];
    const tense = FORM[hit.contraction ? (/['’](?:s|re|m)$/i.exec(hit.text) || [''])[0].replace('’', "'").toLowerCase() : hit.text.toLowerCase()];
    if (tense === undefined || hit.negative || hit.inverted || hit.confidence === 'watch' || hit.reason === 'noun' || hit.reason === 'has') return [];
    const subject = hit.contraction ? hit.text.replace(/['’]\w+$/, '') + ' ' : '';
    if (/^(?:what|who|where|how|when|why|which)\s$/i.test(subject)) return [];
    const build = (verb, middle, resume) => {
      let put = subject + middle + verb;
      if (hit.start === range.start && !subject) put = put[0].toUpperCase() + put.slice(1);
      return { verb, sentence: text.slice(range.start, hit.start) + put + text.slice(resume, range.end) };
    };

    if (hit.category === 'modal') {
      if (tense > 1 || /^be$/i.test(hit.text)) return [];
      const m = /^\s+(going to|about to|to)\b/i.exec(text.slice(hit.end, range.end));
      if (!m) return [];
      const verb = { to: 'must', 'going to': 'will', 'about to': 'will soon' }[m[1].toLowerCase()];
      return [build(verb, '', hit.end + m[0].length)];
    }

    let resume = hit.end, middle = '';
    if (hit.complement >= 0) {
      const between = text.slice(hit.end, hit.complement);
      if (/\bnot\b|\bno\b/i.test(between)) return [];
      let m;
      while ((m = /^\s+([a-z]+)(?=\s)/i.exec(text.slice(resume, hit.complement))) && MOVES.has(m[1].toLowerCase())) {
        middle += m[1] + ' ';
        resume += m[0].length;
      }
    }
    const before = text.slice(range.start, hit.start);
    if (hit.category === 'existence' && (/\bhere\s*$/i.test(before) || /^here\s$/i.test(subject))) return [];
    if (hit.category === 'identity' && (hit.complement < 0 || /^(?:that|what|how|why|when|where|who|which|whether|no)\b/i.test(text.slice(hit.complement)))) return [];
    if (hit.category === 'predication' && /^as\b/i.test(text.slice(hit.complement))) return [];
    const verbs = hit.category === 'location' && subject && !/^it /i.test(subject) ? ['stay'] : SWAPS[hit.category]; // people stay; things sit or lie
    return verbs.map(v => build(VERBS[v][tense], middle, resume));
  }

  const api = { analyze, drafts, CORE: ['identity', 'predication'], ORDER: ['identity', 'predication', 'existence', 'location', 'progressive', 'passive', 'modal', 'watch'] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EPrime = api;
})(typeof self !== 'undefined' ? self : this);
