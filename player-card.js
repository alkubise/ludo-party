'use strict';
const {randomBytes}=require('node:crypto');
const {deflateSync}=require('node:zlib');
const stamp=()=>randomBytes(10).toString('hex');
const publicId=()=> 'RM-'+stamp().toUpperCase();

// Encode a fixed opaque RGB square. No file metadata, URLs or untrusted codecs.
function chunk(tag,data){
  const buf=Buffer.alloc(12+data.length);
  buf.writeUInt32BE(data.length);buf.write(tag,4);data.copy(buf,8);
  let crc=-1;
  for(let i=4;i<buf.length-4;i++){
    crc^=buf[i];
    for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  buf.writeUInt32BE((~crc)>>>0,buf.length-4);
  return buf;
}
function portrait(rgb){
  const rows=Buffer.alloc(385*128);
  for(let i=0;i<128;i++)rgb.copy(rows,i*385+1,384*i,384*(i+1));
  const header=Buffer.alloc(13);
  header.writeUInt32BE(128);header.writeUInt32BE(128,4);header[8]=8;header[9]=2;
  return 'data:image/png;base64,'+Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',header),chunk('IDAT',deflateSync(rows,{level:2})),chunk('IEND',Buffer.alloc(0))]).toString('base64');
}
function cleanName(value){
  if(typeof value!=='string'||value.length>64)return '';
  const name=value.normalize('NFC').trim().replace(/\s+/gu,' ');
  return name.length<=14 && /[\p{L}\p{N}]/u.test(name) && !/[\p{C}<>]/u.test(name)?name:'';
}
function edit(w,d){
  const old=w.identity,name=cleanName(d?.name);
  if(!name)return 'BAD_NAME';
  const rename=old&&old.name!==name;
  if(rename&&old.renamed)return 'NAME_LOCKED';
  if((old?.name||'')!==d.previous)return 'STALE';
  if(rename&&d.confirm!==true)return 'CONFIRM';
  const next=old?{...old}:{id:publicId(),renamed:false};
  if(rename)next.renamed=true;
  next.name=name;
  if(d.pixels!==undefined){
    if(d.pixels===null){delete next.photo;delete next.photoId}
    else{
      if(!Buffer.isBuffer(d.pixels)||d.pixels.length!==128*128*3)return 'BAD_PHOTO';
      next.photo=portrait(d.pixels);next.photoId=stamp();
    }
  }
  w.identity=next;
  return null;
}
function view(w){
  const i=w.identity;
  if(!i)return;
  const games=w.onlineGames||0;
  const frame=w.royalInventory?.equipped?.frame;
  const visible=['dragon-frame','royal-gold-frame'].includes(frame)&&w.royalInventory.owned?.some(x=>x.id===frame&&x.category==='frame');
  return {...(visible?{royalFrame:frame}:{}),id:i.id,name:i.name,photoId:i.photoId,level:1+Math.floor(games/3),
    games,wins:w.onlineWins||0,badges:w.memoryBadges||[]};
}
module.exports={edit,view,publicId,cleanName};
