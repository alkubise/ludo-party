"use strict";

(()=>{
    let active=null;

    function disconnect(){
        if(!active)return;

        active.events.removeEventListener(
            "crownix:action",
            active.listener
        );

        active.bridge.stop();

        active=null;
    }

    function connect(target=window){
        if(target.location.origin!==location.origin){
            throw new Error("Cross-origin runtime blocked");
        }

        const runtime=target.CrownixExportRuntime;

        if(
            !runtime ||
            runtime.version!==6 ||
            typeof runtime.setData!=="function"
        ){
            throw new Error("Runtime V6 unavailable");
        }

        disconnect();

        const bridge=
            window.CrownixGameBridge.createBridge(
                window,runtime
            );

        function listener(event){
            const action=event.detail?.action;

            if(
                typeof action!=="string" ||
                !action.startsWith("game.")
            ){
                return;
            }

            event.preventDefault();

            const result=bridge.perform(action);

            target.dispatchEvent(
                new target.CustomEvent(
                    "crownix:bridge-result",{
                        detail:result
                    }
                )
            );
        }

        target.addEventListener(
            "crownix:action",listener
        );

        active={
            bridge,
            events:target,
            listener
        };

        return {
            connected:true,
            menuReady:bridge.isHome(),
            capabilities:bridge.capabilities()
        };
    }

    function inspect(){
        const bridge=
            window.CrownixGameBridge.createBridge(
                window,{
                    setData(){}
                }
            );

        try{
            return {
                version:1,
                menuReady:bridge.isHome(),
                capabilities:bridge.capabilities(),
                dataKeys:Object.keys(
                    bridge.readData()
                ),
                connected:!!active
            };
        }finally{
            bridge.stop();
        }
    }

    window.CrownixUIHost=Object.freeze({
        version:1,
        connect,
        disconnect,
        inspect
    });

    window.addEventListener(
        "pagehide",disconnect
    );

    console.log("CROWNIX UI HOST READY");
})();