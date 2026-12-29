import { horseCare } from './stable-care.js?care=2';
import * as T from '/vendor/three.module.js';
import { acquireMount, disposeTree, prepareRide } from './stable-models.js?stable=2';

// Order follows the contact sheet rendered from the original horse meshes.
const horses = [
  ['original', 'حارس التاج', 'Crown Guard'],
  ['sapphire', 'الياقوت الأزرق', 'Sapphire'],
  ['emerald', 'الزمرّد', 'Emerald'],
  ['amethyst', 'الجمشت', 'Amethyst'],
  ['tangerine', 'شعلة البرتقال', 'Tangerine'],
  ['fuchsia', 'الفوشيا', 'Fuchsia'],
  ['turquoise', 'الفيروز', 'Turquoise'],
  ['lime', 'الليموني', 'Lime'],
  ['bordeaux', 'العنّابي', 'Bordeaux'],
  ['pearl', 'اللؤلؤ', 'Pearl'],
  ['onyx', 'العقيق الأسود', 'Onyx'],
  ['meadow', 'جواد المروج', 'Meadow'],
  ['royal-lion', 'الأسد الملكي', 'Royal Lion'],
  ['dragon-realm', 'مملكة التنين', 'Dragon Realm'],
  ['midnight-blaze', 'لهيب الليل', 'Midnight Blaze'],
  ['silver-mist', 'الضباب الفضي', 'Silver Mist'],
  ['rose-dawn', 'الفجر الوردي', 'Rose Dawn'],
  ['azure-storm', 'العاصفة الزرقاء', 'Azure Storm'],
  ['ivory-sultan', 'سلطان العاج', 'Ivory Sultan']
];
const moves = [
  ['Idle', 'وقوف', 'Idle'], ['Idle_Playful', 'مرح', 'Play'],
  ['Walk', 'مشي', 'Walk'], ['Gallop', 'ركض', 'Gallop'], ['Rear', 'رفع القوائم', 'Rear']
];

function showroom(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .05, 20);
  camera.position.set(0, 1.08, 4.5);
  camera.lookAt(0, .39, 0);
  scene.add(new T.HemisphereLight(0xfff1de, 0xc29178, 1.55));
  function light(hex, strength, x, y, z) {
    const lamp = new T.DirectionalLight(hex, strength);
    lamp.position.set(x, y, z);
    scene.add(lamp);
    return lamp;
  }
  const key = light(0xffe2be, 2.25, -1.5, 3.6, 2.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera, { left: -1.45, right: 1.45, top: 1.45, bottom: -1.45, far: 10 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = .003;
  light(0xb4d7ff, 2.3, 1.3, 2.2, -2.5);
  light(0xffb870, .65, 2, 1, 2);
  const ground = new T.Mesh(new T.PlaneGeometry(4,4), new T.ShadowMaterial({opacity:.46}));
  ground.receiveShadow = true;
  ground.rotation.x = -Math.PI/2;
  ground.position.y = -.003;
  scene.add(ground);
  const gradient = document.createElement('canvas');
  gradient.width = gradient.height = 128;
  const ctx = gradient.getContext('2d');
  const shadow = ctx.createRadialGradient(64,64,0,64,64,64);
  shadow.addColorStop(0,'rgba(28,10,4,.68)');
  shadow.addColorStop(1,'rgba(28,10,4,0)');
  ctx.fillStyle = shadow;
  ctx.fillRect(0,0,128,128);
  const shade = new T.Mesh(new T.PlaneGeometry(.74,1.34),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(gradient), transparent: true, depthWrite: false }));
  shade.rotation.x = -Math.PI/2;
  const pivot = new T.Group();
  pivot.add(shade);
  scene.add(pivot);
  pivot.rotation.y = -.91;
  pivot.visible = false;
  const room = new T.TextureLoader().load('/assets/stable/v1/hall.webp');
  room.colorSpace = T.SRGBColorSpace;
  room.mapping = T.EquirectangularReflectionMapping;
  scene.environment = room;
  scene.environmentIntensity = .78;
  let zoom = 1, feeding = false;
  function fit() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!(w && h)) return;
    renderer.setPixelRatio(window.devicePixelRatio || 1);
    renderer.setSize(w, h, false);
    const span = feeding ? Math.max(1.68,1.19*h/w) : Math.max(1.56, 1.45*h/w)/zoom;
    // Preserve the contact point on the floor in portrait and landscape.
    camera.top = span * (feeding ? .65 : .75) - .39;
    camera.bottom = -span * (feeding ? .35 : .25) - .39;
    camera.right = span * w / h / 2;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(fit);
  observer.observe(canvas);
  fit();
  const magnify = value => { zoom = T.MathUtils.clamp(value,.8,1.48); fit(); };
  canvas.onwheel = e => { e.preventDefault(); if(!feeding) magnify(zoom - e.deltaY*.001); };
  return {
    pivot, camera,
    focusFood(value) { feeding=value; fit(); },
    zoom: step => magnify(zoom + step),
    draw: () => renderer.render(scene, camera),
    dispose() {
      observer.disconnect();
      key.shadow.dispose();
      disposeTree(scene);
      room.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}

export function openStable({ trial, equip }) {
  const en = document.documentElement.lang.startsWith('en');
  const tr = (ar, english) => en ? english : ar;
  const label = row => row[en ? 2 : 1];
  const dialog = document.createElement('dialog');
  dialog.id = 'cx-stable';
  dialog.dir = en ? 'ltr' : 'rtl';
  dialog.setAttribute('aria-labelledby','stable-title');
  dialog.innerHTML = [
    '<div class="st-header"><button class="st-close">×</button><strong id="stable-title"></strong><b></b></div>',
    '<div class="st-stage"><canvas></canvas>',
    '<button class="st-nav st-prev" dir="ltr">‹</button><button class="st-nav st-next" dir="ltr">›</button>',
    '<div class="st-view"><button class="st-minus">−</button><button class="st-plus">+</button><button class="st-toggle"></button></div>',
    '<div class="st-load" role="status"><span></span><button hidden></button></div>',
    '<div class="st-label"><strong aria-live="polite"></strong><span></span></div></div>',
    '<div class="st-panel"><div class="st-moves"></div><div class="st-list"></div>',
    '<div class="st-actions"><button class="st-equip"></button><button class="st-remove" hidden></button></div>',
    '<p class="st-note" role="status"></p></div>'
  ].join('');
  const $ = sel => dialog.querySelector(sel);
  const title = (sel, ar, english) => $(sel).setAttribute('aria-label',tr(ar, english));
  title('.st-close','رجوع','Back');
  title('.st-prev','الحصان السابق','Previous horse');
  title('.st-next','الحصان التالي','Next horse');
  title('.st-plus','تكبير','Zoom in');
  title('.st-minus','تصغير','Zoom out');
  $('#stable-title').textContent = tr('الإسطبل الملكي','Royal Stable');
  $('.st-label span').textContent = tr('المس الحصان لملاطفته • اسحب أفقيًا للتدوير','Touch to pet • Swipe to turn');
  const loading = $('.st-load'), retry = $('.st-load button'), use = $('.st-equip');
  const remove = $('.st-remove');
  remove.textContent = tr('إلغاء التجهيز','Unequip');
  let saved = true;
  retry.textContent = tr('إعادة المحاولة','Retry');
  let index = Math.max(0, horses.findIndex(row => row[0] === trial()));
  let current, care, view, frame, last, elapsed = 0, action = 0, closed = false, ticket = 0;
  let paused = !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  function pause(value) {
    paused = value;
    $('.st-toggle').textContent = value ? '▶' : 'Ⅱ';
    $('.st-toggle').setAttribute('aria-label', value ? tr('تشغيل','Play') : tr('إيقاف مؤقت','Pause'));
  }
  function buttons(rows, selector, fn) {
    return rows.map((row, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', label(row));
      b.title = label(row);
      b.onclick = () => fn(i);
      $(selector).append(b);
      return b;
    });
  }
  const movesUI = buttons(moves, '.st-moves', i => {
    care?.reset();
    action = i;
    elapsed = 0;
    pause(false);
    refresh();
  });
  movesUI.forEach((b,i) => { b.textContent = label(moves[i]); });
  const portraits = buttons(horses, '.st-list', choose);
  portraits.forEach((b,i) => {
    const pic = document.createElement('i');
    pic.style.backgroundPosition = (i%5)*25+'% '+Math.floor(i/5)*100/3+'%';
    b.append(pic);
  });
  function refresh() {
    const id = trial();
    const chosen = id === horses[index][0];
    $('.st-header b').textContent = (index+1)+' / '+horses.length;
    $('.st-label strong').textContent = label(horses[index]);
    movesUI.forEach((b,i) => b.setAttribute('aria-pressed', i === action));
    portraits.forEach((b,i) => {
      b.setAttribute('aria-pressed', i === index);
      b.toggleAttribute('data-used', id === horses[i][0]);
    });
    remove.hidden = !id;
    use.textContent = chosen ? tr('تأكيد والعودة','Confirm & return') : tr('تجهيز مع الفارس والعودة','Equip with rider & return');
    $('.st-note').textContent = !saved ? tr('تعذّر الحفظ على الجهاز. التغيير متاح في هذه الصفحة فقط.','Storage unavailable. Change applies to this page only.')
      : chosen ? tr('مجهّز مع الفارس للكلاسيك والباتل على هذا الجهاز','Equipped with rider for Classic and Battle on this device')
      : tr('اختر حصانًا لتجهيزه مجانًا على هذا الجهاز','Select a horse to equip it for free on this device');
  }
  function showError(err) {
    loading.hidden = retry.hidden = false;
    $('.st-load span').textContent = view ? tr('تعذّر تحميل الحصان.','Unable to load this horse.')
      : tr('يتطلب العرض دعم WebGL 2.','WebGL 2 is required.');
    console.warn('Stable preview', err);
  }
  // Persist the tap before starting a preview. Opening, retrying and late
  // loader completions must never write an older choice over the user's tap.
  function choose(i) {
    const next = (i + horses.length) % horses.length;
    saved = equip(horses[next][0]);
    if (next === index) refresh();
    else select(next);
  }
  // Coalesce rapid taps. Never decode the whole herd into GPU memory.
  let busy = false;
  async function select(i) {
    index = (i+horses.length)%horses.length;
    const request = ++ticket;
    care?.dispose();
    care = null;
    current?.dispose();
    current = null;
    loading.hidden = false;
    retry.hidden = true;
    $('.st-load span').textContent = tr('جارٍ تجهيز الحصان…','Preparing horse…');
    portraits[index].scrollIntoView({ block:'nearest', inline:'center' });
    refresh();
    if (busy) return;
    busy = true;
    try {
      if (!view) {
        view = showroom($('canvas'));
        frame = requestAnimationFrame(tick);
      }
      view.pivot.visible = false;
      const asset = await acquireMount(horses[index][0]);
      if (closed || request !== ticket) { asset.dispose(); return; }
      current = asset;
      elapsed = 0;
      view.pivot.add(asset.model);
      view.pivot.visible = true;
      care = horseCare($('.st-stage'), asset.model, view.camera, view.pivot, () => {
        if (action !== 0) { action = 0; elapsed = 0; refresh(); }
      }, tr, view.focusFood);
      loading.hidden = true;
      refresh();
    } catch (err) {
      if (!closed && request === ticket) showError(err);
    } finally {
      busy = false;
      if (!closed && ticket !== request) select(index);
    }
  }
  function tick(now) {
    if (closed) return;
    if (current) {
      const dt = last ? Math.min((now-last)/1000, .1) : 0;
      if (!paused) elapsed += dt;
      care?.restore();
      const name = moves[action][0];
      const playful = care?.playful();
      if (playful) current.sample('Idle_Playful', playful.time, playful.weight);
      else current.sample(name, elapsed / current.duration(name) % 1);
      care?.update(dt);
    }
    last = now;
    view.draw();
    frame = requestAnimationFrame(tick);
  }
  $('.st-prev').onclick = () => choose(index-1);
  $('.st-next').onclick = () => choose(index+1);
  $('.st-minus').onclick = () => view?.zoom(-.15);
  $('.st-plus').onclick = () => view?.zoom(.15);
  $('.st-toggle').onclick = () => pause(!paused);
  retry.onclick = () => select(index);
  $('.st-close').onclick = () => dialog.close();
  use.onclick = () => {
    choose(index);
    if (saved) dialog.close();
  };
  remove.onclick = () => {
    saved = equip(null);
    refresh();
  };
  dialog.onclose = () => {
    closed = true;
    cancelAnimationFrame(frame);
    care?.dispose();
    care = null;
    current?.dispose();
    view?.dispose();
    dialog.remove();
    prepareRide(trial());
  };
  document.body.append(dialog);
  dialog.showModal();
  pause(paused);
  select(index);
}
