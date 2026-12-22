"use strict";

/* ============ constantes ============ */
const MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const MES_C=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const DIAS=['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
const DEFAULT_CFG={
  nome:'Igreja Prosseguir', cidade:'', saldoInicial:0, saldoInicialMes:'',
  catEntrada:['Dízimos','Ofertas','Ofertas missionárias','Campanhas','Doações','Eventos','Outras entradas'],
  catSaida:['Aluguel','Água e luz','Internet e telefone','Manutenção e reformas','Material de limpeza','Salários e prebendas','Missões','Ação social','Eventos','Som e equipamentos','Impostos e taxas','Outras saídas'],
  departamentos:['Geral','Jovens','Infantil','Louvor','Missões','Ação social','Mulheres','Homens','EBD'],
  formas:['Dinheiro','PIX','Transferência','Cartão','Boleto','Cheque'],
  antecedencia:15
};
const PAPEIS={
  admin:{nome:'Pastor / Administrador',desc:'Vê tudo, gerencia acessos, fecha e reabre meses e responde os pedidos de verba.'},
  tesoureiro:{nome:'Tesoureiro',desc:'Lança entradas e saídas, fecha o mês, dá parecer e libera a verba dos pedidos.'},
  fiscal:{nome:'Conselho Fiscal',desc:'Vê tudo, gera relatórios e marca o mês como conferido.'},
  lider:{nome:'Líder de departamento',desc:'Vê os números do próprio departamento e faz pedidos de verba.'}
};
const PERM={
  admin:{lancar:1,fechar:1,reabrir:1,conferir:1,config:1,tudo:1,relatorios:1,pedir:1,decidir:1,liberar:1},
  tesoureiro:{lancar:1,fechar:1,tudo:1,relatorios:1,pedir:1,parecer:1,liberar:1},
  fiscal:{conferir:1,tudo:1,relatorios:1},
  lider:{pedir:1}
};
const STATUS_TXT={aberto:'Aberto',fechado:'Fechado',conferido:'Conferido'};

/* ============ estado ============ */
const S={
  db:null,user:null,assets:null,downloads:null,
  uid:null,isOwner:false,canWrite:true,demo:false,ready:false,
  me:null,role:null,
  cfg:{...DEFAULT_CFG},papeis:{},lanc:[],meses:{},audit:[],pedidos:[],filtroPed:'todos',sim:null,
  view:'painel',mes:'',filtroTipo:'todos',busca:'',filtroCat:'',
  trilha:[],ver:{},offline:false,snapEm:'',names:{},loaded:{cfg:false,papeis:false,lanc:false,meses:false},stale:false
};

/* ============ utilitários ============ */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=c=>((c||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const fmtN=c=>((c||0)/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
function compact(c){const v=Math.abs(c)/100;const sg=c<0?'-':'';if(v>=1e6)return sg+'R$ '+(v/1e6).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mi';if(v>=1000)return sg+'R$ '+(v/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil';return sg+'R$ '+Math.round(v);}
const pad=n=>String(n).padStart(2,'0');
const mk=(y,m)=>`${y}-${pad(m)}`;
function addMes(k,n){let[y,m]=k.split('-').map(Number);m+=n;while(m>12){m-=12;y++}while(m<1){m+=12;y--}return mk(y,m)}
function nomeMes(k){const[y,m]=k.split('-').map(Number);return MESES[m-1]+' de '+y}
function nomeMesCap(k){const s=nomeMes(k);return s[0].toUpperCase()+s.slice(1)}
function hojeISO(){const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}
const mesAtual=()=>hojeISO().slice(0,7);
function dataBR(iso){if(!iso)return '';const[y,m,d]=iso.split('-');return `${d}/${m}/${y}`}
function diaSemana(iso){const[y,m,d]=iso.split('-').map(Number);return DIAS[new Date(y,m-1,d).getDay()]}
function addDias(iso,n){const[y,m,d]=iso.split('-').map(Number);const dt=new Date(y,m-1,d+n);return `${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())}`}
function quandoBR(isoTs){if(!isoTs)return '';const d=new Date(isoTs);return d.toLocaleDateString('pt-BR')+' às '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}
function rid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
function use(n){try{return (window.claude&&typeof window.claude.use==='function')?window.claude.use(n).catch(()=>null):Promise.resolve(null)}catch(e){return Promise.resolve(null)}}
const sum=a=>a.reduce((s,x)=>s+x,0);
const av=u=>u?`<img src="${esc(u)}" alt="">`:'<span style="width:34px;height:34px;border-radius:99px;background:var(--surface-2);border:1px solid var(--line);flex:none"></span>';

/* ícones */
const IC={
  painel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V10M10 19V5M16 19v-7M22 19H2"/></svg>',
  lanc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  rel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>',
  mes:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  ajustes:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  left:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  right:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
  x:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  pdf:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>',
  copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
  ped:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1z"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/><path d="M9 13l2 2 4-4"/></svg>',
  wa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 1-13.4 7.8L3 21l1.3-4.4A9 9 0 1 1 21 12z"/></svg>',
  mark:'<svg viewBox="0 0 24 24" fill="none" stroke="#1B1306" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16M6 20V9l6-5 6 5v11M10 20v-6h4v6"/></svg>'
};

/* ============ permissões ============ */
function pode(p){
  const r=S.role;if(!r||!PERM[r]||!PERM[r][p])return false;
  if(['lancar','fechar','reabrir','conferir','config','pedir','parecer','decidir','liberar'].includes(p)&&!S.canWrite)return false;
  return true;
}
function meuDep(){if((S.isOwner||S.demo)&&S.sim)return S.sim.dep;return (S.papeis[S.uid]||{}).departamento||''}
function statusMes(k){return (S.meses[k]&&S.meses[k].status)||'aberto'}
const travado=k=>statusMes(k)!=='aberto';
function minhaLista(){
  if(S.role==='lider'){const dep=meuDep();return S.lanc.filter(l=>l.departamento===dep)}
  return S.lanc;
}

/* ============ cálculos ============ */
function statsMes(k,list){
  let ent=0,sai=0,apagar=0,n=0,semComp=0;const catE={},catS={},dep={};
  for(const l of list){
    if(l.mes!==k)continue;n++;
    if(l.tipo==='entrada'){ent+=l.valor;catE[l.categoria]=(catE[l.categoria]||0)+l.valor}
    else if(l.situacao==='a_pagar'){apagar+=l.valor}
    else{sai+=l.valor;catS[l.categoria]=(catS[l.categoria]||0)+l.valor;dep[l.departamento||'Geral']=(dep[l.departamento||'Geral']||0)+l.valor;if(!l.comprovanteUrl)semComp++}
  }
  return {ent,sai,apagar,res:ent-sai,catE,catS,dep,n,semComp};
}
function saldoAte(k,list){
  let s=S.role==='lider'?0:(Number(S.cfg.saldoInicial)||0);
  for(const l of list){if(l.mes>k)continue;if(l.tipo==='entrada')s+=l.valor;else if(l.situacao!=='a_pagar')s-=l.valor}
  return s;
}
function contasPendentes(list){return list.filter(l=>l.tipo==='saida'&&l.situacao==='a_pagar').sort((a,b)=>a.data.localeCompare(b.data))}

/* ============ persistência (db ou memória) ============ */
async function guard(fn,okMsg){
  try{await fn();if(okMsg)toast(okMsg);if(S.demo)render();return true}
  catch(e){
    const code=e&&e.code;
    if(code==='conflito'){toast('Este registro mudou em outro aparelho. Já atualizei: abra de novo e confira antes de salvar.',true);recarregar('lancamentos');recarregar('pedidos');recarregar('meses');recarregar('config')}
    else if(code==='invalid_argument'&&S.sb){toast(e.msg||'Seu papel não permite essa ação.',true)}
    else if(code==='invalid_argument'&&!S.demo){S.canWrite=false;toast('Seu acesso não permite gravar. Peça ao pastor para te convidar como Editor do app.',true);render()}
    else if(code==='quota_exceeded'){toast('O banco de dados atingiu o limite de registros. Fale com o administrador.',true)}
    else if(code==='resource_exhausted'){toast('Muitas gravações seguidas. Aguarde alguns segundos e tente de novo.',true)}
    else{toast('Não foi possível salvar agora. Verifique a internet e tente de novo.',true)}
    console.warn(e);return false;
  }
}
async function salvarLanc(id,data,ver){
  if(S.demo){const i=S.lanc.findIndex(l=>l.id===id);const row={...data,id};trilhaDemo('lancamentos',id,i>=0?S.lanc[i]:null,row);if(i>=0)S.lanc[i]=row;else S.lanc.push(row);return}
  return S.db.doc('lancamentos/'+id).set(data,ver);
}
async function excluirLanc(id,ver){
  if(S.demo){trilhaDemo('lancamentos',id,S.lanc.find(l=>l.id===id)||null,null);S.lanc=S.lanc.filter(l=>l.id!==id);return}
  await S.db.doc('lancamentos/'+id).delete(ver);
}
function trilhaDemo(tabela,registro,antes,depois){S.trilha.unshift({id:rid(),em:new Date().toISOString(),por:S.uid||'demo',tabela,registro,acao:!antes?'INSERT':!depois?'DELETE':'UPDATE',antes:antes&&{data:semId(antes)},depois:depois&&{data:semId(depois)}})}
async function salvarMes(k,data){
  if(S.demo){trilhaDemo('meses',k,S.meses[k]||null,data);S.meses[k]=data;return}
  await S.db.doc('meses/'+k).set(data);
}
async function salvarCfg(data){
  if(S.demo){S.cfg={...DEFAULT_CFG,...data};return}
  await S.db.doc('config/igreja').set(data);
}
async function salvarPapeis(map){
  if(S.demo){S.papeis=map;return}
  await S.db.doc('config/papeis').set({membros:map});
}
async function registrar(acao,detalhe,mes){
  const row={em:new Date().toISOString(),por:S.uid||'demo',acao,detalhe:detalhe||'',mes:mes||''};
  if(S.demo){S.audit.unshift({...row,id:rid()});return}
  try{await S.db.collection('auditoria').add(row)}catch(e){console.warn('log',e)}
}
function novoId(){if(S.demo)return rid();try{return S.db.collection('lancamentos').doc().id}catch(e){return rid()}}

/* ============ nomes ============ */
let nomesPend=false;
function nomeDe(id){if(!id)return '—';if(id===S.uid)return 'Você';if(id==='demo')return 'Exemplo';return S.names[id]||'Usuário sem nome'}
async function resolverNomes(ids){
  if(!S.user||nomesPend)return;
  const falt=[...new Set(ids)].filter(i=>i&&i!=='demo'&&i!==S.uid&&!(i in S.names));
  if(!falt.length)return;nomesPend=true;
  try{const ps=await S.user.profiles(falt);let mud=false;for(const i of falt){S.names[i]=(ps[i]&&ps[i].name)||'';if(S.names[i])mud=true;S.avatars=S.avatars||{};if(ps[i])S.avatars[i]=ps[i].avatarUrl}renderSeguro()}catch(e){}
  nomesPend=false;
}

/* ============ toast ============ */
let toastT;
function toast(msg,err){let t=$('.toast');if(!t){t=document.createElement('div');t.className='toast';t.setAttribute('role','status');document.body.appendChild(t)}t.textContent=msg;t.classList.toggle('err',!!err);clearTimeout(toastT);toastT=setTimeout(()=>t.remove(),err?5200:2600)}

/* ============ folha/modal ============ */
let sheetClose=null;
function abrirFolha(html,onMount,onClose){
  const m=$('#sheet');m.innerHTML=`<div class="sheet-bg" data-act="fechar-folha"></div><div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  m.hidden=false;document.body.classList.add('noscroll');sheetClose=onClose||null;
  const sh=m.querySelector('.sheet');if(onMount)onMount(sh);
  const f=sh.querySelector('[autofocus]');if(f)setTimeout(()=>f.focus(),60);
}
function fecharFolha(){const m=$('#sheet');m.hidden=true;m.innerHTML='';document.body.classList.remove('noscroll');if(sheetClose){const c=sheetClose;sheetClose=null;c()}}
function confirmar({titulo,texto,botao='Confirmar',perigo=false,campo=null}){
  return new Promise(res=>{
    let done=false;
    abrirFolha(`<div class="sheet-h"><h2>${esc(titulo)}</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
      <p style="margin:0">${texto}</p>
      ${campo?`<label class="f" for="cf-campo">${esc(campo)}<textarea id="cf-campo" autofocus></textarea></label>`:''}
      <div class="sheet-actions"><button class="btn" data-act="fechar-folha">Cancelar</button><button class="btn ${perigo?'danger':'primary'}" id="cf-ok">${esc(botao)}</button></div>`,
      sh=>{sh.querySelector('#cf-ok').onclick=()=>{const v=campo?sh.querySelector('#cf-campo').value.trim():'';if(campo&&!v){toast('Escreva o motivo para continuar.',true);return}done=true;fecharFolha();res({ok:true,valor:v})}},
      ()=>{if(!done)res({ok:false})});
  });
}

/* ============ renderização ============ */
function render(){
  const app=$('#app');
  if(!S.ready){return}
  if(S.login){app.innerHTML=telaLogin();return}
  if(!S.role){app.innerHTML=telaPendente();return}
  if(S.role==='lider'&&!['painel','lanc','ped','ajustes'].includes(S.view))S.view='painel';
  if(!pode('tudo')&&S.view==='mes'&&S.role!=='lider')S.view='painel';
  const scrollY=window.scrollY;
  app.innerHTML=topo()+`<main id="main">${aviso()}${({painel:vPainel,lanc:vLanc,ped:vPedidos,rel:vRel,mes:vMes,ajustes:vAjustes}[S.view]||vPainel)()}</main>`+nav()+(pode('lancar')&&['painel','lanc'].includes(S.view)?`<button class="fab" data-act="novo">${IC.plus}Lançar</button>`:'')+(pode('pedir')&&S.view==='ped'?`<button class="fab" data-act="ped-novo">${IC.plus}Pedir verba</button>`:'');
  window.scrollTo(0,scrollY);
  const ids=[...S.audit.slice(0,40).map(a=>a.por),...Object.keys(S.papeis),...S.lanc.filter(l=>l.mes===S.mes).map(l=>l.criadoPor),...Object.values(S.meses).flatMap(m=>[m.fechadoPor,m.conferidoPor]),...S.pedidos.flatMap(p=>[p.criadoPor,p.parecer&&p.parecer.por,p.decisao&&p.decisao.por])];
  resolverNomes(ids);
}
function aviso(){
  const a=[];
  if(S.demo)a.push(`<div class="banner"><b>${ehPrevia()?'Prévia da versão 3.':'Modo demonstração.'}</b> Dados fictícios; nada é gravado.</div>`);
  else if(S.offline)a.push(`<div class="banner"><b>Sem internet.</b> Dados de ${quandoBR(S.snapEm)}, só para consulta. Quando a conexão voltar, o app atualiza sozinho.</div>`);
  else if(!S.canWrite&&(S.role==='tesoureiro'||S.role==='admin'||S.role==='fiscal'))a.push('<div class="banner">Você está como <b>leitor</b> neste app. Para lançar ou fechar meses, o pastor precisa te convidar como <b>Editor</b> no botão Compartilhar.</div>');
  if(S.sim)a.push(`<div class="banner" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><span>Você está vendo o app como <b>${esc(PAPEIS[S.sim.papel].nome)}${S.sim.papel==='lider'?' · '+esc(S.sim.dep):''}</b> (simulação).</span><button class="btn sm" data-act="sim-sair">Voltar a ser pastor</button></div>`);
  if(S.stale)a.push('<div class="banner">Não consegui confirmar os dados mais recentes. Verifique a internet; o app atualiza sozinho quando a conexão voltar.</div>');
  return a.join('');
}
function topo(){
  const st=statusMes(S.mes);
  const nomeMe=(S.me&&S.me.name)||'';
  return `<header class="top"><div class="top-row">
    <div class="brand"><div class="brand-mark">${IC.mark}</div><div style="min-width:0"><div class="brand-name">${esc(S.cfg.nome||'Igreja')}</div><div class="brand-sub">Tesouraria</div></div></div>
    <div class="who">${nomeMe?`<b>${esc(nomeMe.split(' ')[0])}</b>`:''}${esc(PAPEIS[S.role].nome)}${S.role==='lider'?' · '+esc(meuDep()||''):''}</div>
  </div>
  ${['ajustes','ped'].includes(S.view)?'<div style="height:14px"></div>':`<div class="monthbar">
    <button class="mb-btn" data-act="mes-ant" aria-label="Mês anterior">${IC.left}</button>
    <div class="mb-label"><span>${esc(nomeMesCap(S.mes))}</span>${S.role!=='lider'?`<span class="stamp ${st}">${STATUS_TXT[st]}</span>`:''}</div>
    <button class="mb-btn" data-act="mes-prox" aria-label="Próximo mês">${IC.right}</button>
  </div>`}</header>`;
}
function nav(){
  const itens=[['painel','Painel',IC.painel],['lanc','Lançamentos',IC.lanc],['ped','Pedidos',IC.ped]];
  if(pode('relatorios'))itens.push(['rel','Relatórios',IC.rel]);
  if(pode('tudo'))itens.push(['mes','Fechamento',IC.mes]);
  itens.push(['ajustes',S.role==='admin'?'Ajustes':'Meu acesso',IC.ajustes]);
  const bd=badgePedidos();
  return `<nav class="nav" aria-label="Seções">${itens.map(([v,t,i])=>`<button data-act="ir:${v}" ${S.view===v?'aria-current="page"':''}>${i}<span>${t}</span>${v==='ped'&&bd?`<span class="badge" aria-label="${bd} pendente(s)">${bd}</span>`:''}</button>`).join('')}</nav>`;
}

/* ---------- painel ---------- */
function vPainel(){
  const list=minhaLista();const k=S.mes;const st=statsMes(k,list);
  const saldo=saldoAte(k,list);const ehLider=S.role==='lider';
  const dep=ehLider?meuDep():'';
  const hero=`<section class="hero" aria-label="Resumo do mês">
    <div><div class="hero-label">${ehLider?'Resultado do departamento '+esc(dep)+' no mês':(k===mesAtual()?'Saldo em caixa hoje':'Saldo no fim de '+esc(nomeMes(k)))}</div>
    <div class="hero-saldo">${fmt(ehLider?st.res:saldo)}</div></div>
    <div class="hero-grid">
      <div><span>Entradas</span><b class="pos">${fmt(st.ent)}</b></div>
      <div><span>Saídas pagas</span><b class="neg">${fmt(st.sai)}</b></div>
      <div><span>${ehLider?'A pagar':'Resultado'}</span><b class="${(ehLider?0:st.res)<0?'neg':''}">${ehLider?fmt(st.apagar):(st.res>0?'+':'')+fmt(st.res)}</b></div>
    </div></section>`;
  // alertas
  let alerta='';
  if(!ehLider){
    const hoje=hojeISO(),lim=addDias(hoje,7);
    const pend=contasPendentes(list).filter(l=>l.data<=lim);
    if(pend.length){
      const venc=pend.filter(l=>l.data<hoje);
      alerta=`<section class="card alert ${venc.length?'crit':''}"><div class="card-head"><h2>${venc.length?'Contas vencidas':'Contas a vencer'}</h2><small>${venc.length?venc.length+' vencida(s) · ':''}${pend.length} até ${dataBR(lim).slice(0,5)}</small></div>
      <div>${pend.slice(0,5).map(l=>`<div class="bill"><div class="bill-info"><b>${esc(l.descricao||l.categoria)}</b><small>${l.data<hoje?'Venceu':'Vence'} em ${dataBR(l.data)} · ${esc(l.categoria)}</small></div><div style="display:flex;align-items:center;gap:8px"><span class="num">${fmt(l.valor)}</span>${pode('lancar')?`<button class="btn sm" data-act="pagar:${esc(l.id)}">Paguei</button>`:''}</div></div>`).join('')}</div></section>`;
    }
  }
  const vazio=!list.length;
  const boasVindas=vazio&&pode('config')?`<section class="card"><h2>Comece por aqui</h2><p style="margin:0">Ainda não há lançamentos. Em 2 minutos o app fica pronto:</p>
    <ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px"><li>Em <b>Ajustes</b>, informe o saldo que a igreja tem hoje no caixa e no banco.</li><li>Libere o acesso do tesoureiro e do conselho fiscal.</li><li>Toque em <b>Lançar</b> e registre o primeiro culto.</li></ol>
    <div class="actions"><button class="btn primary" data-act="ir:ajustes">Ir para Ajustes</button><button class="btn" data-act="exemplos-gerar">Ver com dados de exemplo</button></div></section>`:'';
  const ult=list.filter(l=>l.mes===k).sort((a,b)=>(b.data+(b.criadoEm||'')).localeCompare(a.data+(a.criadoEm||''))).slice(0,5);
  return hero+alerta+cardPedidosPainel()+cardPassos()+boasVindas+cardInstalar()+`
  <section class="card chart"><div class="card-head"><h2>Últimos 12 meses</h2><div class="legend"><span><i style="background:var(--in)"></i>Entradas</span><span><i style="background:var(--out)"></i>Saídas</span></div></div>${grafico12(k,list)}</section>
  <div class="grid2">
    <section class="card"><div class="card-head"><h2>Para onde foi o dinheiro</h2><small>${fmt(st.sai)}</small></div>${barras(st.catS,'out',st.sai)}</section>
    <section class="card"><div class="card-head"><h2>De onde veio</h2><small>${fmt(st.ent)}</small></div>${barras(st.catE,'in',st.ent)}</section>
  </div>
  ${!ehLider?`<section class="card"><div class="card-head"><h2>Gastos por departamento</h2><small>${esc(nomeMes(k))}</small></div>${barras(st.dep,'dep',st.sai)}</section>`:''}
  <section class="card"><div class="card-head"><h2>Últimos lançamentos</h2><button class="btn sm" data-act="ir:lanc">Ver todos</button></div>${ult.length?ult.map(linha).join(''):'<p class="empty">Nenhum lançamento neste mês.</p>'}</section>`;
}
function barras(obj,cls,total){
  const arr=Object.entries(obj).filter(e=>e[1]>0).sort((a,b)=>b[1]-a[1]);
  if(!arr.length)return '<p class="empty">Nada lançado neste mês.</p>';
  const max=arr[0][1];let lista=arr;
  if(arr.length>7){const resto=sum(arr.slice(6).map(e=>e[1]));lista=[...arr.slice(0,6),['Demais ('+(arr.length-6)+')',resto]]}
  return `<div style="display:flex;flex-direction:column;gap:12px">${lista.map(([c,v])=>`<div class="hb"><div class="hb-top"><span>${esc(c)}</span><span class="num">${fmt(v)}<small>${total?Math.round(v/total*100):0}%</small></span></div><div class="hb-track"><div class="hb-fill ${cls}" style="width:${Math.max(2,v/max*100)}%"></div></div></div>`).join('')}</div>`;
}
function grafico12(k,list){
  const ms=[];for(let i=11;i>=0;i--)ms.push(addMes(k,-i));
  const d=ms.map(m=>{const s=statsMes(m,list);return{m,e:s.ent,s:s.sai}});
  let max=Math.max(0,...d.flatMap(x=>[x.e,x.s]));if(!max)max=100000;
  const passo=(()=>{const raw=max/4/100;const p=Math.pow(10,Math.floor(Math.log10(raw||1)));const n=raw/p;const f=n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10;return f*p*100})();
  max=passo*4;
  const W=400,H=210,L=50,R=4,T=8,B=24,pw=W-L-R,ph=H-T-B,gw=pw/12,bw=Math.min(16,gw*.3);
  const y=v=>T+ph-(v/max)*ph;
  let g='';
  for(let i=0;i<=4;i++){const v=passo*i;const yy=y(v);g+=`<line class="grid" x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}"/><text x="${L-8}" y="${yy+4}" text-anchor="end">${compact(v)}</text>`}
  d.forEach((x,i)=>{
    const cx=L+gw*i+gw/2;const sel=i===11;
    if(sel)g+=`<rect class="sel-bg" x="${L+gw*i+2}" y="${T}" width="${gw-4}" height="${ph}" rx="6"/>`;
    const he=Math.max(x.e?2:0,(x.e/max)*ph),hs=Math.max(x.s?2:0,(x.s/max)*ph);
    g+=`<rect class="g-in" x="${cx-bw-1}" y="${T+ph-he}" width="${bw}" height="${he}" rx="3"><title>${MES_C[+x.m.slice(5)-1]}: entradas ${fmt(x.e)}</title></rect>`;
    g+=`<rect class="g-out" x="${cx+1}" y="${T+ph-hs}" width="${bw}" height="${hs}" rx="3"><title>${MES_C[+x.m.slice(5)-1]}: saídas ${fmt(x.s)}</title></rect>`;
    g+=`<text x="${cx}" y="${H-8}" text-anchor="middle" class="${sel?'sel':''}">${MES_C[+x.m.slice(5)-1]}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Entradas e saídas dos últimos 12 meses">${g}</svg>`;
}
function linha(l){
  const due=l.tipo==='saida'&&l.situacao==='a_pagar';
  const cls=l.tipo==='entrada'?'in':(due?'due':'out');
  return `<button class="row" data-act="abrir:${esc(l.id)}"><span class="row-bar ${cls}"></span><span class="row-main"><b>${esc(l.descricao||l.categoria)}${due?'<span class="tag">A pagar</span>':''}${l.comprovanteUrl?'<span class="tag clip">Comprovante</span>':''}${l.pedidoId?'<span class="tag clip">Pedido</span>':''}</b><small>${esc(l.categoria)} · ${esc(l.departamento||'Geral')} · ${esc(l.forma||'')}</small></span><span class="row-val ${l.tipo==='entrada'?'in':'out'}">${l.tipo==='entrada'?'+':'−'}${fmt(l.valor)}<small>${dataBR(l.data).slice(0,5)}</small></span></button>`;
}

/* ---------- lançamentos ---------- */
function vLanc(){
  const ehLider=S.role==='lider';
  const cats=[...new Set([...S.cfg.catEntrada,...S.cfg.catSaida])];
  return `<section class="filters">
    <div class="chips" role="group" aria-label="Filtrar por tipo">${[['todos','Todos'],['entrada','Entradas'],['saida','Saídas'],['a_pagar','A pagar']].map(([v,t])=>`<button class="chip" data-act="ftipo:${v}" aria-pressed="${S.filtroTipo===v}">${t}</button>`).join('')}</div>
    <div class="search"><label class="sr" for="f-busca">Buscar</label><input type="search" id="f-busca" placeholder="Buscar descrição ou valor" value="${esc(S.busca)}">
    <label class="sr" for="f-cat">Categoria</label><select id="f-cat"><option value="">Todas as categorias</option>${cats.map(c=>`<option ${S.filtroCat===c?'selected':''}>${esc(c)}</option>`).join('')}</select></div>
  </section><div id="lista">${listaHTML()}</div>${ehLider?'':''}`;
}
function listaHTML(){
  let list=minhaLista().filter(l=>l.mes===S.mes);
  if(S.filtroTipo==='entrada')list=list.filter(l=>l.tipo==='entrada');
  if(S.filtroTipo==='saida')list=list.filter(l=>l.tipo==='saida'&&l.situacao!=='a_pagar');
  if(S.filtroTipo==='a_pagar')list=list.filter(l=>l.situacao==='a_pagar');
  if(S.filtroCat)list=list.filter(l=>l.categoria===S.filtroCat);
  const q=S.busca.trim().toLowerCase();
  if(q)list=list.filter(l=>(l.descricao||'').toLowerCase().includes(q)||(l.categoria||'').toLowerCase().includes(q)||fmtN(l.valor).includes(q)||(l.departamento||'').toLowerCase().includes(q));
  const ent=sum(list.filter(l=>l.tipo==='entrada').map(l=>l.valor));
  const sai=sum(list.filter(l=>l.tipo==='saida'&&l.situacao!=='a_pagar').map(l=>l.valor));
  const ap=sum(list.filter(l=>l.situacao==='a_pagar').map(l=>l.valor));
  const tot=`<div class="totbar"><div class="tot"><span>Entradas</span><b style="color:var(--in)">${fmt(ent)}</b></div><div class="tot"><span>Saídas pagas</span><b style="color:var(--out)">${fmt(sai)}</b></div>${ap?`<div class="tot"><span>A pagar</span><b style="color:var(--warn)">${fmt(ap)}</b></div>`:''}</div>`;
  if(!list.length)return tot+`<div class="card" style="margin-top:12px"><p class="empty">${q||S.filtroCat||S.filtroTipo!=='todos'?'Nenhum lançamento com esses filtros.':'Nenhum lançamento em '+esc(nomeMes(S.mes))+'.'}</p>${pode('lancar')&&!travado(S.mes)&&!q?'<button class="btn primary" data-act="novo">Fazer o primeiro lançamento</button>':''}</div>`;
  const porDia={};list.forEach(l=>{(porDia[l.data]=porDia[l.data]||[]).push(l)});
  const dias=Object.keys(porDia).sort().reverse();
  return tot+dias.map(d=>{const it=porDia[d].sort((a,b)=>(a.tipo===b.tipo?0:a.tipo==='entrada'?-1:1));const sd=sum(it.map(l=>l.tipo==='entrada'?l.valor:(l.situacao==='a_pagar'?0:-l.valor)));
    return `<div class="day"><div class="day-h"><span>${dataBR(d).slice(0,5)} · ${diaSemana(d)}</span><span class="num">${sd>=0?'+':'−'}${fmt(Math.abs(sd))}</span></div>${it.map(linha).join('')}</div>`}).join('');
}

/* ---------- formulário ---------- */
function abrirForm(l,opts={}){
  const edit=!!l;
  const bloqueado=edit&&travado(l.mes);
  const dePed=edit&&!!l.pedidoId;const ro=!pode('lancar')||bloqueado||dePed;
  let tipo=l?l.tipo:(opts.tipo||S.ultimoTipo||'entrada');
  let sit=l?(l.situacao||'pago'):'pago';
  let centavos=l?l.valor:0;
  const dataPad=l?l.data:(S.mes===mesAtual()?hojeISO():S.mes+'-01');
  const titulo=!edit?'Novo lançamento':(ro?'Detalhes do lançamento':'Editar lançamento');
  const compHTML=l&&l.comprovanteUrl?(l.comprovanteTipo==='application/pdf'?`<a href="${esc(l.comprovanteUrl)}" target="_blank" rel="noopener">Abrir comprovante (PDF)</a>`:`<a href="${esc(l.comprovanteUrl)}" target="_blank" rel="noopener"><img class="thumb" src="${esc(l.comprovanteUrl)}" alt="Comprovante anexado"></a>`):'';
  abrirFolha(`<div class="sheet-h"><h2>${titulo}</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    ${bloqueado?`<div class="banner">Este lançamento está em <b>${esc(nomeMes(l.mes))}</b>, que já foi ${statusMes(l.mes)}. Para alterar, o pastor precisa reabrir o mês.</div>`:''}
    ${dePed&&!bloqueado?'<div class="banner">Este lançamento veio de um <b>pedido de verba</b> e fica travado para o pedido e o caixa baterem.</div>':''}
    ${bloqueado&&l.situacao==='a_pagar'&&pode('lancar')?`<button class="btn primary" data-act="pagar:${esc(l.id)}">Pagar esta conta</button>`:''}
    <div class="seg" role="group" aria-label="Tipo"><button type="button" class="in" data-t="entrada" ${ro?'disabled':''}>Entrada</button><button type="button" class="out" data-t="saida" ${ro?'disabled':''}>Saída</button></div>
    <label class="f" for="f-valor">Valor<div class="money"><span>R$</span><input id="f-valor" type="text" inputmode="numeric" autocomplete="off" ${ro?'readonly':'autofocus'} value="${centavos?fmtN(centavos):''}" placeholder="0,00"></div></label>
    <div class="frow"><label class="f" for="f-data"><span id="lbl-data">Data</span><input id="f-data" type="date" value="${dataPad}" ${ro?'disabled':''}></label>
    <label class="f" for="f-forma">Forma<select id="f-forma" ${ro?'disabled':''}>${S.cfg.formas.map(f=>`<option ${l&&l.forma===f?'selected':''}>${esc(f)}</option>`).join('')}</select></label></div>
    <div class="frow"><label class="f" for="f-categoria">Categoria<select id="f-categoria" ${ro?'disabled':''}></select></label>
    <label class="f" for="f-dep">Departamento<select id="f-dep" ${ro?'disabled':''}>${S.cfg.departamentos.map(d=>`<option ${l&&l.departamento===d?'selected':''}>${esc(d)}</option>`).join('')}</select></label></div>
    <div id="sit-wrap"><div class="seg" role="group" aria-label="Situação"><button type="button" data-s="pago" ${ro?'disabled':''}>Já paguei</button><button type="button" data-s="a_pagar" ${ro?'disabled':''}>Ainda vou pagar</button></div></div>
    <label class="f" for="f-desc">Descrição<input id="f-desc" type="text" maxlength="120" value="${esc(l?l.descricao:'')}" ${ro?'readonly':''} placeholder="Ex.: Culto de domingo (noite)"></label>
    <p class="hint" id="f-hint"></p>
    ${compHTML?`<div>${compHTML}</div>`:''}
    ${!ro&&S.assets?`<label class="f" for="f-file">${l&&l.comprovanteUrl?'Trocar comprovante':'Comprovante (foto ou PDF, opcional)'}<input id="f-file" type="file" accept="image/*,application/pdf"></label>`:''}
    ${edit?`<div class="meta">Lançado por ${esc(nomeDe(l.criadoPor))} em ${quandoBR(l.criadoEm)}${l.editadoEm?` · editado por ${esc(nomeDe(l.editadoPor))} em ${quandoBR(l.editadoEm)}`:''}</div>`:''}
    ${ro?'':`<div class="sheet-actions">${edit?'<button class="btn danger" id="f-del">Excluir</button>':'<button class="btn" id="f-mais">Salvar e lançar outro</button>'}<button class="btn primary" id="f-ok">Salvar</button></div>`}`,
  sh=>{
    const segT=sh.querySelectorAll('[data-t]'),segS=sh.querySelectorAll('[data-s]');
    const vIn=sh.querySelector('#f-valor'),cat=sh.querySelector('#f-categoria');
    function pintar(){
      segT.forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===tipo));
      segS.forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===sit));
      const lista=tipo==='entrada'?S.cfg.catEntrada:S.cfg.catSaida;const atual=cat.value||(l?l.categoria:'');
      cat.innerHTML=lista.map(c=>`<option ${c===atual?'selected':''}>${esc(c)}</option>`).join('')+(atual&&!lista.includes(atual)?`<option selected>${esc(atual)}</option>`:'');
      sh.querySelector('#sit-wrap').hidden=tipo!=='saida';
      sh.querySelector('#lbl-data').textContent=tipo==='saida'&&sit==='a_pagar'?'Vencimento':'Data';
      const h=sh.querySelector('#f-hint');
      h.textContent=tipo==='entrada'&&/d[íi]zimo/i.test(cat.value)?'Lance o total do culto, sem o nome de quem dizimou. Isso protege o sigilo dos membros.':(tipo==='saida'&&sit==='a_pagar'?'Contas a pagar não saem do saldo até você marcar como paga.':'');
    }
    segT.forEach(b=>b.onclick=()=>{tipo=b.dataset.t;cat.value='';pintar()});
    segS.forEach(b=>b.onclick=()=>{const antes=sit;sit=b.dataset.s;if(l&&l.situacao==='a_pagar'&&antes!==sit)sh.querySelector('#f-data').value=sit==='pago'?hojeISO():l.data;pintar()});
    cat.onchange=pintar;
    if(!ro){vIn.addEventListener('input',()=>{const dg=vIn.value.replace(/\D/g,'').slice(0,11);centavos=parseInt(dg||'0',10);vIn.value=centavos?fmtN(centavos):''})}
    pintar();
    async function salvar(mais){
      if(!(centavos>0)){toast('Informe um valor maior que zero.',true);vIn.focus();return}
      const data=sh.querySelector('#f-data').value;if(!data){toast('Informe a data.',true);return}
      const k=data.slice(0,7);if(travado(k)){toast(`${nomeMesCap(k)} está ${statusMes(k)}. Escolha outra data ou peça para reabrir o mês.`,true);return}
      const btns=sh.querySelectorAll('.sheet-actions .btn');btns.forEach(b=>b.disabled=true);
      let comp={comprovanteId:l?l.comprovanteId||null:null,comprovanteUrl:l?l.comprovanteUrl||null:null,comprovanteTipo:l?l.comprovanteTipo||null:null};
      const fi=sh.querySelector('#f-file');
      if(fi&&fi.files&&fi.files[0]){
        const file=fi.files[0];if(file.size>15*1024*1024){toast('O arquivo passa de 15 MB. Envie uma foto menor.',true);btns.forEach(b=>b.disabled=false);return}
        toast('Enviando comprovante…');
        try{const r=await S.assets.upload(file);comp={comprovanteId:r.id,comprovanteUrl:r.url||('/_blob/'+r.id),comprovanteTipo:r.contentType||file.type}}
        catch(e){toast('Não consegui enviar o comprovante. O lançamento não foi salvo; tente de novo.',true);btns.forEach(b=>b.disabled=false);return}
      }
      const agora=new Date().toISOString();
      const doc={tipo,data,mes:k,valor:centavos,categoria:cat.value,departamento:sh.querySelector('#f-dep').value,forma:sh.querySelector('#f-forma').value,
        descricao:sh.querySelector('#f-desc').value.trim(),situacao:tipo==='saida'?sit:'recebido',...comp,...(l&&l.pedidoId?{pedidoId:l.pedidoId}:{}),...(l&&(l.vencimento||(l.situacao==='a_pagar'&&sit==='pago'))?{vencimento:l.vencimento||l.data}:{}),
        criadoPor:l?l.criadoPor:(S.uid||'demo'),criadoEm:l?l.criadoEm:agora,demo:l?!!l.demo:false};
      if(edit){doc.editadoPor=S.uid||'demo';doc.editadoEm=agora;if(l.pagoEm)doc.pagoEm=l.pagoEm}
      const id=l?l.id:novoId();
      const ok=await guard(()=>salvarLanc(id,doc,l?l._v:undefined));
      if(!ok){btns.forEach(b=>b.disabled=false);return}
      S.ultimoTipo=tipo;
      registrar(edit?'Editou lançamento':'Lançou',`${tipo==='entrada'?'Entrada':'Saída'} de ${fmt(centavos)} · ${doc.categoria} · ${dataBR(data)}`,k);
      if(k!==S.mes&&!mais){S.mes=k}
      fecharFolha();toast(edit?'Lançamento atualizado.':'Lançamento salvo.');render();
      if(mais)abrirForm(null,{tipo});
    }
    const ok=sh.querySelector('#f-ok');if(ok)ok.onclick=()=>salvar(false);
    const mais=sh.querySelector('#f-mais');if(mais)mais.onclick=()=>salvar(true);
    const del=sh.querySelector('#f-del');if(del)del.onclick=async()=>{
      const r=await confirmar({titulo:'Excluir lançamento?',texto:`${esc(l.descricao||l.categoria)} · <b>${fmt(l.valor)}</b> em ${dataBR(l.data)}. A exclusão fica registrada no histórico.`,botao:'Excluir',perigo:true});
      if(!r.ok){abrirForm(l);return}
      if(await guard(()=>excluirLanc(l.id,l._v))){registrar('Excluiu lançamento',`${l.tipo==='entrada'?'Entrada':'Saída'} de ${fmt(l.valor)} · ${l.categoria} · ${dataBR(l.data)}`,l.mes);toast('Lançamento excluído.');render()}
    };
    sh.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'&&e.target.type!=='file'&&!ro){e.preventDefault();salvar(false)}});
  });
}

/* ---------- relatórios ---------- */
function vRel(){
  const list=minhaLista();const k=S.mes;const st=statsMes(k,list);
  const ant=saldoAte(addMes(k,-1),list),fim=saldoAte(k,list);
  const linhasCat=(o)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([c,v])=>`<tr><td>${esc(c)}</td><td class="v">${fmt(v)}</td></tr>`).join('')||'<tr><td colspan="2" style="color:var(--muted)">Sem lançamentos</td></tr>';
  const ano=k.slice(0,4);const meses=[];for(let m=1;m<=12;m++)meses.push(mk(ano,m));
  const anoRows=meses.map(m=>{const s=statsMes(m,list);return{m,...s,saldo:saldoAte(m,list)}});
  const tE=sum(anoRows.map(r=>r.ent)),tS=sum(anoRows.map(r=>r.sai));
  const temPdf=!!(window.jspdf&&window.jspdf.jsPDF);
  return `<section class="card"><div class="card-head"><h2>Balancete de ${esc(nomeMes(k))}</h2><span class="stamp ${statusMes(k)}">${STATUS_TXT[statusMes(k)]}</span></div>
    <div class="scroll-x"><table class="tbl">
      <tr class="sum"><td>Saldo anterior</td><td class="v">${fmt(ant)}</td></tr>
      <tr class="sec"><td colspan="2">Entradas</td></tr>${linhasCat(st.catE)}
      <tr class="sum"><td>Total de entradas</td><td class="v" style="color:var(--in)">${fmt(st.ent)}</td></tr>
      <tr class="sec"><td colspan="2">Saídas pagas</td></tr>${linhasCat(st.catS)}
      <tr class="sum"><td>Total de saídas</td><td class="v" style="color:var(--out)">${fmt(st.sai)}</td></tr>
      <tr><td>Resultado do mês</td><td class="v">${fmt(st.res)}</td></tr>
      <tr class="grand"><td>Saldo final</td><td class="v">${fmt(fim)}</td></tr>
      ${st.apagar?`<tr><td>Contas a pagar em aberto</td><td class="v" style="color:var(--warn)">${fmt(st.apagar)}</td></tr>`:''}
    </table></div>
    <div class="actions">
      <button class="btn primary" data-act="pdf-mes" ${temPdf&&S.downloads?'':'disabled'}>${IC.pdf}Baixar PDF</button>
      <button class="btn" data-act="copiar-resumo">${IC.copy}Copiar para WhatsApp</button>
      <button class="btn" data-act="csv-mes" ${S.downloads?'':'disabled'}>Planilha (CSV)</button>
    </div>
    ${!S.downloads?'<p class="hint">O download de arquivos funciona quando o app é aberto pelo link do Claude.</p>':''}
  </section>
  <section class="card"><div class="card-head"><h2>Resumo anual ${ano}</h2><small>Entradas ${compact(tE)} · Saídas ${compact(tS)}</small></div>
    <div class="scroll-x"><table class="tbl"><tr><th>Mês</th><th class="v">Entradas</th><th class="v">Saídas</th><th class="v">Resultado</th><th class="v">Saldo</th></tr>
    ${anoRows.map(r=>`<tr ${r.m===k?'style="background:var(--surface-2)"':''}><td style="text-transform:capitalize">${MES_C[+r.m.slice(5)-1]}</td><td class="v">${fmtN(r.ent)}</td><td class="v">${fmtN(r.sai)}</td><td class="v" style="color:${r.res<0?'var(--out)':'inherit'}">${fmtN(r.res)}</td><td class="v">${r.m>mesAtual()?'—':fmtN(r.saldo)}</td></tr>`).join('')}
    <tr class="sum"><td>Total</td><td class="v">${fmtN(tE)}</td><td class="v">${fmtN(tS)}</td><td class="v">${fmtN(tE-tS)}</td><td></td></tr></table></div>
    <div class="actions"><button class="btn" data-act="pdf-ano" ${temPdf&&S.downloads?'':'disabled'}>${IC.pdf}PDF do ano</button><button class="btn" data-act="csv-ano" ${S.downloads?'':'disabled'}>Planilha do ano (CSV)</button></div>
  </section>`;
}
function textoResumo(k){
  const list=minhaLista();const st=statsMes(k,list);const ant=saldoAte(addMes(k,-1),list),fim=saldoAte(k,list);
  const top=(o)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([c,v])=>`• ${c}: ${fmt(v)}`).join('\n')||'• Sem lançamentos';
  return `*${S.cfg.nome} · Prestação de contas*\n_${nomeMesCap(k)}_ (${STATUS_TXT[statusMes(k)].toLowerCase()})\n\nSaldo anterior: ${fmt(ant)}\n(+) Entradas: ${fmt(st.ent)}\n(−) Saídas: ${fmt(st.sai)}\n*(=) Saldo final: ${fmt(fim)}*${st.apagar?`\nContas a pagar: ${fmt(st.apagar)}`:''}\n\n*Principais entradas*\n${top(st.catE)}\n\n*Principais saídas*\n${top(st.catS)}\n\nDeus abençoe a sua fidelidade!`;
}
/* ---------- pagar conta ---------- */
function abrirPagar(l){
  const hoje=hojeISO();
  abrirFolha(`<div class="sheet-h"><h2>Pagar conta</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    <p style="margin:0"><b>${esc(l.descricao||l.categoria)}</b><br><small>Vencimento ${dataBR(l.vencimento||l.data)} · ${esc(l.departamento||'Geral')}</small></p>
    <div class="ped-box"><div class="ln big" style="border:0;padding:0"><span>Valor</span><span>${fmt(l.valor)}</span></div></div>
    <div class="frow"><label class="f" for="pg-data">Pago em<input type="date" id="pg-data" value="${hoje}" max="${hoje}"></label>
    <label class="f" for="pg-forma">Forma<select id="pg-forma">${S.cfg.formas.map(f=>`<option ${l.forma===f?'selected':''}>${esc(f)}</option>`).join('')}</select></label></div>
    ${S.assets?'<label class="f" for="pg-file">Comprovante (foto ou PDF, opcional)<input type="file" id="pg-file" accept="image/*,application/pdf"></label>':''}
    <p class="hint" id="pg-hint"></p>
    <div class="sheet-actions"><button class="btn" data-act="fechar-folha">Voltar</button><button class="btn primary" id="pg-ok">Confirmar pagamento</button></div>`,
  sh=>{
    const d=sh.querySelector('#pg-data'),h=sh.querySelector('#pg-hint');
    const pintar=()=>{h.textContent=d.value?`A saída entra em ${nomeMes(d.value.slice(0,7))}, o mês em que o dinheiro saiu.`:''};d.onchange=pintar;pintar();
    sh.querySelector('#pg-ok').onclick=async()=>{
      const data=d.value;if(!data){toast('Informe a data do pagamento.',true);return}
      if(data>hoje){toast('A data do pagamento não pode ser futura.',true);return}
      const k=data.slice(0,7);if(travado(k)){toast(`${nomeMesCap(k)} está ${statusMes(k)}. Escolha uma data em mês aberto.`,true);return}
      const bt=sh.querySelector('#pg-ok');bt.disabled=true;
      const up=await enviarArquivo(sh.querySelector('#pg-file'));if(!up.ok){bt.disabled=false;return}
      const agora=new Date().toISOString();
      const novo={...semId(l),situacao:'pago',vencimento:l.vencimento||l.data,data,mes:k,forma:sh.querySelector('#pg-forma').value,pagoEm:agora,editadoPor:S.uid||'demo',editadoEm:agora};
      if(up.arq){novo.comprovanteId=up.arq.id;novo.comprovanteUrl=up.arq.url;novo.comprovanteTipo=up.arq.tipo}
      if(await guard(()=>salvarLanc(l.id,novo,l._v))){registrar('Marcou como paga',`${l.descricao||l.categoria} · ${fmt(l.valor)} · em ${dataBR(data)}`,k);fecharFolha();toast('Conta paga e lançada na data certa.')}else bt.disabled=false;
    };
  });
}

/* ---------- antes e depois ---------- */
const NOME_TAB={lancamentos:'Lançamento',meses:'Mês',pedidos:'Pedido',config:'Dados da igreja',membros:'Pessoa'};
const NOME_CAMPO={valor:'Valor',data:'Data',tipo:'Tipo',categoria:'Categoria',departamento:'Departamento',forma:'Forma',descricao:'Descrição',situacao:'Situação',vencimento:'Vencimento',status:'Situação',aprovado:'Valor aprovado',solicitado:'Valor pedido',titulo:'Título',papel:'Papel',nome:'Nome',saldoInicial:'Saldo inicial',saldoInicialMes:'Mês do saldo inicial',antecedencia:'Antecedência',cidade:'Cidade',comprovanteId:'Comprovante',justificativa:'Justificativa'};
function valorTrilha(c,v){
  if(v===null||v===undefined||v==='')return 'vazio';
  if(['valor','aprovado','solicitado','saldoInicial'].includes(c))return fmt(v);
  if(['data','vencimento'].includes(c))return dataBR(v);
  if(c==='comprovanteId')return 'anexado';
  if(c==='papel')return PAPEIS[v]?PAPEIS[v].nome:v;
  if(c==='status')return STATUS_TXT[v]||(ST_PED[v]?ST_PED[v].t:v);
  return ({a_pagar:'A pagar',pago:'Pago',recebido:'Recebido',entrada:'Entrada',saida:'Saída'})[v]||String(v);
}
function linhaTrilha(t){
  const d=o=>o?(t.tabela==='membros'?o:(o.data||{})):{};const a=d(t.antes),b=d(t.depois),ref=t.depois?b:a;
  const campos=Object.keys(NOME_CAMPO).filter(c=>(c in a||c in b)&&JSON.stringify(a[c]??null)!==JSON.stringify(b[c]??null));
  const nome=t.tabela==='meses'?nomeMesCap(t.registro):t.tabela==='pedidos'?`#${numPed(ref)} ${ref.titulo||''}`:t.tabela==='membros'?(ref.nome||''):t.tabela==='config'?'':(ref.descricao||ref.categoria||'')+(ref.valor?' · '+fmt(ref.valor):'');
  const acao={INSERT:'criou',UPDATE:'alterou',DELETE:'excluiu'}[t.acao];
  return `<div class="log"><b>${esc(nomeDe(t.por))}</b> ${acao}: ${esc(NOME_TAB[t.tabela]||t.tabela)} ${esc(nome)}
    ${t.acao==='UPDATE'?(campos.length?`<div class="difs">${campos.map(c=>`<div><span>${NOME_CAMPO[c]}</span><s>${esc(valorTrilha(c,a[c]))}</s><b>${esc(valorTrilha(c,b[c]))}</b></div>`).join('')}</div>`:''):''}<small>${quandoBR(t.em)}</small></div>`;
}
async function abrirTrilha(){
  abrirFolha(`<div class="sheet-h"><h2>Antes e depois</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div><p class="hint">Gravado pelo próprio banco a cada mudança. Ninguém apaga nem edita pelo app.</p><div id="tr"><p class="empty">Carregando…</p></div>`);
  let L=S.trilha;
  if(S.sb&&!S.offline){const {data,error}=await sb.from('trilha').select('*').order('id',{ascending:false}).limit(150);if(error){const e=$('#tr');if(e)e.innerHTML='<p class="empty">Não consegui carregar agora. Verifique a internet e tente de novo.</p>';return}L=data||[]}
  const e=$('#tr');if(e)e.innerHTML=L.length?L.slice(0,150).map(linhaTrilha).join(''):'<p class="empty">Nenhuma mudança registrada ainda.</p>';
}

/* ---------- cópia de segurança ---------- */
const KEY_BK='tes-backup',KEY_SNAP='tes-snap';
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}};
const lsDel=k=>{try{localStorage.removeItem(k)}catch(e){}};
function ultimoBackup(){return S.demo?(S.bkDemo||''):(S.bk||lsGet(KEY_BK)||'')}
async function fazerBackup(){
  if(!S.downloads){toast('Não dá para baixar arquivos aqui.',true);return}
  if(S.offline){toast('Conecte à internet para fazer a cópia completa.',true);return}
  const em=new Date().toISOString();
  const linhas=o=>o.map(x=>({id:x.id,data:semId(x)}));
  const j={app:'tesouraria-prosseguir',versao:3,em,lancamentos:linhas(S.lanc),pedidos:linhas(S.pedidos),meses:Object.entries(S.meses).map(([id,data])=>({id,data})),config:[{id:'igreja',data:S.cfg}]};
  if(S.sb){toast('Montando a cópia…');try{for(const t of ['lancamentos','pedidos','meses','config'])j[t]=(await todas(t)).map(r=>({id:r.id,data:r.data}))}catch(e){toast('Não consegui ler tudo agora. A cópia não foi feita; tente de novo.',true);return}}
  try{await S.downloads.save({filename:`Tesouraria - copia de seguranca ${hojeISO()}.json`,data:S.sb?new Blob([JSON.stringify(j)],{type:'application/json'}):JSON.stringify(j)})}
  catch(e){if(!(e&&e.code==='declined'))toast('Não foi possível baixar a cópia agora.',true);return}
  if(S.demo)S.bkDemo=em;else{S.bk=em;lsSet(KEY_BK,em);registrar('Fez cópia de segurança',`${j.lancamentos.length} lançamentos e ${j.pedidos.length} pedidos`,'')}
  toast('Cópia pronta. Guarde no Google Drive ou envie para você mesmo.');render();
}
function abrirRestaurar(){
  abrirFolha(`<div class="sheet-h"><h2>Restaurar cópia</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div><p style="margin:0">Escolha o arquivo da cópia. O app só devolve o que <b>está faltando</b>. O que já existe não é trocado.</p>
    <label class="f" for="rb-file">Arquivo da cópia<input type="file" id="rb-file" accept="application/json,.json"></label><div id="rb-res"></div>
    <div class="sheet-actions"><button class="btn" data-act="fechar-folha">Voltar</button><button class="btn primary" id="rb-ok" disabled>Restaurar o que falta</button></div>`,
  sh=>{
    let falta=null;const res=sh.querySelector('#rb-res'),ok=sh.querySelector('#rb-ok');
    sh.querySelector('#rb-file').onchange=async e=>{
      falta=null;ok.disabled=true;const f=e.target.files[0];if(!f)return;
      let j;try{j=JSON.parse(await f.text())}catch(x){}
      const T=['lancamentos','pedidos','meses','config'];
      if(!j||j.app!=='tesouraria-prosseguir'||!T.every(t=>Array.isArray(j[t])&&j[t].every(r=>r&&typeof r.id==='string'&&r.data&&typeof r.data==='object'))){res.innerHTML='<p class="hint" style="color:var(--out)">Este arquivo não é uma cópia da Tesouraria.</p>';return}
      const tem={lancamentos:new Set(S.lanc.map(l=>l.id)),pedidos:new Set(S.pedidos.map(p=>p.id)),meses:new Set(Object.keys(S.meses)),config:new Set(S.temCfg?['igreja']:[])};
      falta={};let n=0;T.forEach(t=>{falta[t]=j[t].filter(r=>!tem[t].has(r.id)).map(r=>({id:r.id,data:r.data}));n+=falta[t].length});
      res.innerHTML=`<div class="ped-box"><div class="ln"><span>Cópia feita em</span><span>${quandoBR(j.em)}</span></div><div class="ln"><span>Lançamentos que faltam</span><span>${falta.lancamentos.length} de ${j.lancamentos.length}</span></div><div class="ln"><span>Pedidos que faltam</span><span>${falta.pedidos.length} de ${j.pedidos.length}</span></div></div>${n?'':'<p class="hint">Nada falta. O app já tem tudo o que está nesta cópia.</p>'}`;
      ok.disabled=!n;
    };
    ok.onclick=async()=>{
      ok.disabled=true;
      if(S.demo){S.lanc.push(...falta.lancamentos.map(r=>({...r.data,id:r.id})));S.pedidos.push(...falta.pedidos.map(r=>({...r.data,id:r.id})));falta.meses.forEach(r=>S.meses[r.id]=r.data)}
      else{const {error}=await sb.rpc('restaurar_backup',{p:falta});if(error){toast(erroSb(error).msg||'Não consegui restaurar agora. Nada foi mudado.',true);ok.disabled=false;return}['config','lancamentos','meses','pedidos'].forEach(recarregar)}
      registrar('Restaurou cópia de segurança',`${falta.lancamentos.length} lançamentos e ${falta.pedidos.length} pedidos`,'');fecharFolha();toast('Pronto. O que faltava voltou.');render();
    };
  });
}
function cardBackup(){
  const u=ultimoBackup();const dias=u?Math.floor((Date.now()-new Date(u))/864e5):null;
  return `<section class="card"><div class="card-head"><h2>Cópia de segurança</h2>${u?'':'<span class="st warn">Nunca feita</span>'}${dias>30?`<span class="st warn">Há ${dias} dias</span>`:''}</div>
    <p style="margin:0">${u?`Última cópia neste aparelho: <b>${quandoBR(u)}</b>.`:'Faça a primeira cópia depois de lançar os dados reais.'}</p>
    <p class="hint">Guarda lançamentos, pedidos, fechamentos e ajustes. As fotos dos comprovantes ficam só no banco. O arquivo tem dados da igreja: não mande em grupo.</p>
    <div class="actions"><button class="btn primary" data-act="backup">Fazer cópia agora</button><button class="btn" data-act="restaurar">Restaurar cópia</button></div></section>`;
}

/* ---------- primeiros passos ---------- */
function cardPassos(){
  if(!pode('config')||S.sim)return '';
  const P=Object.values(S.papeis),tem=x=>P.some(p=>p.papel===x);
  const it=[[!!S.cfg.saldoInicialMes,'Informar o saldo inicial da igreja'],[tem('tesoureiro'),'Liberar o tesoureiro'],[tem('fiscal'),'Cadastrar o Conselho Fiscal (confere o mês)'],[tem('lider'),'Cadastrar os líderes de departamento'],
    ...(S.demo?[]:[[!S.lanc.some(l=>l.demo)&&!S.pedidos.some(p=>p.demo),'Apagar os dados de exemplo']]),[!!ultimoBackup(),'Fazer a primeira cópia de segurança']];
  const f=it.filter(x=>x[0]).length;if(f===it.length)return '';
  return `<section class="card"><div class="card-head"><h2>Para começar de verdade</h2><small>${f} de ${it.length} prontos</small></div><div>${it.map(([ok,t])=>`<div class="check"><i class="${ok?'ok':'no'}">${ok?'✓':'!'}</i><span>${t}</span></div>`).join('')}</div><button class="btn" data-act="ir:ajustes">Abrir Ajustes</button></section>`;
}

/* ---------- instalar no celular ---------- */
let instEv=null;const ehPrevia=()=>!!window.PREVIA;
const instalado=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}};
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEv=e;if(S.ready)renderSeguro()});
addEventListener('appinstalled',()=>{instEv=null;if(S.ready)renderSeguro()});
function comoInstalar(){
  const u=navigator.userAgent;
  if(/WhatsApp|Instagram|FBAN|FBAV|; wv\)/i.test(u))return 'Toque nos 3 pontinhos e em <b>Abrir no Chrome</b>. Depois volte a este cartão.';
  if(/iPhone|iPad/i.test(u))return 'No Safari, toque em <b>Compartilhar</b> e em <b>Adicionar à Tela de Início</b>.';
  return 'No Chrome, toque nos 3 pontinhos e em <b>Instalar app</b>.';
}
function cardInstalar(){
  if(instalado()||(S.demo&&!ehPrevia()))return '';
  return `<section class="card inst"><div><h2>Instale o app</h2><p>${ehPrevia()?'Na versão publicada, este cartão instala o app na tela do celular. Aqui é só a prévia.':instEv?'Abre em tela cheia, com ícone próprio, e mostra os dados mesmo sem internet.':comoInstalar()}</p></div>
    ${instEv?'<button class="btn gold" data-act="instalar">Instalar</button>':''}${ehPrevia()?'':'<button class="lnk" data-act="diag">Não aparece a opção? Ver diagnóstico</button>'}</section>`;
}
async function instalar(){if(!instEv){abrirDiag();return}const e=instEv;instEv=null;e.prompt();try{await e.userChoice}catch(x){}render()}
async function abrirDiag(){
  let man=false,ic=false,sw=null;
  try{const m=await (await fetch('manifest.json')).json();man=!!m.start_url;ic=(m.icons||[]).some(i=>/512/.test(i.sizes))}catch(e){}
  try{sw=await navigator.serviceWorker.getRegistration()}catch(e){}
  const u=navigator.userAgent;const L=[[location.protocol==='https:','Endereço seguro (https)'],[!/WhatsApp|Instagram|FBAN|FBAV|; wv\)/i.test(u),'Aberto no navegador, não dentro do WhatsApp'],[/Chrome|CriOS/.test(u),'Navegador Chrome'],[man,'Manifesto encontrado'],[ic,'Ícone 512'],[!!sw,'Serviço de instalação registrado'],[!!(sw&&sw.active),'Serviço de instalação ativo'],[!!instEv,'Chrome liberou a instalação']];
  abrirFolha(`<div class="sheet-h"><h2>Diagnóstico da instalação</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div><div>${L.map(([ok,t])=>`<div class="check"><i class="${ok?'ok':'no'}">${ok?'✓':'✕'}</i><span>${t}</span></div>`).join('')}</div><p class="hint">Se tudo estiver certo menos o último, use a página por um minuto e volte aqui. O Chrome às vezes demora a liberar.</p>`);
}

