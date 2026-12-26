"use strict";

(()=>{
    if(window.CrownixPreviewHost)return;

    const king=document.getElementById("king");
    const sheet=document.getElementById("k-sheet");

    if(!king || !sheet)return;

    let frame=null;
    let connected=false;
    let disposed=false;
    let scheduled=false;
    let status="INITIALIZING";
    let lastError=null;
    let timer=null;

    function home(){
        return document.body.dataset.screen==="menu"
            && king.open
            && king.dataset.page==="home";
    }

    function modalOpen(){
        return !!document.querySelector(
            ".modal:not([hidden])"
        );
    }

    function setStatus(value){
        if(status===value)return;
        status=value;
        console.log("CROWNIX MENU:",value);
    }

    function createFrame(){
        frame=document.createElement("iframe");
        frame.id="crownix-studio-preview";
        frame.title="CROWNIX";
        frame.src="/studio-preview/index.html?unified=1";
        frame.setAttribute("aria-hidden","true");

        frame.addEventListener("load",()=>{
            connected=false;
            schedule();
        });

        king.insertBefore(frame,sheet);
    }

    function update(){
        if(disposed)return;

        try{
            const active=home();

            if(!active){
                if(frame){
                    frame.classList.remove("cx-visible");
                    frame.setAttribute("aria-hidden","true");
                }
                setStatus("MENU INACTIVE");
                return;
            }

            if(!frame)createFrame();

            const runtime=
                frame.contentWindow?.CrownixExportRuntime;

            if(!runtime?.currentScreen ||
               !window.CrownixUIHost ||
               !window.CrownixGameBridge){
                setStatus("LOADING MENU");
                return;
            }

            if(!connected){
                runtime.setImmersive(true);

                const result=window.CrownixUIHost.connect(
                    frame.contentWindow
                );

                if(!result.connected){
                    throw new Error("Bridge connection failed");
                }

                connected=true;

                const canvas=runtime.display?.lowerCanvasEl;
                const ctx=canvas?.getContext("2d");

                if(ctx){
                    ctx.imageSmoothingEnabled=true;
                    ctx.imageSmoothingQuality="high";
                }
            }

            const blocked=!sheet.hidden || modalOpen();

            frame.classList.add("cx-visible");
            frame.classList.toggle("cx-blocked",blocked);
            frame.setAttribute(
                "aria-hidden",blocked?"true":"false"
            );

            lastError=null;
            setStatus(blocked?"PANEL OPEN":"MENU ACTIVE");

        }catch(error){
            lastError=String(error?.message||error);
            setStatus("ERROR: "+lastError);
            console.error(error);
        }
    }

    function schedule(){
        if(scheduled || disposed)return;

        scheduled=true;

        requestAnimationFrame(()=>{
            scheduled=false;
            update();
        });
    }

    const observer=new MutationObserver(schedule);

    observer.observe(king,{
        attributes:true,
        attributeFilter:["open","data-page"]
    });

    observer.observe(sheet,{
        attributes:true,
        attributeFilter:["hidden"]
    });

    observer.observe(document.body,{
        attributes:true,
        attributeFilter:["data-screen"]
    });

    document.querySelectorAll(".modal").forEach(modal=>{
        observer.observe(modal,{
            attributes:true,
            attributeFilter:["hidden"]
        });
    });

    function stop(){
        disposed=true;
        observer.disconnect();
        clearInterval(timer);
        window.CrownixUIHost?.disconnect();
        frame?.remove();
    }

    window.CrownixPreviewHost={
        version:8,
        stop,
        inspect(){
            return {
                version:8,
                status,
                lastError,
                home:home(),
                connected,
                sheetOpen:!sheet.hidden,
                modalOpen:modalOpen(),
                iframeExists:!!frame,
                visible:!!frame?.classList.contains("cx-visible"),
                runtimeReady:!!frame?.contentWindow
                    ?.CrownixExportRuntime?.currentScreen
            };
        }
    };

    timer=setInterval(()=>{
        if(home() && !connected)schedule();
    },500);

    window.addEventListener("pagehide",stop,{once:true});

    schedule();

    console.log("CROWNIX UNIFIED MENU READY");
})();