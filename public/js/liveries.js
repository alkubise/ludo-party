// Team cloth always retains the player's board colour.
export const liveries={
  standard:['الحرس','Guard',{}],
  snow:['ثلجي','Frost',{Coat:0xe6e8ee,Mane:0x465776,Steel:0x9bcfff,Gold:0xdafaff,Leather:0x213451}],
  obsidian:['سبج','Obsidian',{Coat:0x241f33,Mane:0x100e17,Steel:0x4c395f,Gold:0xffac32,Leather:0x432728}],
  sun:['شمسي','Solar',{Coat:0xad5121,Mane:0xffdd87,Steel:0xf6b23c,Gold:0xffe699,Leather:0x632310}]
};
export function tint(material,id){
  const hex=liveries[id]?.[2]?.[material.name];
  if(typeof hex==='number')material.color.setHex(hex);
}
