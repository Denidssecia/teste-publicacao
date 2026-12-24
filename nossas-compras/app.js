"use strict";
{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const key=s=>norm(s).split(' ').map(w=>w.length>3?w.replace(/s$/,''):w).join(' ');
const brl=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}),R=v=>'R$ '+brl(v);
const num=s=>{s=String(s??'').replace(/[^\d.,]/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');return +s||0};
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1),uid=()=>Math.random().toString(36).slice(2,9);
const day=(n=0)=>{const d=new Date;d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,0)+'-'+String(d.getDate()).padStart(2,0)};
const dm=d=>d.slice(8)+'/'+d.slice(5,7),dict=o=>Object.assign(Object.create(null),o);
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0),e2=a=>a.length>1?a.slice(0,-1).join(', ')+' e '+a.at(-1):a[0]||'';
const CATS=[['Bebidas','agua suco refrigerante cerveja vinho guarana coca energetico'],['Hortifruti','banana maca laranja limao tomate cebola alho batata cenoura alface couve mamao abacaxi manga uva pepino pimentao fruta verdura legume cheiro mandioca aipim abobora melancia morango coentro salsa'],['Carnes e frios','carne frango peixe linguica presunto queijo mussarela bacon salsicha picanha alcatra patinho costela peito coxa mortadela file moida carvao'],['Laticínios e ovos','leite iogurte manteiga margarina requeijao creme ovo nata'],['Padaria','pao bolo torrada bisnaguinha rosca'],['Limpeza','detergente sabao amaciante desinfetante alvejante sanitaria esponja vassoura rodo multiuso lustra veja saco lixo'],['Higiene','papel shampoo condicionador sabonete dental pasta escova desodorante absorvente fralda fio'],['Mercearia','arroz feijao macarrao oleo acucar sal cafe farinha molho milho ervilha biscoito bolacha tempero azeite vinagre fuba aveia chocolate extrato atum sardinha maionese ketchup condensado po']];
// Catálogo de sugestões. "nome|unidade"; sem unidade, vale "un". Para incluir produtos, basta acrescentar na linha do segmento.
const SEG=[
['Hortifruti',0,'Abacate,Abacaxi,Abobrinha,Abóbora|kg,Acelga,Agrião,Aipim|kg,Alface,Alho,Banana|kg,Batata|kg,Batata-doce|kg,Berinjela,Beterraba|kg,Brócolis,Cebola|kg,Cebolinha,Cenoura|kg,Chuchu|kg,Coco,Coentro,Couve,Couve-flor,Espinafre,Gengibre,Goiaba|kg,Hortelã,Inhame|kg,Laranja|kg,Limão|kg,Maçã|kg,Mamão,Manga,Maracujá|kg,Melancia,Melão,Milho verde,Morango,Pepino,Pera|kg,Pimentão,Quiabo|kg,Repolho,Rúcula,Salsa,Tangerina|kg,Tomate|kg,Uva|kg,Vagem|kg'],
['Padaria',0,'Bisnaguinha,Bolo,Broa,Pão de forma,Pão de hambúrguer,Pão de hot dog,Pão de queijo,Pão francês,Pão integral,Rosca,Sonho,Torrada'],
['Carnes e frios',0,'Acém|kg,Alcatra|kg,Asa de frango|kg,Bacon,Bife|kg,Carne moída|kg,Carne-seca|kg,Contrafilé|kg,Costela|kg,Coxa de frango|kg,Filé de peixe|kg,Frango|kg,Linguiça|kg,Lombo|kg,Mortadela,Patinho|kg,Peito de frango|kg,Peito de peru,Picanha|kg,Presunto,Queijo minas,Queijo mussarela,Queijo prato,Queijo ralado,Salame,Salsicha,Sardinha fresca|kg'],
['Laticínios e ovos',0,'Creme de leite,Iogurte,Leite,Leite desnatado,Leite sem lactose,Leite fermentado,Manteiga,Margarina,Nata,Ovos|dz,Requeijão,Ricota'],
['Mercearia',0,'Achocolatado,Açúcar,Adoçante,Amendoim,Arroz,Arroz integral,Atum,Aveia,Azeite,Azeitona,Biscoito doce,Biscoito salgado,Café,Caldo em cubo,Canela,Cereal matinal,Chá,Chocolate,Coco ralado,Colorau,Ervilha,Extrato de tomate,Farinha de mandioca,Farinha de rosca,Farinha de trigo,Farofa pronta,Feijão carioca,Feijão preto,Fermento,Fubá,Gelatina,Geleia,Goma de tapioca,Grão-de-bico,Ketchup,Leite condensado,Leite de coco,Leite em pó,Lentilha,Macarrão,Macarrão instantâneo,Maionese,Mel,Milho de pipoca,Milho em lata,Molho de soja,Molho de tomate,Mostarda,Óleo de soja,Orégano,Pimenta-do-reino,Polvilho,Sal,Sardinha em lata,Tempero pronto,Vinagre'],
['Bebidas',0,'Água com gás,Água de coco,Água mineral,Cerveja,Energético,Guaraná,Refrigerante,Refrigerante zero,Suco em caixa,Suco em pó,Suco integral,Vinho'],
['Congelados',0,'Açaí,Batata frita congelada,Empanado de frango,Hambúrguer,Lasanha congelada,Legumes congelados,Pizza congelada,Polpa de fruta,Sorvete'],
['Limpeza',0,'Água sanitária,Álcool de limpeza,Amaciante,Desinfetante,Detergente,Esponja de aço,Esponja de louça,Limpa-vidros,Limpador multiuso,Lustra-móveis,Luva de limpeza,Pano de chão,Rodo,Sabão em barra,Sabão em pó,Sabão líquido,Saco de lixo,Tira-manchas,Vassoura'],
['Higiene',0,'Absorvente,Aparelho de barbear,Condicionador,Cotonete,Creme dental,Desodorante,Enxaguante bucal,Escova de dentes,Fio dental,Lenço de papel,Papel higiênico|pct,Papel-toalha,Sabonete,Sabonete líquido,Shampoo'],
['Bebê',0,'Fralda infantil|pct,Fórmula infantil,Lenço umedecido,Mamadeira,Papinha,Pomada para assadura,Sabonete infantil,Shampoo infantil'],
['Farmácia',1,'Álcool 70%,Algodão,Curativo adesivo,Esparadrapo,Fralda geriátrica|pct,Gaze,Hidratante,Protetor solar,Repelente,Soro fisiológico,Termômetro,Vitamina'],
['Pet shop',1,'Antipulgas,Areia para gato,Biscoito para cachorro,Brinquedo para pet,Ração para cachorro,Ração para gato,Sachê para gato,Shampoo para pet,Tapete higiênico|pct'],
['Casa e utilidades',1,'Copo descartável|pct,Filme plástico,Filtro de café,Fósforo,Guardanapo|pct,Inseticida,Isqueiro,Lâmpada,Papel-alumínio,Pilha,Pote plástico,Prendedor de roupa,Sacola,Vela'],
['Festa e churrasco',1,'Balão|pct,Bolo de aniversário,Carvão|pct,Docinhos,Espeto,Gelo|pct,Palito,Pão de alho,Prato descartável|pct,Sal grosso,Salgadinhos,Talher descartável|pct,Vela de aniversário'],
['Papelaria',1,'Apontador,Borracha,Caderno,Caneta,Cartolina,Cola,Envelope,Fita adesiva,Lápis,Lápis de cor,Papel A4|pct,Tesoura'],
['Obra e reparos',1,'Argamassa,Cimento,Extensão elétrica,Fita isolante,Fita veda-rosca,Lixa,Parafuso,Pincel,Prego,Rejunte,Rolo de pintura,Tinta,Tomada,Torneira']
].map(([n,o,p])=>({n,o,p:p.split(',').map(x=>{const[a,u]=x.split('|');return{n:a,u:u||'un'}})}));
const SK=dict();SEG.forEach(g=>g.p.forEach(p=>SK[key(p.n)]??=g.n));
const cat=n=>{const t=key(n);if(SK[t])return SK[t];if(/agua sanitaria|saco|papel aluminio/.test(t))return'Limpeza';if(/creme dental|papel hig/.test(t))return'Higiene';if(/condensado|leite em po|leite po|leite de coco/.test(t))return'Mercearia';for(const x of t.split(' ')){const c=CATS.find(c=>c[1].split(' ').some(k=>key(k)===x));if(c)return c[0]}return'Outros'};
const ORD=['Hortifruti','Padaria','Mercearia','Bebidas','Laticínios e ovos','Carnes e frios','Congelados','Higiene','Limpeza','Bebê','Farmácia','Pet shop','Casa e utilidades','Festa e churrasco','Papelaria','Obra e reparos','Outros'];
const W=dict({um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,doze:12,meia:.5,meio:.5});
const U=dict({quilo:'kg',quilos:'kg',kilo:'kg',kg:'kg',g:'g',gramas:'g',litro:'L',litros:'L',l:'L',duzia:'dz',duzias:'dz',dz:'dz',pacote:'pct',pacotes:'pct',pct:'pct',caixa:'cx',caixas:'cx',cx:'cx',lata:'lata',latas:'lata',garrafa:'gf',garrafas:'gf',gf:'gf',un:'un',unidade:'un',unidades:'un',x:'un'});
const UN=['un','kg','g','L','dz','pct','cx','lata','gf'];
function parse(t){t=t.trim().replace(/^[-•*▢☐\s]+/,'').replace(/\s+/g,' ').slice(0,80);if(!t)return null;let q=1,u='un',m=t.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
 if(m){q=num(m[1]);t=m[2]}else{const w=t.split(' ');if(w.length>1&&W[norm(w[0])]){q=W[norm(w[0])];t=w.slice(1).join(' ')}}
 const w=t.split(' ');if(w.length>1&&U[norm(w[0])]){u=U[norm(w[0])];t=w.slice(1).join(' ')}
 t=t.replace(/^d[eoa] /i,'');return t?{n:cap(t),q:q||1,u}:null}
const many=t=>t.split(/\n|;|,(?!\d)|\s+e\s+/i).map(parse).filter(Boolean);

const KEY='nossas-compras-casa-v1',API='/nossas-compras/api/',agora=()=>Date.now();
const item=(n,q,u,by,s=0,sb='')=>({id:uid(),n,q,u,r:by?{[by]:q}:{},s,sb,p:0,o:agora()});
// S: estado deste aparelho. B: última versão confirmada pelo servidor, por núcleo; a diferença entre os dois é o que falta enviar.
const vazio=()=>({me:'',people:[],nuc:[],cur:'',lg:0});
let S,B={},tab='lista',des=1;try{const x=JSON.parse(localStorage.getItem(KEY));S=x.S;B=x.B}catch{}if(!S?.nuc||!B)S=vazio(),B={};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({S,B}))}catch{}};
const P=id=>S.people.find(p=>p.id==id)||{id,n:'Alguém'},me=()=>P(S.me),myN=()=>S.nuc;
const N=()=>{const a=myN();return a.find(n=>n.id==S.cur)||a[0]},M=()=>N()?.members.find(m=>m.p==me().id);
const boss=()=>M()?.role=='r',sees=()=>boss()||!!M()?.g;
const L=()=>N().lists.find(l=>l.id==N().cur)||N().lists[0];
const last=(n,m)=>N().prices.filter(p=>key(p.n)==key(n)&&(!m||p.m==m)).sort((a,b)=>b.d.localeCompare(a.d));
const byM=n=>N().markets.map(m=>({m,h:last(n,m)})).filter(x=>x.h.length).map(x=>({m:x.m,v:x.h[0].v})).sort((a,b)=>a.v-b.v);
const est=i=>i.p||last(i.n,N().market)[0]?.v||byM(i.n)[0]?.v||0;
const addPrice=(n,m,v,d=day())=>{if(!m||!v)return;const c=N();c.prices=c.prices.filter(p=>!(key(p.n)==key(n)&&p.m==m&&p.d==d));c.prices.push({id:uid(),n,m,v,d})};
const known=()=>{const o=dict();if(sees())N().prices.forEach(p=>o[key(p.n)]=p.n);N().lists.forEach(l=>l.items.forEach(i=>o[key(i.n)]??=i.n));return Object.values(o).sort((a,b)=>a.localeCompare(b))};
const qf=q=>String(+(+q).toFixed(3)).replace('.',','),qt=i=>qf(i.q)+' '+i.u;
const I={ok:'<svg viewBox="0 0 24 24"><path d="M4 13l5 5L20 6"/></svg>',no:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'};
const NAV=[['lista','Lista','M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'],['precos','Preços','M20 12l-8 8-9-9V3h8zM7.5 7.5h.01'],['notas','Notas','M5 3v18l3-2 2 2 2-2 2 2 2-2 3 2V3zM9 8h6M9 12h6'],['nucleo','Núcleo','M16 20v-2a4 4 0 00-8 0v2M12 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7M21 19v-1a3 3 0 00-3-3M3 19v-1a3 3 0 013-3']];
let undo=null,tt;
// Desfazer volta só o que esta ação mudou, sem apagar o que outra pessoa fez no meio tempo.
const snap=()=>{const c=N(),a=flat(c),f=()=>{const m=flat(c);for(const[k,v]of dif(f.b,a))v===null?delete m[k]:m[k]=JSON.stringify(v);build(c,m)};f.sela=()=>f.b=flat(c);return f};
function toast(t,u){u?.sela?.();const e=$('#toast');e.innerHTML=`<span>${esc(t)}</span>${u?'<button data-a="undo">Desfazer</button>':''}`;undo=u;($('dialog[open]')||document.body).append(e);e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,5000)}
const mkSel=v=>`<select id="mk">${N().markets.includes(v)?'':'<option value="">Escolha o mercado</option>'}${N().markets.map(m=>`<option ${m==v?'selected':''}>${esc(m)}</option>`).join('')}<option value="+">+ Outro mercado</option></select>`;

function head(){const c=N();if(!c){$('#hd').innerHTML='<h1 style="font-size:36px;padding:8px 0">Nossas Compras</h1>';return}
 const l=L(),got=l.items.filter(i=>i.s==1),pen=l.items.filter(i=>!i.s),a=sum(got,i=>est(i)*i.q),b=sum(pen,i=>est(i)*i.q),T=a+b,lim=c.limit||0,mx=Math.max(T,lim,1);
 let h=`<select id="ns" aria-label="Trocar de núcleo">${myN().map(x=>`<option value="${esc(x.id)}" ${x==c?'selected':''}>${esc(x.n)}</option>`).join('')}<option value="+">+ Novo núcleo</option></select>`;
 if(tab=='lista'){h+=`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><select id="ls" aria-label="Trocar de lista">${c.lists.map(x=>`<option value="${esc(x.id)}" ${x==l?'selected':''}>${esc(x.n)}</option>`).join('')}<option value="+">+ Nova lista</option></select><button data-a="lcfg">Ajustar</button></div>`;
 h+=sees()?`<div class="tot"><div><small>No carrinho, ${got.length} de ${l.items.length} itens</small><div class="pr big"><sup>R$</sup>${brl(a)}</div></div><div style="text-align:right"><small>Previsão final</small><div class="pr" style="font-size:30px">${R(T)}</div></div></div>
 ${lim?`<div class="bar ${T>lim?'over':''}"><i style="width:${a/mx*100}%"></i><i style="width:${b/mx*100}%;opacity:${T>lim?.55:1}"></i></div><b>${T>lim?`Vai passar ${R(T-lim)} do limite de ${R(lim)}`:`Sobram ${R(lim-T)} do limite de ${R(lim)}`}</b>`:''}`
 :`<div class="tot"><div><small>Itens no carrinho</small><div class="pr big">${got.length} de ${l.items.length}</div></div></div><div class="bar"><i style="width:${l.items.length?got.length/l.items.length*100:0}%"></i></div>`}
 else h+=`<p style="font-weight:600">${{precos:'Onde sua lista sai mais barata',notas:'Leia a nota e guarde os preços',nucleo:des?'Seus núcleos e quem participa':'Quem participa deste núcleo'}[tab]}</p>`;
 $('#hd').innerHTML=h}

const who=i=>{const a=Object.keys(i.r||{});return a.length&&!(a.length==1&&a[0]==me().n)?', pedido de '+e2(a):''};
const V={
lista(){const l=L(),g={},see=sees(),jun=juntos();l.items.forEach(i=>(g[cat(i.n)]??=[]).push(i));const has=new Set(l.items.map(i=>key(i.n))),sug=known().filter(n=>!has.has(key(n))).slice(0,8);
 return jun+`<form id="fa" class="row" style="flex-wrap:nowrap"><input id="add" autocomplete="off" enterkeyhint="done" aria-label="Adicionar itens" placeholder="Ex.: 2 leite, 1 kg tomate, pão"><button class="go">Incluir</button></form>
 <div class="row" style="margin:10px 0"><button class="gy f" data-a="fala"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3M5 11a7 7 0 0014 0M12 18v3"/></svg>Falar o pedido</button><button class="gy f" data-a="cata">Escolher por segmento</button></div>
 ${sug.length?`<div class="chips">${sug.map(n=>`<button data-a="sug" data-n="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>`:''}
 ${see?`<label style="margin-top:8px">Comprando em ${mkSel(N().market)}</label>`:''}
 ${l.items.length?ORD.filter(c=>g[c]).map(c=>`<div class="cat">${c}</div>`+g[c].sort((a,b)=>(a.s==1)-(b.s==1)).map(i=>{const b=see&&byM(i.n)[0],e=see&&est(i);return`<div class="it ${['','on','no'][i.s]}"><button class="ck" data-a="ck" data-i="${esc(i.id)}" aria-pressed="${i.s==1}" aria-label="Marcar ${esc(i.n)}"><span>${['',I.ok,I.no][i.s]}</span></button><button class="n" data-a="ed" data-i="${esc(i.id)}"><b>${esc(i.n)}</b><small>${esc(qt(i)+who(i))}${i.s==2?', não achei':i.s==1&&i.sb?', '+esc(i.sb)+' pegou':!i.s&&b&&b.m!=N().market?`, mais barato: ${esc(b.m)} ${R(b.v)}`:''}</small></button>${see?`<span class="tag ${i.p?'':'g'}">${e?brl(e*i.q):'preço?'}</span>`:''}</div>`}).join('')).join('')
 +`${see?'<p class="s" style="margin-top:12px">Etiqueta amarela é preço confirmado. Cinza é estimativa pelo último preço guardado.</p>':'<p class="s" style="margin-top:12px">Os preços e gastos deste núcleo só aparecem se um responsável liberar para você.</p>'}<div class="row" style="margin-top:14px"><button class="go f" data-a="fim">Terminei a compra</button><button class="f" data-a="fam">Mandar no WhatsApp</button></div>`:`<p style="padding:34px 0">A lista está vazia. Escreva ou fale o primeiro item acima.</p>`}`},
precos(){const it=L().items.filter(i=>byM(i.n).length),non=L().items.length-it.length;
 const r=N().markets.map(m=>{let e=0,t=sum(it,i=>{const a=byM(i.n),x=a.find(y=>y.m==m);if(!x)e++;return(x?x.v:sum(a,y=>y.v)/a.length)*i.q});return{m,t,e}}).filter(x=>x.e<it.length).sort((a,b)=>a.t-b.t),mx=Math.max(...r.map(x=>x.t),1),best=sum(it,i=>byM(i.n)[0].v*i.q);
 return`<h2>${esc(L().n)}</h2>${r.length?r.map((x,k)=>`<div class="mk ${k?'':'win'}"><div><b>${esc(x.m)}</b><br><small>${k?`${R(x.t-r[0].t)} mais caro`:'Melhor opção para esta lista'}${x.e?`, ${x.e} ${x.e>1?'itens estimados':'item estimado'}`:''}</small></div><span class="tag ${k?'g':''}">${R(x.t)}</span><div class="mb"><i style="width:${x.t/mx*100}%"></i></div></div>`).join('')+(r.length>1?`<div class="sum" style="margin-top:16px"><small>Comprando cada item no mercado mais barato</small><div class="pr" style="font-size:40px">${R(best)}</div>${r[0].t-best>.005?`Economia de ${R(r[0].t-best)} sobre ir só ao ${esc(r[0].m)}. Veja se compensa a segunda viagem.`:'Um mercado só já resolve.'}</div>`:''):'<p>Guarde alguns preços e a comparação aparece aqui.</p>'}
 ${non?`<p class="s" style="margin-top:10px">${non} item(ns) da lista ainda sem preço guardado, fora desta conta.</p>`:''}
 <div class="row" style="margin:28px 0 10px;justify-content:space-between"><h2>Preços guardados</h2><button class="gy" data-a="np">+ Anotar preço</button></div><input id="bus" type="search" placeholder="Buscar produto" aria-label="Buscar produto"><div id="pls">${plist('')}</div>`},
notas(){return`<div class="step"><b>1</b><div class="st"><p><strong>Fotografe o QR Code da nota.</strong> O app confere a chave e identifica o mercado.</p><div class="row"><button class="go f" data-a="cam">Fotografar QR Code</button><button class="f" data-a="gal">Escolher foto</button></div><div id="qr"></div></div></div>
 <div class="step"><b>2</b><div class="st"><p><strong>Cole aqui o texto da página da nota.</strong> Na página da Fazenda, segure o dedo no texto, Selecionar tudo, Copiar.</p><textarea id="ntx" rows="4" aria-label="Texto da nota"></textarea><div class="row"><button class="go f" data-a="ler">Ler produtos e preços</button></div></div></div>
 <h2 style="margin:26px 0 6px">Notas lidas</h2>${N().notes.length?N().notes.map(n=>`<div class="mk"><div><b>${esc(n.m)}</b><br><small>${esc(dm(n.d))}, ${+n.c} produtos</small></div><span class="tag">${R(n.t)}</span></div>`).join(''):'<p class="s">Nenhuma ainda. Cada nota lida atualiza a comparação dos mercados.</p>'}`},
nucleo(){const seg=`<div class="seg"><button data-a="des" data-d="1" aria-pressed="${!!des}">Desenho</button><button data-a="des" data-d="0" aria-pressed="${!des}">Pessoas e ajustes</button></div>`;if(des)return seg+tree();const c=N(),b=boss(),mes=c.buys.filter(x=>x.d.slice(0,7)==day().slice(0,7));
 return seg+comoE()+`<div class="st">${c.members.map(m=>{const p=P(m.p);return`<div class="mk"><div><b>${esc(p.n)}${m.p==me().id?' (você)':''}</b><br><small>${p.kid?'Menor de idade, sem acesso próprio':m.role=='r'?'Responsável, vê tudo':m.g?'Convidado, vê listas e gastos':'Convidado, vê só as listas'}</small></div>${b&&m.p!=me().id?`<button data-a="mem" data-p="${esc(m.p)}">Alterar</button>`:''}</div>`}).join('')}
 ${c.inv.map(v=>`<div class="mk"><div><b>${esc(v.n)}</b><br><small>${valid(v)?`Convite de ${esc(v.by)}, ainda não entrou`:'O convite venceu, gere um novo link'}</small></div>${b?`<button data-a="rei" data-p="${esc(v.id)}">Convite</button>`:''}</div>`).join('')}
 ${b?'<button class="go full" data-a="conv">Convidar pessoa</button>':'<p class="s">Só os responsáveis convidam pessoas e liberam os gastos.</p>'}
 ${sees()?`<div class="sum" style="margin-top:22px"><small>Compras encerradas neste mês, valor estimado</small><div class="pr" style="font-size:40px">${R(sum(mes,x=>x.t))}</div>${mes.length?`${mes.length} compra${mes.length>1?'s':''}, a última por ${esc(mes.at(-1).by)}`:'Nenhuma compra encerrada ainda.'}</div>`:''}
 <h2 style="margin-top:30px">Mandar ${esc(L().n)}</h2><p>Para quem ainda não usa o app.</p><pre id="msg">${esc(msg())}</pre><div class="row"><a class="btn go f" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg())}">Mandar no WhatsApp</a><button class="f" data-a="cp">Copiar texto</button></div>
 <h2 style="margin-top:30px">Receber de alguém</h2><p>Copie a mensagem que chegou no WhatsApp e cole aqui. Vale lista nova, itens soltos ou a resposta de quem já comprou.</p><textarea id="rx" rows="4" aria-label="Mensagem recebida" placeholder="Cole a mensagem"></textarea><button class="gy full" data-a="rx">Juntar na lista</button>
 <h2 style="margin-top:30px">Ajustes</h2><label class="ch"><input type="checkbox" id="lg" ${S.lg?'checked':''}><span>Letra grande<small>Vale só neste aparelho</small></span></label>
 ${b?`<p class="s">${c.bk?'Última cópia de segurança: '+esc(dm(c.bk)):'Nenhuma cópia de segurança feita ainda.'} Guarde o texto copiado. Para restaurar, cole em Receber de alguém.</p><button class="full" data-a="bk">Copiar backup deste núcleo</button>`:''}
 <div class="row">${b?'<button class="f" data-a="ren">Mudar nome do núcleo</button>':''}<button class="f" data-a="sair" style="color:var(--r)">Sair deste núcleo</button></div>
 <h2 style="margin-top:30px">Sua conta</h2><p>Você entra como <b>${esc(me().n)}</b>.</p><div class="row"><button class="f" data-a="meu">Mudar meu nome</button><button class="f" data-a="apar">Usar em outro aparelho</button></div>
 ${S.email?`<p>Login: <b style="overflow-wrap:anywhere">${esc(S.email)}</b></p><button class="full" data-a="logi">Trocar e-mail ou senha</button>`:`<p>Crie um login para voltar à sua conta se trocar de celular. É opcional.</p><button class="gy full" data-a="logi">Criar login com e-mail</button>`}
 <button class="full" data-a="outros">Desconectar meus outros aparelhos</button><div class="row"><button class="f" data-a="fora">Sair deste aparelho</button><button class="f" data-a="apaga" style="color:var(--r)">Apagar minha conta</button></div><p class="s">Guardamos o seu nome, o e-mail se você criar o login, os núcleos de que você participa e o que é escrito neles. A senha não fica guardada, e os áudios são transcritos e descartados.</p></div>`}};
// O desenho parte de quem está usando e só percorre os núcleos dessa pessoa (myN); nenhum outro núcleo entra na conta.
const ini=n=>{const w=n.replace(/^(seu|dona|tio|tia|vo|vó|vô)\s+/i,'').split(/\s+/);return((w[0]?.[0]||'')+(w.length>1?w.at(-1)[0]:'')).toUpperCase()};
// Deixa à vista que a lista é uma só: quem já entrou, quem falta aceitar e o que fazer.
const outros=c=>c.members.filter(m=>m.p!=S.me&&!P(m.p).kid).map(m=>P(m.p).n);
const falta1=c=>c.inv.length?`<p><b>${c.inv.length>1?'Faltam':'Falta'} entrar: ${esc(e2(c.inv.map(v=>v.n)))}.</b> Enquanto não ${c.inv.length>1?'tocarem':'tocar'} no link do WhatsApp e em Entrar, não ${c.inv.length>1?'veem':'vê'} esta lista.</p>`:'';
function juntos(){const c=N(),o=outros(c);return o.length||c.inv.length?`<div class="junto">${o.length?`<p>Lista única com <b>${esc(e2(o))}</b>. O que um muda, todos veem.</p>`:''}${falta1(c)}${c.inv.length&&boss()?'<button data-a="falt">Ver convites</button>':''}</div>`:boss()?'<div class="junto"><p>Só você vê esta lista. Convide a família para usar a mesma.</p><button data-a="conv">Convidar</button></div>':''}
function comoE(){const c=N(),o=outros(c);return`<div class="junto" style="margin-bottom:20px"><p><b>${esc(c.n)}: ${o.length?`você e ${esc(e2(o))} usam a mesma lista.`:'por enquanto, só você.'}</b></p>${falta1(c)}<button data-a="como">Como funciona</button></div>`}
function tree(){const a=myN(),many=id=>a.filter(n=>n.members.some(m=>m.p==id)).length>1;let two=0;
 const h=a.map(n=>{const mine=n.members.find(m=>m.p==me().id),b=mine.role=='r',face=(p,cl,t)=>{const d=many(p.id);if(d)two=1;const x=`<span class="av ${cl} ${d?'two':''}" aria-hidden="true">${esc(ini(p.n))}</span>${esc(p.n)}<small>${t}${d?'<span hidden>, também em outro núcleo seu</span>':''}</small>`;return b?`<button data-a="mem" data-p="${esc(p.id)}" data-n="${esc(n.id)}">${x}</button>`:`<div>${x}</div>`};
  const o=n.members.filter(m=>m.p!=me().id).sort((x,y)=>(x.role!='r')-(y.role!='r'));
  return`<li><div class="nb"><div><h3>${esc(n.n)}</h3><small>Você é ${b?'responsável':'convidado'}</small></div>${o.length||n.inv.length?`<div class="pp">${o.map(m=>{const p=P(m.p);return face(p,m.role=='r'?'r':'',m.role=='r'?'responsável':p.kid?'menor':'convidado')}).join('')}${n.inv.map(v=>{const x=`<span class="av w" aria-hidden="true">${esc(ini(v.n))}</span>${esc(v.n)}<small>aguardando</small>`;return b?`<button data-a="rei" data-p="${esc(v.id)}" data-n="${esc(n.id)}">${x}</button>`:`<div>${x}</div>`}).join('')}</div>`:'<p class="s" style="padding:14px">Só você, por enquanto.</p>'}<div class="row"><button class="f" data-a="ir" data-n="${esc(n.id)}">Abrir lista</button>${b?`<button class="f" data-a="conv" data-n="${esc(n.id)}">Convidar</button>`:''}</div></div></li>`}).join('');
 return comoE()+`<div class="root"><span class="av" aria-hidden="true">${esc(ini(me().n))}</span><div><h2>${esc(me().n)}</h2><small>${a.length>1?`Participa de ${a.length} núcleos`:'Participa de 1 núcleo'}</small></div></div><ul class="tree">${h}</ul>${two?'<p class="s" style="margin-top:16px">O contorno vermelho mostra quem também está em outro núcleo seu.</p>':''}<p class="s" style="margin-top:10px">Aqui aparecem só os núcleos de que você participa.</p><button class="full" style="margin-top:14px" data-a="novo">Criar outro núcleo</button>`}
function plist(q){return known().filter(n=>last(n).length&&norm(n).includes(norm(q))).map(n=>{const a=byM(n),mx=Math.max(...a.map(x=>x.v));return`<div class="p"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h3>${esc(n)}</h3><button class="l" data-a="hist" data-n="${esc(n)}">Histórico</button></div>${a.map((x,k)=>`<div class="pl ${k||a.length<2?'':'win'}"><span>${esc(x.m)}</span><div class="mb"><i style="width:${x.v/mx*100}%"></i></div><b>${brl(x.v)}</b></div>`).join('')}</div>`}).join('')||'<p style="padding:16px 0">Nenhum produto encontrado.</p>'}
function msg(){const l=L(),h=l.items.some(i=>i.s),c=N();return`*${l.n}* (pedido de ${me().n})\n`+l.items.slice().sort((a,b)=>ORD.indexOf(cat(a.n))-ORD.indexOf(cat(b.n))).map(i=>`${['▢','✅','❌'][i.s]} ${qt(i)} ${i.n}`).join('\n')+(sees()?(h?`\n\nNo carrinho: ${R(sum(l.items.filter(i=>i.s==1),i=>est(i)*i.q))}`:'')+(c.limit?`\nLimite: ${R(c.limit)}`:''):'')}
function draw(top){save();const c=N();if(!c||!sees()&&(tab=='precos'||tab=='notas'))tab='lista';
 document.body.classList.toggle('lg',!!S.lg);
 $('nav').hidden=!c;if(c)$('#nv').innerHTML=NAV.filter(n=>sees()||n[0]=='lista'||n[0]=='nucleo').map(n=>`<button data-a="tab" data-t="${n[0]}" ${tab==n[0]?'aria-current="page"':''}><svg viewBox="0 0 24 24"><path d="${n[2]}"/></svg>${n[1]}</button>`).join('');head();
 $('#v').innerHTML=cartao()+chamado()+(c?(tab=='lista'?barraM():'')+V[tab]():S.me?`<div class="st" style="padding:20px 0"><h2>Você ainda não participa de um núcleo</h2><p>Crie o núcleo da sua casa ou abra um convite.</p><button class="go full" data-a="novo">Criar meu núcleo</button><button class="full" data-a="temc">Recebi um convite</button></div>`:porta())+instalar();
 estado();if(top)scrollTo(0,0)}
// Redesenha com o que chegou dos outros, sem perder o que está sendo digitado.
function redraw(){const a=document.activeElement;if(a?.tagName=='SELECT'&&!a.closest('dialog'))return void(espera=1);espera=0;
 const f=['add','ntx','rx','bus'].map(i=>[i,$('#'+i)?.value]),id=a?.id,p=a?.selectionStart,y=scrollY;draw();
 f.forEach(([i,v])=>{const e=$('#'+i);if(e&&v)e.value=v});if($('#bus')?.value)$('#pls').innerHTML=plist($('#bus').value);
 if(id&&!a.isConnected){const e=$('#'+id);e?.focus({preventScroll:true});try{e?.setSelectionRange(p,p)}catch{}}scrollTo(0,y);if(dg.open&&$('#cr')&&!$('#cs').matches(':focus'))cdraw()}
let espera=0;
const dg=$('#dg');dg.addEventListener('close',()=>para(1));const open=h=>{document.body.append($('#toast'));dg.innerHTML=h;if(!dg.open)dg.showModal()},X='<button type="button" class="f" data-a="x">Cancelar</button>';
let onS=null;const ask=(h,f,b='Salvar')=>{onS=f;open(`<form id="fd" class="st">${h}<div class="row">${X}<button class="go f">${b}</button></div></form>`)};
const val=i=>$('#'+i)?.value.trim()??'',on=i=>!!$('#'+i)?.checked;
const market=n=>{n=n.trim();const m=N().markets.find(x=>norm(x)==norm(n));if(m)return m;if(n)N().markets.push(n);return n};
const tot=i=>{i.q=sum(Object.values(i.r),x=>x)||i.q};
// Pedidos de pessoas diferentes somam; o mesmo pedido colado de novo troca só a parte daquela pessoa.
function put(a,by=me().n,paste){const l=L();a.forEach(x=>{const o=l.items.find(i=>key(i.n)==key(x.n)&&i.u==x.u);
 if(x.s){const y=o||l.items.find(i=>key(i.n)==key(x.n));if(y){y.s=x.s;y.sb=x.s==1?by:''}else l.items.push({...item(x.n,x.q,x.u,by,x.s,x.s==1?by:'')});return}
 if(!o)return l.items.push(item(x.n,x.q,x.u,by));
 if(o.s){o.s=0;o.sb='';o.p=0;if(!paste){o.r={[by]:x.q};o.q=x.q;return}}
 if(!Object.keys(o.r).length)o.r={[by]:paste?0:o.q};
 o.r[by]=paste?x.q:(o.r[by]||0)+x.q;tot(o)})}
function edit(i){const ks=Object.keys(i.r||{}),ns=[...new Set([...N().members.map(m=>P(m.p).n),...ks])];
 ask(`<h2>${esc(i.n)}</h2><label>Produto<input id="en" value="${esc(i.n)}"></label><div class="row"><label class="f">Quantidade<input id="eq" inputmode="decimal" value="${esc(qf(i.q))}"></label><label class="f">Unidade<select id="eu">${UN.map(u=>`<option ${u==i.u?'selected':''}>${u}</option>`).join('')}</select></label></div><label>Quem pediu<select id="ew">${ks.length>1?`<option value="">${esc(e2(ks))}</option>`:''}${ns.map(n=>`<option ${ks.length==1&&ks[0]==n?'selected':''}>${esc(n)}</option>`).join('')}</select></label>${sees()?`<label>Preço de cada um hoje, no ${esc(N().market||'mercado')}<input id="ep" inputmode="decimal" placeholder="${est(i)?'Último: '+brl(est(i)):'0,00'}" value="${i.p?brl(i.p):''}"></label>`:''}<div class="row"><button type="button" class="f" data-a="miss" data-i="${esc(i.id)}">Não achei</button><button type="button" class="f" data-a="del" data-i="${esc(i.id)}" style="color:var(--r)">Tirar da lista</button></div>`,()=>{i.n=val('en')||i.n;i.u=val('eu');const q=num(val('eq'))||i.q,w=val('ew');if(w)i.r={[w]:q};else if(q!=i.q){const k=q/i.q;ks.forEach(x=>i.r[x]*=k)}i.q=q;if(!sees())return;const p=num(val('ep'));if(p&&p!=i.p)addPrice(i.n,N().market,p);if(p&&!i.s){i.s=1;i.sb=me().n}i.p=p;if(p&&!N().market)toast('Escolha o mercado para guardar este preço na comparação')})}
function parseNote(t){const re=/\(\s*C[óo]d(?:igo)?\.?:?\s*([^)]*?)\s*\)\s*Qtde\.?\s*:?\s*([\d.,]+)\s*UN\s*:?\s*(\S+)\s*Vl\.?\s*Unit\.?\s*:?\s*([\d.,]+)\s*Vl\.?\s*Total\s*([\d.,]+)/gi;let m,e=0,a=[];while(m=re.exec(t)){const n=t.slice(e,m.index).split('\n').map(x=>x.trim()).filter(Boolean).pop()||'';e=re.lastIndex;const v=num(m[4]);if(n&&v)a.push({r:n.replace(/\s+/g,' '),q:num(m[2]),v,t:num(m[5])})}
 const c=t.match(/^(.*)\n\s*CNPJ\s*:?\s*([\d./-]{14,20})/mi),d=t.match(/Emiss[ãa]o\s*:?\s*(\d\d)\/(\d\d)\/(\d{4})/i);return{a,m:c?.[1].trim()||'',c:(c?.[2]||'').replace(/\D/g,''),d:d?`${d[3]}-${d[2]}-${d[1]}`:null}}
function guess(r){const k=key(r);if(Object.hasOwn(N().alias,k))return N().alias[k];const w=k.replace(/(\d)\s(kg|g|l|ml)\b/g,'$1$2').split(' ');const c=known().filter(n=>key(n).split(' ')[0].slice(0,4)==w[0].slice(0,4)&&key(n).split(' ').filter(x=>x!='de').every(x=>w.some(y=>y==x||x.length>3&&y.length>2&&(y.startsWith(x)||x.startsWith(y))))).sort((a,b)=>b.length-a.length);return c[0]||cap(r.toLowerCase())}
function review(t){const n=parseNote(t);if(!n.a.length)return toast('Não encontrei produtos nesse texto. Copie a página inteira da nota.');const g=N().cnpj[n.c]||N().markets.find(m=>norm(n.m).startsWith(norm(m)))||cap((n.m||'').toLowerCase()),d=n.d||day();
 ask(`<h2>${n.a.length} produtos, ${R(sum(n.a,x=>x.t))}</h2><div class="row"><label class="f">Mercado<input id="nm" value="${esc(g)}" required></label><label class="f">Data<input id="nd" type="date" value="${esc(d)}"></label></div><p class="s">Confira o nome de cada produto. O app aprende e acerta sozinho na próxima nota.</p><datalist id="kn">${known().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>${n.a.map((x,i)=>`<div class="rv"><input type="checkbox" id="c${i}" checked aria-label="Guardar"><div><small>${esc(x.r)}</small><input id="g${i}" list="kn" value="${esc(guess(x.r))}" aria-label="Nome do produto"></div><span class="tag">${brl(x.v)}</span></div>`).join('')}`,()=>{const m=market(val('nm')),d=val('nd')||day();if(n.c)N().cnpj[n.c]=m;let c=0;n.a.forEach((x,i)=>{const nm=val('g'+i);if(!on('c'+i)||!nm)return;c++;N().alias[key(x.r)]=nm;addPrice(nm,m,x.v,d);const o=L().items.find(j=>key(j.n)==key(nm));if(o){o.s=1;o.sb=me().n;o.p=x.v;if(x.q&&x.q!=o.q){o.q=x.q;o.r={[me().n]:x.q}}}});N().notes.unshift({id:uid(),m,d,c,t:sum(n.a,x=>x.t)});toast(c+' preços guardados')},'Guardar preços')}
function chave(t){const k=(t.match(/\d{44}/)||[])[0];if(!k)return null;let s=0,w=2;for(let i=42;i>=0;i--){s+=k[i]*w;w=w==9?2:w+1}const r=s%11,dv=r<2?0:11-r;return{ok:dv==k[43],mes:k.slice(4,6)+'/20'+k.slice(2,4),c:k.slice(6,20),nf:+k.slice(25,34),url:/^https?:\/\/[\w.-]+\.gov\.br\//i.test(t)?t.replace(/^http:/i,'https:'):null}}
async function photo(f){if(!f)return;const o=$('#qr');o.innerHTML='<p>Lendo a foto…</p>';let t='';try{const b=await createImageBitmap(f);if('BarcodeDetector'in self)try{t=(await new BarcodeDetector({formats:['qr_code']}).detect(b))[0]?.rawValue||''}catch{}
 for(const s of[1000,1700,600]){if(t||!self.jsQR)break;const z=Math.min(1,s/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*z;c.height=b.height*z;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(b,0,0,c.width,c.height);t=jsQR(x.getImageData(0,0,c.width,c.height).data,c.width,c.height)?.data||''}}catch{}
 const q=t&&chave(t);o.innerHTML=!t?'<p><b>Não consegui ler.</b> Chegue mais perto, com o QR Code reto e bem iluminado, e tente de novo.</p>':!q?'<p><b>Esse QR Code não é de nota fiscal.</b> Use o que fica no rodapé do cupom do mercado.</p>':!q.ok?'<p><b>A chave da nota não confere.</b> Fotografe outra vez.</p>':`<div class="sum"><b>Nota ${q.nf}${N().cnpj[q.c]?', '+esc(N().cnpj[q.c]):''}</b><br><small>${esc(q.mes)}, CNPJ ${esc(q.c.replace(/^(..)(...)(...)(....)(..)$/,'$1.$2.$3/$4-$5'))}</small>${q.url?`<a class="btn go full" style="margin-top:12px" target="_blank" rel="noopener" href="${esc(q.url)}">Abrir a nota na Fazenda</a>`:''}</div>`}
async function copy(t,ok){try{await navigator.clipboard.writeText(t);toast(ok)}catch{open(`<div class="st"><h2>Copie o texto</h2><textarea rows="8" readonly>${esc(t)}</textarea><button class="full" data-a="x">Fechar</button></div>`)}}
// Backup vem de fora: tudo é reconstruído campo a campo, com ids novos e tipos conferidos.
function clean(n){const str=(x,z=80)=>typeof x=='string'?x.slice(0,z):'',nn=x=>Number.isFinite(+x)&&+x>0?Math.min(+x,1e6):0,dt=x=>/^\d{4}-\d\d-\d\d$/.test(x)?x:day(),arr=(x,z)=>Array.isArray(x)?x.filter(y=>y&&typeof y=='object').slice(0,z):[],map=o=>{const r={};if(o&&typeof o=='object')Object.entries(o).slice(0,2000).forEach(([k,v])=>{k=norm(k);if(k&&str(v))r[k]=str(v)});return r};
 if(!Array.isArray(n?.lists)||!Array.isArray(n.prices)||!Array.isArray(n.markets))throw 0;
 const lists=arr(n.lists,60).map((l,k)=>({id:uid(),o:agora()+k,n:str(l.n)||'Lista',items:arr(l.items,500).filter(i=>str(i.n)).map((i,k)=>{const q=nn(i.q)||1,r={};if(i.r&&typeof i.r=='object')Object.entries(i.r).slice(0,20).forEach(([k,v])=>{if(k!='__proto__'&&nn(v))r[k.slice(0,40)]=nn(v)});else if(str(i.by))r[str(i.by,40)]=q;return{id:uid(),n:str(i.n),q,u:UN.includes(i.u)?i.u:'un',r,s:[1,2].includes(i.s)?i.s:0,sb:str(i.sb,40),p:nn(i.p),o:agora()+k}})}));
 if(!lists.length)throw 0;const markets=[...new Set(n.markets.map(m=>str(m)).filter(Boolean))].slice(0,60);
 return{lists,cur:lists[0].id,markets,market:markets.includes(n.market)?n.market:'',limit:nn(n.limit),prices:arr(n.prices,5000).filter(p=>str(p.n)&&nn(p.v)).map(p=>({id:uid(),n:str(p.n),m:str(p.m),v:nn(p.v),d:dt(p.d)})),notes:arr(n.notes,500).map(x=>({id:uid(),m:str(x.m),d:dt(x.d),c:nn(x.c),t:nn(x.t)})),buys:arr(n.buys,1000).map(x=>({id:uid(),d:dt(x.d),t:nn(x.t),by:str(x.by,40)})),alias:map(n.alias),cnpj:map(n.cnpj)}}
function receive(t){t=t.trim();if(!t)return toast('Cole a mensagem primeiro');const o=snap();if(t.startsWith('LISTADACASA:')){if(!boss())return toast('Só um responsável restaura o backup');try{Object.assign(N(),clean(JSON.parse(t.slice(12))));draw(1);return toast('Backup restaurado',o)}catch{return toast('Esse backup está incompleto')}}
 const by=(t.match(/pedido de ([^)\n]{1,40})\)/)||[])[1]||'WhatsApp',a=[];t.split('\n').forEach(x=>{x=x.replace(/^\[[^\]]*\][^:]*:\s*/,'').trim();if(!x||/^\*.*\*/.test(x)||/^(no carrinho|limite)\s*:/i.test(x))return;const s=x.startsWith('✅')?1:x.startsWith('❌')?2:0,mark=/^[✅❌▢]/u.test(x);x=x.replace(/^[✅❌▢]\s*/u,'');(mark?[parse(x)]:many(x)).forEach(i=>i&&a.push({...i,s,mark}))});
 if(!a.length)return toast('Não achei itens nessa mensagem');
 const reply=a.some(i=>i.s),has=i=>L().items.some(j=>key(j.n)==key(i.n));put(a.filter(i=>i.s||!((reply||by==me().n)&&has(i))),by,true);tab='lista';draw(1);toast(a.length+' itens recebidos',o)}
const valid=v=>v.exp>agora(),guardado=v=>{try{return(JSON.parse(localStorage.getItem('nc-links'))||{})[v.id]}catch{}},
 guarda=(id,c)=>{try{const o=JSON.parse(localStorage.getItem('nc-links'))||{};o[id]=c;localStorage.setItem('nc-links',JSON.stringify(Object.fromEntries(Object.entries(o).slice(-60))))}catch{}},
 link=c=>location.origin+'/nossas-compras/#convite='+c;
const invMsg=(v,c)=>`Oi, ${v.n}! ${v.by} convidou você para o núcleo "${c.n}" no app Nossas Compras. Toque para entrar:\n${link(guardado(v))}\n\nO convite é só para você e vale 7 dias.`;
function showInv(v){const c=N(),t=invMsg(v,c);open(`<div class="st"><h2>Convite para ${esc(v.n)}</h2><pre>${esc(t)}</pre><a class="btn go full" id="wi" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t)}">Mandar pelo WhatsApp</a><button class="full" data-a="cpi" data-p="${esc(v.id)}">Copiar convite</button><p class="s">O link serve para uma pessoa só. Depois que ela entrar, ele deixa de funcionar.</p><div class="row"><button class="f" data-a="novol" data-p="${esc(v.id)}">Gerar novo link</button><button class="f" data-a="uninv" data-p="${esc(v.id)}" style="color:var(--r)">Cancelar convite</button></div><button class="full" data-a="x">Fechar</button></div>`)}
const invOf=e=>N().inv.find(v=>v.id==e.dataset.p);
// Entende um pedido falado, com ou sem vírgulas: "oi filho, preciso de dois quilos de tomate, café e não traz pão".
const ws=x=>new Set(x.split(' ')),LIG=ws('de do da dos das com sem para pra pro em'),ART=ws('o a os as'),FIM=ws('e mais tambem mas ai entao depois'),
 SOBRA=ws('oi ola alo filho filha mae pai vo neto neta amor querido querida gente bom boa dia tarde noite tudo bem preciso precisa precisamos precisando quero queria comprar compra compre traz traga trazer pega pegue pegar acabou acabaram acabando falta faltou faltando ta esta estao tem ter aqui casa favor por obrigado obrigada beijo beijos pode poderia voce vc que mim me eu nos esquece esqueca esquecer lembra lembrar bota botar coloca coloque colocar lista na no ah eh hum so la ver viu tchau ne vou fazer mercado supermercado hoje amanha leva levar manda mandar pouco passar passa ate logo'),
 SOLTO=ws('po dental moida condensado sanitaria ralado cheiro');
function ouvir(txt){const cat1=dict(SK),nome=dict();SEG.forEach(g=>g.p.forEach(p=>nome[key(p.n)]=p));CATS.forEach(c=>c[1].split(' ').forEach(w=>{if(!SOLTO.has(w))cat1[key(w)]??=c[0]}));known().forEach(n=>cat1[key(n)]??='x');
 const T=String(txt).slice(0,4000).replace(/(\d)[.,](?=\d)/g,'$1_').replace(/[.,;:!?\n]+/g,' , ').replace(/(\d)_/g,'$1,').replace(/(\d)([a-zç]+)/gi,'$1 $2').split(/\s+/).filter(Boolean),K=T.map(w=>w==','?',':/\d/.test(w)?w:norm(w)),k1=w=>key(w.replace(/(oes|aes)$/,'ao'));
 const out=[];let c=null,nao=false,junto=false;
 const fecha=()=>{if(c){while(c.w.length&&(LIG.has(norm(c.w.at(-1)))||ART.has(norm(c.w.at(-1)))))c.w.pop();const n=c.w.join(' '),p=nome[n.split(' ').map(x=>k1(norm(x))).join(' ')];if(n&&key(n))out.push({n:(p?.n||cap(n)).slice(0,80),q:c.q||1,u:c.u||(!c.q&&p?.u)||'un'})}c=null},novo=(q,u)=>{fecha();c={w:[],q,u}};
 for(let i=0;i<T.length;i++){const w=K[i],nx=K[i+1];
  if(w==','){fecha();nao=junto=false;continue}
  if(w=='nao'){fecha();if(!/^(esque|pode)/.test(nx||''))nao=true;continue}
  if(nao){if(w=='mas')nao=false;continue}
  const q=/\d/.test(w)?num(w):W[w];
  if(q&&!junto){let u=U[nx],j=u?i+2:i+1,v=q;if(u&&K[j]=='e'&&/^mei[oa]$/.test(K[j+1]||'')){v+=.5;j+=2}
   if(u&&K[j]!='de'&&c?.w.length&&!c.q){c.q=v;c.u=u;fecha()}else novo(v,u);
   if(K[j]=='de')j++;i=j-1;continue}
  if(FIM.has(w)&&!junto){fecha();continue}
  if(U[w]&&w.length>2&&!c?.w.length&&nx=='de'){if(c)c.u=U[w];else novo(0,U[w]);i++;continue}
  if(c?.w.length&&LIG.has(w)){if(SOBRA.has(nx||'')||!nx||nx==',')fecha();else{c.w.push(T[i]);junto=true}continue}
  if(ART.has(w)){if(junto)c.w.push(T[i]);continue}
  if(LIG.has(w))continue;
  let m=0;for(let l=Math.min(5,T.length-i);l&&!m;l--)if(cat1[K.slice(i,i+l).map(k1).join(' ')])m=l;
  if(!m&&SOBRA.has(w)&&!junto){if(c?.w.length)fecha();continue}
  if(m&&c?.w.length&&!junto)novo(0,'');if(!c)novo(0,'');c.w.push(...T.slice(i,i+(m||1)));i+=(m||1)-1;junto=false}
 fecha();const o=dict();out.forEach(x=>{const k=key(x.n)+x.u;if(o[k])o[k].q+=x.q;else o[k]=x});return Object.values(o)}
// Voz: grava aqui ou recebe um arquivo de áudio, transcreve no servidor e separa os produtos para conferir.
let gr=null,base='',fila=[],ouvindo=0,lote=0;
function fbtn(t){const b=$('#fm');if(!b)return;b.disabled=!!ouvindo;b.textContent=ouvindo?'Entendendo o áudio…':gr?'Terminei de falar':'Tocar e falar';$('#fh').textContent=t||(gr?'Estou ouvindo. Fale normalmente e toque quando terminar.':'Fale tudo de uma vez, escolha um áudio recebido ou escreva no quadro.')}
async function grava(){let st;try{st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}})}catch{return fbtn('O microfone não foi liberado. Libere nas permissões do navegador, ou use o microfone do teclado no quadro abaixo.')}
 if(!$('#ft'))return st.getTracks().forEach(t=>t.stop());const m=new MediaRecorder(st,{audioBitsPerSecond:24000}),p=[];m.jogar=0;m.ondataavailable=e=>e.data.size&&p.push(e.data);
 m.onstop=()=>{clearTimeout(m.t);st.getTracks().forEach(t=>t.stop());gr=null;if(!m.jogar)transcreve(new Blob(p,{type:m.mimeType}));else fbtn()};m.start();m.t=setTimeout(()=>para(),3e5);gr=m;$('#fr').innerHTML='';fbtn()}
function para(jogar){if(jogar)lote++;if(!gr)return;gr.jogar=jogar;if(gr.state!='inactive')gr.stop()}
async function transcreve(b){const meu=lote;if(b.size>2e6)return fbtn('Esse áudio é longo demais. Use um de até dez minutos.');ouvindo=1;fbtn();let aviso='';
 try{const d=await new Promise((ok,no)=>{const f=new FileReader;f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)});const r=await pede('audio',d.slice(d.indexOf(',')+1),1);
  if(meu==lote&&$('#ft')){base=($('#ft').value+' '+r.texto).trim();$('#ft').value=base;if(r.texto)fver();else aviso='Não ouvi nenhuma palavra. Tente de novo, mais perto do celular.'}}catch(e){aviso=e.message}
 ouvindo=0;if(meu==lote)fbtn(aviso)}
function fver(){fila=ouvir($('#ft').value);const e=$('#fr');e.innerHTML=fila.length?`<h2 style="margin:18px 0 4px">Entendi assim</h2>${fila.map((x,i)=>`<div class="rv" style="grid-template-columns:36px minmax(0,1fr) 5.4em"><input type="checkbox" id="fc${i}" checked aria-label="Incluir ${esc(x.n)}"><input id="fn${i}" value="${esc(x.n)}" aria-label="Produto"><input id="fq${i}" value="${esc(qt(x))}" aria-label="Quantidade"></div>`).join('')}<label style="margin-top:14px">Quem pediu<select id="fp">${N().members.map(m=>`<option ${m.p==S.me?'selected':''}>${esc(P(m.p).n)}</option>`).join('')}</select></label><button class="go full" style="margin-top:14px" data-a="finc">Incluir na lista</button>`:'<p style="margin-top:14px">Não encontrei produtos. Tente, por exemplo: dois quilos de tomate, café e pão.</p>';e.scrollIntoView({block:'nearest'})}
let cs='',cq='';
const segP=g=>{const o=dict();g.p.forEach(p=>o[key(p.n)]=p);known().filter(n=>cat(n)==g.n).forEach(n=>o[key(n)]??={n,u:'un'});return Object.values(o).sort((a,b)=>a.n.localeCompare(b.n))};
const inL=n=>L().items.find(i=>key(i.n)==key(n));
const crow=p=>{const i=inL(p.n),d=`data-n="${esc(p.n)}" data-u="${esc(p.u)}"`;return`<div class="cr"><div>${esc(p.n)}${i?.s==1?'<small>Já no carrinho</small>':''}</div>${i&&!i.s?`<button data-a="cm" ${d} aria-label="Menos ${esc(p.n)}">−</button><span class="q">${esc(qt(i))}</span><button class="gy" data-a="cp1" ${d} aria-label="Mais ${esc(p.n)}">+</button>`:`<button class="gy" data-a="cp1" ${d} aria-label="Incluir ${esc(p.n)}">Incluir</button>`}</div>`};
function cbody(){const q=norm(cq);if(q){const a=SEG.map(g=>[g,segP(g).filter(p=>norm(p.n).includes(q))]).filter(x=>x[1].length);
  return a.map(([g,p])=>`<div class="cat">${g.n}</div>${p.map(crow).join('')}`).join('')||`<p style="padding:18px 0">Não está nas sugestões.</p><button class="go full" data-a="cp1" data-n="${esc(cap(cq.trim()))}" data-u="un">Incluir ${esc(cap(cq.trim()))}</button>`}
 if(cs)return segP(SEG.find(g=>g.n==cs)).map(crow).join('');
 const c=dict();L().items.forEach(i=>c[cat(i.n)]=(c[cat(i.n)]||0)+1);
 return['Supermercado','Outras lojas'].map((t,k)=>`<div class="cat">${t}</div><div class="sg">${SEG.filter(g=>g.o==k).map(g=>`<button data-a="cseg" data-n="${g.n}"><span>${g.n}</span><small>${c[g.n]?`${c[g.n]} na lista`:`${segP(g).length} sugestões`}</small></button>`).join('')}</div>`).join('')}
function cdraw(top){$('#ct').textContent=cs&&!cq?cs:'Escolher produtos';$('#cb').hidden=!cs&&!cq;$('#cr').innerHTML=cbody();$('#cn2').textContent=`Pronto, ${L().items.length} ${L().items.length==1?'item':'itens'} na lista`;if(top)dg.scrollTop=0}
const it=e=>L().items.find(i=>i.id==e.dataset.i);
const newN=()=>ask('<h2>Novo núcleo</h2><p>Isto cria uma lista separada, de outra família. Para mais gente usar a lista que você já tem, use Convidar. Ninguém entra sem convite.</p><label>Nome do núcleo<input id="kn1" required maxlength="40" placeholder="Ex.: Casa dos meus pais"></label>',()=>vai('nucleo',{nome:val('kn1')},r=>{S.cur=r.n;tab='nucleo';return'Núcleo criado. Agora convide quem vai participar.'}),'Criar');
const at=e=>{if(e?.dataset?.n&&myN().some(n=>n.id==e.dataset.n))S.cur=e.dataset.n};
const A={fala(){base='';open(`<div style="min-height:60dvh"><h2>Falar o pedido</h2><p class="s" id="fh" style="margin:6px 0 12px"></p><button class="go full" id="fm" data-a="fmic" style="min-height:64px;font-size:19px;margin-bottom:10px"></button><button class="full" data-a="aud" style="margin-bottom:12px">Escolher um áudio recebido</button><textarea id="ft" rows="4" aria-label="Pedido falado" placeholder="Ex.: Oi filho, preciso de dois quilos de tomate, uma caixa de leite e café"></textarea><button class="gy full" style="margin-top:10px" data-a="fver">Separar os produtos</button><div id="fr"></div><button class="full" style="margin-top:10px" data-a="x">Fechar</button></div>`);fbtn()},
fmic(){gr?para():grava()},
fver(){base=$('#ft').value.trim();fver()},
finc(){const by=val('fp'),o=snap(),a=[];fila.forEach((x,i)=>{const n=val('fn'+i);if(!on('fc'+i)||!n)return;const m=val('fq'+i).match(/^([\d.,]+)\s*(\S*)/),t=norm(m?.[2]||'');a.push({n:cap(n),q:num(m?.[1])||x.q,u:UN.find(u=>norm(u)==t)||U[t]||x.u})});if(!a.length)return toast('Marque pelo menos um produto');put(a,by);dg.close();draw();toast(a.length+(a.length==1?' item incluído':' itens incluídos'),o)},
cata(){cs=cq='';open(`<div style="min-height:78dvh"><div class="row" style="flex-wrap:nowrap;justify-content:space-between"><h2 id="ct"></h2><button id="cb" data-a="cback">Segmentos</button></div><div class="top"><input id="cs" type="search" autocomplete="off" placeholder="Buscar produto" aria-label="Buscar nas sugestões"></div><div id="cr"></div><div style="position:sticky;bottom:-24px;background:var(--bg);padding:12px 0 24px"><button class="go full" id="cn2" data-a="x"></button></div></div>`);cdraw(1)},
cseg(e){cs=e.dataset.n;cdraw(1)},cback(){cs=cq='';$('#cs').value='';cdraw(1)},
cp1(e){const i=inL(e.dataset.n),u=i&&!i.s?i.u:e.dataset.u;put([{n:i?i.n:e.dataset.n,q:u=='kg'&&i&&!i.s?.5:1,u}]);draw();cdraw()},
cm(e){const i=inL(e.dataset.n),m=me().n,k=Object.keys(i.r),st=i.u=='kg'?.5:1;if(k.length&&!i.r[m])return toast('Pedido de '+e2(k)+'. Para mudar, toque no item na lista.');const own=(i.r[m]||i.q)-st;if(own>.001){i.r[m]=own;tot(i)}else{delete i.r[m];if(Object.keys(i.r).length)tot(i);else L().items=L().items.filter(x=>x!=i)}draw();cdraw()},
tab(e){tab=e.dataset.t;des=1;draw(1)},des(e){des=+e.dataset.d;draw()},ir(e){at(e);tab='lista';draw(1)},fam(){tab='nucleo';des=0;draw();$('#msg').scrollIntoView({block:'center'})},undo(){undo?.();$('#toast').hidden=true;draw()},x(){dg.close()},novo:newN,
ck(e){const i=it(e);i.s=i.s?0:1;i.sb=i.s?me().n:'';draw()},ed(e){edit(it(e))},sug(e){put([{n:e.dataset.n,q:1,u:'un'}]);draw()},
miss(e){const i=it(e);i.s=2;i.sb='';dg.close();draw()},del(e){const o=snap(),l=L(),i=it(e);l.items=l.items.filter(x=>x!=i);dg.close();draw();toast(i.n+' saiu da lista',o)},
lcfg(){const l=L(),c=N();ask(`<h2>Ajustar lista</h2><label>Nome da lista<input id="ln" value="${esc(l.n)}"></label>${sees()?`<label>Limite de gasto do núcleo (deixe vazio para não usar)<input id="ll" inputmode="decimal" value="${c.limit?brl(c.limit):''}"></label>`:''}<div class="row"><button type="button" class="f" data-a="dup">Duplicar lista</button>${c.lists.length>1?'<button type="button" class="f" data-a="dl" style="color:var(--r)">Apagar lista</button>':''}</div>`,()=>{l.n=val('ln')||l.n;if(sees())c.limit=num(val('ll'))})},
dup(){const l=L(),n={id:uid(),o:agora(),n:l.n+' (cópia)',items:l.items.map(i=>({...i,r:{...i.r},id:uid(),s:0,sb:'',p:0}))};N().lists.push(n);N().cur=n.id;dg.close();draw()},dl(){const o=snap(),c=N(),l=L();c.lists=c.lists.filter(x=>x!=l);c.cur=c.lists[0].id;dg.close();draw();toast('Lista apagada',o)},
fim(){const l=L(),g=l.items.filter(i=>i.s==1);if(!g.length)return toast('Marque o que já está no carrinho primeiro');const o=snap(),t=sum(g,i=>est(i)*i.q);if(sees())N().buys.push({id:uid(),d:day(),t,by:me().n});l.items=l.items.filter(i=>i.s!=1).map(i=>({...i,s:0}));draw(1);toast(`Compra${sees()?' de '+R(t):''} encerrada. O que faltou continua na lista.`,o)},
np(){ask(`<h2>Anotar preço</h2><datalist id="kn">${known().map(x=>`<option value="${esc(x)}">`).join('')}</datalist><label>Produto<input id="pn" list="kn" required></label><div class="row"><label class="f">Preço<input id="pv" inputmode="decimal" required placeholder="0,00"></label><label class="f">Mercado<input id="pm" list="ml" value="${esc(N().market)}" required></label></div><datalist id="ml">${N().markets.map(m=>`<option value="${esc(m)}">`).join('')}</datalist>`,()=>addPrice(cap(val('pn')),market(val('pm')),num(val('pv'))))},
hist(e){const n=e.dataset.n;open(`<div class="st"><h2>${esc(n)}</h2>${last(n).map(p=>`<div class="mk"><div><b>${esc(p.m)}</b><br><small>${esc(dm(p.d))}</small></div><div class="row"><span class="tag g">${R(p.v)}</span><button data-a="pd" data-p="${esc(p.id)}" data-n="${esc(n)}">Apagar</button></div></div>`).join('')||'<p>Sem preços.</p>'}<button class="full" data-a="x">Fechar</button></div>`)},
pd(e){N().prices=N().prices.filter(p=>p.id!=e.dataset.p);draw();A.hist(e)},
cam(){$('#qrf').click()},gal(){$('#qrg').click()},ler(){review(val('ntx'))},
cp(){copy(msg(),'Texto copiado')},rx(){receive(val('rx'))},bk(){const c=N();c.bk=day();const{lists,prices,markets,market,limit,notes,buys,alias,cnpj}=c;copy('LISTADACASA:'+JSON.stringify({lists,prices,markets,market,limit,notes,buys,alias,cnpj}),'Backup copiado');draw()},
conv(e){at(e);if(!boss())return;const c=N();ask(`<h2>Convidar para ${esc(c.n)}</h2><label>Nome da pessoa<input id="cn" required maxlength="40" autocomplete="off"></label><label class="ch"><input type="checkbox" id="cg"><span>Pode ver os gastos<small>Sem marcar, a pessoa vê e edita só as listas</small></span></label><label class="ch"><input type="checkbox" id="ck"><span>É menor de idade<small>Entra só como um nome, para marcar o que pediu</small></span></label><p class="s">No próximo passo você manda o link pelo WhatsApp.</p>`,()=>{const n=val('cn'),kid=on('ck');vai('convidar',{n:c.id,nome:n,g:on('cg')?1:0,kid:kid?1:0},r=>{if(kid)return n+' foi incluído';guarda(r.id,r.c);const v={id:r.id,n,by:me().n,g:0,exp:agora()+6048e5};c.inv.push(v);depois=()=>showInv(v)})},'Continuar')},
rei(e){at(e);if(!boss())return;const v=invOf(e);if(v&&valid(v)&&guardado(v))return showInv(v);A.novol(e)},
novol(e){if(!boss())return;const id=e.dataset.p;vai('reconvidar',{n:N().id,id},r=>{guarda(id,r.c);const v=N().inv.find(v=>v.id==id);if(v){v.exp=agora()+6048e5;depois=()=>showInv(v)}return'Link novo criado. O anterior deixou de valer.'})},
cpi(e){copy(invMsg(invOf(e),N()),'Convite copiado')},
uninv(e){dg.close();vai('desconvidar',{n:N().id,id:e.dataset.p},()=>'Convite cancelado')},
mem(e){at(e);if(!boss()||e.dataset.p==S.me)return;const c=N(),m=c.members.find(m=>m.p==e.dataset.p),p=P(m.p);ask(`<h2>${esc(p.n)}</h2>${p.kid?'<p>Menor de idade: aparece só como nome nos pedidos.</p>':`<label class="ch"><input type="checkbox" id="mg" ${m.g?'checked':''}><span>Pode ver os gastos<small>Preços, notas, limite e total das compras</small></span></label><label class="ch"><input type="checkbox" id="mr" ${m.role=='r'?'checked':''}><span>É responsável<small>Vê tudo, convida e remove pessoas</small></span></label>`}<button type="button" class="full" data-a="rm" data-p="${esc(m.p)}" style="color:var(--r)">Remover deste núcleo</button>`,()=>{if(!p.kid)vai('membro',{n:c.id,p:p.id,r:on('mr')?1:0,g:on('mg')?1:0},()=>'Acesso de '+p.n+' atualizado')})},
rm(e){const p=P(e.dataset.p);sim(`Remover ${p.n}?`,'A pessoa deixa de ver este núcleo na hora. Para voltar, precisa de outro convite.','Remover',()=>vai('remover',{n:N().id,p:p.id},()=>p.n+' não vê mais este núcleo'))},
sair(){const c=N(),so=c.members.filter(m=>!P(m.p).kid).length<2;sim(`Sair de ${c.n}?`,so?'Só você participa deste núcleo. Ao sair, as listas, os preços e as notas dele são apagados para sempre.':'Você deixa de ver este núcleo. Para voltar, precisa de outro convite.',so?'Sair e apagar':'Sair',()=>vai('sair',{n:c.id},()=>{tab='lista';return'Você saiu de '+c.n}))},
ren(){const c=N();ask(`<h2>Nome do núcleo</h2><label>Nome<input id="rn" maxlength="40" required value="${esc(c.n)}"></label>`,()=>vai('renomear',{n:c.id,nome:val('rn')}))},
meu(){ask(`<h2>Seu nome</h2><label>Como a família vê você<input id="mn1" maxlength="40" required value="${esc(me().n)}"></label>`,()=>vai('nome',{nome:val('mn1')}))},
apar(){vai('aparelho',{},r=>{depois=()=>open(`<div class="st"><h2>Usar em outro aparelho</h2><p>No outro aparelho, abra o app, toque em Entrar com código e digite:</p><div class="sum"><div class="pr" style="font-size:44px;letter-spacing:.06em">${esc(r.c.slice(0,5)+' '+r.c.slice(5))}</div></div><p class="s">Vale por 15 minutos e uma vez só. Não passe este código para outra pessoa: ele abre a sua conta. Para chamar alguém, use Convidar pessoa.</p><button class="full" data-a="x">Fechar</button></div>`)})},
fora(){sim('Sair deste aparelho?','Suas listas continuam guardadas. Para voltar, '+(S.email?'entre com o seu e-mail e a sua senha.':'você vai precisar de um código gerado em outro aparelho seu ou de um novo convite.'),'Sair',async()=>{await sync();vai('desconectar',{},()=>{limpaTudo();return'Você saiu'})})},
apaga(){sim('Apagar minha conta?','Seu nome e seu acesso são apagados. Núcleos em que só você participa somem com tudo dentro. Não dá para desfazer.','Apagar para sempre',()=>vai('apagar',{},()=>{limpaTudo();return'Conta apagada'}))},
cria(){ask('<h2>Criar meu núcleo</h2><p><b>Alguém da família já mandou um convite?</b> Então não crie outro: toque no link do WhatsApp. Criando aqui, sua lista fica separada da deles.</p><label>Seu nome<input id="mn1" required maxlength="40" autocomplete="given-name"></label><label>Nome do núcleo<input id="kn1" required maxlength="40" placeholder="Ex.: Casa da Família"></label>',()=>vai('comecar',{nome:val('mn1'),nucleo:val('kn1')},()=>{tab='nucleo';return'Núcleo criado. Agora convide a família.'}),'Criar')},
temc(){ask('<h2>Recebi um convite</h2><p>Toque no link que chegou no WhatsApp, ou cole a mensagem aqui.</p><label>Mensagem ou link<textarea id="ic" rows="3" required></textarea></label>',()=>leConvite(val('ic'))||toast('Não achei um convite nesse texto'),'Abrir convite')},
como(){open(`<div class="st"><h2>Como a família usa a mesma lista</h2><div class="step"><b>1</b><p><strong>Um cria o núcleo.</strong> O núcleo já nasce com uma lista, guardada na internet.</p></div><div class="step"><b>2</b><p><strong>Os outros entram pelo link.</strong> Cada convite é de uma pessoa. Ao tocar em Entrar, o celular dela fica ligado a este núcleo, sem senha.</p></div><div class="step"><b>3</b><p><strong>Todos mexem na mesma lista.</strong> O que um inclui ou marca aparece para os outros em segundos, com o nome de quem pediu. Não precisa juntar nada.</p></div><p><b>Atenção:</b> quem recebeu convite não deve criar outro núcleo. Se criou, basta abrir o link e tocar em Entrar. A pessoa fica nos dois e troca de um para o outro no topo da tela.</p><button class="go full" data-a="x">Entendi</button></div>`)},
falt(){tab='nucleo';des=0;draw(1)},
logi(){ask(`<h2>${S.email?'Trocar e-mail ou senha':'Criar login'}</h2><p>Serve para voltar à sua conta em outro celular.</p><label>E-mail<input id="le" type="email" required maxlength="120" autocomplete="username" value="${esc(S.email||'')}"></label><label>Senha nova, com 8 caracteres ou mais<input id="ls1" type="password" required minlength="8" maxlength="100" autocomplete="new-password"></label><label class="ch"><input type="checkbox" id="lv"><span>Mostrar a senha</span></label><p class="s">O app não envia e-mails. Se esquecer a senha, crie outra aqui, em um aparelho em que você ainda esteja conectado.</p>`,async()=>{const email=val('le'),sn=$('#ls1').value;vai('login',{email,k:await chaveDe(email,sn)},()=>'Login salvo. Use este e-mail e esta senha no outro celular.')})},
entra(){ask(`<h2>Entrar com e-mail</h2><label>E-mail<input id="le" type="email" required maxlength="120" autocomplete="username"></label><label>Senha<input id="ls1" type="password" required maxlength="100" autocomplete="current-password"></label><label class="ch"><input type="checkbox" id="lv"><span>Mostrar a senha</span></label><p class="s">Esqueceu a senha? Crie outra em um aparelho em que você já usa o app, ou peça um novo convite à família.</p>`,async()=>{const email=val('le'),sn=$('#ls1').value;vai('entrar',{email,k:await chaveDe(email,sn)},()=>'Pronto, sua conta está neste aparelho')},'Entrar')},
outros(){sim('Desconectar os outros aparelhos?','Use se perdeu um celular. Só este aparelho continua na sua conta. As outras pessoas do núcleo não são afetadas.','Desconectar',()=>vai('desconectar',{outros:1},()=>'Só este aparelho está conectado à sua conta'))},
codi(){ask('<h2>Entrar com código</h2><p>No aparelho em que você já usa o app, abra Núcleo, Pessoas e ajustes, e toque em Usar em outro aparelho.</p><label>Código<input id="ic" required autocomplete="one-time-code" autocapitalize="off" maxlength="20"></label>',()=>vai('codigo',{c:val('ic')},()=>'Pronto, sua conta está neste aparelho'),'Entrar')},
acc(){const n=S.me?'':val('an');if(!S.me&&!n)return $('#an').focus();vai('aceitar',{c:chama.c,nome:n},r=>{const t='Você entrou em '+chama.nucleo+'. A lista é a mesma para todos.';S.cur=r.n;largaC();tab='lista';return t})},
rec(){largaC();draw()},
aud(){$('#auf').click()},
merc(){noMercado()?saiMercado():entraMercado()},
visto(){cala()},
som(){tocaAlarme(1)},
inst(){pronto?.prompt();pronto?.userChoice.then(()=>{pronto=null;draw()})},
diag(){diagnostico()},
simok(){const f=simF;dg.close();f?.()}};
let simF=null;const sim=(t,d,b,f)=>{simF=f;open(`<div class="st"><h2>${esc(t)}</h2><p>${esc(d)}</p><div class="row">${X}<button class="go f" data-a="simok">${esc(b)}</button></div></div>`)};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b);else if(e.target==dg)dg.close()});
document.addEventListener('submit',e=>{e.preventDefault();if(e.target.id=='fa'){const a=many($('#add').value);if(a.length){put(a);draw();$('#add').focus()}}else if(e.target.id=='fd'){onS?.();dg.close();draw()}});
document.addEventListener('change',e=>{const t=e.target;
 if(t.id=='ns'){if(t.value=='+'){newN();head()}else{S.cur=t.value;draw(1)}}
 if(t.id=='lv')$('#ls1').type=t.checked?'text':'password';
 if(t.id=='lg'){S.lg=t.checked?1:0;draw()}
 if(t.id=='ls'){if(t.value=='+'){ask('<h2>Nova lista</h2><label>Nome<input id="ln" required placeholder="Ex.: Churrasco de domingo"></label>',()=>{const l={id:uid(),o:agora(),n:val('ln'),items:[]};N().lists.push(l);N().cur=l.id},'Criar');head()}else{N().cur=t.value;draw()}}
 if(t.id=='mk'){if(t.value=='+'){ask('<h2>Novo mercado</h2><label>Nome<input id="mn" required></label>',()=>N().market=market(val('mn')),'Incluir');draw()}else{N().market=t.value;draw()}}
 if(t.id=='qrf'||t.id=='qrg'){photo(t.files[0]);t.value=''}});
document.addEventListener('input',e=>{if(e.target.id=='cs'){cq=e.target.value;cdraw()}if(e.target.id=='bus')$('#pls').innerHTML=plist(e.target.value)});
const pede=async(rota,b,cru)=>{let r;try{r=await fetch(API+rota,{method:'POST',headers:{'content-type':cru?'text/plain':'application/json','x-app':'1'},body:cru?b:JSON.stringify(b)})}catch{throw Object.assign(new Error('Sem internet agora. Tente de novo quando voltar.'),{rede:1})}
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.erro||'Algo falhou. Tente de novo.'),{status:r.status});return j};
let depois=null;
// Ação de pessoas e acesso: vai direto ao servidor e depois atualiza a tela.
async function vai(rota,b,f){try{const r=await pede(rota,b),t=f?.(r);if(S.me||['comecar','aceitar','codigo','entrar'].includes(rota))await sync(1);draw();if(t)toast(t);const d=depois;depois=null;d?.()}catch(e){depois=null;toast(e.message);if(e.status==404&&chama)largaC(),draw()}}
const chaveDe=async(email,senha)=>{const t=new TextEncoder,k=await crypto.subtle.importKey('raw',t.encode(senha.normalize('NFKC')),'PBKDF2',false,['deriveBits']),b=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:t.encode('nossas-compras:'+email.trim().toLowerCase()),iterations:6e5},k,256);return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')};
const limpaTudo=()=>{desligaTela();S=vazio();B={};fimM=0;try{localStorage.removeItem(KEY);localStorage.removeItem('nc-links')}catch{}};

// Cada núcleo vira registros pequenos (uma lista, um item, um preço). Só o que mudou é enviado, e pessoas diferentes mexem ao mesmo tempo sem se apagar.
const J=JSON.stringify;
function flat(c){const o={};if(!c)return o;const g=!!c.members.find(m=>m.p==S.me)?.g;
 c.lists.forEach(l=>{o['l:'+l.id]=J({n:l.n,o:l.o||0});l.items.forEach(i=>{const k=l.id+':'+i.id;o['i:'+k]=J({n:i.n,q:i.q,u:i.u,r:i.r||{},s:i.s,sb:i.sb||'',o:i.o||0});if(g&&i.p)o['gi:'+k]=J({p:i.p})})});
 if(!g)return o;c.prices.forEach(p=>o['gp:'+p.id]=J({n:p.n,m:p.m,v:p.v,d:p.d}));c.notes.forEach(n=>o['gn:'+n.id]=J({m:n.m,d:n.d,c:n.c,t:n.t}));c.buys.forEach(b=>o['gb:'+b.id]=J({d:b.d,t:b.t,by:b.by}));
 if(c.limit)o['gc:limite']=J({v:c.limit});c.markets.forEach(m=>norm(m)&&(o['gm:'+norm(m).slice(0,80)]=J({n:m})));
 for(const[t,m]of[['ga:',c.alias],['gj:',c.cnpj]])for(const k in m)if(norm(k))o[t+norm(k).slice(0,80)]=J({n:m[k]});return o}
const dif=(a,b)=>{const o=[];for(const k in b)if(a[k]!==b[k])o.push([k,JSON.parse(b[k])]);for(const k in a)if(!(k in b))o.push([k,null]);return o};
// Remonta o núcleo a partir dos registros, reaproveitando os objetos: uma janela aberta continua apontando para o mesmo item.
function build(c,m){const IL=new Map(c.lists.map(l=>[l.id,l])),II=new Map(c.lists.flatMap(l=>l.items.map(i=>[i.id,i]))),old=(a,id)=>a.find(x=>x.id==id)||{id},ls=[],pr=[],no=[],bu=[],mk=[],al={},cn={};let lim=0;const its=[];
 for(const k in m){const v=JSON.parse(m[k]),[t,a,b]=k.split(':');
  if(t=='l')ls.push(Object.assign(IL.get(a)||{id:a,items:[]},v));else if(t=='i')its.push([a,Object.assign(II.get(b)||{id:b},v,{p:0}),k]);
  else if(t=='gp')pr.push({id:a,...v});else if(t=='gn')no.push({id:a,...v});else if(t=='gb')bu.push({id:a,...v});else if(t=='gc')lim=v.v;else if(t=='gm')mk.push(v.n);else if(t=='ga')al[a]=v.n;else if(t=='gj')cn[a]=v.n}
 ls.sort((a,b)=>a.o-b.o);ls.forEach(l=>l.items=[]);const by=new Map(ls.map(l=>[l.id,l]));its.sort((a,b)=>a[1].o-b[1].o).forEach(([a,i,k])=>{if(m['g'+k])i.p=JSON.parse(m['g'+k]).p;by.get(a)?.items.push(i)});
 if(!ls.length)ls.push({id:uid(),o:agora(),n:'Compra da semana',items:[]});
 Object.assign(c,{lists:ls,prices:pr,notes:no.sort((a,b)=>b.d.localeCompare(a.d)),buys:bu.sort((a,b)=>a.d.localeCompare(b.d)),limit:lim,markets:mk.sort((a,b)=>a.localeCompare(b)),alias:al,cnpj:cn});if(!c.markets.includes(c.market))c.market=''}

let busy=0,mais=0,off=0,falta=0,ultimo=agora(),relogio;
const cara=()=>J([S.me,S.email,S.people,S.nuc.map(c=>[c.id,c.n,c.members,c.inv,c.ind,flat(c)])]);
async function sync(ja){if(busy&&!ja)return void(mais=1);while(busy)await busy;
 let fim;busy=new Promise(r=>fim=r);
 try{const env={},cop={};let cota=400;
  for(const c of S.nuc){const b=B[c.id]||={rev:0,g:-1,m:{}},F=flat(c),d=dif(b.m,F),ops=b.rev?d.slice(0,cota):[];cota-=ops.length;cop[c.id]={F,resto:d.slice(ops.length)};env[c.id]={rev:b.rev,g:b.g,ops}}
  const antes=cara(),r=await pede('sync',{n:env});off=0;const novos=[];
  S.me=r.eu.id;S.email=r.eu.email||'';const gente=new Map([[r.eu.id,{id:r.eu.id,n:r.eu.nome}]]),lista=[];falta=0;
  for(const x of r.nuc){const c=S.nuc.find(c=>c.id==x.id)||{id:x.id,lists:[],prices:[],notes:[],buys:[],markets:[],market:'',limit:0,alias:{},cnpj:{},members:[],inv:[]},co=cop[x.id],tinha=B[x.id]?.rev>0,agoraF=co?flat(c):{};
   const m=x.cheio?{}:{...B[x.id].m},velho=B[x.id]?.m||{};for(const[k,v]of x.rec)v===null?delete m[k]:m[k]=J(v);
   if(tinha)for(const[k,v]of x.rec)if(v&&!v.s&&k[0]=='i'&&!(k in agoraF&&!JSON.parse(agoraF[k]).s)&&!(k in(co?.F||{})&&!JSON.parse(co.F[k]).s)&&!(k in velho&&!JSON.parse(velho[k]).s))novos.push([x.id,v]);
   x.membros.forEach(([p,n,,,kid])=>gente.set(p,{id:p,n,kid}));c.n=x.nome;c.inv=x.convites;c.ind=x.mercado;c.members=x.membros.map(([p,,role,g])=>({p,role,g}));
   const meus=co?[...(x.recusado?[]:co.resto),...dif(co.F,agoraF)]:[];build(c,m);const conf=flat(c),pend=meus.filter(([k])=>x.g||k[0]!='g');
   B[x.id]={rev:x.rev,g:x.g,m:conf};
   if(pend.length){const z={...conf};for(const[k,v]of pend)v===null?delete z[k]:z[k]=J(v);build(c,z);falta+=dif(conf,flat(c)).length}
   if(x.recusado)toast('Este núcleo chegou ao limite de registros. Apague listas antigas.');lista.push(c)}
  const sumiu=S.nuc.filter(c=>!lista.includes(c));sumiu.forEach(c=>delete B[c.id]);S.nuc=lista;S.people=[...gente.values()];
  if(fimM&&!S.nuc.some(c=>c.id==S.mn))desligaTela(),fimM=S.fimM=0;
  if(antes!=cara())redraw();else save(),estado();if(noMercado()){const a=novos.filter(x=>x[0]==S.mn);if(a.length)grita(a.map(x=>x[1]))}
  if(falta)mais=1}
 catch(e){if(e.status==401){if(S.me){limpaTudo();draw(1);toast('Sua entrada neste aparelho terminou.')}}else{off=1;estado()}if(ja&&S.me)toast(e.message)}
 busy=0;fim();if(mais&&!off){mais=0;clearTimeout(relogio);relogio=setTimeout(sync,50);return}marca()}
const pendente=()=>S.nuc.some(c=>B[c.id]&&dif(B[c.id].m,flat(c)).length);
function marca(){clearTimeout(relogio);if(!S.me||document.hidden&&!noMercado())return;relogio=setTimeout(sync,off?8000:noMercado()||agora()-ultimo<12e4?4000:15000)}
function estado(){const e=$('#est'),t=S.me&&off?(pendente()?'Sem internet. Suas mudanças estão salvas aqui e vão sozinhas quando voltar.':'Sem internet. Mostrando a última lista recebida.'):'';e.hidden=!t;e.textContent=t}
const _save=()=>{if(S.me&&!busy&&pendente()){clearTimeout(relogio);relogio=setTimeout(sync,300)}else if(busy)mais=1};
for(const t of['click','submit','change'])document.addEventListener(t,()=>{ultimo=agora();setTimeout(_save)});
document.addEventListener('focusout',()=>setTimeout(()=>espera&&redraw()));
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(S.me)sync();if(noMercado())telaAcesa()});
addEventListener('online',()=>S.me&&sync());

// Convite: o código vem depois do # do link, que não é enviado a nenhum servidor nem fica em registro de acesso.
let chama=null;const largaC=()=>{chama=null;try{localStorage.removeItem('nc-convite')}catch{}};
function leConvite(t){const c=(String(t).match(/convite=([a-z0-9]{20})(?![a-z0-9])/)||[])[1];if(!c)return false;try{localStorage.setItem('nc-convite',c)}catch{}
 pede('convite',{c}).then(r=>{if(r.ja){largaC();toast('Você já participa de '+r.nucleo);return}chama={c,...r};draw(1)}).catch(e=>{if(!e.rede)largaC();toast(e.message)});return true}
const chamado=()=>chama?`<div class="inv st"><p style="font-size:19px"><b>${esc(chama.por)} convidou você para ${esc(chama.nucleo)}</b></p><p>Você vai ver ${chama.g?'as listas e os gastos':'só as listas'} desse núcleo.</p>${S.me?'':`<label>Seu nome<input id="an" maxlength="40" value="${esc(chama.nome)}" style="color:var(--ink)"></label>`}<div class="row"><button class="f" data-a="acc">Entrar</button><button class="f no" data-a="rec">Agora não</button></div></div>`:'';
const porta=()=>chama?'':`<div class="porta st"><h2>A lista de compras da família, ao vivo</h2><p>Cada família é um núcleo separado. Todo mundo põe o que falta, e quem está no mercado recebe na hora.</p><button class="go full" data-a="temc">Recebi um convite</button><button class="gy full" data-a="cria">Criar o núcleo da família</button><p class="s">Só uma pessoa cria o núcleo. As outras entram pelo convite dela.</p><h2 style="font-size:24px;margin-top:26px">Já uso o app</h2><div class="row"><button class="f" data-a="entra">Entrar com e-mail</button><button class="f" data-a="codi">Entrar com código</button></div></div>`;
const cartao=()=>'';

// No mercado: tela acesa, alarme com som próprio e aviso do sistema quando o app não está à vista.
let fimM=S.fimM||0,trava=null,ac=null,fonte=null,rep=null,novosG=[];
const noMercado=()=>fimM>agora();
const barraM=()=>{const c=N(),eu=noMercado()&&S.mn==c.id,q=(c.ind||[]).filter(p=>p!=S.me).map(p=>P(p).n);return`<div class="mercado"><button class="${eu?'':'gy'}" data-a="merc" aria-pressed="${eu}">${eu?'Saí do mercado':'Estou no mercado'}</button>${eu?'<button data-a="som">Testar o alarme</button>':''}${eu?`<p>${S.push?'O alarme toca com o app aberto. Com a tela apagada, chega um aviso do celular.':'O alarme toca com o app aberto. Deixe esta tela acesa e o volume de mídia alto.'}</p>`:''}${q.length?`<p><b>${esc(e2(q))} ${q.length>1?'estão':'está'} no mercado agora.</b> O que você incluir toca o alarme lá.</p>`:''}</div>`};
async function telaAcesa(){try{trava=await navigator.wakeLock?.request('screen')}catch{}}
const desligaTela=()=>{trava?.release().catch(()=>{});trava=null;cala()};
function ligaSom(){ac||=new(self.AudioContext||self.webkitAudioContext);ac.resume();}
async function assina(){try{if(!('PushManager'in self)||!('Notification'in self))return'';if(await Notification.requestPermission()!='granted')return'';const r=await navigator.serviceWorker.ready,{k}=await pede('chave',{});
 const key=Uint8Array.from(atob(k.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));let s=await r.pushManager.getSubscription();if(s&&b64u(s.options.applicationServerKey)!=k){await s.unsubscribe();s=null}
 s||=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});return s.endpoint}catch{return''}}
const b64u=b=>b?btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''):'';
async function entraMercado(){const n=N().id;ligaSom();telaAcesa();S.mn=n;fimM=S.fimM=agora()+4*36e5;S.push=0;draw();toast('Alarme ligado por 4 horas');const endpoint=await assina();try{const r=await pede('mercado',{on:1,n,endpoint});S.push=endpoint?1:0;fimM=S.fimM=r.ate;draw()}catch(e){toast(e.message)}marca()}
function saiMercado(){fimM=S.fimM=0;desligaTela();draw();pede('mercado',{on:0}).catch(()=>{});toast('Alarme desligado')}
// Som próprio, curto e forte: duas batidas de madeira e um assobio que sobe, "toc-toc-fiu!". Feito na hora, sem arquivo.
function somNovo(x,saida,t){const nota=(w,f0,f1,a,l,v)=>{const o=x.createOscillator(),g=x.createGain();o.type=w;o.frequency.setValueAtTime(f0,t+a);o.frequency.exponentialRampToValueAtTime(f1,t+a+l*.8);g.gain.setValueAtTime(.0001,t+a);g.gain.exponentialRampToValueAtTime(v,t+a+.006);g.gain.setValueAtTime(v,t+a+l*.55);g.gain.exponentialRampToValueAtTime(.0001,t+a+l);o.connect(g);g.connect(saida);o.start(t+a);o.stop(t+a+l+.02)};
 for(const a of[0,.15]){nota('square',1250,820,a,.07,.5);nota('triangle',2500,1500,a,.05,.6)}
 nota('triangle',1150,3100,.32,.3,.9);nota('square',1150,3100,.32,.3,.22)}
function tocaAlarme(so){ligaSom();const c=ac.createDynamicsCompressor(),v=ac.createGain();c.threshold.value=-18;c.ratio.value=8;v.gain.value=1.02;c.connect(v);v.connect(ac.destination);fonte?.disconnect();fonte=v;somNovo(ac,c,ac.currentTime+.05);navigator.vibrate?.([300,100,300,100,500]);if(so)toast('É assim que toca quando entra um pedido novo')}
function grita(a){novosG.push(...a);const e=$('#grito');e.innerHTML=`<h2>Pedido novo!</h2><ul>${novosG.slice(-8).map(i=>`<li>${esc(qt(i)+' '+i.n)}${Object.keys(i.r||{}).length?', '+esc(e2(Object.keys(i.r))):''}</li>`).join('')}</ul><button data-a="visto">Vi, desligar o alarme</button>`;if(dg.open)dg.append(e);else document.body.append(e);e.hidden=false;e.querySelector('button').focus();
 clearInterval(rep);let n=0;tocaAlarme();rep=setInterval(()=>++n>9?clearInterval(rep):tocaAlarme(),5000)}
function cala(){clearInterval(rep);fonte?.disconnect();fonte=null;novosG=[];navigator.vibrate?.(0);const e=$('#grito');document.body.append(e);e.hidden=true}
if(noMercado()){telaAcesa();document.addEventListener('pointerdown',ligaSom,{once:true})}

// Instalação
let pronto=null,sw=null;const solto=matchMedia('(display-mode:standalone)').matches||navigator.standalone,ua=navigator.userAgent,ios=/iPhone|iPad/.test(ua),dentro=/WhatsApp|Instagram|FBAN|FBAV/.test(ua);
addEventListener('beforeinstallprompt',e=>{e.preventDefault();pronto=e;redraw()});addEventListener('appinstalled',()=>{pronto=null;S.inst=1;redraw();toast('App instalado')});
const instalar=()=>solto||tab!='lista'&&S.me?'':`<div class="cartao inst st"><h2>Instale o app</h2><p>${pronto?'Fica na tela inicial do celular e recebe áudios do WhatsApp.':dentro?'Toque nos três pontinhos e em Abrir no Chrome.':ios?'No Safari, toque em Compartilhar e em Adicionar à Tela de Início. Depois, abra por ele e entre com e-mail ou com o código de Usar em outro aparelho.':'No Chrome, toque nos três pontinhos e em Instalar app.'}</p>${pronto?'<button class="go full" data-a="inst">Instalar</button>':''}<button class="full" data-a="diag">Não aparece a opção? Ver diagnóstico</button></div>`;
async function diagnostico(){const r=await navigator.serviceWorker?.getRegistration().catch(()=>null),ok=async u=>{try{return(await fetch(u)).ok}catch{return false}},l=[['Endereço seguro',isSecureContext],['Aberto no navegador, fora do WhatsApp',!dentro],['Chrome',/Chrome\//.test(ua)&&!/EdgA|OPR|SamsungBrowser/.test(ua)],['Dados do app',await ok('manifest.webmanifest')],['Ícone',await ok('icones/icone-512.png')],['Funcionamento sem internet ativo',!!r?.active],['Chrome liberou a instalação',!!pronto]];
 open(`<div class="st"><h2>Diagnóstico</h2><ul class="dgn">${l.map(([t,v])=>`<li>${v?'✅':'❌'} ${t}</li>`).join('')}</ul><p class="s">Se só o último estiver com X, use o app por um minuto e volte aqui. O app também pode já estar instalado.</p><button class="full" data-a="x">Fechar</button></div>`)}
if('serviceWorker'in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});navigator.serviceWorker.addEventListener('message',e=>{if(e.data=='novidade'&&S.me)sync()})}

// Áudio, texto ou arquivo que chegou pelo Compartilhar do Android
async function recebido(){const q=new URLSearchParams(location.search).get('compartilhado');if(!q)return;history.replaceState(null,'','./'+location.hash);if(q=='erro')return toast('Abra o app uma vez e compartilhe de novo');
 const c=await caches.open('nc-recebido'),a=await c.match('audio'),t=await c.match('texto');await caches.delete('nc-recebido');if(!N())return toast('Primeiro crie ou entre em um núcleo. Depois compartilhe de novo.');
 const txt=t?await t.text():'';if(!a&&leConvite(txt))return;tab='lista';draw(1);A.fala();if(a)return transcreve(await a.blob());if(txt){$('#ft').value=txt.slice(0,4000);fver()}}
document.addEventListener('change',e=>{if(e.target.id=='auf'){const f=e.target.files[0];e.target.value='';if(f)transcreve(f)}});
const abreHash=()=>{if(leConvite(location.hash))history.replaceState(null,'',location.pathname)};addEventListener('hashchange',abreHash);
(async()=>{draw();abreHash();let g;try{g=localStorage.getItem('nc-convite')}catch{}if(g&&!chama)leConvite('convite='+g);await sync();await recebido()})();
}
