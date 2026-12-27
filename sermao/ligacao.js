/* Sermão Estruturado: ligação Preparar <-> Pregar.
   O sermão do Preparar é a fonte. O texto do Pregar é montado a partir dele, bloco a bloco,
   e o que for editado no Pregar volta para os campos. Nada é apagado em silêncio:
   - bloco criado no Pregar  -> s.pulpito.ex   (aparece no Preparar como "bloco do Pregar")
   - bloco tirado do Pregar  -> s.pulpito.fora (continua no Preparar, só não vai ao púlpito)
   - bloco editado no Pregar -> campos + s.pulpito.ov (guarda o texto exato até o campo mudar) */
const pul=s=>{const q=s.pulpito=s.pulpito||{};q.ov=q.ov||{};q.tit=q.tit||{};q.ex=q.ex||[];q.fora=q.fora||[];return q};
const nb=t=>String(t||'').split('\n').map(x=>x.trim()).filter(Boolean).join('\n');
const separa=t=>('\n'+String(t||'')+'\n').split(/\n\s*---\s*(?=\n)/).map(b=>b.trim()).filter(Boolean);
const juntaB=a=>a.join('\n---\n');
const nomeP=s=>s.titulo||val(s,'texto','ref')||'Sermão';
const alvoP=s=>String((s.ensaio&&s.ensaio.alvo)||'');
const PULA_P=new Set(['texto','contexto','contextotextos','ideia','tema']);
const passoDe=(s,k)=>METODOS[s.metodo].passos.find(p=>p.id===k);
const passoGrupo=s=>METODOS[s.metodo].passos.find(p=>p.tipo==='grupo');
const pontoDe=(s,k)=>pontos(s).find(p=>'pt:'+p.kid===k);

/* ---------- Preparar -> blocos ---------- */
const semNum=t=>String(t||'').replace(/^\s*\d+\s*[.)]\s*/,'');
/* cada linha do ponto com o campo de onde veio: ao editar no Pregar, linha não mexida volta para o mesmo lugar */
function linhasPonto(s,pt){const i=pontos(s).indexOf(pt),tt=semNum((pt.titulo||'').trim()),ap=(pt.texto||'').trim(),L=[{f:'cab',t:(i+1)+'. '+(tt||'Ponto '+(i+1))+(ap?' ('+ap+')':'')}];
 linhasDe(pt.explicacao).forEach(x=>L.push({f:'explicacao',t:x,o:x}));
 linhasDe(pt.ilustracao).forEach((x,j)=>L.push({f:'ilustracao',t:'> '+(j?'':'Ilustração: ')+x,o:x}));
 linhasDe(pt.aplicacao).forEach((x,j)=>L.push({f:'aplicacao',t:(j?'':'Aplicação: ')+x,o:x}));return L}
function geraBloco(s,k){
 const q=pul(s);
 if(k==='abre'){const ref=val(s,'texto','ref'),L=[q.tit.abre||s.titulo||ref||val(s,'tema','tema')||'Sermão'];
  if(ref)L.push('Texto: '+ref);
  if(val(s,'tema','tema'))L.push('Tema: '+val(s,'tema','tema'));
  if(ref)L.push('> [Colar aqui '+ref+', '+versaoAtual(s)+']');
  if(ideia(s))L.push('Grande ideia: '+ideia(s));
  linhasDe(q.abre).forEach(x=>L.push(x));
  L.push('> Método: '+METODOS[s.metodo].nome);return L.join('\n')}
 if(k.startsWith('pt:')){const pt=pontoDe(s,k);if(!pt)return '';const L=linhasPonto(s,pt);return L.length>1||(pt.titulo||'').trim()?L.map(x=>x.t).join('\n'):''}
 const p=passoDe(s,k);if(!p||p.tipo==='grupo')return '';
 const cs=p.campos.filter(c=>val(s,k,c.k)),L=[q.tit[k]||p.titulo];
 cs.forEach(c=>linhasDe(val(s,k,c.k)).forEach((x,j)=>L.push(j===0&&cs.length>1?rotulo(c.l)+x:x)));
 return L.length>1?L.join('\n'):''}
function bloco(s,k){const q=pul(s);
 if(k.startsWith('x:')){const e=q.ex.find(x=>'x:'+x.id===k);return e?e.t:''}
 const g=geraBloco(s,k),o=q.ov[k];if(!o)return g;
 /* a numeração do ponto é sempre a atual, mesmo quando o texto exato veio do Pregar */
 if(k.startsWith('pt:'))return semNum(o.b)===semNum(g)?g.match(/^\d+\. /)[0]+semNum(o.t):g;
 return o.b===g?o.t:g}
function chaves(s){
 const q=pul(s),nat=['abre'];pontos(s).forEach(p=>{if(!p.kid)p.kid=uid()});
 METODOS[s.metodo].passos.forEach(p=>{if(p.tipo==='grupo')pontos(s).forEach(x=>nat.push('pt:'+x.kid));else if(!PULA_P.has(p.id))nat.push(p.id)});
 const ex=q.ex.map(e=>'x:'+e.id);if(!q.ordem)return nat.concat(ex);
 const existe=new Set(nat.concat(ex)),r=q.ordem.filter((k,i,a)=>existe.has(k)&&a.indexOf(k)===i);
 nat.forEach((k,i)=>{if(r.includes(k))return;let j=-1;for(let n=i-1;n>=0&&j<0;n--)j=r.indexOf(nat[n]);r.splice(j+1,0,k)});
 ex.forEach(k=>{if(!r.includes(k))r.push(k)});
 /* a ordem dos pontos é sempre a do Preparar */
 const pts=nat.filter(k=>k.startsWith('pt:'));let n=0;return r.map(k=>k.startsWith('pt:')?pts[n++]:k)}
function blocosP(s){const fora=new Set(pul(s).fora);return chaves(s).filter(k=>!fora.has(k)).map(k=>({k,t:bloco(s,k)})).filter(b=>b.t.trim())}
function textoPulpito(s){return juntaB(blocosP(s).map(b=>b.t))}

/* ---------- casar blocos antigos e novos ---------- */
const titN=b=>norm(String(b).split('\n')[0]).replace(/^\s*\d+\s*[.)]\s*/,'').trim();
function parecido(a,b){const A=new Set(norm(a).split(/[^a-z0-9]+/).filter(w=>w.length>2)),B=new Set(norm(b).split(/[^a-z0-9]+/).filter(w=>w.length>2));
 if(!A.size||!B.size)return 0;let n=0;A.forEach(w=>{if(B.has(w))n++});return n/Math.max(Math.min(A.size,B.size),4)}
function alinha(vel,nov,sobra){
 const r=nov.map(()=>-1),us=new Set();
 const passa=f=>nov.forEach((b,j)=>{if(r[j]>=0)return;const i=vel.findIndex((v,i)=>!us.has(i)&&f(v,b));if(i>=0){r[j]=i;us.add(i)}});
 passa((v,b)=>nb(v)===nb(b));passa((v,b)=>titN(v)&&titN(v)===titN(b));
 nov.forEach((b,j)=>{if(r[j]>=0)return;let m=.5,i=-1;vel.forEach((v,n)=>{if(us.has(n))return;const p=parecido(v,b);if(p>=m){m=p+1e-9;i=n}});if(i>=0){r[j]=i;us.add(i)}});
 if(sobra&&vel.length===nov.length&&us.size===vel.length-1){const j=r.indexOf(-1);r[j]=vel.findIndex((v,i)=>!us.has(i))}
 return r}

/* ---------- blocos do Pregar -> campos do Preparar ---------- */
function poe(o,k,L,umaLinha){
 if(umaLinha){const n=L.join(' ');if(linhasDe(o[k]).join(' ')!==n)o[k]=n;return}
 if(linhasDe(o[k]).join('\n')===L.join('\n'))return;
 /* mantém os parágrafos: a separação que vinha depois de cada linha antiga continua */
 const dep={},V=String(o[k]||'').split('\n');let u=null,sep=[];V.forEach(x=>{const t=x.trim();if(t&&t!=='---'){if(u!==null&&sep.length)dep[u]=sep;u=t;sep=[]}else sep.push(t)});
 const out=[];L.forEach((x,i)=>{out.push(x);if(i<L.length-1&&dep[x])out.push(...dep[x])});o[k]=out.join('\n')}
function leBloco(s,k,t){
 const q=pul(s),L=linhasDe(t),cab=L.shift()||'',d=s.dados;
 if(k==='abre'){
  const pad=s.titulo||val(s,'texto','ref')||val(s,'tema','tema')||'Sermão';
  if(cab&&cab!==pad.trim())q.tit.abre=cab;else delete q.tit.abre;
  const resto=[];let mr=false,mt=false,mi=false;
  L.forEach(l=>{let m;
   if(/^Texto:/i.test(l)&&(mr||/^Texto:\s*Texto:/i.test(l))){const r=l.replace(/^(Texto:\s*)+/i,'');if(r===val(s,'texto','ref'))return;l='Texto: '+r}
   if(ideia(s)&&l===ideia(s))return;
   if(!mr&&val(s,'texto','ref')&&(m=l.match(/^Texto:\s*(.+)/i))){mr=true;if(m[1]!==val(s,'texto','ref'))d.texto.ref=m[1]}
   else if(!mt&&val(s,'tema','tema')&&(m=l.match(/^Tema:\s*(.+)/i))){mt=true;if(m[1]!==val(s,'tema','tema'))d.tema.tema=m[1]}
   else if(!mi&&passoDe(s,'ideia')&&(m=l.match(/^Grande ideia:\s*(.+)/i))){mi=true;if(m[1]!==ideia(s)){const i=m[1].indexOf(' — '),o=d.ideia=d.ideia||{};
     if(i>0){o.assunto=m[1].slice(0,i).trim();o.complemento=m[1].slice(i+3).trim()}else if(!val(s,'ideia','assunto')&&val(s,'ideia','complemento'))o.complemento=m[1];else{o.assunto=m[1];o.complemento=''}}}
   else if(!/^>\s*\[Colar aqui /.test(l)&&!/^>\s*Método:/.test(l))resto.push(l)});
  if(resto.length)q.abre=resto.join('\n');else delete q.abre;return}
 if(k.startsWith('pt:')){const pt=pontoDe(s,k);if(!pt)return;const G=linhasPonto(s,pt),g0=G.shift().t,R={explicacao:[],ilustracao:[],aplicacao:[]};
  if(semNum(cab)!==semNum(g0)){let tt=semNum(cab),m;
   if(passoGrupo(s).sub.some(c=>c.k==='texto')){m=tt.match(/^(.*?)\s*\(([^()]*)\)$/);if(m&&(refsDe(m[2],true).length||m[2].trim()===(pt.texto||'').trim())){tt=m[1];pt.texto=m[2].trim()}else if((pt.texto||'').trim()&&g0.endsWith('('+pt.texto.trim()+')'))pt.texto=''}
   if(/^Ponto \d+$/.test(tt))tt='';if(semNum((pt.titulo||'').trim())!==tt)pt.titulo=tt}
  let em='explicacao';
  L.forEach(l=>{const n=G.findIndex(x=>x.t===l);if(n>=0){const x=G.splice(n,1)[0];em=x.f;R[em].push(x.o);return}
   const a=l.match(/^Aplicação:\s*(.*)/i);if(a){em='aplicacao';if(a[1])R[em].push(a[1]);return}
   if(/^>/.test(l)){em='ilustracao';R[em].push(l.replace(/^>\s?/,'').replace(/^Ilustração:\s*/i,''));return}
   if(em==='ilustracao')em='explicacao';R[em].push(l)});
  Object.keys(R).forEach(c=>poe(pt,c,R[c].filter(Boolean)));return}
 const p=passoDe(s,k);if(!p)return;
 if(cab&&cab!==p.titulo)q.tit[k]=cab;else delete q.tit[k];
 const o=d[k]=d[k]||{},R={};let at=(p.campos.find(c=>val(s,k,c.k))||p.campos[0]).k;
 L.forEach(l=>{const c=p.campos.length>1&&p.campos.find(c=>l.toLowerCase().startsWith(rotulo(c.l).trim().toLowerCase()));
  if(c){at=c.k;l=l.slice(rotulo(c.l).trim().length).trim();if(!l)return}(R[at]=R[at]||[]).push(l)});
 p.campos.forEach(c=>poe(o,c.k,R[c.k]||[],c.t==='text'))}

/* recebe o texto inteiro do Pregar e distribui no sermão */
function absorve(s,m){
 const q=pul(s),vis=blocosP(s),nov=separa(m.txt),r=alinha(vis.map(b=>b.t),nov,true);
 const usadas=new Set(r.filter(i=>i>=0).map(i=>vis[i].k)),K=r.map(i=>i>=0?vis[i].k:null);
 /* bloco que tinha saído e voltou (recortar e colar, desfazer) */
 const livres=K.map((k,j)=>k?-1:j).filter(j=>j>=0),fora=q.fora.map(k=>({k,t:bloco(s,k)})).filter(b=>b.t);
 if(livres.length&&fora.length)alinha(fora.map(b=>b.t),livres.map(j=>nov[j])).forEach((i,n)=>{if(i>=0)K[livres[n]]=fora[i].k});
 K.forEach((k,j)=>{if(!k){const e={id:uid(),t:nov[j]};q.ex.push(e);K[j]='x:'+e.id}else if(k.startsWith('x:'))q.ex.find(e=>'x:'+e.id===k).t=nov[j]});
 vis.forEach(b=>{if(usadas.has(b.k))return;if(b.k.startsWith('x:'))q.ex=q.ex.filter(e=>'x:'+e.id!==b.k);else if(!q.fora.includes(b.k))q.fora.push(b.k)});
 q.fora=q.fora.filter(k=>!K.includes(k));
 const n=String(m.name||'').trim();if(n&&n!==nomeP(s).trim())s.titulo=n;
 K.forEach((k,j)=>{if(!k.startsWith('x:')&&nb(bloco(s,k))!==nb(nov[j]))leBloco(s,k,nov[j])});
 /* mudou a ordem dos pontos no Pregar: muda no Preparar também */
 const po=K.filter(k=>k.startsWith('pt:'));let c=0;const L=pontos(s),nl=L.map(p=>{if(!po.includes('pt:'+p.kid))return p;const k=po[c++];return L.find(x=>'pt:'+x.kid===k)});nl.forEach((p,i)=>{L[i]=p});
 q.ordem=K.slice();
 K.forEach((k,j)=>{if(k.startsWith('x:'))return;const g=geraBloco(s,k),pt=k.startsWith('pt:');if(nb(pt?semNum(g):g)===nb(pt?semNum(nov[j]):nov[j]))delete q.ov[k];else q.ov[k]={b:g,t:nov[j]}});
 const t=parseInt(m.tgt,10);if(t>0&&String(t)!==alvoP(s)){s.ensaio=s.ensaio||{};s.ensaio.alvo=t}
 q.lig=1}

/* ---------- primeira ligação de um sermão que já existia nas duas abas ---------- */
function mescla3(orig,txt,ger){
 const o=separa(orig),p=separa(txt),a=alinha(o,p),b=alinha(o,ger),out=[],onde={};
 p.forEach((t,j)=>{const i=a[j],g=i>=0?b.indexOf(i):-1;
  if(i>=0&&nb(t)===nb(o[i])){if(g<0)return;out.push(ger[g]);onde[g]=out.length-1}else{out.push(t);if(g>=0)onde[g]=out.length-1}});
 const soltos=p.filter((t,j)=>a[j]<0),novos=ger.map((t,g)=>g).filter(g=>b[g]<0),rep=alinha(soltos,novos.map(g=>ger[g]));
 novos.forEach((g,n)=>{if(rep[n]>=0)return;let pos=-1;for(let x=g-1;x>=0&&pos<0;x--)if(onde[x]!=null)pos=onde[x];
  out.splice(pos+1,0,ger[g]);for(const x in onde)if(onde[x]>pos)onde[x]++;onde[g]=pos+1});
 return juntaB(out)}
function ligaAntigo(s,it){
 const q=pul(s),ger=blocosP(s).map(b=>b.t),g=nb(juntaB(ger)),t=nb(it.txt),o=it.orig==null?null:nb(it.orig);
 if(t!==g&&t!==o){
  if(o!==null&&o!==g){/* mudou nos dois lados: junta, e guarda como o Preparar estava */
   const c=JSON.parse(JSON.stringify(s));c.id='antes-'+s.id;c.titulo=(s.titulo||'Sermão')+' (Preparar, antes de juntar)';delete c.pulpito;c.atualizado=Date.now();
   if(!S.lista.some(x=>x.id===c.id)){S.lista.push(c);gravar(c.id)}
   absorve(s,{name:it.name,tgt:it.tgt,txt:mescla3(it.orig,it.txt,ger)})}
  else absorve(s,it)}
 q.lig=1;LG.sujo=true;gravar(s.id)}

/* ---------- conversa com a aba Pregar ---------- */
var LG_OK=true;
const LG={itens:{},todos:[],veio:null,t:{},sujo:false,verso:{},tl:null};
const noPregar=()=>document.body.classList.contains('modo-pregar');
/* só junta depois que a nuvem respondeu (ou se a pessoa usa sem conta) */
function prontoLigar(){if(N.col)return !N.primeiro;if(PN.sem)return true;try{return !localStorage.getItem('sermao-auth')}catch(e){return true}}
function atualizaPregar(id){
 clearTimeout(LG.t[id]);delete LG.t[id];
 const s=S.lista.find(x=>x.id===id),it=LG.itens['se_'+id];if(!s||!it||!s.pulpito||!s.pulpito.lig)return;
 const m={id:'se_'+id,name:nomeP(s),txt:textoPulpito(s),tgt:alvoP(s)||it.tgt||'',ref:val(s,'texto','ref'),ver:versaoAtual(s)},v=val(s,'texto','versiculo');
 if(LG.verso[id]!=null&&LG.verso[id]!==v)m.verso=v;LG.verso[id]=v;
 if(nb(m.txt)===nb(it.txt)&&m.name.trim()===String(it.name||'').trim()&&m.tgt===String(it.tgt||'')&&!m.verso)return;
 LG.itens[m.id]=Object.assign({},it,m,{upd:Date.now()});
 postaPregar({tipo:'se-atualiza',vis:noPregar(),sermao:m})}
function agendaPregar(id){const s=S.lista.find(x=>x.id===id);if(!s||!s.pulpito||!s.pulpito.lig)return;clearTimeout(LG.t[id]);LG.t[id]=setTimeout(()=>atualizaPregar(id),350)}
function descarregaPregar(){Object.keys(LG.t).forEach(atualizaPregar)}
function reconcilia(){
 clearTimeout(LG.tl);if(!prontoLigar()){return}
 S.lista.slice().forEach(s=>{const it=LG.itens['se_'+s.id];if(!it)return;
  if(LG.verso[s.id]==null)LG.verso[s.id]=val(s,'texto','versiculo');
  if(!s.pulpito||!s.pulpito.lig){ligaAntigo(s,it);atualizaPregar(s.id);return}
  /* o Preparar é a fonte do texto: o que foi editado no Pregar de outro aparelho chega aqui pelo sermão */
  atualizaPregar(s.id)});
 repinta()}
function agendaReconcilia(){clearTimeout(LG.tl);LG.tl=setTimeout(reconcilia,1200)}
function repinta(){if(LG.sujo&&!noPregar()&&S.view!=='ensaio'){LG.sujo=false;const y=scrollY;render();scrollTo(0,y)}}
function doPregar(d){
 if(d.tipo==='pregar-lista'){LG.itens={};LG.todos=(d.itens||[]);LG.todos.forEach(i=>{LG.itens[i.id]=i});agendaReconcilia();const c=document.getElementById('soPregarLista');if(c)c.replaceWith(painelPregarSo())}
 if(d.tipo==='pregar-editou'&&d.sermao){const m=d.sermao;LG.itens[m.id]=Object.assign({},LG.itens[m.id],m,{upd:Date.now()});
  const s=S.lista.find(x=>'se_'+x.id===m.id);if(!s||!s.pulpito||!s.pulpito.lig)return;
  absorve(s,m);LG.sujo=true;gravar(s.id)}}
/* Um sermão ativo só: a aba Pregar abre o que está aberto no Preparar, e a aba Preparar abre o que está aberto no Pregar. */
let noPulpito=null;
const temConteudo=s=>!!((s.titulo||'').trim()||METODOS[s.metodo].passos.some(p=>passoFeito(s,p)));
const VISTAS_SERMAO=['editor','leitura','caderno','ensaio'];
function abaPregar(){if(noPregar())return;if(LG.veio&&S.view==='lista'){modo('pregar');return}const s=VISTAS_SERMAO.includes(S.view)&&atual();
 if(s&&temConteudo(s))enviarPregar(s,true);else{postaPregar({tipo:'se-inicio'});modo('pregar')}}
function abaPreparar(){if(!noPregar())return;const s=noPulpito&&S.lista.find(x=>'se_'+x.id===noPulpito);
 const troca=s?!(VISTAS_SERMAO.includes(S.view)&&S.id===s.id):!!noPulpito&&S.view!=='lista',so=!s&&noPulpito;
 if(troca){S.passo=0;S.view=s?'editor':'lista';if(s)S.id=s.id}
 modo('preparar');if(troca)render();if(so)LG.veio=noPulpito}

/* ---------- sermões que só existem no Pregar ---------- */
function soNoPregar(){return LG.todos.filter(i=>(i.txt||'').trim()&&!/^Exemplo/.test(i.name||'')&&!S.lista.some(s=>'se_'+s.id===i.id))}
function painelPregarSo(){const L=soNoPregar();
 return h('div',{id:'soPregarLista'},L.length?h('details',{class:'aj'},h('summary',{},'Só no Pregar ('+L.length+')'),h('p',{class:'small mut'},'Criados direto no Pregar. Traga para o Preparar para editar em passos; o texto não muda.'),
  L.map(i=>h('div',{class:'hist'},h('b',{class:'sp'},i.name||'Sem nome'),h('button',{onclick:()=>trazDoPregar(i)},'Trazer para o Preparar')))):null)}
function trazDoPregar(i){
 const id=i.id.startsWith('se_')?i.id.slice(3):uid(),s={id,titulo:String(i.name||'').trim(),metodo:'tematico',status:'pronto',dados:{pontos_lista:[]},criado:Date.now(),atualizado:Date.now()},q=pul(s),K=[],B=separa(i.txt);
 const t=parseInt(i.tgt,10);if(t>0&&t<=180)s.ensaio={alvo:t};q.lig=1;
 B.forEach((t,n)=>{const c=norm(t.split('\n')[0]);let k=null;
  if(n===0)k='abre';else if(/^\s*\d+\s*[.)]/.test(c)){const p={kid:uid()};pontos(s).push(p);k='pt:'+p.kid}
  else k=[[/^introdu/,'intro'],[/^conclus/,'conclusao'],[/^aplicac/,'aplicacao'],[/^cristo/,'cristo']].filter(([r])=>r.test(c)).map(x=>x[1])[0];
  if(!k||K.includes(k)){const e={id:uid(),t};q.ex.push(e);k='x:'+e.id}K.push(k);if(!k.startsWith('x:'))leBloco(s,k,t)});
 q.ordem=K.slice();K.forEach((k,j)=>{if(k.startsWith('x:'))return;const g=geraBloco(s,k);if(nb(g)!==nb(B[j]))q.ov[k]={b:g,t:B[j]}});
 poeApag(id,null);S.lista.push(s);if('se_'+id!==i.id)postaPregar({tipo:'se-troca',de:i.id,para:'se_'+id});
 gravar(id);S.id=id;S.passo=0;S.view='editor';render();toast('Pronto: agora ele está nas duas abas')}
/* pelaAba: só mostra o sermão, no bloco em que estava, sem mudar o status dele */
function enviarPregar(s,pelaAba){
 const it=LG.itens['se_'+s.id];if(it&&!(s.pulpito&&s.pulpito.lig))ligaAntigo(s,it);
 const ligado=pul(s).lig;pul(s).lig=1;const ref=val(s,'texto','ref'),m={id:'se_'+s.id,name:nomeP(s),txt:textoPulpito(s),tgt:alvoP(s)||(it&&it.tgt)||'',ver:versaoAtual(s),ref:ref,verso:val(s,'texto','versiculo')};
 LG.verso[s.id]=m.verso;clearTimeout(LG.t[s.id]);delete LG.t[s.id];
 if(!pelaAba&&(s.status||'rascunho')==='rascunho')s.status='pronto';
 if(!pelaAba||!ligado){gravar(s.id)}
 LG.itens[m.id]=Object.assign({},it,m,{upd:Date.now()});postaPregar({tipo:'se-pregar',manter:!!pelaAba,sermao:m});modo('pregar')}

/* ---------- no Preparar: blocos que só existem no Pregar e blocos fora do púlpito ---------- */
function painelSoPregar(s){
 const q=s.pulpito;if(!q||!((q.ex||[]).length||(q.fora||[]).some(k=>bloco(s,k))))return null;
 const muda=()=>{gravar(s.id)},fora=q.fora.filter(k=>bloco(s,k));
 return h('details',{class:'aj',id:'soPregar'},h('summary',{},'Blocos do Pregar ('+(q.ex.length+fora.length)+')'),
  q.ex.length?h('p',{class:'small mut'},'Criados na aba Pregar. A primeira linha é o título. O que mudar aqui muda lá.'):null,
  q.ex.map(e=>campo({t:'area'},e.t,v=>{e.t=v;muda()})),
  fora.length?h('p',{class:'small mut'},'Tirados do Pregar. O texto continua guardado aqui no Preparar:'):null,
  fora.map(k=>h('div',{class:'hist'},h('span',{class:'sp'},bloco(s,k).split('\n')[0]),h('button',{onclick:()=>{q.fora=q.fora.filter(x=>x!==k);muda();render()}},'Voltar ao Pregar'))),
  h('div',{style:'height:12px'}))}
