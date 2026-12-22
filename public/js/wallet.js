(()=>{
  function auth(){
    try{
      let wallet=localStorage.getItem('ludo.palace.key');
      if(!wallet){
        wallet=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
        localStorage.setItem('ludo.palace.key',wallet);
      }
      return {wallet};
    }catch{return {}}
  }
  window.PalaceWallet={auth};
})();
