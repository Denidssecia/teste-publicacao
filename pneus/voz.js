// Leitor da frase falada (mesmo do Assistente v18): marca, modelo, medida, DOT e números de fogo.
(function () {
const FG_MARCAS=[["Michelin",/^(michelin|mich?elin|mixelin|michelan|michele?n)$/],["Bridgestone",/^(bridgestone|brid?gestone|bridstone|brigestone|bridge)$/],["Firestone",/^(firestone|faiastone|fireston|faierstone)$/],
 ["Goodyear",/^(goodyear|gudiar|gudyear|goodiar|gudiear|budia|gudia|goodyar)$/],["Pirelli",/^(pirelli|pireli|pireli?s)$/],["Continental",/^(continental|conti)$/],["Dunlop",/^(dunlop|danlop|dunlopi)$/],
 ["Yokohama",/^(yokohama|iocorama|yocohama)$/],["Hankook",/^(hankook|hancook|rankook|hankuk)$/],["Kumho",/^(kumho|kumro|cumho)$/],["Westlake",/^(westlake|uestlake|westleik)$/],["Linglong",/^(linglong|ling)$/],
 ["Aeolus",/^(aeolus|eolus)$/],["Triangle",/^(triangle|traiangle|triangulo)$/],["Sailun",/^(sailun|sailum)$/],["Xbri",/^(xbri|xibri|chibri)$/],["Dayton",/^(dayton|deiton)$/],["Fate",/^(fate)$/],
 ["Double Coin",/^(doublecoin)$/],["Doublestar",/^(doublestar|dablestar)$/],["Roadshine",/^(roadshine|rodshine)$/],["Goodride",/^(goodride|gudraid)$/],["Hifly",/^(hifly|raifly)$/],["Sunfull",/^(sunfull|sanful)$/],
 ["Durable",/^(durable)$/],["Kapsen",/^(kapsen)$/],["Amulet",/^(amulet)$/],["Royal Black",/^(royalblack)$/],["BFGoodrich",/^(bfgoodrich|goodrich)$/],["Toyo",/^(toyo)$/],["Maxxis",/^(maxxis|maxis)$/]];
const FG_NUM={zero:0,um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,quatorze:14,catorze:14,quinze:15,dezesseis:16,dezasseis:16,dezessete:17,dezoito:18,dezenove:19,
 vinte:20,trinta:30,quarenta:40,cinquenta:50,sessenta:60,setenta:70,oitenta:80,noventa:90,cem:100,cento:100,duzentos:200,trezentos:300,quatrocentos:400,quinhentos:500,seiscentos:600,setecentos:700,oitocentos:800,novecentos:900};
const fgSem=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
// "onze, vinte e cinco e trinta e dois" -> "11, 25 e 32"
function fgPalavrasNum(t){const tk=t.split(/(\s+|,|;)/),out=[];let cur=null,e=false,pend=[];
 const solta=()=>{if(cur!=null){out.push(String(cur));if(e)out.push(" e ");}else if(e)out.push(" e ");cur=null;e=false};
 for(const w of tk){const k=w.trim();if(!k){if(cur==null)out.push(w);continue}
  if(k==="e"&&cur!=null){e=true;continue}
  if(k==="mil"&&cur!=null){cur*=1000;e=false;continue}
  if(k==="mil"){cur=1000;continue}
  const v=FG_NUM[k];
  if(v!=null){if(cur!=null&&e&&((cur%10===0&&v<10)||(cur%100===0&&v<100)||(cur%1000===0&&v<1000))){cur+=v;e=false;continue}
   if(cur!=null){solta();out.push(" ")}cur=v;e=false;continue}
  {const tinha=cur!=null;solta();if(tinha)out.push(" ");out.push(w)}}
 solta();return out.join("").replace(/\s+/g," ").trim()}
const FG_CHAVE=/\b(numeros? de fogo|numeros?|fogos?|fogo)\b/;
const FG_LIXO=/\b(coleta|coletar|coletei|de|do|da|pneus?|marca|modelo|medida|aro|o|a|com|numero|n)\b/g;
// medidas que o app conhece (do pedido e do cadastro), para completar "295" -> "295/80R22.5"
function fgMedida(seg,conhecidas){let s=seg.replace(/(\d),(\d)/g,"$1.$2");let m;
 if((m=s.match(/\b(\d{3})\s*(?:\/|barra|por|x)?\s*(\d{2})\s*(?:r|aro|radial)?\s*(\d{2}(?:\.5)?)\b/)))return{med:`${m[1]}/${m[2]}R${m[3]}`,txt:m[0],idx:m.index};
 if((m=s.match(/\b(\d{3,4})\s*(?:x|por|-|\/)\s*(\d{2})\b/))){const c=`${m[1]}-${m[2]}`,k=(conhecidas||[]).find(x=>fgSem(x).replace(/[^0-9]/g,"")===m[1]+m[2]);return{med:k||c,txt:m[0],idx:m.index}}
 for(const m of s.matchAll(/\b(\d{3,4})\b/g)){const k=(conhecidas||[]).filter(x=>fgSem(x).replace(/[^0-9a-z]/g,"").startsWith(m[1]));if(k.length)return{med:k[0],txt:m[0],idx:m.index,duvida:k.length>1}}
 return null}
// Lê uma frase. ult = {marca, modelo, medida} da frase anterior. Devolve {pneus:[{fogo,marca,modelo,medida}], ult, aviso}
function fgLeFrase(frase,ult,conhecidas){ult=ult||{};let t=fgPalavrasNum(fgSem(frase).replace(/[.!?]+$/,"").replace(/(\d)\.(\d{3})\b/g,"$1$2"));
 const r={pneus:[],ult:{...ult},aviso:""};
 // DOT (semana e ano de fabricação): "dot 2524", "dot 25 24", "dot ilegivel", "sem dot"
 let dot="";const dm=t.match(/\b(?:dot|dote|doti|d o t)[\s,.;:-]*(?:(ilegivel|apagado|raspado)|(\d{4})\b|(\d{1,2})\s*(?:\/|-)?\s*(\d{2})\b|(\d{3})\b)/);
 if(dm){dot=dm[1]?"ILEGIVEL":dm[2]||dm[5]||(dm[3].padStart(2,"0")+dm[4]);t=t.replace(dm[0]," ")}
 else if(/\bsem (?:dot|dote)\b/.test(t)){dot="ILEGIVEL";t=t.replace(/\bsem (?:dot|dote)\b/," ")}
 if(dot&&dot!=="ILEGIVEL"&&(+dot.slice(0,2)<1||+dot.slice(0,2)>53)){r.aviso=`DOT ${dot}: semana inválida, confira.`;dot=""}
 // sem número: "sem numero 3" / "3 sem numero"
 let sm=t.match(/(?:(\d+)\s+pneus?\s+)?sem (?:numero|fogo|marcacao)(?:\s+(\d+))?/);
 let semN=0;if(sm){semN=+(sm[1]||sm[2]||1);t=t.replace(sm[0]," ")}
 // separa o trecho dos números de fogo
 let ante=t,fogos="";const k=t.match(FG_CHAVE);if(k){ante=t.slice(0,k.index);fogos=t.slice(k.index+k[0].length)}
 // marca
 const pal=ante.split(/[\s,;]+/).filter(Boolean);let marca=null,iM=-1;
 for(let i=0;i<pal.length&&!marca;i++){const w=pal[i].replace(/[^a-z0-9]/g,""),w2=w+(pal[i+1]||"").replace(/[^a-z0-9]/g,"");
  for(const [n,re] of FG_MARCAS){if(re.test(w2)&&w2!==w){marca=n;iM=i;pal.splice(i+1,1);break}if(re.test(w)){marca=n;iM=i;break}}}
 // medida
 const md=fgMedida(ante,conhecidas);let medida=md?md.med:null;if(md&&md.duvida)r.aviso=`Medida ${md.med}: confira.`;
 // modelo = o que sobra entre a marca e a medida
 let modelo=null;if(marca){const am=md?ante.slice(0,md.idx):ante,pm=am.split(/[\s,;]+/).filter(Boolean);let resto=pm.slice(iM+1).join(" ").replace(/[^a-z0-9 -]/g," ");resto=resto.replace(FG_LIXO," ").replace(/\s+/g," ").trim();
  if(resto)modelo=resto.split(" ").map(x=>/^[a-z]{1,2}\d*$/.test(x)||/\d/.test(x)?x.toUpperCase():x[0].toUpperCase()+x.slice(1)).join(" ").slice(0,60)}
 if(marca){r.ult.marca=marca;r.ult.modelo=modelo||null}
 else if(modelo)r.ult.modelo=modelo;
 if(medida)r.ult.medida=medida;
 // números de fogo: sem a palavra-chave, usa os números que não fazem parte da medida
 if(!k){let s=ante;if(md)s=s.replace(md.txt,(m)=>" ".repeat(m.length));fogos=s.replace(/[a-z]{3,}/g," ")}
 const toks=fogos.replace(/(\d),(\d)/g,"$1 $2").split(/[\s,;]+|\be\b/).filter(x=>x&&x!=="e");const lista=[];
 for(let i=0;i<toks.length;i++){let x=toks[i].replace(/[^a-z0-9-]/g,"");if(!x)continue;
  if(/^[a-z]$/.test(x)&&toks[i+1]&&/^[a-z]?\d/.test(toks[i+1])){x=x+toks[++i].replace(/[^a-z0-9-]/g,"")}
  else if(/^[a-z]$/.test(x)&&toks[i+1]&&/^[a-z]$/.test(toks[i+1])&&toks[i+2]&&/^\d/.test(toks[i+2])){x=x+toks[i+1]+toks[i+2];i+=2}
  if(!/\d/.test(x))continue;lista.push(x.toUpperCase().replace(/^-+|-+$/g,"").slice(0,20))}
 const base={marca:r.ult.marca||"",modelo:r.ult.modelo||"",medida:r.ult.medida||"",dot};
 lista.forEach(f=>r.pneus.push({...base,fogo:f}));for(let i=0;i<semN;i++)r.pneus.push({...base,fogo:""});
 if(!r.pneus.length&&!r.aviso)r.aviso="Não entendi os números de fogo. Fale \"fogo\" antes dos números.";
 return r}
const fgUp=s=>String(s||"").toUpperCase().replace(/\s+/g,"").slice(0,20);
const fgDot=d=>!d?"":d==="ILEGIVEL"?"DOT ilegível":d.length===4?`DOT ${d.slice(0,2)}/${d.slice(2)}`:`DOT ${d}`;
const fgIdade=d=>{if(!d||d.length!==4)return null;const a=2000+ +d.slice(2),s=+d.slice(0,2),f=new Date(Date.UTC(a,0,1+7*(s-1)));return Math.max(0,(Date.now()-f)/31557600000)};
window.Voz={num:fgPalavrasNum,dotTxt:fgDot,idade:fgIdade,lerFrase:fgLeFrase,marcas:FG_MARCAS.map(m=>m[0]),up:fgUp,sem:fgSem};
})();
