(()=>{
  function guestKey(){
    try{
      let wallet=localStorage.getItem('ludo.palace.key');
      if(!wallet){
        wallet=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
        localStorage.setItem('ludo.palace.key',wallet);
      }
      return {wallet};
    }catch{return {}}
  }
  const ready=(async()=>{
    const cfg=await fetch('/account-config',{cache:'no-store',signal:AbortSignal.timeout(4000)}).then(r=>r.json());
    if(!cfg.url)return {persistent:cfg.persistent};
    const {AuthClient}=await import('/vendor/auth-2.121.0.js');
    const client=new AuthClient({url:cfg.url+'/auth/v1',headers:{apikey:cfg.key},flowType:'pkce',storageKey:'ludo-auth',detectSessionInUrl:true});
    const {data,error}=await client.getSession();
    if(error)throw error;
    const owner=data.session?.user.id;
    client.onAuthStateChange((event,session)=>{
      if(session?.user.id!==owner){
        if(!session)try{localStorage.removeItem('king.guest')}catch{}
        location.reload();
      }
    });
    return {client,persistent:cfg.persistent,cloud:cfg.cloud,user:data.session?.user};
  })().catch(()=>({unavailable:true}));
  function auth(){
    return async done=>{
      const guest=guestKey();
      try{
        const state=await ready;
        if(state.unavailable){
          if(localStorage.getItem('ludo-auth'))return done({accessToken:null});
        }
        if(state.user&&!state.cloud)return done({accessToken:null});
        if(state.cloud&&state.user){
          const {data}=await state.client.getSession();
          return done({...guest,accessToken:data.session?.access_token||null});
        }
        done(guest);
      }catch{done({accessToken:null})}
    };
  }
  window.PalaceWallet={auth,ready};
})();
