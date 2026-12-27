/* Sermão Estruturado: leitor de referências bíblicas, usado no Preparar e no Pregar. */
const VERSOES=[['ARA',1608,'Almeida Revista e Atualizada'],['ARC',212,'Almeida Revista e Corrigida'],['NAA',1840,'Nova Almeida Atualizada'],['NVI',129,'Nova Versão Internacional'],['NVT',1930,'Nova Versão Transformadora'],['NTLH',211,'Nova Tradução na Linguagem de Hoje']];
const LIVROS={GEN:'genesis gn gen',EXO:'exodo ex exo',LEV:'levitico lv lev',NUM:'numeros nm num',DEU:'deuteronomio dt deut',JOS:'josue js jos',JDG:'juizes jz jui',RUT:'rute rt',
 '1SA':'1samuel 1sm 1sam','2SA':'2samuel 2sm 2sam','1KI':'1reis 1rs 1re','2KI':'2reis 2rs 2re','1CH':'1cronicas 1cr 1cro','2CH':'2cronicas 2cr 2cro',EZR:'esdras ed esd',NEH:'neemias ne nee',EST:'ester et est',
 JOB:'job',PSA:'salmo salmos sl sal slm',PRO:'proverbios proverbio pv pro prov',ECC:'eclesiastes ec ecl',SNG:'cantares cantico canticos ct cantaresdesalomao canticodoscanticos canticosdoscanticos',
 ISA:'isaias is isa',JER:'jeremias jr jer',LAM:'lamentacoes lamentacoesdejeremias lm lam',EZK:'ezequiel ez eze',DAN:'daniel dn dan',HOS:'oseias os ose',JOL:'joel jl',AMO:'amos am',OBA:'obadias ob',JON:'jonas jn',
 MIC:'miqueias mq miq',NAM:'naum na',HAB:'habacuque hc hab',ZEP:'sofonias sf sof',HAG:'ageu ag',ZEC:'zacarias zc zac',MAL:'malaquias ml mal',
 MAT:'mateus mt mat',MRK:'marcos mc mar marc',LUK:'lucas lc luc',JHN:'joao jo joa',ACT:'atos at ato atosdosapostolos',ROM:'romanos rm rom','1CO':'1corintios 1co 1cor','2CO':'2corintios 2co 2cor',GAL:'galatas gl gal',EPH:'efesios ef efe',
 PHP:'filipenses fp fl fil',COL:'colossenses cl col','1TH':'1tessalonicenses 1ts 1tes 1tess','2TH':'2tessalonicenses 2ts 2tes 2tess','1TI':'1timoteo 1tm 1tim','2TI':'2timoteo 2tm 2tim',TIT:'tito tt tit',PHM:'filemom filemon fm',
 HEB:'hebreus hb heb',JAS:'tiago tg tia','1PE':'1pedro 1pe 1ped','2PE':'2pedro 2pe 2ped','1JN':'1joao 1jo','2JN':'2joao 2jo','3JN':'3joao 3jo',JUD:'judas jd',REV:'apocalipse ap apo apoc'};
const LIVRO_DE={};Object.entries(LIVROS).forEach(([k,v])=>v.split(' ').forEach(n=>{LIVRO_DE[n]=k}));
const semAcento=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function livroDe(num,nome){
 if(!num&&/^j[óò]\.?$/i.test(nome.trim()))return 'JOB';
 const n=semAcento(nome).replace(/[^a-z]/g,''),q=semAcento(num||''),a=num?String({i:1,ii:2,iii:3}[q]||{pri:1,seg:2,ter:3}[q.slice(0,3)]||num):'';return LIVRO_DE[a+n]||null}
const RX_REF=/(^|[^\p{L}\d])(?:(III|II|I(?=[\sªº°])|[1-3]|[Pp]rimeir[ao](?=\s)|[Ss]egund[ao](?=\s)|[Tt]erceir[ao](?=\s))\s*(?:(?:carta|epístola)\s+(?:de|aos?|a)\s+)?(?:[ªº°]|[aoAO](?=\s))?\s*)?(\p{L}[\p{Ll}]{0,16}\.?(?:\s+d[oae]s?\s+\p{L}\p{Ll}+)?)\s*(\d{1,3})(?!\d)/gu;
const RX_VERS=/\s*[:.]\s*(\d{1,3})(?!\d)(?:(?:\s*[-–—]\s*|\s+(?:a|até)\s+(?=\d{1,3}(?!\d|\s+(?!e\s)\p{L})))(\d{1,3})(?!\d)(?:\s*[:.]\s*(\d{1,3})(?!\d))?)?((?:\s*,\s*\d{1,3}(?!\d)(?!\s*[:.]\s*\d)(?:\s*[-–—]\s*\d{1,3}(?!\d))?(?!\s+(?!e\s)\p{L}))*)/yu;
const RX_CAPS=/\s*[-–—]\s*(\d{1,3})(?!\d)/y, RX_SEGUE=/\s*;\s*(\d{1,3})(?=\s*[:.]\s*\d)/y;
/* Acha as referências de um texto. campo=true: o texto inteiro é um campo de referência, então aceita abreviação só com capítulo ("Sl 23"). */
function refsDe(t,campo){
 t=String(t||'');const out=[];let m;RX_REF.lastIndex=0;
 const le=(ini,livro,cap,pos)=>{
  const r={i:ini,livro,cap:+cap};RX_VERS.lastIndex=pos;const v=RX_VERS.exec(t);
  if(v){pos=RX_VERS.lastIndex;r.v1=+v[1];r.v2=+v[1];
   if(v[3])r.cap2=+v[2];else if(v[2])r.v2=Math.max(r.v2,+v[2]);
   (v[4].match(/\d+/g)||[]).forEach(n=>{r.v1=Math.min(r.v1,+n);r.v2=Math.max(r.v2,+n)})}
  else{RX_CAPS.lastIndex=pos;const c=RX_CAPS.exec(t);if(c){pos=RX_CAPS.lastIndex;r.cap2=+c[1]}}
  if(!r.v1&&r.cap>1&&/^(OBA|PHM|2JN|3JN|JUD)$/.test(livro)){r.v1=r.cap;r.v2=r.cap2||r.cap;r.cap=1;delete r.cap2}
  r.f=pos;return r};
 while((m=RX_REF.exec(t))){
  const c0=m.index+m[1].length;let ini=c0,num=m[2],livro=livroDe(num,m[3]);
  if(!livro&&num){livro=livroDe('',m[3]);if(livro)ini=t.indexOf(m[3],c0+num.length)}
  if(!livro||!+m[4]){RX_REF.lastIndex=c0+(num||m[3]).length;continue}
  const r=le(ini,livro,m[4],RX_REF.lastIndex),maius=/^\p{Lu}/u.test(m[3]);
  if(!campo&&(!maius||(!r.v1&&(semAcento(m[3]).replace(/[^a-z]/g,'').length<4||/^\s*(anos?|dias?|meses|vezes|homens|pessoas|%|mil)\b/i.test(t.slice(r.f)))))){RX_REF.lastIndex=r.f;continue}
  r.nome=t.slice(ini,m.index+m[0].length).replace(/\s*\d{1,3}$/,'').trim();r.txt=t.slice(ini,r.f).trim();out.push(r);
  let pos=r.f,s;while((RX_SEGUE.lastIndex=pos,s=RX_SEGUE.exec(t))){const c=le(pos,livro,s[1],RX_SEGUE.lastIndex);c.nome=r.nome;c.txt=r.nome+' '+t.slice(pos,c.f).replace(/^\s*;\s*/,'').trim();out.push(c);pos=c.f}
  RX_REF.lastIndex=pos}
 return out}
const semRepetir=L=>L.filter((r,i)=>L.findIndex(x=>x.livro===r.livro&&x.cap===r.cap&&x.v1===r.v1&&x.v2===r.v2&&x.cap2===r.cap2)===i);
function urlBiblia(ref,ver){
 const V=VERSOES.find(x=>x[0]===ver)||VERSOES[0],p=ref&&ref.livro?ref:refsDe(ref,true)[0];
 if(!p)return ref?'https://www.bible.com/pt/search/bible?q='+encodeURIComponent(ref)+'&version_id='+V[1]:'https://www.bible.com/pt';
 return 'https://www.bible.com/pt/bible/'+V[1]+'/'+p.livro+'.'+p.cap+(p.v1&&!p.cap2?'.'+p.v1+(p.v2>p.v1?'-'+p.v2:''):'')+'.'+V[0]}
