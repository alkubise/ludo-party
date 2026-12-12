/*
 * Ludo Party – shared catalog: skins, themes, emoji categories and effects.
 * Loaded by the Node server (to validate input) and by the browser (to build the UI),
 * so both sides always agree on what is allowed.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Catalog = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var THEMES = ['classic', 'wood', 'neon', 'royal', 'ocean', 'desert', 'iraq', 'saudi', 'turkey', 'uae', 'egypt', 'morocco'];   // board themes (local to each player)
  var CLASSIC_PAWNS = ['classic', 'crown', 'gem', 'orb', 'rook'];          // original abstract shapes
  var CHARACTERS = ['king', 'cat', 'bird', 'car', 'robot', 'fox'];         // cartoon characters (seen by everyone)
  var COUNTRY_PAWNS = ['flag_iraq', 'flag_saudi', 'flag_turkey', 'flag_uae', 'flag_egypt', 'flag_morocco']; // flag pawns (seen by everyone)
  var PAWNS = CLASSIC_PAWNS.concat(CHARACTERS).concat(COUNTRY_PAWNS);      // pawn shapes (seen by everyone)
  var FINISHES = ['glossy', 'matte', 'gold', 'chrome', 'glass', 'neon'];   // pawn materials (seen by everyone)
  var DICES = ['ivory', 'neon', 'wood', 'iraq', 'saudi', 'turkey', 'uae', 'egypt', 'morocco'];            // dice skins (seen by everyone)
  // Room-title frames are colour rings around the pawns. All are free from level 1.
  // The last four are seasonal: the picker only offers the one that matches the
  // current season, so the ring changes with the calendar instead of the shop.
  var FRAMES = ['none', 'ember', 'iraq', 'saudi', 'turkey', 'uae', 'egypt', 'morocco', 'snow', 'bloom', 'sun', 'leaf'];
  var FRAME_COLORS = {
    none: null, ember: '#fb923c', iraq: '#c41e3a', saudi: '#1a7a3d', turkey: '#c41e3a', uae: '#00732f', egypt: '#ce1126', morocco: '#c1272d',
    snow: '#bfdbfe', bloom: '#f9a8d4', sun: '#fcd34d', leaf: '#f59e0b'
  };
  var SEASONAL_FRAMES = { winter: 'snow', spring: 'bloom', summer: 'sun', autumn: 'leaf' };
  function seasonOf(date) {
    var m = (date || new Date()).getMonth();
    if (m === 11 || m <= 1) return 'winter';
    if (m <= 4) return 'spring';
    if (m <= 7) return 'summer';
    return 'autumn';
  }
  function seasonalFrame(date) { return SEASONAL_FRAMES[seasonOf(date)]; }
  // Cosmetic gifts: an admin sends one to a player or the whole room. No gameplay effect.
  var GIFTS = [
    { id: 'chest', emoji: '🎁' }, { id: 'crown', emoji: '👑' }, { id: 'gem', emoji: '💎' },
    { id: 'trophy', emoji: '🏆' }, { id: 'coins', emoji: '💰' }, { id: 'heart', emoji: '💖' }
  ];
  // Local member ornaments: whitelisted so admin edits can never inject markup.
  var NAME_COLORS = ['#a16207', '#15803d', '#2563eb', '#be123c', '#7c3aed', '#0f766e'];
  var NAME_BADGES = ['👑', '🏆', '🎖️', '⭐', '🌟', '💎', '🔥', '🎩', '🛡️', '🧠', '🎯', '🏅'];
  var NAME_TITLES = ['البطل', 'أسطورة', 'مستشار', 'VIP', 'نجم', 'حارس', 'فائز', 'متميز'];
  var DEFAULT_SKIN = { pawn: 'classic', finish: 'glossy', dice: 'ivory', frame: 'none' };
  var DEFAULT_STYLE = { theme: 'classic', pawn: 'classic', finish: 'glossy', dice: 'ivory', frame: 'none' };

  // Every cosmetic is playable from the first match. The maps stay as one
  // validation source for the client and the server, not as a progress wall.
  var UNLOCK = {
    theme: { classic: 1, wood: 1, neon: 1, royal: 1, ocean: 1, desert: 1, iraq: 1, saudi: 1, turkey: 1, uae: 1, egypt: 1, morocco: 1 },
    pawn: { classic: 1, crown: 1, gem: 1, orb: 1, rook: 1, king: 1, cat: 1, bird: 1, car: 1, robot: 1, fox: 1, flag_iraq: 1, flag_saudi: 1, flag_turkey: 1, flag_uae: 1, flag_egypt: 1, flag_morocco: 1 },
    finish: { glossy: 1, matte: 1, gold: 1, chrome: 1, glass: 1, neon: 1 },
    dice: { ivory: 1, neon: 1, wood: 1, iraq: 1, saudi: 1, turkey: 1, uae: 1, egypt: 1, morocco: 1 },
    frame: { none: 1, ember: 1, iraq: 1, saudi: 1, turkey: 1, uae: 1, egypt: 1, morocco: 1, snow: 1, bloom: 1, sun: 1, leaf: 1 }
  };

  var EMOJI_CATS = [
    { id: 'faces', icon: '😀', list: ['😂', '😎', '😡', '😱', '😭', '🤯', '😍', '🥳', '😴', '🤔', '😇', '😈', '🥶', '🤪', '😤', '🙄', '😅', '🤩', '😏', '🥺', '🤡', '💀', '👻', '👽'] },
    { id: 'love', icon: '❤️', list: ['❤️', '💔', '💙', '💚', '💛', '🧡', '💜', '💖', '💯', '😘', '🌹', '💋'] },
    { id: 'hands', icon: '👏', list: ['👏', '👍', '👎', '🙏', '💪', '👋', '🤝', '✌️', '🤞', '👀', '🙌', '🤌'] },
    { id: 'fun', icon: '🎉', list: ['🎉', '🔥', '👑', '🏆', '🎲', '🎯', '💎', '🎁', '⭐', '🌟', '💥', '⚡', '🍀', '🏁', '🚀', '💣', '🎈', '🍿', '💰', '☕'] },
    { id: 'animals', icon: '🦁', list: ['🦁', '🐯', '🐼', '🦊', '🐸', '🐙', '🦄', '🐲', '🦅', '🐬', '🐱', '🐶', '🐒', '🦉', '🐢', '🦈'] }
  ];
  // Animated reaction behaviours; anything not listed floats up like a balloon.
  var EFFECTS = {
    burst: ['🎉', '🥳', '💥', '🔥', '⭐', '🌟', '⚡', '🏆', '👑'],
    rain: ['❤️', '😍', '💎', '🍀', '💖', '💙', '💚', '💛', '🧡', '💜', '🎈', '💰', '🌹', '💋'],
    shake: ['😡', '🤯', '😤', '😱', '💣'],
    spin: ['🎲', '🎯', '🤪', '🌟']
  };
  var EMOJIS = [];
  EMOJI_CATS.forEach(function (c) { c.list.forEach(function (e) { if (EMOJIS.indexOf(e) < 0) EMOJIS.push(e); }); });

  function effectOf(e) {
    var keys = Object.keys(EFFECTS);
    for (var i = 0; i < keys.length; i++) if (EFFECTS[keys[i]].indexOf(e) >= 0) return keys[i];
    return 'float';
  }
  function frameOf(id) {
    return FRAMES.indexOf(id) >= 0 ? id : 'none';
  }
  function giftOf(id) {
    for (var i = 0; i < GIFTS.length; i++) if (GIFTS[i].id === id) return GIFTS[i];
    return null;
  }
  // Returns a clean skin object, or null when something is not in the catalog. Missing fields use the defaults.
  function cleanSkin(s) {
    if (s == null) return { pawn: DEFAULT_SKIN.pawn, finish: DEFAULT_SKIN.finish, dice: DEFAULT_SKIN.dice, frame: DEFAULT_SKIN.frame };
    if (typeof s !== 'object') return null;
    var out = { pawn: s.pawn == null ? DEFAULT_SKIN.pawn : s.pawn, finish: s.finish == null ? DEFAULT_SKIN.finish : s.finish, dice: s.dice == null ? DEFAULT_SKIN.dice : s.dice, frame: s.frame == null ? DEFAULT_SKIN.frame : s.frame };
    if (PAWNS.indexOf(out.pawn) < 0 || FINISHES.indexOf(out.finish) < 0 || DICES.indexOf(out.dice) < 0 || FRAMES.indexOf(out.frame) < 0) return null;
    return out;
  }

  return {
    THEMES: THEMES, CLASSIC_PAWNS: CLASSIC_PAWNS, CHARACTERS: CHARACTERS, COUNTRY_PAWNS: COUNTRY_PAWNS, PAWNS: PAWNS,
    FINISHES: FINISHES, DICES: DICES, FRAMES: FRAMES, FRAME_COLORS: FRAME_COLORS, GIFTS: GIFTS, UNLOCK: UNLOCK,
    SEASONAL_FRAMES: SEASONAL_FRAMES, seasonOf: seasonOf, seasonalFrame: seasonalFrame,
    NAME_COLORS: NAME_COLORS, NAME_BADGES: NAME_BADGES, NAME_TITLES: NAME_TITLES,
    DEFAULT_SKIN: DEFAULT_SKIN, DEFAULT_STYLE: DEFAULT_STYLE,
    EMOJI_CATS: EMOJI_CATS, EMOJIS: EMOJIS, EFFECTS: EFFECTS, effectOf: effectOf, giftOf: giftOf, frameOf: frameOf, cleanSkin: cleanSkin,
    QUICK_CHAT: 12, AVATAR_COUNT: 40, BOT_AVATAR: 11
  };
});
