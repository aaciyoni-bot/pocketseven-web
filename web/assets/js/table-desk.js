(() => {
 let generation=0,panel=null;
 async function auth(user){
  const current=++generation;
  panel?.reset();
  if(!user)return;
  try{
   const v=await window.fb.fx('psClubPlay',{op:'accessView'});
   if(current!==generation||!v.available||!v.title)return;
   if(!panel){
    const asset=await window.fb.fx('psClubPlay',{op:'deskInterface'});
    if(current!==generation||typeof asset.module!=='string')return;
    const url=URL.createObjectURL(new Blob([asset.module],{type:'text/javascript'}));
    try{
     const ui=await import(url);if(current!==generation)return;
     panel=ui.initialize();
    }finally{URL.revokeObjectURL(url);}
   }
   if(current===generation)panel.auth(user,v.title);
  }catch{if(current===generation)panel?.reset();}
 }
 window.tableDesk={auth};
})();
