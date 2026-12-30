"use strict";
const data=document.createElement("script");
data.id="crownix-data";
data.type="application/json";
data.textContent=JSON.stringify(window.CrownixPackageData);
document.body.append(data);
(function runtime() {
        "use strict";

        // CROWNIX_RESPONSIVE_RUNTIME_V2

        const bundle = JSON.parse(
            document.getElementById("crownix-data").textContent
        );

        const stage = document.getElementById("stage");
        const status = document.getElementById("status");
        const screenSelect = document.getElementById("screen-select");

        fabric.FabricObject.customProperties = [
            "studioName",
            "assetName",
            "studioFilters",
            "studioResponsive",
            "studioAnimation","studioMotionPreset",
            "studioInteraction",
            "studioBinding","studioProgress","studioLocaleKey","studioDesignTokens","studioLocaleMaxWidth","studioComponentStates","studioComponentState"
        ];

            const BASE_W = 1080;
    const BASE_H = 1920;

    const ar = () =>
        document.documentElement.dataset.studioLang !== "en";

    const tr = (en,arabic) => ar() ? arabic : en;

    const presets = [
        ["Small phone","هاتف صغير",320,568,0,0],
        ["Android","أندرويد",360,800,24,24],
        ["Samsung S24 Ultra","سامسونج S24 Ultra",412,915,32,24],
        ["iPhone","آيفون",390,844,47,34],
        ["iPhone Pro Max","آيفون برو ماكس",430,932,59,34],
        ["Foldable","هاتف قابل للطي",884,1104,24,24],
        ["Tablet","جهاز لوحي",768,1024,24,20],
        ["Tablet landscape","لوحي أفقي",1024,768,20,20],
        ["Desktop HD","كمبيوتر HD",1366,768,0,0],
        ["Desktop FHD","كمبيوتر FHD",1920,1080,0,0]
    ];

    const anchors = [
        ["tl","Top left","أعلى اليسار",0,0],
        ["tc","Top center","أعلى المنتصف",.5,0],
        ["tr","Top right","أعلى اليمين",1,0],
        ["cl","Center left","وسط اليسار",0,.5],
        ["cc","Center","المنتصف",.5,.5],
        ["cr","Center right","وسط اليمين",1,.5],
        ["bl","Bottom left","أسفل اليسار",0,1],
        ["bc","Bottom center","أسفل المنتصف",.5,1],
        ["br","Bottom right","أسفل اليمين",1,1]
    ];

    fabric.FabricObject.customProperties = [
        ...new Set([
            ...(fabric.FabricObject.customProperties || []),
            "studioResponsive"
        ])
    ];

    function inferAnchor(object) {
        const point = object.getCenterPoint();

        const x = point.x < BASE_W/3
            ? "l" : point.x > BASE_W*2/3 ? "r" : "c";

        const y = point.y < BASE_H/3
            ? "t" : point.y > BASE_H*2/3 ? "b" : "c";

        return y+x;
    }

    function isBackground(object) {
        const name = String(
            object.assetName || object.studioName || ""
        );

        return /bg_castle|background/i.test(name) &&
            object.getScaledWidth() >= BASE_W*.8 &&
            object.getScaledHeight() >= BASE_H*.8;
    }

    function rules(object) {
        const fallback = {
            anchor:inferAnchor(object),
            sizing:isBackground(object) ? "cover" : "uniform",
            safe:!isBackground(object),
            clamp:false,
            minScale:0,
            maxScale:4
        };

        return {
            ...fallback,
            ...(object.studioResponsive || {})
        };
    }

    function clamp(value,min,max) {
        return Math.max(min,Math.min(max,value));
    }

    function layoutObject(object,viewport) {
        const r = rules(object);

        const w = viewport.width;
        const h = viewport.height;

        // P03: landscape composition for the exported main menu only.
        const name = String(object.assetName || object.studioName || "");
        const key = name.replace(/^battle_island_v1_/, "").replace(/\.webp$/, "");
        const slots = {
            battle_island:[.50,.49,.44,.67], dragon_blue:[.22,.38,.30,.42],
            dragon_red:[.78,.38,.30,.42], bar_aveter:[.13,.11,.24,.17],
            hud_gold_container:[.79,.08,.16,.10], hud_gem_container:[.92,.08,.14,.10],
            memory_cards:[.50,.73,.32,.23], logo_crownix:[.50,.12,.30,.22],
            btn_classic:[.22,.88,.24,.22], btn_battle:[.50,.88,.24,.22],
            btn_online:[.78,.88,.24,.22], icon_shop:[.07,.66,.12,.19],
            icon_battle_pass:[.93,.66,.12,.19]
        };
        if (w > h * 1.15 && slots[key]) {
            const slot = slots[key];
            const top = r.safe ? viewport.top : 0;
            const usable = Math.max(1,h-top-(r.safe ? viewport.bottom : 0));
            const scale = Math.min(w*slot[2]/Math.max(1,object.getScaledWidth()),
                usable*slot[3]/Math.max(1,object.getScaledHeight()));
            object.set({scaleX:object.scaleX*scale,scaleY:object.scaleY*scale});
            object.setPositionByOrigin(new fabric.Point(w*slot[0],top+usable*slot[1]),"center","center");
            object.setCoords();
            return;
        }
        // Keep HUD text aligned with the corresponding landscape artwork.
        const hud = {"Player name":[.15,.095],"Level":[.09,.145],"XP progress":[.15,.128],"Gold":[.81,.08],"Gems":[.94,.08]};
        if (w > h*1.15 && hud[name]) {
            const top = viewport.top, usable = Math.max(1,h-top-viewport.bottom);
            const scale = Math.min(w/1080,usable/850);
            object.set({scaleX:object.scaleX*scale,scaleY:object.scaleY*scale});
            object.setPositionByOrigin(new fabric.Point(w*hud[name][0],top+usable*hud[name][1]),"center","center");
            object.setCoords(); return;
        }
        const safeTop = r.safe ? viewport.top : 0;
        const safeBottom = r.safe ? viewport.bottom : 0;

        const usableH = h-safeTop-safeBottom;

        const anchor = anchors.find(
            a=>a[0]===r.anchor
        ) || anchors[4];

        const ax = anchor[3];
        const ay = anchor[4];

        const original = object.getCenterPoint();

        const originalW = object.getScaledWidth();
        const originalH = object.getScaledHeight();

        let scale = Math.min(
            w/BASE_W,
            usableH/BASE_H
        );

        if (r.sizing==="width") {
            scale = w/BASE_W;
        }

        if (r.sizing==="height") {
            scale = usableH/BASE_H;
        }

        if (r.sizing==="cover") {
            scale = Math.max(
                w/Math.max(1,originalW),
                usableH/Math.max(1,originalH)
            );
        }

        if (r.sizing==="fixed") {
            scale = 1;
        }

        const minimum = Number.isFinite(r.minScale)
            ? Math.max(0,r.minScale) : 0;

        const maximum = Number.isFinite(r.maxScale)
            ? Math.max(minimum,r.maxScale) : 4;

        scale = clamp(scale,minimum,maximum);

        const offsetX = original.x-BASE_W*ax;
        const offsetY = original.y-BASE_H*ay;

        let x = w*ax+offsetX*scale;
        let y = safeTop+usableH*ay+offsetY*scale;

        if (r.sizing==="cover") {
            x = w/2;
            y = safeTop+usableH/2;
        }

        object.set({
            scaleX:object.scaleX*scale,
            scaleY:object.scaleY*scale
        });

        object.setPositionByOrigin(
            new fabric.Point(x,y),
            "center","center"
        );

        object.setCoords();

        if (r.clamp && r.sizing!=="cover") {
            const b = object.getBoundingRect();

            let dx = 0;
            let dy = 0;

            if (b.width <= w) {
                if (b.left < 0) dx = -b.left;

                if (b.left+b.width > w) {
                    dx = w-b.left-b.width;
                }
            }

            if (b.height <= usableH) {
                if (b.top < safeTop) {
                    dy = safeTop-b.top;
                }

                if (b.top+b.height > h-safeBottom) {
                    dy = h-safeBottom-b.top-b.height;
                }
            }

            object.set({
                left:object.left+dx,
                top:object.top+dy
            });

            object.setCoords();
        }

        return object;
    }



        const display = new fabric.StaticCanvas(
            document.getElementById("game"),
            {
                width:1080,
                height:1920,
                enableRetinaScaling:true,
                renderOnAddRemove:false
            }
        );

        const probe = document.createElement("div");

        probe.style.cssText = `
            position:fixed;
            visibility:hidden;
            pointer-events:none;
            padding-top:env(safe-area-inset-top,0px);
            padding-bottom:env(safe-area-inset-bottom,0px);
            padding-left:env(safe-area-inset-left,0px);
            padding-right:env(safe-area-inset-right,0px);
        `;

        document.body.append(probe);

        const toolbar = screenSelect.parentElement;

        const immersive = document.createElement("button");

        immersive.type = "button";
        immersive.textContent = "Full screen";
        immersive.style.cssText = `
            color:#ffe4b1;
            background:#30291e;
            border:1px solid #a88c5b;
            border-radius:4px;
            padding:5px 10px;
            cursor:pointer;
        `;

        toolbar.append(immersive);

        const exit = document.createElement("button");

        exit.type = "button";
        exit.textContent = "Exit preview";
        exit.hidden = true;

        exit.style.cssText = `
            position:fixed;
            top:12px;
            right:12px;
            z-index:1000;
            color:white;
            background:#151515cc;
            border:1px solid #777;
            border-radius:5px;
            padding:8px;
            cursor:pointer;
        `;

        document.body.append(exit);

        let current = null;
        let busy = false;
        let pending = null;
        let resizeTimer = null;
        let fullscreen = false;
        let lastViewport = "";

        // CROWNIX_INTERACTIVE_RUNTIME_V3
        // CROWNIX_MOTION_RUNTIME_V6

        const motionNames = new Set([
            "fade-in","fade-out",
            "slide-up","slide-down",
            "slide-left","slide-right",
            "zoom-in","pulse","float",
            "rotate","glow","shake","bounce"
        ]);

        let lastMotionFrame = -Infinity;

        const motionFrameInterval = 1000/30;

        function normalizeMotion(raw) {
            if (!raw || typeof raw!=="object") {
                return null;
            }

            const name = raw.name || raw.type;

            if (!motionNames.has(name)) {
                return null;
            }

            if (!["load","click","hover"].includes(raw.trigger)) {
                return null;
            }

            return {
                ...raw,
                name,
                duration:Math.max(
                    100,
                    Math.min(20000,Number(raw.duration)||800)
                ),
                delay:Math.max(
                    0,
                    Math.min(20000,Number(raw.delay)||0)
                ),
                repeat:Math.max(
                    1,
                    Math.min(100,Math.floor(Number(raw.repeat)||1))
                ),
                infinite:raw.infinite===true
            };
        }

        const animated = new Map();
        const running = new Map();
        const dataValues = Object.create(null);
        const navigationHistory = [];

        const motionPreference = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        );

        let frame = 0;
        let hovered = null;
        let pressed = null;

        const allowedActions = new Set([
            "screen.open",
            "game.play",
            "game.classic",
            "game.battle",
            "game.store",
            "game.armory",
            "game.royalPass",
            "game.quests",
            "game.rewards",
            "game.profile",
            "game.settings",
            "game.friends",
            "game.ranking",
            "game.back"
        ]);

        const allowedBindings = new Set([
            "player.name",
            "player.level",
            "player.gold",
            "player.gems",
            "player.xp",
            "player.xpGoal",
            "player.wins",
            "quests.completed",
            "pass.level"
        ]);

        function visitObjects(objects,callback) {
            for (const object of objects) {
                callback(object);

                if (typeof object.getObjects==="function") {
                    visitObjects(
                        object.getObjects(),callback
                    );
                }
            }
        }

        function baseline(object) {
            return {
                left:object.left,
                top:object.top,
                scaleX:object.scaleX,
                scaleY:object.scaleY,
                angle:object.angle,
                opacity:object.opacity,
                shadow:object.shadow
            };
        }

        function resetObject(object) {
            const original = animated.get(object);

            if (!original) return;

            object.set(original);
            object.setCoords();
            object.dirty = true;
        }

        function clearAnimations() {
            cancelAnimationFrame(frame);

            frame = 0;

            for (const object of animated.keys()) {
                resetObject(object);
            }

            running.clear();
            animated.clear();

            lastMotionFrame = -Infinity;

            hovered = null;
            pressed = null;
        }

        function easeProgress(value,mode) {
            if (mode==="ease-in") {
                return value*value;
            }

            if (mode==="ease-out") {
                return 1-(1-value)*(1-value);
            }

            if (
                mode==="ease-in-out" ||
                mode==="ease"
            ) {
                return value*value*(3-2*value);
            }

            return value;
        }

        function animateObject(object,progress,config) {
            const base = animated.get(object);

            if (!base) return;

            const p = easeProgress(
                progress,config.easing
            );

            const wave = Math.sin(p*Math.PI);
            const cycle = Math.sin(p*Math.PI*2);

            const distance = Math.max(
                4,display.getHeight()*.018
            );

            const values = {...base};

            switch (config.name) {
                case "fade-in":
                    values.opacity = base.opacity*p;
                    break;

                case "fade-out":
                    values.opacity = base.opacity*(1-p);
                    break;

                case "slide-up":
                    values.top += distance*(1-p);
                    values.opacity *= p;
                    break;

                case "slide-down":
                    values.top -= distance*(1-p);
                    values.opacity *= p;
                    break;

                case "slide-left":
                    values.left += distance*(1-p);
                    values.opacity *= p;
                    break;

                case "slide-right":
                    values.left -= distance*(1-p);
                    values.opacity *= p;
                    break;

                case "zoom-in":
                    values.scaleX *= .75+.25*p;
                    values.scaleY *= .75+.25*p;
                    values.opacity *= p;
                    break;

                case "pulse":
                    values.scaleX *= 1+.08*wave;
                    values.scaleY *= 1+.08*wave;
                    break;

                case "float":
                    values.top -= distance*.5*wave;
                    break;

                case "rotate":
                    values.angle += 360*p;
                    break;

                case "glow":
                    values.shadow = new fabric.Shadow({
                        color:"rgba(214,165,76,.85)",
                        blur:18*wave,
                        offsetX:0,
                        offsetY:0
                    });
                    break;

                case "shake":
                    values.left += distance*.25*
                        Math.sin(p*Math.PI*6)*wave;
                    break;

                case "bounce":
                    values.top -= distance*
                        Math.abs(cycle);
                    break;
            }

            object.set(values);
            object.setCoords();
            object.dirty = true;
        }

        function tick(now) {
            frame = 0;

            if (document.hidden) return;

            if (now-lastMotionFrame < motionFrameInterval-2) {
                if (running.size) {
                    frame = requestAnimationFrame(tick);
                }

                return;
            }

            lastMotionFrame = now;

            let changed = false;

            for (const [object,state] of running) {
                const config = state.config;

                const duration = Math.max(
                    100,
                    Math.min(
                        20000,
                        Number(config.duration)||800
                    )
                );

                const delay = Math.max(
                    0,
                    Math.min(
                        20000,
                        Number(config.delay)||0
                    )
                );

                const elapsed = now-state.started-delay;

                if (elapsed<0) continue;

                const repeat = config.infinite
                    ? Infinity
                    : Math.max(
                        1,
                        Math.min(
                            100,
                            Number(config.repeat)||1
                        )
                    );

                if (elapsed>=duration*repeat) {
                    resetObject(object);

                    if (config.name==="fade-out") {
                        object.set("opacity",0);
                    }

                    running.delete(object);

                    if (config.name!=="fade-out") {
                        animated.delete(object);
                        restoreComponentState(object);
                    }

                    changed = true;
                    continue;
                }

                animateObject(
                    object,
                    (elapsed%duration)/duration,
                    config
                );

                changed = true;
            }

            if (changed) {
                display.renderAll();
            }

            if (running.size) {
                frame = requestAnimationFrame(tick);
            }
        }

        function startAnimation(object,trigger) {
            const config = normalizeMotion(object.studioAnimation);

            if (
                !config ||
                config.name==="none" ||
                config.trigger!==trigger ||
                motionPreference.matches
            ) {
                return;
            }

            if (isBlocked(object)) return;

            if (!animated.has(object)) {
                animated.set(object,baseline(object));
            }

            resetObject(object);

            running.set(object,{
                config,
                started:performance.now()
            });

            if (!frame && !document.hidden) {
                frame = requestAnimationFrame(tick);
            }
        }

        // CROWNIX_DYNAMIC_BINDINGS_V1

        const bindingBaselines=new WeakMap();

        function bindingBaseline(object){
            if(!bindingBaselines.has(object)){
                bindingBaselines.set(object,{
                    fontSize:object.fontSize,
                    scaleX:object.scaleX,
                    scaleY:object.scaleY,
                    left:object.left,
                    top:object.top,
                    width:object.width,
                    visible:object.visible
                });
            }

            return bindingBaselines.get(object);
        }

        function markBindingDirty(object){
            while(object){
                object.dirty=true;
                object.setCoords?.();
                object=object.group;
            }
        }

        function numericData(key){
            if(!Object.hasOwn(dataValues,key)){
                return null;
            }

            const value=dataValues[key];

            if(
                typeof value!=="number" &&
                (
                    typeof value!=="string" ||
                    !value.trim()
                )
            )return null;

            const n=Number(value);

            return Number.isFinite(n)?n:null;
        }

        function formatNumber(value){
            return new Intl.NumberFormat(
                "en-US",{
                    maximumFractionDigits:0
                }
            ).format(value);
        }

        function applyBindings(){
            visitObjects(
                display.getObjects(),
                object=>{
                    const binding=object.studioBinding;
                    const progress=object.studioProgress;

                    if(
                        binding &&
                        allowedBindings.has(binding.key) &&
                        typeof object.text==="string"
                    ){
                        const base=bindingBaseline(object);

                        let value="—";

                        if(Object.hasOwn(
                            dataValues,binding.key
                        )){
                            value=String(
                                dataValues[binding.key]
                            );

                            if(!value.trim())value="—";

                            if(binding.format==="number"){
                                const n=numericData(
                                    binding.key
                                );

                                value=n===null
                                    ?"—"
                                    :formatNumber(n);
                            }

                            if(binding.format==="xp"){
                                const xp=numericData(
                                    "player.xp"
                                );

                                const goal=numericData(
                                    "player.xpGoal"
                                );

                                value=(
                                    xp!==null &&
                                    goal!==null &&
                                    goal>0
                                )
                                    ?formatNumber(xp)+
                                     " / "+
                                     formatNumber(goal)+
                                     " XP"
                                    :"—";
                            }

                            if(value!=="—"){
                                value=
                                    String(binding.prefix||"")+
                                    value+
                                    String(binding.suffix||"");
                            }
                        }

                        object.set({
                            fontSize:base.fontSize,
                            scaleX:base.scaleX,
                            scaleY:base.scaleY,
                            text:value
                        });

                        object.initDimensions?.();

                        const limit=Number(
                            binding.maxWidth
                        );

                        if(
                            Number.isFinite(limit) &&
                            limit>0
                        ){
                            const width=Math.max(
                                1,object.width
                            );

                            const factor=Math.min(
                                1,limit/width
                            );

                            object.set(
                                "fontSize",
                                Math.max(
                                    1,
                                    base.fontSize*factor
                                )
                            );

                            object.initDimensions?.();
                        }

                        markBindingDirty(object);
                    }

                    if(
                        progress &&
                        progress.value==="player.xp" &&
                        progress.maximum==="player.xpGoal"
                    ){
                        const base=bindingBaseline(object);

                        const xp=numericData(
                            progress.value
                        );

                        const goal=numericData(
                            progress.maximum
                        );

                        const ratio=(
                            xp!==null &&
                            goal!==null &&
                            goal>0
                        )
                            ?Math.max(
                                0,Math.min(1,xp/goal)
                            )
                            :0;

                        const full=Number(
                            progress.fullWidth
                        );

                        if(
                            Number.isFinite(full) &&
                            full>0 &&
                            base.width>0
                        ){
                            const width=base.width*Math.abs(base.scaleX)*ratio;

                            const originalWidth=
                                base.width*
                                Math.abs(base.scaleX);

                            object.set({
                                scaleX:Math.max(
                                    .00001,
                                    width/base.width
                                ),

                                left:base.left-
                                    originalWidth/2+
                                    width/2,

                                visible:
                                    base.visible!==false &&
                                    ratio>0
                            });

                            markBindingDirty(object);
                        }
                    }
                }
            );

            display.requestRenderAll();
        }

        function setData(values) {
            if (!values || typeof values!=="object") {
                return;
            }

            for (const key of allowedBindings) {
                if (
                    !Object.prototype.hasOwnProperty.call(
                        values,key
                    )
                ) {
                    continue;
                }

                const value = values[key];

                if(value===null || value===undefined){
                    delete dataValues[key];
                    continue;
                }

                if (
                    typeof value==="string" ||
                    (
                        typeof value==="number" &&
                        Number.isFinite(value)
                    )
                ) {
                    dataValues[key] =
                        typeof value==="string"
                            ? value.slice(0,250)
                            : value;
                }
            }

            applyBindings();
        }

        const localeData = bundle.localization || {
            language:"ar",
            dictionary:{}
        };

        let gameLanguage =
            localeData.language==="en"?"en":"ar";

        function applyLocale() {
            visitObjects(
                display.getObjects(),
                object=>{
                    const key = object.studioLocaleKey;

                    if (
                        !key ||
                        typeof object.text!=="string" ||
                        !Object.prototype.hasOwnProperty.call(
                            localeData.dictionary||{},key
                        )
                    ) return;

                    const entry = localeData.dictionary[key];

                    if (
                        !Array.isArray(entry) ||
                        entry.length!==2
                    ) return;

                    object.set({
                        text:String(
                            entry[gameLanguage==="ar"?0:1]
                        ),
                        direction:gameLanguage==="ar"
                            ?"rtl":"ltr"
                    });

                    if (object.studioLocaleMaxWidth>0) {
                        object.set({
                            fontFamily:gameLanguage==="ar"
                                ?"Tahoma":"Georgia"
                        });

                        object.set("scaleX",Math.min(
                            1,
                            object.studioLocaleMaxWidth /
                            Math.max(1,object.width)
                        ));
                    }
                    object.setCoords();
                    object.dirty = true;

                    if (object.group) {
                        object.group.dirty = true;
                    }
                }
            );

            document.documentElement.lang = gameLanguage;

            display.requestRenderAll();
        }

        function setLanguage(value) {
            gameLanguage = value==="en"?"en":"ar";

            applyLocale();

            applyBindings();

            localeButton.textContent =
                gameLanguage==="ar"?"English":"العربية";
        }

        const localeButton = document.createElement("button");

        localeButton.type = "button";

        localeButton.textContent =
            gameLanguage==="ar"?"English":"العربية";

        localeButton.style.cssText = `
            color:#ffe4b1;
            background:#30291e;
            border:1px solid #a88c5b;
            border-radius:4px;
            padding:5px 10px;
            cursor:pointer;
        `;

        localeButton.onclick = ()=>{
            setLanguage(
                gameLanguage==="ar"?"en":"ar"
            );
        };

        toolbar.append(localeButton);

        function activateScreen() {
            applyLocale();
            applyBindings();

            for (const object of display.getObjects()) {
                if (object.visible!==false) {
                    startAnimation(object,"load");
                }
            }
        }

        // CROWNIX_COMPONENT_STATES_V5

        const componentBaselines = new WeakMap();

        function stateEnabled(object) {
            return object?.studioComponentStates?.enabled===true;
        }

        function isBlocked(object) {
            return stateEnabled(object) &&
                ["disabled","loading"].includes(
                    object.studioComponentState
                );
        }

        function stateNumber(value,fallback,min,max) {
            const number = Number(value);

            return Number.isFinite(number)
                ? Math.min(max,Math.max(min,number))
                : fallback;
        }

        function paintState(object,state) {
            if (!stateEnabled(object)) return;

            const config = object.studioComponentStates;

            // Avoid competing with the animation engine.
            if (running.has(object)) return;

            if (!componentBaselines.has(object)) {
                componentBaselines.set(
                    object,
                    baseline(object)
                );
            }

            const base = componentBaselines.get(object);

            const values = {
                opacity:base.opacity,
                scaleX:base.scaleX,
                scaleY:base.scaleY,
                shadow:base.shadow
            };

            switch (state) {
                case "hover":
                    values.opacity *= stateNumber(
                        config.hoverOpacity,1,.1,1
                    );
                    break;

                case "pressed":
                    const scale = stateNumber(
                        config.pressedScale,.96,.8,1
                    );

                    if (!motionPreference.matches) {
                        values.scaleX *= scale;
                        values.scaleY *= scale;
                    }
                    break;

                case "selected":
                    values.shadow = new fabric.Shadow({
                        color:/^#[0-9a-f]{6}$/i.test(
                            config.glowColor||""
                        ) ? config.glowColor : "#D4AF37",

                        blur:stateNumber(
                            config.glowBlur,16,0,50
                        ),

                        offsetX:0,
                        offsetY:0
                    });
                    break;

                case "disabled":
                    values.opacity *= stateNumber(
                        config.disabledOpacity,.45,.1,1
                    );
                    break;

                case "loading":
                    values.opacity *= stateNumber(
                        config.loadingOpacity,.65,.1,1
                    );
                    break;
            }

            object.set(values);
            object.setCoords();
            object.dirty = true;

            display.requestRenderAll();
        }

        function restoreComponentState(object) {
            if (!object) return;

            paintState(
                object,
                object.studioComponentState||"normal"
            );
        }

        function initializeComponentStates() {
            for (const object of display.getObjects()) {
                if (stateEnabled(object)) {
                    restoreComponentState(object);
                }
            }
        }

        function setComponentState(name,state) {
            if (
                busy ||
                !["normal","selected","disabled","loading"]
                    .includes(state)
            ) return 0;

            let count = 0;

            for (const object of display.getObjects()) {
                if (
                    object.studioName!==name ||
                    !stateEnabled(object)
                ) continue;

                if (running.has(object)) {
                    running.delete(object);
                    resetObject(object);
                }

                object.studioComponentState = state;

                restoreComponentState(object);

                count++;
            }

            return count;
        }

        function interactiveObject(event) {
            const rect = display.lowerCanvasEl
                .getBoundingClientRect();

            if (!rect.width || !rect.height) {
                return null;
            }

            const point = new fabric.Point(
                (event.clientX-rect.left)*
                    display.getWidth()/rect.width,
                (event.clientY-rect.top)*
                    display.getHeight()/rect.height
            );

            const objects = [
                ...display.getObjects()
            ].reverse();

            for (const object of objects) {
                if (
                    object.visible===false ||
                    object.opacity<=0
                ) {
                    continue;
                }

                const action =
                    object.studioInteraction?.action;

                const animation =
                    normalizeMotion(object.studioAnimation);

                const interactive =
                    allowedActions.has(action) ||
                    (
                        animation &&
                        animation.name!=="none" &&
                        ["click","hover"].includes(
                            animation.trigger
                        )
                    );

                if (
                    interactive &&
                    object.containsPoint(point)
                ) {
                    return object;
                }
            }

            return null;
        }

        function navigateTo(target) {
            if (
                busy ||
                !target ||
                target===current?.id
            ) {
                return false;
            }

            const next = bundle.screens.find(
                screen=>
                    screen.id===target ||
                    screen.type===target
            );

            if (!next) return false;

            if (current) {
                navigationHistory.push(current.id);

                if (navigationHistory.length>100) {
                    navigationHistory.shift();
                }
            }

            showScreen(next.id);

            return true;
        }

        function performAction(object) {
            if (isBlocked(object)) return;
            startAnimation(object,"click");

            const interaction =
                object.studioInteraction;

            if (
                !interaction ||
                !allowedActions.has(interaction.action)
            ) {
                return;
            }

            const action = interaction.action;

            if (action==="screen.open") {
                if (!navigateTo(interaction.target)) {
                    status.textContent =
                        "Screen unavailable";
                }

                return;
            }

            if (action==="game.back") {
                const previous = navigationHistory.pop();

                if (previous) {
                    showScreen(previous);
                }

                return;
            }

            const event = new CustomEvent(
                "crownix:action",
                {
                    cancelable:true,
                    detail:{
                        action,
                        target:interaction.target||"",
                        screen:current?.id||null
                    }
                }
            );

            const unhandled = window.dispatchEvent(event);

            if (!unhandled) return;

            const targets = {
                "game.classic":"classic",
                "game.battle":"battle",
                "game.store":"store",
                "game.armory":"armory",
                "game.royalPass":"royal-pass",
                "game.quests":"quests",
                "game.rewards":"rewards",
                "game.profile":"profile",
                "game.settings":"settings",
                "game.friends":"friends",
                "game.ranking":"ranking"
            };

            if (!navigateTo(targets[action])) {
                status.textContent =
                    "Game bridge pending: "+action;
            }
        }

        const surface = display.lowerCanvasEl;

        surface.style.touchAction = "manipulation";

        surface.addEventListener(
            "pointerdown",
            event=>{
                if (busy || event.button!==0) return;

                const stateTarget = interactiveObject(event);

                if (isBlocked(stateTarget)) return;

                if (stateTarget) {
                    paintState(stateTarget,"pressed");
                }

                pressed = {
                    object:interactiveObject(event),
                    x:event.clientX,
                    y:event.clientY
                };
            }
        );

        surface.addEventListener(
            "pointerup",
            event=>{
                if (busy || !pressed) {
                    pressed = null;
                    return;
                }

                const object = interactiveObject(event);

                restoreComponentState(pressed.object);
                const distance = Math.hypot(
                    event.clientX-pressed.x,
                    event.clientY-pressed.y
                );

                if (
                    distance<12 &&
                    object &&
                    object===pressed.object
                ) {
                    restoreComponentState(object);
                    performAction(object);
                }

                pressed = null;
            }
        );

        surface.addEventListener(
            "pointercancel",
            ()=>{
                restoreComponentState(pressed?.object);
                pressed=null;
            }
        );

        surface.addEventListener(
            "pointermove",
            event=>{
                if (
                    busy ||
                    event.pointerType==="touch"
                ) return;

                const object = interactiveObject(event);

                surface.style.cursor =
                    object ? "pointer" : "default";

                if (object!==hovered) {
                    restoreComponentState(hovered);

                    if (object && !isBlocked(object) && !pressed) {
                        paintState(object,"hover");
                    }
                    hovered = object;

                    if (object && !isBlocked(object)) {
                        startAnimation(object,"hover");
                    }
                }
            }
        );

        surface.addEventListener(
            "pointerleave",
            ()=>{
                restoreComponentState(pressed?.object);
                restoreComponentState(hovered);

                hovered = null;
                pressed = null;
                surface.style.cursor = "default";
            }
        );

        let hiddenAt = null;

        document.addEventListener(
            "visibilitychange",
            ()=>{
                if (document.hidden) {
                    hiddenAt = performance.now();

                    cancelAnimationFrame(frame);
                    frame = 0;
                } else {
                    if (hiddenAt!==null) {
                        const paused =
                            performance.now()-hiddenAt;

                        for (const state of running.values()) {
                            state.started += paused;
                        }

                        hiddenAt = null;
                    }

                    if (running.size && !frame) {
                        frame = requestAnimationFrame(tick);
                    }
                }
            }
        );

        motionPreference.addEventListener("change",event=>{
            if (!event.matches) return;

            clearAnimations();

            initializeComponentStates();

            display.requestRenderAll();
        });

        function motionDiagnostics() {
            return {
                running:running.size,
                retainedBaselines:animated.size,
                frameLimit:30,
                reducedMotion:motionPreference.matches,
                hidden:document.hidden
            };
        }

        function safeInsets() {
            const css = getComputedStyle(probe);

            return {
                top:parseFloat(css.paddingTop)||0,
                bottom:parseFloat(css.paddingBottom)||0,
                left:parseFloat(css.paddingLeft)||0,
                right:parseFloat(css.paddingRight)||0
            };
        }

        function viewport() {
            const insets = safeInsets();

            const width = Math.max(1,stage.clientWidth);
            const height = Math.max(1,stage.clientHeight);

            return {
                width,
                height,
                top:fullscreen ? insets.top : 0,
                bottom:insets.bottom,
                left:insets.left,
                right:insets.right
            };
        }

        function applyLayout(object,v) {
            const rule = rules(object);

            const left = rule.safe ? v.left : 0;
            const right = rule.safe ? v.right : 0;

            const adjusted = {
                ...v,
                width:Math.max(1,v.width-left-right)
            };

            layoutObject(object,adjusted);

            if (left) {
                object.set({
                    left:object.left+left
                });

                object.setCoords();
            }
        }

        async function showScreen(id) {
            if (busy) {
                pending = id;
                return;
            }

            const screen = bundle.screens.find(
                item=>item.id===id
            );

            if (!screen) return;

            busy = true;
            screenSelect.disabled = true;

            try {
                const v = viewport();

                display.setDimensions({
                    width:v.width,
                    height:v.height
                });

                clearAnimations();
                await display.loadFromJSON(screen.design);

                for (const object of display.getObjects()) {
                    if (object.isReference) {
                        display.remove(object);
                        continue;
                    }

                    applyLayout(object,v);
                }

                current = screen;

                lastViewport = JSON.stringify(v);

                screenSelect.value = id;

                display.renderAll();

                status.textContent = screen.name;
                initializeComponentStates();
                activateScreen();

            } catch (error) {
                status.textContent = error.message;
                console.error(error);
            } finally {
                busy = false;
                screenSelect.disabled = false;

                if (pending!==null) {
                    const next = pending;
                    pending = null;
                    showScreen(next);
                }
            }
        }

        function scheduleResize() {
            clearTimeout(resizeTimer);

            resizeTimer = setTimeout(()=>{
                if (!current) return;

                if (
                    JSON.stringify(viewport()) !== lastViewport
                ) {
                    showScreen(current.id);
                }
            },150);
        }

        function setImmersive(value) {
            fullscreen = value;

            toolbar.style.display = value ? "none" : "";

            document.body.style.gridTemplateRows =
                value ? "minmax(0,1fr)" : "";

            exit.hidden = !value;

            scheduleResize();
        }

        immersive.onclick = ()=>setImmersive(true);
        exit.onclick = ()=>setImmersive(false);

        window.addEventListener("keydown",event=>{
            if (event.key==="Escape" && fullscreen) {
                setImmersive(false);
            }
        });

        for (const screen of bundle.screens) {
            const option = document.createElement("option");

            option.value = screen.id;
            option.textContent = screen.name;

            screenSelect.append(option);
        }

        screenSelect.onchange = ()=>{
            showScreen(screenSelect.value);
        };

        window.addEventListener("resize",scheduleResize);

        if (window.visualViewport) {
            window.visualViewport.addEventListener(
                "resize",scheduleResize
            );
        }

        if (typeof ResizeObserver!=="undefined") {
            new ResizeObserver(scheduleResize).observe(stage);
        }

        window.CrownixExportRuntime = {
            version:6,
            motionDiagnostics,
            setComponentState,
            setLanguage,
            setData,
            navigateTo,
            clearAnimations,
            showScreen,
            display,
            viewport,
            setImmersive,
            get currentScreen() {
                return current?.id || null;
            }
        };

        showScreen(
            bundle.screens.some(
                s=>s.id===bundle.initialScreen
            )
            ? bundle.initialScreen
            : bundle.screens[0].id
        );
    })();
