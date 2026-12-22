"use strict";
/* ---------- relatórios: download ---------- */
async function baixar(nome,data){
  if(!S.downloads){toast('Download indisponível aqui. Abra o app pelo link do Claude.',true);return}
  try{await S.downloads.save({filename:nome,data});toast('Arquivo pronto.')}
  catch(e){if(e&&e.code==='declined')return;toast('Não foi possível baixar o arquivo agora.',true)}
}
function csv(rows){return '﻿'+rows.map(r=>r.map(c=>{const s=String(c??'');return /[;"\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}).join(';')).join('\r\n')}
function csvLanc(filtro,nome){
  const list=minhaLista().filter(filtro).sort((a,b)=>a.data.localeCompare(b.data));
  const rows=[['Data','Tipo','Situação','Categoria','Departamento','Forma','Descrição','Valor (R$)','Comprovante']];
  list.forEach(l=>rows.push([dataBR(l.data),l.tipo==='entrada'?'Entrada':'Saída',l.tipo==='entrada'?'Recebido':(l.situacao==='a_pagar'?'A pagar':'Pago'),l.categoria,l.departamento,l.forma,l.descricao,(l.tipo==='entrada'?'':'-')+fmtN(l.valor),l.comprovanteUrl?'Sim':'Não']));
  baixar(nome,csv(rows));
}
function pdfBase(titulo,sub){
  const {jsPDF}=window.jspdf;const doc=new jsPDF({unit:'pt',format:'a4'});
  const W=doc.internal.pageSize.getWidth();
  doc.setFillColor(18,58,49);doc.rect(0,0,W,78,'F');
  doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(17);doc.text(S.cfg.nome||'Igreja',40,36);
  doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(200,222,214);doc.text((S.cfg.cidade?S.cfg.cidade+' · ':'')+'Tesouraria',40,54);
  doc.setTextColor(15,35,30);doc.setFont('helvetica','bold');doc.setFontSize(15);doc.text(titulo,40,112);
  doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(88,105,100);doc.text(sub,40,128);
  return doc;
}
function pdfRodape(doc){
  const n=doc.getNumberOfPages();const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight();
  for(let i=1;i<=n;i++){doc.setPage(i);doc.setFontSize(8);doc.setTextColor(120,130,126);doc.text(`Gerado em ${new Date().toLocaleString('pt-BR')} · Página ${i} de ${n}`,40,H-24);doc.text('Tesouraria '+(S.cfg.nome||''),W-40,H-24,{align:'right'})}
}
function pdfAssinaturas(doc,y,rotulos){
  const W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight();
  if(y>H-120){doc.addPage();y=80}
  y+=50;const w=(W-80-40)/3;
  (rotulos||['Tesoureiro(a)','Conselho Fiscal','Pastor(a) presidente']).forEach((t,i)=>{const x=40+i*(w+20);doc.setDrawColor(15,35,30);doc.line(x,y,x+w,y);doc.setFontSize(9);doc.setTextColor(15,35,30);doc.text(t,x+w/2,y+14,{align:'center'})});
}
const tabEstilo={theme:'grid',styles:{font:'helvetica',fontSize:9.5,cellPadding:5,textColor:[15,35,30],lineColor:[211,220,216]},headStyles:{fillColor:[237,241,239],textColor:[15,35,30],fontStyle:'bold'},margin:{left:40,right:40}};
function pdfMes(k){
  const list=minhaLista();const st=statsMes(k,list);const ant=saldoAte(addMes(k,-1),list),fim=saldoAte(k,list);
  const m=S.meses[k]||{};
  let sub='Situação do mês: '+STATUS_TXT[statusMes(k)];
  if(m.fechadoEm)sub+=' em '+new Date(m.fechadoEm).toLocaleDateString('pt-BR');
  if(m.conferidoEm)sub+=' · conferido em '+new Date(m.conferidoEm).toLocaleDateString('pt-BR');
  const doc=pdfBase('Balancete mensal - '+nomeMesCap(k),sub);
  doc.autoTable({...tabEstilo,startY:144,head:[['Resumo','Valor (R$)']],columnStyles:{1:{halign:'right'}},body:[
    ['Saldo anterior',fmtN(ant)],['(+) Entradas',fmtN(st.ent)],['(-) Saídas pagas',fmtN(st.sai)],['Resultado do mês',fmtN(st.res)],
    [{content:'(=) Saldo final',styles:{fontStyle:'bold'}},{content:fmtN(fim),styles:{fontStyle:'bold'}}],...(st.apagar?[['Contas a pagar em aberto',fmtN(st.apagar)]]:[])]});
  const cat=(o)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([c,v])=>[c,fmtN(v)]);
  doc.autoTable({...tabEstilo,startY:doc.lastAutoTable.finalY+16,head:[['Entradas por categoria','Valor (R$)']],columnStyles:{1:{halign:'right'}},body:cat(st.catE).length?cat(st.catE):[['Sem lançamentos','']],foot:[['Total',fmtN(st.ent)]],footStyles:{fillColor:[227,242,234],textColor:[15,35,30],fontStyle:'bold',halign:'right'}});
  doc.autoTable({...tabEstilo,startY:doc.lastAutoTable.finalY+16,head:[['Saídas por categoria','Valor (R$)']],columnStyles:{1:{halign:'right'}},body:cat(st.catS).length?cat(st.catS):[['Sem lançamentos','']],foot:[['Total',fmtN(st.sai)]],footStyles:{fillColor:[248,230,228],textColor:[15,35,30],fontStyle:'bold',halign:'right'}});
  const ls=list.filter(l=>l.mes===k).sort((a,b)=>a.data.localeCompare(b.data));
  doc.autoTable({...tabEstilo,startY:doc.lastAutoTable.finalY+16,head:[['Data','Tipo','Categoria','Depto.','Descrição','Valor (R$)']],styles:{...tabEstilo.styles,fontSize:8.5},columnStyles:{5:{halign:'right'},0:{cellWidth:54}},
    body:ls.map(l=>[dataBR(l.data),l.tipo==='entrada'?'Entrada':(l.situacao==='a_pagar'?'A pagar':'Saída'),l.categoria,l.departamento||'',l.descricao||'',(l.tipo==='entrada'?'':'-')+fmtN(l.valor)])});
  pdfAssinaturas(doc,doc.lastAutoTable.finalY);pdfRodape(doc);
  return doc.output('blob');
}
function pdfAno(ano){
  const list=minhaLista();
  const doc=pdfBase('Resumo financeiro anual - '+ano,'Valores em reais. Saídas consideram apenas contas pagas.');
  const rows=[];let tE=0,tS=0;
  for(let m=1;m<=12;m++){const k=mk(ano,m);const s=statsMes(k,list);tE+=s.ent;tS+=s.sai;rows.push([nomeMesCap(k).split(' ')[0],fmtN(s.ent),fmtN(s.sai),fmtN(s.res),k>mesAtual()?'-':fmtN(saldoAte(k,list)),STATUS_TXT[statusMes(k)]])}
  doc.autoTable({...tabEstilo,startY:144,head:[['Mês','Entradas','Saídas','Resultado','Saldo','Situação']],columnStyles:{1:{halign:'right'},2:{halign:'right'},3:{halign:'right'},4:{halign:'right'}},body:rows,foot:[['Total',fmtN(tE),fmtN(tS),fmtN(tE-tS),'','']],footStyles:{fillColor:[237,241,239],textColor:[15,35,30],fontStyle:'bold'}});
  const catS={},catE={};list.filter(l=>l.mes.startsWith(ano)).forEach(l=>{if(l.tipo==='entrada')catE[l.categoria]=(catE[l.categoria]||0)+l.valor;else if(l.situacao!=='a_pagar')catS[l.categoria]=(catS[l.categoria]||0)+l.valor});
  const c=(o)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,v])=>[k,fmtN(v)]);
  doc.autoTable({...tabEstilo,startY:doc.lastAutoTable.finalY+16,head:[['Entradas do ano por categoria','Valor (R$)']],columnStyles:{1:{halign:'right'}},body:c(catE).length?c(catE):[['Sem lançamentos','']]});
  doc.autoTable({...tabEstilo,startY:doc.lastAutoTable.finalY+16,head:[['Saídas do ano por categoria','Valor (R$)']],columnStyles:{1:{halign:'right'}},body:c(catS).length?c(catS):[['Sem lançamentos','']]});
  pdfAssinaturas(doc,doc.lastAutoTable.finalY);pdfRodape(doc);
  return doc.output('blob');
}

/* ---------- fechamento ---------- */
function vMes(){
  const k=S.mes;const st=statsMes(k,S.lanc);const s=statusMes(k);const m=S.meses[k]||{};
  const pend=S.lanc.filter(l=>l.mes===k&&l.situacao==='a_pagar').length;
  const ant=addMes(k,-1);const antAberto=S.lanc.some(l=>l.mes===ant)&&statusMes(ant)==='aberto';
  const itens=[
    [st.n>0,st.n>0?`${st.n} lançamento(s) registrados no mês`:'Nenhum lançamento no mês'],
    [pend===0,pend===0?'Nenhuma conta a pagar pendente':`${pend} conta(s) ainda marcadas como "a pagar"`],
    [st.semComp===0,st.semComp===0?'Todas as saídas pagas têm comprovante':`${st.semComp} saída(s) sem comprovante anexado`],
    [!antAberto,!antAberto?'Mês anterior em ordem':`${nomeMesCap(ant)} ainda não foi fechado`]
  ];
  const hist=S.audit.filter(a=>a.mes===k).slice(0,30);
  let acoes='';
  if(s==='aberto'&&pode('fechar'))acoes+=`<button class="btn primary" data-act="fechar-mes">${IC.mes}Fechar ${esc(nomeMes(k))}</button>`;
  if(s==='fechado'&&pode('conferir'))acoes+=`<button class="btn gold" data-act="conferir-mes">Marcar como conferido</button>`;
  if(s!=='aberto'&&pode('reabrir'))acoes+=`<button class="btn danger" data-act="reabrir-mes">Reabrir mês</button>`;
  return `<section class="card" style="align-items:flex-start"><div style="display:flex;justify-content:space-between;width:100%;align-items:center;gap:12px;flex-wrap:wrap"><h2>Fechamento de ${esc(nomeMes(k))}</h2><span class="stamp lg ${s}">${STATUS_TXT[s]}</span></div>
    <p style="margin:0;color:var(--muted);font-size:14px">${s==='aberto'?'Com o mês aberto, o tesoureiro pode lançar e corrigir. Ao fechar, ninguém altera mais nada sem reabrir, e a reabertura fica registrada com o motivo.':s==='fechado'?`Fechado por ${esc(nomeDe(m.fechadoPor))} em ${quandoBR(m.fechadoEm)}. Aguardando conferência do Conselho Fiscal.`:`Fechado por ${esc(nomeDe(m.fechadoPor))} em ${quandoBR(m.fechadoEm)} e conferido por ${esc(nomeDe(m.conferidoPor))} em ${quandoBR(m.conferidoEm)}.`}</p>
    ${m.obs?`<p class="hint">Observação do conselho: ${esc(m.obs)}</p>`:''}
    ${acoes?`<div class="actions">${acoes}</div>`:''}
  </section>
  <section class="card"><h2>Checklist antes de fechar</h2><div>${itens.map(([ok,t])=>`<div class="check"><i class="${ok?'ok':'no'}">${ok?'✓':'!'}</i><span>${esc(t)}</span></div>`).join('')}</div></section>
  <section class="card"><div class="card-head"><h2>Histórico do mês</h2>${['admin','fiscal'].includes(S.role)?'<button class="btn sm" data-act="trilha">Ver antes e depois</button>':'<small>Quem fez o quê</small>'}</div>${hist.length?hist.map(a=>`<div class="log"><b>${esc(nomeDe(a.por))}</b> ${esc(a.acao.toLowerCase())}${a.detalhe?': '+esc(a.detalhe):''}<small>${quandoBR(a.em)}</small></div>`).join(''):'<p class="empty">Nada registrado ainda neste mês.</p>'}</section>`;
}

/* ---------- ajustes ---------- */
function vAjustes(){
  const meu=`<section class="card"><h2>Meu acesso</h2>
    <p style="margin:0">${S.me&&S.me.name?esc(S.me.name)+' · ':''}<b>${esc(PAPEIS[S.role].nome)}</b>${S.role==='lider'?' · '+esc(meuDep()||''):''}</p>
    <p class="hint">${esc(PAPEIS[S.role].desc)}</p>
    ${S.sb?`<p class="hint" style="margin:0">Entrou com ${esc(S.me&&S.me.email||'')}</p><div class="actions"><button class="btn" data-act="nova-senha">Trocar senha</button><button class="btn danger" data-act="sair">Sair</button></div>`:(S.uid?`<div><p class="hint" style="margin-bottom:6px">Seu código de acesso:</p><div class="code">${esc(S.uid)}</div></div>`:'')}
  </section>`;
  if(!pode('config'))return meu;
  const c=S.cfg;
  const lista=(arr,key)=>`<div class="pill-list">${arr.map((x,i)=>`<span class="pill">${esc(x)}<button data-act="rem:${key}:${i}" aria-label="Remover ${esc(x)}">${IC.x}</button></span>`).join('')}</div>
    <div class="add-row"><label class="sr" for="add-${key}">Adicionar</label><input type="text" id="add-${key}" placeholder="Adicionar…" maxlength="40"><button class="btn sm" data-act="add:${key}">Adicionar</button></div>`;
  const pessoas=Object.entries(S.papeis);
  const temExemplos=S.lanc.some(l=>l.demo)||S.pedidos.some(p=>p.demo);
  return `<section class="card"><h2>Dados da igreja</h2>
    <label class="f" for="c-nome">Nome<input type="text" id="c-nome" value="${esc(c.nome)}" maxlength="60"></label>
    <label class="f" for="c-cidade">Cidade (aparece nos relatórios)<input type="text" id="c-cidade" value="${esc(c.cidade||'')}" maxlength="60" placeholder="Ex.: Nova Iguaçu - RJ"></label>
    <div class="frow"><label class="f" for="c-saldo">Saldo inicial (caixa + banco)<input type="text" id="c-saldo" inputmode="numeric" value="${fmtN(c.saldoInicial||0)}"></label>
    <label class="f" for="c-saldomes">Antes de qual mês?<input type="month" id="c-saldomes" value="${esc(c.saldoInicialMes||mesAtual())}"></label></div>
    <p class="hint">Informe quanto a igreja tinha antes do primeiro mês lançado no app. O saldo de cada mês parte daqui.</p>
    <button class="btn primary" data-act="cfg-salvar">Salvar dados</button></section>
  ${S.sb?cardPessoasSb():''}${S.sb?'':`<section class="card"><div class="card-head"><h2>Pessoas e níveis de acesso</h2><button class="btn sm primary" data-act="pessoa-add">Liberar acesso</button></div>
    <div><div class="person">${av(S.me&&S.me.avatarUrl)}<div class="person-main"><b>${esc((S.me&&S.me.name)||'Você')}</b><small>Pastor / Administrador · dono do app</small></div></div>
    ${pessoas.map(([id,p])=>`<div class="person">${av((S.avatars||{})[id])}<div class="person-main"><b>${esc(nomeDe(id))}</b><small>${esc(PAPEIS[p.papel]?PAPEIS[p.papel].nome:p.papel)}${p.papel==='lider'?' · '+esc(p.departamento||''):''}</small></div><button class="btn sm" data-act="pessoa-edit:${esc(id)}">Alterar</button></div>`).join('')}</div>
    <p class="hint">Quem vai lançar (tesoureiro) precisa ser convidado como <b>Editor</b> no botão Compartilhar do app. Quem só consulta pode ser <b>Leitor</b>. Depois, libere a pessoa aqui com o papel certo.</p>
  </section>`}
  <section class="card"><h2>Categorias de entrada</h2>${lista(c.catEntrada,'catEntrada')}</section>
  <section class="card"><h2>Categorias de saída</h2>${lista(c.catSaida,'catSaida')}</section>
  <section class="card"><h2>Departamentos</h2>${lista(c.departamentos,'departamentos')}</section>
  <section class="card"><h2>Formas de pagamento</h2>${lista(c.formas,'formas')}</section>
  <section class="card"><h2>Pedidos de verba</h2>
    <label class="f" for="c-ant">Antecedência mínima do pedido (dias)<input type="number" id="c-ant" min="0" max="120" inputmode="numeric" value="${Number(c.antecedencia??15)}"></label>
    <p class="hint">Líderes não conseguem enviar pedido para uma data mais próxima que isso. O pastor pode registrar um pedido urgente.</p>
    <button class="btn" data-act="cfg-ant">Salvar antecedência</button></section>
  <section class="card"><h2>Testar como outro papel</h2><p class="hint">Veja o app exatamente como o tesoureiro, o conselho ou um líder vê. Só muda a sua tela; nada é alterado no acesso das pessoas.</p>
    <div class="frow"><label class="f" for="sim-papel">Papel<select id="sim-papel">${['tesoureiro','fiscal','lider'].map(k=>`<option value="${k}">${esc(PAPEIS[k].nome)}</option>`).join('')}</select></label>
    <label class="f" for="sim-dep">Departamento (líder)<select id="sim-dep">${c.departamentos.map(d=>`<option ${d==='Jovens'?'selected':''}>${esc(d)}</option>`).join('')}</select></label></div>
    <button class="btn" data-act="sim-entrar">Ver o app como esse papel</button></section>
  ${cardBackup()}
  <section class="card"><h2>Dados de exemplo</h2><p class="hint">Use para treinar a equipe: 4 meses de cultos, contas e pedidos de verba fictícios. Os exemplos ficam marcados e podem ser apagados de uma vez, sem mexer nos dados reais.</p>
    <div class="actions"><button class="btn" data-act="exemplos-gerar">Gerar 4 meses de exemplo</button>${temExemplos?'<button class="btn danger" data-act="exemplos-remover">Apagar exemplos</button>':''}</div></section>
  ${meu}`;
}
function abrirPessoa(id){
  const atual=id?S.papeis[id]:null;let escolhido=id||null;
  let papel=atual?atual.papel:'tesoureiro';
  abrirFolha(`<div class="sheet-h"><h2>${id?'Alterar acesso':'Liberar acesso'}</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    ${id?`<p style="margin:0"><b>${esc(nomeDe(id))}</b></p>`:`
    <label class="f" for="p-busca">Buscar pessoa pelo nome<input type="search" id="p-busca" placeholder="Digite o nome" autocomplete="off"></label>
    <div id="p-res"></div>
    <label class="f" for="p-codigo">Ou cole o código de acesso da pessoa<input type="text" id="p-codigo" placeholder="A pessoa vê o código ao abrir o app" autocomplete="off"></label>`}
    <div class="f" style="gap:8px"><span>Papel</span>${Object.entries(PAPEIS).map(([k,v])=>`<label style="display:flex;gap:10px;align-items:flex-start;padding:10px;border:1px solid var(--line);border-radius:10px;color:var(--ink);font-weight:500"><input type="radio" name="p-papel" value="${k}" ${papel===k?'checked':''} style="margin-top:3px"><span><b style="font-weight:700">${esc(v.nome)}</b><br><small>${esc(v.desc)}</small></span></label>`).join('')}</div>
    <label class="f" for="p-dep" id="p-depw">Departamento do líder<select id="p-dep">${S.cfg.departamentos.map(d=>`<option ${atual&&atual.departamento===d?'selected':''}>${esc(d)}</option>`).join('')}</select></label>
    <div class="sheet-actions">${id?'<button class="btn danger" id="p-rem">Remover acesso</button>':''}<button class="btn primary" id="p-ok">Salvar</button></div>`,
  sh=>{
    const depw=sh.querySelector('#p-depw');
    const upd=()=>{papel=sh.querySelector('input[name=p-papel]:checked').value;depw.hidden=papel!=='lider'};
    sh.querySelectorAll('input[name=p-papel]').forEach(r=>r.onchange=upd);upd();
    const busca=sh.querySelector('#p-busca'),res=sh.querySelector('#p-res');
    if(busca){
      const pintar=(hits)=>{res.innerHTML='';hits.filter(h=>!h.isMe).forEach(h=>{const b=document.createElement('button');b.type='button';b.className='row';b.style.marginBottom='6px';const sp=document.createElement('span');sp.className='row-main';const nb=document.createElement('b');nb.textContent=h.name;sp.appendChild(nb);if(h.guest){const sm=document.createElement('small');sm.textContent='Convidado de fora';sp.appendChild(sm)}b.appendChild(sp);b.onclick=()=>{escolhido=h.id;S.names[h.id]=h.name;busca.value=h.name;res.innerHTML='';sh.querySelector('#p-codigo').value=''};res.appendChild(b)});
        if(!hits.filter(h=>!h.isMe).length&&busca.value.trim())res.innerHTML='<p class="hint">Ninguém encontrado. Peça para a pessoa abrir o app e te mandar o código de acesso que aparece na tela.</p>'};
      const go=async()=>{escolhido=null;if(!S.user||!S.user.search){return}const h=await S.user.search(busca.value.trim());pintar(h||[])};
      busca.addEventListener('input',go);busca.addEventListener('focus',go);
    }
    sh.querySelector('#p-ok').onclick=async()=>{
      const cod=sh.querySelector('#p-codigo');const alvo=id||(cod&&cod.value.trim())||escolhido;
      if(!alvo){toast('Escolha a pessoa ou cole o código de acesso dela.',true);return}
      if(alvo===S.uid){toast('Você já é o administrador do app.',true);return}
      const novo={...S.papeis,[alvo]:{papel,departamento:papel==='lider'?sh.querySelector('#p-dep').value:'',em:new Date().toISOString()}};
      if(await guard(()=>salvarPapeis(novo))){registrar('Liberou acesso',`${nomeDe(alvo)} como ${PAPEIS[papel].nome}`,'');fecharFolha();toast('Acesso salvo.');if(S.demo)render()}
    };
    const rem=sh.querySelector('#p-rem');if(rem)rem.onclick=async()=>{
      const novo={...S.papeis};delete novo[id];
      if(await guard(()=>salvarPapeis(novo))){registrar('Removeu acesso',nomeDe(id),'');fecharFolha();toast('Acesso removido.');if(S.demo)render()}
    };
  });
}

/* ---------- tela de acesso pendente ---------- */
function telaPendente(){
  if(S.sb)return `<div class="center"><div class="card"><div class="brand"><div class="brand-mark">${IC.mark}</div><div><div class="brand-name" style="color:var(--ink)">${esc(S.cfg.nome||'Tesouraria')}</div><div class="hint">Tesouraria</div></div></div>
    <h2>Olá${S.me&&S.me.name?', '+esc(S.me.name.split(' ')[0]):''}! Seu acesso ainda não foi liberado</h2>
    <p style="margin:0">Sua conta (<b>${esc(S.me&&S.me.email||'')}</b>) foi criada. Avise o pastor: ele abre <b>Ajustes › Pessoas</b>, toca em <b>Liberar</b> e escolhe o seu papel.</p>
    <p class="hint">Assim que o acesso for liberado, esta tela muda sozinha.</p><button class="btn" data-act="sair">Sair</button></div></div>`;
  return `<div class="center"><div class="card"><div class="brand"><div class="brand-mark">${IC.mark}</div><div><div class="brand-name" style="color:var(--ink)">${esc(S.cfg.nome||'Tesouraria')}</div><div class="hint">Tesouraria</div></div></div>
    <h2>Seu acesso ainda não foi liberado</h2>
    <p style="margin:0">Envie o código abaixo para o pastor ou administrador. Ele cola o código em <b>Ajustes › Liberar acesso</b> e escolhe o seu papel.</p>
    ${S.uid?`<div class="code">${esc(S.uid)}</div><button class="btn primary" data-act="copiar-codigo">${IC.copy}Copiar meu código</button>`:'<p class="hint">Entre na sua conta do Claude para ver seu código de acesso.</p>'}
    <p class="hint">Assim que o acesso for liberado, esta tela muda sozinha.</p></div></div>`;
}

/* ============ pedidos de verba ============ */
const TIPOS_PED={evento:'Evento',aquisicao:'Compra de produto',servico:'Serviço / manutenção',outro:'Outros'};
const TIPO_CURTO={evento:'Evento',aquisicao:'Compra',servico:'Serviço',outro:'Outros'};
const CAT_PED={evento:'Eventos',aquisicao:'Outras saídas',servico:'Manutenção e reformas',outro:'Outras saídas'};
const PH_PED={evento:'Ex.: Passeio dos jovens',aquisicao:'Ex.: Microfone sem fio para o louvor',servico:'Ex.: Conserto do portão',outro:'Ex.: Ajuda de custo para missionário'};
const ST_PED={
  enviado:{t:'Aguardando análise',c:'warn'},analise:{t:'Em análise',c:'info'},
  aprovado:{t:'Aprovado',c:'in'},parcial:{t:'Aprovado em parte',c:'in'},negado:{t:'Negado',c:'out'},
  liberado:{t:'Verba liberada',c:'gold'},concluido:{t:'Concluído',c:'muted'},cancelado:{t:'Cancelado',c:'muted'}
};
const GRUPOS_PED=[
  ['novos','Novos',['enviado']],['analise','Em análise',['analise']],['aliberar','A liberar',['aprovado','parcial']],
  ['liberados','Prestar contas',['liberado']],['encerrados','Encerrados',['concluido','negado','cancelado']]
];
const ABERTOS=['enviado','analise'];
const numPed=p=>String(p.numero||0).padStart(3,'0');
const fmtP=c=>'R$ '+fmtN(c);
const porNome=o=>o?(o.porNome||nomeDe(o.por)):'';
const solicitante=p=>p.solicitanteNome||nomeDe(p.criadoPor);
const antecedencia=()=>Math.max(0,Number(S.cfg.antecedencia??15)||0);

function meusPedidos(){
  const l=S.role==='lider'?S.pedidos.filter(p=>p.departamento===meuDep()):S.pedidos;
  return [...l].sort((a,b)=>(b.criadoEm||'').localeCompare(a.criadoEm||''));
}
const ehDoMeuDep=p=>S.role==='lider'&&p.departamento===meuDep();
const ehAutor=p=>!!p.criadoPor&&p.criadoPor===S.uid&&!S.sim;
const podeEditarPed=p=>p.status==='enviado'&&pode('pedir')&&(ehAutor(p)||ehDoMeuDep(p)||S.role==='admin');
const podeCancelarPed=p=>ABERTOS.includes(p.status)&&pode('pedir')&&(ehAutor(p)||ehDoMeuDep(p)||S.role==='admin');
const podeParecer=p=>ABERTOS.includes(p.status)&&pode('parecer');
const podeDecidir=p=>ABERTOS.includes(p.status)&&pode('decidir');
const podeLiberar=p=>['aprovado','parcial'].includes(p.status)&&pode('liberar');
const sobraDe=p=>p.status==='concluido'&&p.prestacao&&p.liberacao&&!p.prestacao.devolucao?Math.max(0,p.liberacao.valor-p.prestacao.gasto):0;
const podeReceberSobra=p=>sobraDe(p)>0&&pode('liberar');
const podePrestar=p=>p.status==='liberado'&&S.canWrite&&(ehAutor(p)||ehDoMeuDep(p)||pode('liberar'));

function badgePedidos(){
  const L=meusPedidos();
  if(S.role==='admin')return L.filter(p=>ABERTOS.includes(p.status)).length;
  if(S.role==='tesoureiro')return L.filter(p=>p.status==='enviado'||['aprovado','parcial'].includes(p.status)).length;
  if(S.role==='lider')return L.filter(p=>p.status==='liberado').length;
  return 0;
}
function disponivel(){
  const caixa=saldoAte(mesAtual(),S.lanc);
  const contas=sum(contasPendentes(S.lanc).map(l=>l.valor));
  const comprometido=sum(S.pedidos.filter(p=>['aprovado','parcial'].includes(p.status)).map(p=>p.aprovado||0));
  return {caixa,contas,comprometido,livre:caixa-contas-comprometido};
}
function resultadoTxt(p){
  if(!p.decisao)return '';
  if(p.status==='negado'||p.decisao.tipo==='negado')return 'Negado';
  return `Aprovado ${p.decisao.percentual}% · ${fmt(p.aprovado)}`;
}
async function salvarPedido(id,data,ver){
  if(S.demo){const i=S.pedidos.findIndex(x=>x.id===id);const row={...data,id};trilhaDemo('pedidos',id,i>=0?S.pedidos[i]:null,row);if(i>=0)S.pedidos[i]=row;else S.pedidos.push(row);return}
  S.ultVer=await S.db.doc('pedidos/'+id).set(data,ver);
}
async function excluirPedido(id){
  if(S.demo){S.pedidos=S.pedidos.filter(p=>p.id!==id);return}
  await S.db.doc('pedidos/'+id).delete();
}
function novoIdPed(){if(S.demo)return rid();try{return S.db.collection('pedidos').doc().id}catch(e){return rid()}}
function proxNumero(){return Math.max(0,...S.pedidos.map(p=>p.numero||0))+1}
const semId=o=>{const {id,_v,...r}=o;return r};
const quem=()=>({por:S.uid||'demo',porNome:(S.me&&S.me.name)||(S.demo?PAPEIS[S.role].nome+' (demonstração)':''),em:new Date().toISOString()});
async function atualizarPedido(p,mud,log){
  const novo={...semId(p),...mud};
  const ok=await guard(()=>salvarPedido(p.id,novo,p._v));
  if(!ok)return null;
  if(log)registrar(log[0],`#${numPed(p)} ${p.titulo} · ${log[1]}`,mesAtual());
  const atual={...novo,id:p.id,_v:S.ultVer};
  if(!S.demo){const i=S.pedidos.findIndex(x=>x.id===p.id);if(i>=0)S.pedidos[i]=atual}
  return atual;
}
function maskMoney(inp,cb){inp.addEventListener('input',()=>{const dg=inp.value.replace(/\D/g,'').slice(0,11);const c=parseInt(dg||'0',10);inp.value=c?fmtN(c):'';cb(c)})}
async function enviarArquivo(fi){
  if(!fi||!fi.files||!fi.files[0])return {ok:true,arq:null};
  const file=fi.files[0];
  if(file.size>15*1024*1024){toast('O arquivo passa de 15 MB. Envie uma foto menor.',true);return {ok:false}}
  toast('Enviando arquivo…');
  try{const r=await S.assets.upload(file);return {ok:true,arq:{id:r.id,url:r.url||('/_blob/'+r.id),tipo:r.contentType||file.type}}}
  catch(e){toast('Não consegui enviar o arquivo. Nada foi salvo; tente de novo.',true);return {ok:false}}
}
function linkArquivo(a,rot){if(!a||!a.url)return '';return a.tipo==='application/pdf'?`<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(rot)} (PDF)</a>`:`<a href="${esc(a.url)}" target="_blank" rel="noopener"><img class="thumb" src="${esc(a.url)}" alt="${esc(rot)}"></a>`}

/* ---------- lista / quadro ---------- */
function linhaPed(p){
  const st=ST_PED[p.status]||ST_PED.enviado;
  const val=p.decisao&&p.status!=='negado'&&p.status!=='cancelado'?p.aprovado:p.solicitado;
  return `<button class="row" data-act="ped-abrir:${esc(p.id)}"><span class="row-bar ${st.c}"></span><span class="row-main"><b>#${numPed(p)} · ${esc(p.titulo)}${p.urgente?'<span class="tag">Urgente</span>':''}</b><small>${esc(p.departamento)} · ${esc(TIPO_CURTO[p.tipo]||'')} · ${p.tipo==='evento'?'evento em':'para'} ${dataBR(p.dataNec)}</small></span><span class="row-val">${fmt(val)}<small><span class="st ${st.c}">${st.t}</span></small></span></button>`;
}
function vPedidos(){
  const L=meusPedidos();const g=S.filtroPed||'todos';
  const ant=antecedencia();const gestor=S.role!=='lider';
  let topo='';
  if(gestor){
    const d=disponivel();
    topo=`<section class="card"><div class="card-head"><h2>Verba disponível</h2><small>estimativa de hoje</small></div>
    <div class="totbar"><div class="tot"><span>Saldo em caixa</span><b>${fmt(d.caixa)}</b></div><div class="tot"><span>Contas a pagar</span><b style="color:var(--warn)">−${fmt(d.contas)}</b></div>
    <div class="tot"><span>Aprovado a liberar</span><b style="color:var(--warn)">−${fmt(d.comprometido)}</b></div><div class="tot"><span>Livre para pedidos</span><b style="color:${d.livre<0?'var(--out)':'var(--in)'}">${fmt(d.livre)}</b></div></div></section>`;
  }else{
    topo=`<section class="card"><h2>Pedidos de verba · ${esc(meuDep())}</h2><p style="margin:0">Precisa de ajuda da igreja para um evento, uma compra ou um serviço? Faça o pedido com pelo menos <b>${ant} dias</b> de antecedência. A tesouraria dá o parecer e o pastor responde aqui mesmo.</p>
    ${pode('pedir')?`<button class="btn primary" data-act="ped-novo">${IC.plus}Novo pedido</button>`:''}</section>`;
  }
  const grupos=GRUPOS_PED.map(([k,t,sts])=>[k,t,L.filter(p=>sts.includes(p.status))]);
  const chips=[['todos','Todos',L],...grupos];
  const sel=(chips.find(c=>c[0]===g)||chips[0])[2];
  const totPed=sum(sel.map(p=>p.solicitado||0)),totApr=sum(sel.filter(p=>p.decisao&&p.status!=='negado').map(p=>p.aprovado||0));
  return topo+`<section class="filters"><div class="chips" role="group" aria-label="Filtrar pedidos">${chips.map(([k,t,a])=>`<button class="chip" data-act="fped:${k}" aria-pressed="${g===k}">${t}<span class="cnt">${a.length}</span></button>`).join('')}</div></section>
  <div class="totbar"><div class="tot"><span>Pedido à igreja</span><b>${fmt(totPed)}</b></div><div class="tot"><span>Aprovado</span><b style="color:var(--in)">${fmt(totApr)}</b></div></div>
  <div>${sel.length?sel.map(linhaPed).join(''):`<div class="card"><p class="empty">${L.length?'Nenhum pedido neste filtro.':'Nenhum pedido de verba ainda.'}</p>${!L.length&&pode('pedir')?'<button class="btn primary" data-act="ped-novo">Fazer o primeiro pedido</button>':''}</div>`}</div>`;
}
function cardPedidosPainel(){
  const L=meusPedidos();
  if(S.role==='lider'){
    const ab=L.filter(p=>!['concluido','negado','cancelado'].includes(p.status)).slice(0,3);
    if(!ab.length&&!pode('pedir'))return '';
    return `<section class="card"><div class="card-head"><h2>Meus pedidos de verba</h2><button class="btn sm" data-act="ir:ped">Ver todos</button></div>
    ${ab.length?ab.map(linhaPed).join(''):'<p class="empty">Nenhum pedido em andamento.</p>'}
    ${pode('pedir')?`<button class="btn" data-act="ped-novo">${IC.plus}Novo pedido de verba</button>`:''}</section>`;
  }
  const ag=L.filter(p=>ABERTOS.includes(p.status)),al=L.filter(p=>['aprovado','parcial'].includes(p.status));
  const sb_=L.filter(podeReceberSobra);if(!ag.length&&!al.length&&!sb_.length)return '';
  return `<section class="card alert" style="border-left-color:var(--info);background:color-mix(in srgb,var(--info) 8%,var(--surface))"><div class="card-head"><h2>Pedidos de verba</h2><button class="btn sm" data-act="ir:ped">Abrir</button></div><div>
    ${sb_.map(p=>`<div class="bill"><div class="bill-info"><b>Sobra de ${fmt(sobraDe(p))} a receber</b><small>#${numPed(p)} · ${esc(p.titulo)}</small></div><button class="btn sm" data-act="ped-abrir:${esc(p.id)}">Ver</button></div>`).join('')}
    ${ag.length?`<div class="bill"><div class="bill-info"><b>${ag.length} aguardando resposta</b><small>Total pedido: ${fmt(sum(ag.map(p=>p.solicitado)))}</small></div><button class="btn sm" data-act="fped-ir:novos">Ver</button></div>`:''}
    ${al.length?`<div class="bill"><div class="bill-info"><b>${al.length} aprovado(s) a liberar</b><small>${fmt(sum(al.map(p=>p.aprovado||0)))}</small></div><button class="btn sm" data-act="fped-ir:aliberar">Ver</button></div>`:''}
  </div></section>`;
}

/* ---------- detalhe ---------- */
function abrirPedido(p){
  const st=ST_PED[p.status]||ST_PED.enviado;
  const itens=(p.itens||[]).map(i=>`<div class="ln"><span>${esc(i.d)}</span><span>${fmt(i.v)}</span></div>`).join('');
  const tl=[];
  tl.push(`<div class="tl-i ok"><b>Pedido enviado</b><small>${esc(solicitante(p))} · ${quandoBR(p.criadoEm)}</small></div>`);
  if(p.cancelamento)tl.push(`<div class="tl-i no"><b>Pedido cancelado</b><p>${esc(p.cancelamento.motivo)}</p><small>${esc(porNome(p.cancelamento))} · ${quandoBR(p.cancelamento.em)}</small></div>`);
  if(p.parecer)tl.push(`<div class="tl-i ok"><b>Parecer da tesouraria</b><p>${esc(p.parecer.texto)}</p><small>${esc(porNome(p.parecer))} · ${quandoBR(p.parecer.em)}${typeof p.parecer.livre==='number'?' · verba livre na data: '+fmt(p.parecer.livre):''}</small></div>`);
  else if(ABERTOS.includes(p.status))tl.push(`<div class="tl-i wait"><b>Parecer da tesouraria</b><small>Aguardando</small></div>`);
  if(p.decisao)tl.push(`<div class="tl-i ${p.status==='negado'?'no':'ok'}"><b>Resposta: ${esc(resultadoTxt(p))}</b>${p.decisao.motivo?`<p>${esc(p.decisao.motivo)}</p>`:''}<small>${esc(porNome(p.decisao))} · ${quandoBR(p.decisao.em)}</small></div>`);
  else if(ABERTOS.includes(p.status))tl.push(`<div class="tl-i wait"><b>Resposta do pastor</b><small>Aguardando</small></div>`);
  if(p.liberacao)tl.push(`<div class="tl-i ok"><b>Verba liberada: ${fmt(p.liberacao.valor)}</b><small>${dataBR(p.liberacao.data)} · ${esc(p.liberacao.forma)} · ${esc(porNome(p.liberacao))}. Lançada como saída em ${esc(p.liberacao.categoria||'')}.</small></div>`);
  else if(['aprovado','parcial'].includes(p.status))tl.push(`<div class="tl-i wait"><b>Liberação da verba</b><small>Aguardando a tesouraria</small></div>`);
  if(p.prestacao){const dif=p.liberacao?p.liberacao.valor-p.prestacao.gasto:0;
    tl.push(`<div class="tl-i ok"><b>Prestação de contas: gasto ${fmt(p.prestacao.gasto)}</b>${dif>0?(p.prestacao.devolucao?`<p>Sobra de ${fmt(dif)} devolvida em ${dataBR(p.prestacao.devolucao.data)} e lançada como entrada.</p>`:`<p style="color:var(--warn);font-weight:700">Sobra de ${fmt(dif)} ainda não devolvida ao caixa.</p>`):dif<0?`<p>Gasto ${fmt(-dif)} acima do liberado, coberto pelo departamento.</p>`:''}${p.prestacao.obs?`<p>${esc(p.prestacao.obs)}</p>`:''}${p.prestacao.arq?`<div style="margin-top:6px">${linkArquivo(p.prestacao.arq,'Comprovante')}</div>`:''}<small>${esc(porNome(p.prestacao))} · ${quandoBR(p.prestacao.em)}</small></div>`)}
  else if(p.status==='liberado')tl.push(`<div class="tl-i wait"><b>Prestação de contas</b><small>Aguardando o líder enviar os comprovantes</small></div>`);
  const ac=[];
  if(podeDecidir(p))ac.push(`<button class="btn primary" id="pd-decidir">Responder pedido</button>`);
  if(podeParecer(p))ac.push(`<button class="btn ${podeDecidir(p)?'':'primary'}" id="pd-parecer">${p.parecer?'Alterar parecer':'Dar parecer'}</button>`);
  if(podeLiberar(p))ac.push(`<button class="btn gold" id="pd-liberar">Liberar ${fmt(p.aprovado)}</button>`);
  if(podePrestar(p))ac.push(`<button class="btn primary" id="pd-prestar">Prestar contas</button>`);
  if(podeReceberSobra(p))ac.push(`<button class="btn gold" id="pd-sobra">Recebi a sobra de ${fmt(sobraDe(p))}</button>`);
  if(podeEditarPed(p))ac.push(`<button class="btn" id="pd-editar">Editar</button>`);
  if(podeCancelarPed(p))ac.push(`<button class="btn danger" id="pd-cancelar">Cancelar pedido</button>`);
  const comp=[];
  if(p.decisao){comp.push(`<button class="btn sm" id="pd-wa">${IC.wa}Copiar resposta</button>`)}
  comp.push(`<button class="btn sm" id="pd-pdf" ${window.jspdf&&S.downloads?'':'disabled'}>${IC.pdf}PDF do pedido</button>`);
  abrirFolha(`<div class="sheet-h"><div style="min-width:0"><small class="mono">PEDIDO #${numPed(p)}</small><h2>${esc(p.titulo)}</h2></div><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="st ${st.c}">${st.t}</span>${p.urgente?'<span class="tag" style="margin:0">Urgente</span>':''}<small>${esc(TIPOS_PED[p.tipo]||'')} · ${esc(p.departamento)} · ${p.tipo==='evento'?'evento em':'necessário até'} ${dataBR(p.dataNec)}</small></div>
    <div class="ped-box">${itens}<div class="ln big"><span>Custo total</span><span>${fmt(p.total)}</span></div>
      ${p.contrapartida?`<div class="ln"><span>Recurso do departamento</span><span>−${fmt(p.contrapartida)}</span></div>`:''}
      <div class="ln big"><span>Pedido à igreja</span><span style="color:var(--gold)">${fmt(p.solicitado)}</span></div>
      ${p.decisao&&p.status!=='negado'?`<div class="ln big"><span>Aprovado</span><span style="color:var(--in)">${fmt(p.aprovado)}</span></div>`:''}</div>
    <div><h3>Justificativa</h3><p style="margin:4px 0 0;white-space:pre-wrap">${esc(p.justificativa)}</p></div>
    ${p.anexo?`<div>${linkArquivo(p.anexo,'Orçamento anexado')}</div>`:''}
    <div><h3 style="margin-bottom:10px">Andamento</h3><div class="tl">${tl.join('')}</div></div>
    ${ac.length?`<div class="sheet-actions">${ac.join('')}</div>`:''}
    <div class="actions">${comp.join('')}</div>`,
  sh=>{
    const on=(id,fn)=>{const b=sh.querySelector('#'+id);if(b)b.onclick=fn};
    on('pd-decidir',()=>abrirDecisao(p));
    on('pd-parecer',()=>abrirParecer(p));
    on('pd-liberar',()=>abrirLiberacao(p));
    on('pd-prestar',()=>abrirPrestacao(p));
    on('pd-editar',()=>abrirFormPedido(p));
    on('pd-sobra',()=>abrirSobra(p));
    on('pd-cancelar',async()=>{
      const r=await confirmar({titulo:`Cancelar o pedido #${numPed(p)}?`,texto:'O pedido sai da fila de análise. O histórico fica guardado.',botao:'Cancelar pedido',perigo:true,campo:'Motivo do cancelamento'});
      if(!r.ok){abrirPedido(p);return}
      const n=await atualizarPedido(p,{status:'cancelado',cancelamento:{...quem(),motivo:r.valor}},['Cancelou pedido',r.valor]);
      if(n){toast('Pedido cancelado.');abrirPedido(n)}
    });
    on('pd-wa',async()=>{const t=textoPedido(p);try{await navigator.clipboard.writeText(t);toast('Resposta copiada. É só colar no WhatsApp.')}catch(e){abrirFolha(`<div class="sheet-h"><h2>Resposta para WhatsApp</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div><label class="sr" for="rs">Texto</label><textarea id="rs" style="min-height:260px">${esc(t)}</textarea>`,s2=>s2.querySelector('textarea').select())}});
    on('pd-pdf',async()=>{try{await baixar(`Pedido de verba ${numPed(p)} - ${p.departamento}.pdf`,pdfPedido(p))}catch(e){console.warn(e);toast('Não consegui gerar o PDF.',true)}});
  });
}

/* ---------- formulário do pedido ---------- */
function abrirFormPedido(p){
  const edit=!!p;
  let tipo=p?p.tipo:'evento';
  let itens=p?(p.itens||[]).map(i=>({...i})):[{d:'',v:0}];
  let contra=p?p.contrapartida||0:0;
  const ant=antecedencia();const minData=addDias(hojeISO(),ant);
  const lider=S.role==='lider';const podeUrg=S.role==='admin';
  const deps=lider?[meuDep()]:S.cfg.departamentos;
  abrirFolha(`<div class="sheet-h"><h2>${edit?'Editar pedido #'+numPed(p):'Novo pedido de verba'}</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    <div class="seg" role="group" aria-label="Tipo de pedido">${Object.keys(TIPO_CURTO).map(k=>`<button type="button" data-tp="${k}">${TIPO_CURTO[k]}</button>`).join('')}</div>
    <label class="f" for="pf-tit">O que é<input type="text" id="pf-tit" maxlength="80" value="${esc(p?p.titulo:'')}" autofocus></label>
    <div class="frow"><label class="f" for="pf-dep">Departamento<select id="pf-dep" ${lider?'disabled':''}>${deps.map(d=>`<option ${p&&p.departamento===d?'selected':''}>${esc(d)}</option>`).join('')}</select></label>
    <label class="f" for="pf-data"><span id="pf-ldata">Data do evento</span><input type="date" id="pf-data" ${podeUrg?'':`min="${minData}"`} value="${p?p.dataNec:''}"></label></div>
    <p class="hint" id="pf-hdata">Pedidos precisam de ${ant} dias de antecedência: a partir de ${dataBR(minData)}.</p>
    <div class="f"><span>O que vai ser pago</span><div id="pf-itens"></div><button type="button" class="btn sm" id="pf-add" style="align-self:flex-start">${IC.plus}Adicionar item</button></div>
    <label class="f" for="pf-contra">Quanto o departamento já tem ou vai arrecadar (opcional)<input type="text" id="pf-contra" inputmode="numeric" placeholder="0,00" value="${contra?fmtN(contra):''}" style="font-family:var(--mono)"></label>
    <div class="totbar"><div class="tot"><span>Custo total</span><b id="pf-total">R$ 0,00</b></div><div class="tot"><span>Pedido à igreja</span><b id="pf-pedido" style="color:var(--gold)">R$ 0,00</b></div></div>
    <label class="f" for="pf-just">Justificativa<textarea id="pf-just" maxlength="1200" placeholder="Por que é necessário? Quem será atendido? Já tem orçamento?">${esc(p?p.justificativa:'')}</textarea></label>
    ${p&&p.anexo?`<div>${linkArquivo(p.anexo,'Orçamento anexado')}</div>`:''}
    ${S.assets?`<label class="f" for="pf-file">${p&&p.anexo?'Trocar orçamento':'Orçamento ou foto (opcional)'}<input type="file" id="pf-file" accept="image/*,application/pdf"></label>`:''}
    <div class="sheet-actions"><button class="btn" id="pf-voltar">${edit?'Voltar':'Cancelar'}</button><button class="btn primary" id="pf-ok">${edit?'Salvar alterações':'Enviar pedido'}</button></div>`,
  sh=>{
    const lista=sh.querySelector('#pf-itens');
    const totais=()=>{const t=sum(itens.map(i=>i.v||0));sh.querySelector('#pf-total').textContent=fmt(t);sh.querySelector('#pf-pedido').textContent=fmt(Math.max(0,t-contra));};
    const pintarItens=()=>{lista.innerHTML=itens.map((it,i)=>`<div class="it-row"><input type="text" data-i="${i}" data-k="d" maxlength="80" placeholder="${i===0?'Ex.: Fretamento do ônibus':'Descrição'}" value="${esc(it.d)}" aria-label="Item ${i+1}"><input type="text" class="num" inputmode="numeric" data-i="${i}" data-k="v" placeholder="0,00" value="${it.v?fmtN(it.v):''}" aria-label="Valor do item ${i+1}"><button type="button" class="x" data-rm="${i}" aria-label="Remover item ${i+1}" ${itens.length<2?'disabled':''}>${IC.x}</button></div>`).join('');totais()};
    lista.addEventListener('input',e=>{const el=e.target;const i=+el.dataset.i;if(!itens[i])return;
      if(el.dataset.k==='d')itens[i].d=el.value;
      else{const dg=el.value.replace(/\D/g,'').slice(0,11);const c=parseInt(dg||'0',10);el.value=c?fmtN(c):'';itens[i].v=c;totais()}});
    lista.addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(!b||itens.length<2)return;itens.splice(+b.dataset.rm,1);pintarItens()});
    sh.querySelector('#pf-add').onclick=()=>{itens.push({d:'',v:0});pintarItens();const ins=lista.querySelectorAll('input[data-k=d]');ins[ins.length-1].focus()};
    maskMoney(sh.querySelector('#pf-contra'),c=>{contra=c;totais()});
    const segs=sh.querySelectorAll('[data-tp]');
    const pintarTipo=()=>{segs.forEach(b=>b.setAttribute('aria-pressed',b.dataset.tp===tipo));sh.querySelector('#pf-ldata').textContent=tipo==='evento'?'Data do evento':'Precisa até';sh.querySelector('#pf-tit').placeholder=PH_PED[tipo]};
    segs.forEach(b=>b.onclick=()=>{tipo=b.dataset.tp;pintarTipo()});
    pintarTipo();pintarItens();
    if(podeUrg)sh.querySelector('#pf-hdata').textContent=`Antecedência mínima: ${ant} dias (a partir de ${dataBR(minData)}). Como pastor, você pode registrar um pedido com data mais próxima; ele fica marcado como urgente.`;
    sh.querySelector('#pf-voltar').onclick=()=>{if(edit)abrirPedido(p);else fecharFolha()};
    sh.querySelector('#pf-ok').onclick=async()=>{
      const titulo=sh.querySelector('#pf-tit').value.trim();
      const dataNec=sh.querySelector('#pf-data').value;
      const just=sh.querySelector('#pf-just').value.trim();
      const limpos=itens.map(i=>({d:(i.d||'').trim(),v:i.v||0})).filter(i=>i.d||i.v);
      if(!titulo){toast('Diga o que é o pedido.',true);sh.querySelector('#pf-tit').focus();return}
      if(!dataNec){toast(tipo==='evento'?'Informe a data do evento.':'Informe até quando precisa.',true);return}
      if(dataNec<hojeISO()){toast('A data já passou. Escolha uma data futura.',true);return}
      const urgente=dataNec<minData;
      if(urgente&&!podeUrg){toast(`Pedidos precisam de ${ant} dias de antecedência. A data mais próxima possível é ${dataBR(minData)}.`,true);return}
      if(!limpos.length){toast('Inclua pelo menos um item com valor.',true);return}
      if(limpos.some(i=>!i.d)){toast('Todo item com valor precisa de descrição.',true);return}
      if(limpos.some(i=>!i.v)){toast('Todo item precisa de valor.',true);return}
      const total=sum(limpos.map(i=>i.v));const solicitado=total-contra;
      if(solicitado<=0){toast('O recurso do departamento já cobre o custo. Não há valor a pedir.',true);return}
      if(!just){toast('Escreva a justificativa do pedido.',true);sh.querySelector('#pf-just').focus();return}
      const bt=sh.querySelector('#pf-ok');bt.disabled=true;
      const up=await enviarArquivo(sh.querySelector('#pf-file'));if(!up.ok){bt.disabled=false;return}
      const agora=new Date().toISOString();
      const base={tipo,titulo,departamento:lider?meuDep():sh.querySelector('#pf-dep').value,dataNec,itens:limpos,total,contrapartida:contra,solicitado,justificativa:just,urgente};
      if(up.arq)base.anexo=up.arq;
      let doc,id;
      if(edit){id=p.id;doc={...semId(p),...base,editadoPor:S.uid||'demo',editadoEm:agora}}
      else{id=novoIdPed();doc={...base,numero:proxNumero(),status:'enviado',criadoPor:S.uid||'demo',solicitanteNome:(S.me&&S.me.name)||'',criadoEm:agora,demo:false};if(!doc.anexo)doc.anexo=null}
      const ok=await guard(()=>salvarPedido(id,doc,edit?p._v:undefined));
      if(!ok){bt.disabled=false;return}
      registrar(edit?'Editou pedido de verba':'Enviou pedido de verba',`#${numPed(doc)} ${titulo} · ${fmt(solicitado)} · ${doc.departamento}`,mesAtual());
      const atual={...doc,id,_v:S.ultVer};
      if(!S.demo){const i=S.pedidos.findIndex(x=>x.id===id);if(i>=0)S.pedidos[i]=atual;else S.pedidos.push(atual)}
      S.view='ped';if(!edit)S.filtroPed='todos';render();
      toast(edit?'Pedido atualizado.':`Pedido #${numPed(doc)} enviado para análise.`);
      abrirPedido(atual);
    };
  });
}

/* ---------- parecer ---------- */
function abrirParecer(p){
  const d=disponivel();
  abrirFolha(`<div class="sheet-h"><h2>Parecer da tesouraria</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    <p style="margin:0"><b>#${numPed(p)} · ${esc(p.titulo)}</b><br><small>${esc(p.departamento)} · pedido à igreja ${fmt(p.solicitado)}</small></p>
    <div class="ped-box"><div class="ln"><span>Saldo em caixa</span><span>${fmt(d.caixa)}</span></div><div class="ln"><span>Contas a pagar</span><span>−${fmt(d.contas)}</span></div><div class="ln"><span>Aprovado a liberar</span><span>−${fmt(d.comprometido)}</span></div><div class="ln big"><span>Livre para pedidos</span><span style="color:${d.livre<0?'var(--out)':'var(--in)'}">${fmt(d.livre)}</span></div></div>
    <label class="f" for="pp-txt">Parecer para o pastor<textarea id="pp-txt" maxlength="800" autofocus placeholder="Ex.: Há saldo. Recomendo aprovar 100%.">${esc(p.parecer?p.parecer.texto:'')}</textarea></label>
    <p class="hint">O parecer orienta o pastor. A decisão final é dele.</p>
    <div class="sheet-actions"><button class="btn" id="pp-voltar">Voltar</button><button class="btn primary" id="pp-ok">Salvar parecer</button></div>`,
  sh=>{
    sh.querySelector('#pp-voltar').onclick=()=>abrirPedido(p);
    sh.querySelector('#pp-ok').onclick=async()=>{
      const t=sh.querySelector('#pp-txt').value.trim();if(!t){toast('Escreva o parecer.',true);return}
      sh.querySelector('#pp-ok').disabled=true;
      const n=await atualizarPedido(p,{status:'analise',parecer:{...quem(),texto:t,livre:d.livre}},['Deu parecer no pedido',t.slice(0,80)]);
      if(n){toast('Parecer salvo. O pastor já pode responder.');render();abrirPedido(n)}else sh.querySelector('#pp-ok').disabled=false;
    };
  });
}

/* ---------- decisão ---------- */
function abrirDecisao(p){
  const d=disponivel();
  let op=null,outro=0;
  const valorDe=()=>op==='negado'?0:op==='outro'?outro:op?Math.round(p.solicitado*Number(op)/100):0;
  abrirFolha(`<div class="sheet-h"><h2>Responder pedido #${numPed(p)}</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    <p style="margin:0"><b>${esc(p.titulo)}</b><br><small>${esc(p.departamento)} · ${esc(solicitante(p))}</small></p>
    <div class="ped-box"><div class="ln big" style="border:0;padding:0"><span>Pedido à igreja</span><span style="color:var(--gold)">${fmt(p.solicitado)}</span></div><div class="ln"><span>Livre para pedidos hoje</span><span style="color:${d.livre<0?'var(--out)':'var(--in)'}">${fmt(d.livre)}</span></div></div>
    ${p.parecer?`<div class="banner"><b>Parecer da tesouraria:</b> ${esc(p.parecer.texto)}</div>`:'<p class="hint">Este pedido ainda não tem parecer da tesouraria. Você pode responder mesmo assim.</p>'}
    <div class="dec" role="group" aria-label="Decisão"><button type="button" data-op="100">100%</button><button type="button" data-op="50">50%</button><button type="button" data-op="30">30%</button><button type="button" data-op="outro">Outro valor</button><button type="button" data-op="negado" class="neg" style="grid-column:span 2">Negar</button></div>
    <label class="f" for="pdc-outro" id="pdc-ow" hidden>Valor aprovado<div class="money"><span>R$</span><input id="pdc-outro" type="text" inputmode="numeric" placeholder="0,00"></div></label>
    <p style="margin:0;font-weight:700" id="pdc-res"></p>
    <label class="f" for="pdc-mot"><span id="pdc-lmot">Explicação para o líder</span><textarea id="pdc-mot" maxlength="800" placeholder="Ex.: Aprovamos 50% porque…"></textarea></label>
    <p class="hint" id="pdc-hint">A explicação é obrigatória quando o pedido é aprovado em parte ou negado.</p>
    <div class="sheet-actions"><button class="btn" id="pdc-voltar">Voltar</button><button class="btn primary" id="pdc-ok" disabled>Enviar resposta</button></div>`,
  sh=>{
    const bts=sh.querySelectorAll('[data-op]');const res=sh.querySelector('#pdc-res');const ok=sh.querySelector('#pdc-ok');
    const pintar=()=>{
      bts.forEach(b=>b.setAttribute('aria-pressed',b.dataset.op===op));
      sh.querySelector('#pdc-ow').hidden=op!=='outro';
      const v=valorDe();
      if(!op){res.textContent='';ok.disabled=true;return}
      ok.disabled=false;
      if(op==='negado'){res.textContent='Resposta: pedido negado.';res.style.color='var(--out)'}
      else{res.textContent=`Valor aprovado: ${fmt(v)}${v>d.livre?' · acima da verba livre hoje':''}`;res.style.color=v>d.livre?'var(--warn)':'var(--in)'}
      sh.querySelector('#pdc-lmot').textContent=op==='100'?'Mensagem para o líder (opcional)':'Explicação para o líder (obrigatória)';
    };
    bts.forEach(b=>b.onclick=()=>{op=b.dataset.op;pintar();if(op==='outro')setTimeout(()=>sh.querySelector('#pdc-outro').focus(),30)});
    maskMoney(sh.querySelector('#pdc-outro'),c=>{outro=c;pintar()});
    sh.querySelector('#pdc-voltar').onclick=()=>abrirPedido(p);
    ok.onclick=async()=>{
      const mot=sh.querySelector('#pdc-mot').value.trim();const v=valorDe();
      if(op==='outro'){if(!(v>0)){toast('Informe o valor aprovado.',true);return}if(v>p.solicitado){toast('O valor aprovado não pode passar do valor pedido.',true);return}}
      if(op!=='100'&&!mot){toast('Explique ao líder o motivo da decisão.',true);sh.querySelector('#pdc-mot').focus();return}
      const perc=op==='negado'?0:Math.round(v/p.solicitado*100);
      const status=op==='negado'?'negado':(v>=p.solicitado?'aprovado':'parcial');
      ok.disabled=true;
      const dec={...quem(),tipo:op,percentual:perc,valor:v,motivo:mot};
      const n=await atualizarPedido(p,{status,decisao:dec,aprovado:v},['Respondeu pedido',op==='negado'?'Negado':`Aprovado ${perc}% (${fmt(v)})`]);
      if(n){toast(op==='negado'?'Resposta enviada: negado.':'Resposta enviada. A tesouraria já pode liberar.');render();abrirPedido(n)}else ok.disabled=false;
    };
  });
}

/* ---------- liberação ---------- */
function abrirLiberacao(p){
  const hoje=hojeISO();const catPad=S.cfg.catSaida.includes(CAT_PED[p.tipo])?CAT_PED[p.tipo]:S.cfg.catSaida[S.cfg.catSaida.length-1];
  abrirFolha(`<div class="sheet-h"><h2>Liberar verba</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    <p style="margin:0"><b>#${numPed(p)} · ${esc(p.titulo)}</b><br><small>${esc(p.departamento)} · ${esc(resultadoTxt(p))}</small></p>
    <div class="ped-box"><div class="ln big" style="border:0;padding:0"><span>Valor a liberar</span><span style="color:var(--gold)">${fmt(p.aprovado)}</span></div></div>
    <div class="frow"><label class="f" for="pl-data">Data<input type="date" id="pl-data" value="${hoje}"></label>
    <label class="f" for="pl-forma">Forma<select id="pl-forma">${S.cfg.formas.map(f=>`<option ${f==='PIX'?'selected':''}>${esc(f)}</option>`).join('')}</select></label></div>
    <label class="f" for="pl-cat">Categoria da saída<select id="pl-cat">${S.cfg.catSaida.map(c=>`<option ${c===catPad?'selected':''}>${esc(c)}</option>`).join('')}</select></label>
    <p class="hint">Ao confirmar, o app lança a saída de ${fmt(p.aprovado)} no departamento ${esc(p.departamento)}. Ela entra no saldo, no painel e nos relatórios do mês.</p>
    <div class="sheet-actions"><button class="btn" id="pl-voltar">Voltar</button><button class="btn gold" id="pl-ok">Confirmar liberação</button></div>`,
  sh=>{
    sh.querySelector('#pl-voltar').onclick=()=>abrirPedido(p);
    sh.querySelector('#pl-ok').onclick=async()=>{
      const data=sh.querySelector('#pl-data').value;if(!data){toast('Informe a data.',true);return}
      const k=data.slice(0,7);if(travado(k)){toast(`${nomeMesCap(k)} está ${statusMes(k)}. Escolha uma data em mês aberto.`,true);return}
      const bt=sh.querySelector('#pl-ok');bt.disabled=true;
      const forma=sh.querySelector('#pl-forma').value,categoria=sh.querySelector('#pl-cat').value;
      const agora=new Date().toISOString();const lid=novoId();
      const lanc={tipo:'saida',data,mes:k,valor:p.aprovado,categoria,departamento:p.departamento,forma,descricao:`Pedido #${numPed(p)} · ${p.titulo}`.slice(0,120),situacao:'pago',
        comprovanteId:null,comprovanteUrl:null,comprovanteTipo:null,criadoPor:S.uid||'demo',criadoEm:agora,demo:!!p.demo,pedidoId:p.id};
      const lib={...quem(),valor:p.aprovado,data,forma,categoria,lancId:lid};let n=null;
      if(S.demo){await salvarLanc(lid,lanc);n=await atualizarPedido(p,{status:'liberado',liberacao:lib})}
      else if(await guard(async()=>{const {error}=await sb.rpc('liberar_pedido',{p_pedido:p.id,p_data:data,p_forma:forma,p_categoria:categoria});if(error)throw erroSb(error);await carregarTabela('lancamentos');await carregarTabela('pedidos')}))n=S.pedidos.find(x=>x.id===p.id);
      if(n)registrar('Liberou verba do pedido',`#${numPed(p)} ${p.titulo} · ${fmt(p.aprovado)}`,k);
      if(n){toast('Verba liberada e lançada como saída.');render();abrirPedido(n)}else bt.disabled=false;
    };
  });
}

/* ---------- sobra da verba ---------- */
function abrirSobra(p){
  const hoje=hojeISO(),v=sobraDe(p);
  abrirFolha(`<div class="sheet-h"><h2>Receber a sobra</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    <p style="margin:0"><b>#${numPed(p)} · ${esc(p.titulo)}</b></p>
    <div class="ped-box"><div class="ln"><span>Verba liberada</span><span>${fmt(p.liberacao.valor)}</span></div><div class="ln"><span>Gasto informado</span><span>−${fmt(p.prestacao.gasto)}</span></div><div class="ln big"><span>Volta para o caixa</span><span style="color:var(--in)">${fmt(v)}</span></div></div>
    <div class="frow"><label class="f" for="sb-data">Recebido em<input type="date" id="sb-data" value="${hoje}" max="${hoje}"></label><label class="f" for="sb-forma">Forma<select id="sb-forma">${S.cfg.formas.map(f=>`<option ${f==='PIX'?'selected':''}>${esc(f)}</option>`).join('')}</select></label></div>
    <p class="hint">Confirme só quando o dinheiro estiver com a tesouraria. O app lança uma entrada em "Devolução de verba".</p>
    <div class="sheet-actions"><button class="btn" id="sb-voltar">Voltar</button><button class="btn gold" id="sb-ok">Confirmar recebimento</button></div>`,
  sh=>{
    sh.querySelector('#sb-voltar').onclick=()=>abrirPedido(p);
    sh.querySelector('#sb-ok').onclick=async()=>{
      const data=sh.querySelector('#sb-data').value,forma=sh.querySelector('#sb-forma').value;if(!data||data>hoje){toast('Informe a data em que recebeu.',true);return}
      const k=data.slice(0,7);if(travado(k)){toast(`${nomeMesCap(k)} está ${statusMes(k)}. Escolha uma data em mês aberto.`,true);return}
      const bt=sh.querySelector('#sb-ok');bt.disabled=true;let n=null;
      if(S.demo){const lid=rid();await salvarLanc(lid,{tipo:'entrada',data,mes:k,valor:v,categoria:'Devolução de verba',departamento:p.departamento,forma,descricao:`Sobra do pedido #${numPed(p)} · ${p.titulo}`.slice(0,120),situacao:'recebido',criadoPor:'demo',criadoEm:new Date().toISOString(),demo:!!p.demo,pedidoId:p.id});n=await atualizarPedido(p,{prestacao:{...p.prestacao,devolucao:{...quem(),valor:v,data,forma,lancId:lid}}})}
      else if(await guard(async()=>{const {error}=await sb.rpc('receber_sobra',{p_pedido:p.id,p_data:data,p_forma:forma});if(error)throw erroSb(error);await carregarTabela('lancamentos');await carregarTabela('pedidos')}))n=S.pedidos.find(x=>x.id===p.id);
      if(n){registrar('Recebeu sobra do pedido',`#${numPed(p)} ${p.titulo} · ${fmt(v)}`,k);toast('Sobra de volta no caixa.');render();abrirPedido(n)}else bt.disabled=false;
    };
  });
}

/* ---------- prestação de contas ---------- */
function abrirPrestacao(p){
  const lib=p.liberacao?p.liberacao.valor:p.aprovado;let gasto=lib;
  abrirFolha(`<div class="sheet-h"><h2>Prestação de contas</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div>
    <p style="margin:0"><b>#${numPed(p)} · ${esc(p.titulo)}</b><br><small>Verba liberada: ${fmt(lib)}</small></p>
    <label class="f" for="pc-v">Quanto foi gasto da verba da igreja<div class="money"><span>R$</span><input id="pc-v" type="text" inputmode="numeric" value="${fmtN(lib)}" autofocus></div></label>
    <p style="margin:0;font-weight:700" id="pc-dif"></p>
    <label class="f" for="pc-obs">Observações<textarea id="pc-obs" maxlength="800" placeholder="Ex.: Ônibus e lanche pagos. Notas fiscais anexadas."></textarea></label>
    ${S.assets?`<label class="f" for="pc-file">Comprovante (foto ou PDF)<input type="file" id="pc-file" accept="image/*,application/pdf"></label>`:''}
    <div class="sheet-actions"><button class="btn" id="pc-voltar">Voltar</button><button class="btn primary" id="pc-ok">Concluir pedido</button></div>`,
  sh=>{
    const dif=sh.querySelector('#pc-dif');
    const pintar=()=>{const x=lib-gasto;if(x>0){dif.textContent=`Sobra de ${fmt(x)}: devolva ao tesoureiro.`;dif.style.color='var(--warn)'}else if(x<0){dif.textContent=`Gasto ${fmt(-x)} acima do liberado, por conta do departamento.`;dif.style.color='var(--warn)'}else{dif.textContent='Gasto igual ao valor liberado.';dif.style.color='var(--in)'}};
    maskMoney(sh.querySelector('#pc-v'),c=>{gasto=c;pintar()});pintar();
    sh.querySelector('#pc-voltar').onclick=()=>abrirPedido(p);
    sh.querySelector('#pc-ok').onclick=async()=>{
      const bt=sh.querySelector('#pc-ok');bt.disabled=true;
      const up=await enviarArquivo(sh.querySelector('#pc-file'));if(!up.ok){bt.disabled=false;return}
      const pr={...quem(),gasto,obs:sh.querySelector('#pc-obs').value.trim(),arq:up.arq||null};
      const n=await atualizarPedido(p,{status:'concluido',prestacao:pr},['Prestou contas do pedido',`gasto ${fmt(gasto)}`]);
      if(n){toast('Prestação de contas registrada. Pedido concluído.');render();abrirPedido(n)}else bt.disabled=false;
    };
  });
}

