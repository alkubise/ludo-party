"use strict";

(function(root){

    const actions=Object.freeze({
        "game.play":"realm-play",
        "game.classic":"btn-quick",
        "game.battle":"btn-battle",
        "game.store":"btn-themes",
        "game.armory":"armory-open",
        "game.quests":"k-quest",
        "game.rewards":"btn-rewards",
        "game.profile":"k-me",
        "game.settings":"btn-settings",
        "game.friends":"k-friends",
        "game.ranking":"king-rank"
    });

    function createBridge(host,runtime){

        if(!host?.document || !runtime?.setData){
            throw new Error("Bridge dependencies missing");
        }

        let stopped=false;
        let previous="";
        let timer=null;

        function profile(){
            try{
                return JSON.parse(
                    host.localStorage.getItem("ludo.profile")
                )||{};
            }catch{
                return {};
            }
        }

        function readData(){
            const p=profile();
            const menu=host.Menu;
            const wallet=host.PalaceWallet;

            const data={};

            function put(key,value){
                if(
                    typeof value==="string" ||
                    (
                        typeof value==="number" &&
                        Number.isFinite(value)
                    )
                ){
                    data[key]=value;
                }
            }

            put("player.name",p.name);
            put("player.wins",p.wins);

            put(
                "player.level",
                menu?.levelOf?.(p)
            );

            put(
                "player.gold",
                menu?.coinsOf?.(p)
            );

            put(
                "player.gems",
                wallet?.balance??p.gems
            );

            const stats=host.PartyProgress?.stats?.(
                p,"all"
            );

            put("player.xp",stats?.xp);
            put("player.xpGoal",stats?.goal);

            return data;
        }

        function refresh(){
            if(stopped)return;

            const data=readData();
            const signature=JSON.stringify(data);

            if(signature!==previous){
                runtime.setData(data);
                previous=signature;
            }

            return data;
        }

        function isHome(){
            const king=host.document.getElementById("king");

            return (
                host.document.body.dataset.screen==="menu" &&
                king?.open===true &&
                king.dataset.page==="home" &&
                !host.document.querySelector(
                    ".modal:not([hidden])"
                )
            );
        }

        function capabilities(){
            const result={};

            for(const [action,id] of Object.entries(actions)){
                result[action]=!!host.document.getElementById(id);
            }

            result["game.royalPass"]=false;

            return result;
        }

        function perform(action){
            if(stopped){
                return {ok:false,reason:"bridge-stopped"};
            }

            if(!Object.hasOwn(actions,action)){
                return {ok:false,reason:"unsupported-action"};
            }

            if(!isHome()){
                return {ok:false,reason:"game-not-ready"};
            }

            const element=host.document.getElementById(
                actions[action]
            );

            if(!element || element.disabled){
                return {ok:false,reason:"control-unavailable"};
            }

            element.click();

            return {ok:true,action};
        }

        function onWallet(){
            try{refresh()}catch{}
        }

        function onStorage(event){
            if(event.key==="ludo.profile"){
                onWallet();
            }
        }

        host.addEventListener("party-wallet",onWallet);
        host.addEventListener("storage",onStorage);

        timer=host.setInterval(()=>{
            if(!host.document.hidden){
                onWallet();
            }
        },1500);

        onWallet();

        return Object.freeze({
            version:1,
            refresh,
            readData,
            perform,
            capabilities,
            isHome,

            stop(){
                stopped=true;

                host.clearInterval(timer);

                host.removeEventListener(
                    "party-wallet",onWallet
                );

                host.removeEventListener(
                    "storage",onStorage
                );
            }
        });
    }

    const api=Object.freeze({
        version:1,
        actions,
        createBridge
    });

    if(typeof module!=="undefined" && module.exports){
        module.exports=api;
    }else{
        root.CrownixGameBridge=api;
    }

})(typeof window!=="undefined"?window:globalThis);