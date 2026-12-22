"use strict";
/* ---------- textos e PDF ---------- */
function textoPedido(p){
  const r=p.status==='negado'?'*Resposta: NEGADO*':`*Resposta: APROVADO ${p.decisao.percentual}% (${fmt(p.aprovado)})*`;
  return `*${S.cfg.nome} · Pedido de verba #${numPed(p)}*\n${p.titulo} (${p.departamento})\n\nPedido à igreja: ${fmt(p.solicitado)}\n${r}${p.decisao.motivo?`\n\n${p.decisao.motivo}`:''}\n\n_Respondido por ${porNome(p.decisao)} em ${new Date(p.decisao.em).toLocaleDateString('pt-BR')}._${['aprovado','parcial'].includes(p.status)?'\nA tesouraria vai liberar a verba.':''}`;
}
function pdfPedido(p){
  const doc=pdfBase(`Pedido de verba #${numPed(p)}`,`${TIPOS_PED[p.tipo]||''} · ${p.departamento} · Situação: ${(ST_PED[p.status]||{}).t||''}`);
  const sec={...tabEstilo,theme:'plain',styles:{...tabEstilo.styles,cellPadding:{top:3,bottom:3,left:0,right:0}},headStyles:{fontStyle:'bold',fontSize:11,textColor:[15,35,30],cellPadding:{top:8,bottom:4,left:0,right:0}}};
  doc.autoTable({...tabEstilo,startY:144,head:[['Dados do pedido','']],columnStyles:{0:{cellWidth:150,fontStyle:'bold'}},body:[
    ['O que é',p.titulo],['Departamento',p.departamento],[p.tipo==='evento'?'Data do evento':'Necessário até',dataBR(p.dataNec)+(p.urgente?' (urgente)':'')],
    ['Solicitante',solicitante(p)],['Enviado em',quandoBR(p.criadoEm)]]});
  doc.autoTable({...tabEstilo,startY:doc.lastAutoTable.finalY+14,head:[['Item','Valor (R$)']],columnStyles:{1:{halign:'right',cellWidth:110}},
    body:[...(p.itens||[]).map(i=>[i.d,fmtN(i.v)]),[{content:'Custo total',styles:{fontStyle:'bold'}},{content:fmtN(p.total),styles:{fontStyle:'bold'}}],
      ...(p.contrapartida?[['(-) Recurso do departamento','-'+fmtN(p.contrapartida)]]:[]),
      [{content:'Pedido à igreja',styles:{fontStyle:'bold'}},{content:fmtN(p.solicitado),styles:{fontStyle:'bold'}}],
      ...(p.decisao&&p.status!=='negado'?[[{content:'Aprovado',styles:{fontStyle:'bold'}},{content:fmtN(p.aprovado),styles:{fontStyle:'bold'}}]]:[])]});
  const bloco=(t,linhas)=>doc.autoTable({...sec,startY:doc.lastAutoTable.finalY+8,head:[[t]],body:linhas.filter(Boolean).map(l=>[l])});
  bloco('Justificativa',[p.justificativa]);
  if(p.parecer)bloco('Parecer da tesouraria',[p.parecer.texto,`${porNome(p.parecer)} · ${quandoBR(p.parecer.em)}`]);
  if(p.decisao)bloco('Resposta da igreja',[p.status==='negado'?'NEGADO':`APROVADO ${p.decisao.percentual}% · ${fmtP(p.aprovado)}`,p.decisao.motivo,`${porNome(p.decisao)} · ${quandoBR(p.decisao.em)}`]);
  if(p.cancelamento)bloco('Cancelamento',[p.cancelamento.motivo,`${porNome(p.cancelamento)} · ${quandoBR(p.cancelamento.em)}`]);
  if(p.liberacao)bloco('Liberação da verba',[`${fmtP(p.liberacao.valor)} em ${dataBR(p.liberacao.data)} via ${p.liberacao.forma} · saída lançada em ${p.liberacao.categoria||''}`,`${porNome(p.liberacao)}`]);
  if(p.prestacao){const d=p.liberacao?p.liberacao.valor-p.prestacao.gasto:0;bloco('Prestação de contas',[`Gasto: ${fmtP(p.prestacao.gasto)}${d>0?` · sobra devolvida: ${fmtP(d)}`:d<0?` · acima do liberado: ${fmtP(-d)}`:''}`,p.prestacao.obs,`${porNome(p.prestacao)} · ${quandoBR(p.prestacao.em)}`])}
  pdfAssinaturas(doc,doc.lastAutoTable.finalY,['Solicitante','Tesoureiro(a)','Pastor(a) presidente']);pdfRodape(doc);
  return doc.output('blob');
}

/* ============ ações ============ */
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-act]');if(!t)return;
  const [a,arg,arg2]=t.dataset.act.split(':');
  switch(a){
    case 'fechar-folha':fecharFolha();break;
    case 'ir':S.view=arg;window.scrollTo(0,0);render();break;
    case 'mes-ant':S.mes=addMes(S.mes,-1);render();break;
    case 'mes-prox':S.mes=addMes(S.mes,1);render();break;
    case 'novo':if(travado(S.mes)&&S.mes!==mesAtual()){toast(`${nomeMesCap(S.mes)} está ${statusMes(S.mes)}. Novos lançamentos vão para o mês atual.`);S.mes=mesAtual();render()}abrirForm(null);break;
    case 'abrir':{const l=S.lanc.find(x=>x.id===arg);if(l)abrirForm(l);break}
    case 'ftipo':S.filtroTipo=arg;render();break;
    case 'pagar':{const l=S.lanc.find(x=>x.id===arg);if(l)abrirPagar(l);break}
    case 'trilha':abrirTrilha();break;
    case 'backup':await fazerBackup();break;
    case 'restaurar':abrirRestaurar();break;
    case 'instalar':await instalar();break;
    case 'diag':await abrirDiag();break;
    case 'pessoa-excluir':await excluirPessoa(arg);break;
    case 'pessoa-voltar':await voltarPessoa(arg);break;
    case 'fechar-mes':{const k=S.mes;const r=await confirmar({titulo:`Fechar ${nomeMes(k)}?`,texto:'Depois de fechado, ninguém consegue lançar, editar ou excluir neste mês. Só o pastor pode reabrir, informando o motivo.',botao:'Fechar mês'});
      if(!r.ok)break;const m={...(S.meses[k]||{}),status:'fechado',fechadoPor:S.uid||'demo',fechadoEm:new Date().toISOString()};
      if(await guard(()=>salvarMes(k,m),'Mês fechado.'))registrar('Fechou o mês',nomeMesCap(k),k);break}
    case 'conferir-mes':{const k=S.mes;const r=await confirmar({titulo:'Marcar como conferido?',texto:'Confirma que o Conselho Fiscal conferiu os lançamentos e os comprovantes deste mês.',botao:'Confirmar conferência',campo:null});
      if(!r.ok)break;const m={...(S.meses[k]||{}),status:'conferido',conferidoPor:S.uid||'demo',conferidoEm:new Date().toISOString()};
      if(await guard(()=>salvarMes(k,m),'Mês conferido.'))registrar('Conferiu o mês',nomeMesCap(k),k);break}
    case 'reabrir-mes':{const k=S.mes;const r=await confirmar({titulo:`Reabrir ${nomeMes(k)}?`,texto:'O mês volta a aceitar alterações e precisará ser fechado e conferido de novo.',botao:'Reabrir',perigo:true,campo:'Motivo da reabertura'});
      if(!r.ok)break;const ant=S.meses[k]||{};const m={status:'aberto',reaberturas:[...(ant.reaberturas||[]),{por:S.uid||'demo',em:new Date().toISOString(),motivo:r.valor}]};
      if(await guard(()=>salvarMes(k,m),'Mês reaberto.'))registrar('Reabriu o mês',`${nomeMesCap(k)} · motivo: ${r.valor}`,k);break}
    case 'pdf-mes':try{await baixar(`Balancete ${nomeMes(S.mes)} - ${S.cfg.nome}.pdf`,pdfMes(S.mes))}catch(err){console.warn(err);toast('Não consegui gerar o PDF.',true)}break;
    case 'pdf-ano':try{await baixar(`Resumo anual ${S.mes.slice(0,4)} - ${S.cfg.nome}.pdf`,pdfAno(S.mes.slice(0,4)))}catch(err){console.warn(err);toast('Não consegui gerar o PDF.',true)}break;
    case 'csv-mes':csvLanc(l=>l.mes===S.mes,`Lançamentos ${S.mes}.csv`);break;
    case 'csv-ano':csvLanc(l=>l.mes.startsWith(S.mes.slice(0,4)),`Lançamentos ${S.mes.slice(0,4)}.csv`);break;
    case 'copiar-resumo':{const txt=textoResumo(S.mes);try{await navigator.clipboard.writeText(txt);toast('Resumo copiado. É só colar no WhatsApp.')}catch(err){abrirFolha(`<div class="sheet-h"><h2>Resumo para WhatsApp</h2><button class="x" data-act="fechar-folha" aria-label="Fechar">${IC.x}</button></div><p class="hint">Selecione o texto e copie.</p><label class="sr" for="rs">Resumo</label><textarea id="rs" style="min-height:300px">${esc(txt)}</textarea>`,sh=>sh.querySelector('textarea').select())}break}
    case 'copiar-codigo':try{await navigator.clipboard.writeText(S.uid);toast('Código copiado.')}catch(err){toast('Selecione o código e copie manualmente.',true)}break;
    case 'cfg-salvar':{const dg=($('#c-saldo').value||'').replace(/[^\d-]/g,'');const neg=/^-/.test(($('#c-saldo').value||'').trim());const sv=parseInt(dg.replace('-','')||'0',10)*(neg?-1:1);
      const nome=$('#c-nome').value.trim()||'Igreja';const novo={...S.cfg,nome,cidade:$('#c-cidade').value.trim(),saldoInicial:sv,saldoInicialMes:$('#c-saldomes').value||mesAtual()};
      if(await guard(()=>salvarCfg(novo),'Dados salvos.'))registrar('Alterou dados da igreja',`Saldo inicial ${fmt(sv)}`,'');break}
    case 'add':{const inp=$('#add-'+arg);const v=(inp.value||'').trim();if(!v)break;if(S.cfg[arg].some(x=>x.toLowerCase()===v.toLowerCase())){toast('Esse item já existe.',true);break}
      const novo={...S.cfg,[arg]:[...S.cfg[arg],v]};if(await guard(()=>salvarCfg(novo),'Adicionado.'))inp.value='';break}
    case 'rem':{const arr=[...S.cfg[arg]];if(arr.length<=1){toast('Mantenha pelo menos um item.',true);break}arr.splice(+arg2,1);await guard(()=>salvarCfg({...S.cfg,[arg]:arr}),'Removido. Lançamentos antigos mantêm o nome.');break}
    case 'pessoa-add':abrirPessoa(null);break;
    case 'pessoa-edit':if(S.sb)abrirPessoaSb(arg);else abrirPessoa(arg);break;
    case 'lg-modo':S.lgErro='';S.lgModo=arg;render();break;
    case 'lg-esqueci':{const em=($('#lg-email')||{}).value;const email=(em||'').trim();if(!email){msgLogin('Digite seu e-mail acima e toque de novo em "Esqueci minha senha".',true);break}
      const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:BASE});msgLogin(error?traduzErro(error.message):'Se o e-mail tiver conta, enviamos um link para criar uma nova senha.',!!error);break}
    case 'sair':lsDel(KEY_SNAP);try{await sb.auth.signOut({scope:'local'})}catch(err){}location.hash='';location.reload();break;
    case 'nova-senha':abrirNovaSenha();break;
    case 'exemplos-gerar':await gerarExemplos();break;
    case 'ped-novo':abrirFormPedido(null);break;
    case 'ped-abrir':{const p=S.pedidos.find(x=>x.id===arg);if(p)abrirPedido(p);break}
    case 'fped':S.filtroPed=arg;render();break;
    case 'fped-ir':S.filtroPed=arg;S.view='ped';window.scrollTo(0,0);render();break;
    case 'cfg-ant':{const v=Math.max(0,Math.min(120,parseInt($('#c-ant').value||'0',10)||0));if(await guard(()=>salvarCfg({...S.cfg,antecedencia:v}),'Antecedência salva.'))registrar('Alterou antecedência dos pedidos',v+' dias','');break}
    case 'sim-entrar':{const papel=$('#sim-papel').value;S.sim={papel,dep:$('#sim-dep').value};decidirPapel();S.view=papel==='lider'?'ped':'painel';window.scrollTo(0,0);render();toast('Simulação ativada.');break}
    case 'sim-sair':S.sim=null;decidirPapel();S.view='ajustes';render();break;
    case 'exemplos-remover':{const r=await confirmar({titulo:'Apagar dados de exemplo?',texto:'Só os lançamentos marcados como exemplo serão apagados. Os lançamentos reais continuam.',botao:'Apagar exemplos',perigo:true});if(!r.ok)break;
      if(S.sb){toast('Apagando exemplos…');const a=await sb.from('lancamentos').delete().eq('data->>demo','true');const b=await sb.from('pedidos').delete().eq('data->>demo','true');
        if(a.error||b.error){toast('Não consegui apagar os exemplos agora.',true)}else{registrar('Apagou dados de exemplo','','');toast('Exemplos apagados.')}recarregar('lancamentos');recarregar('pedidos');break}
      const ex=S.lanc.filter(l=>l.demo);toast('Apagando exemplos…');let falhou=false;for(const l of ex){const ok=await guard(()=>excluirLanc(l.id));if(!ok){falhou=true;break}}
      if(!falhou)for(const p of S.pedidos.filter(p=>p.demo)){const ok=await guard(()=>excluirPedido(p.id));if(!ok){falhou=true;break}}
      if(!falhou){toast('Exemplos apagados.');if(S.demo)render()}break}
  }
});
document.addEventListener('input',e=>{
  if(e.target.id==='f-busca'){S.busca=e.target.value;const l=$('#lista');if(l)l.innerHTML=listaHTML()}
  if(e.target.id==='c-saldo'){const el=e.target;const neg=/^\s*-/.test(el.value);const dg=el.value.replace(/\D/g,'').slice(0,12);const c=parseInt(dg||'0',10);el.value=(neg?'-':'')+fmtN(c)}
});
document.addEventListener('change',e=>{if(e.target.id==='f-cat'&&!e.target.closest('.sheet')){S.filtroCat=e.target.value;const l=$('#lista');if(l)l.innerHTML=listaHTML()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#sheet').hidden)fecharFolha()});

/* ============ dados de exemplo ============ */
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function montarExemplos(){
  const r=rng(2026);const out=[];const hoje=hojeISO();const now=new Date();
  const val=(a,b,dez)=>{const v=a+r()*(b-a);return dez?Math.round(v*100):Math.round(v/10)*1000};
  for(let i=3;i>=0;i--){
    const d=new Date(now.getFullYear(),now.getMonth()-i,1);const y=d.getFullYear(),m=d.getMonth()+1;const k=mk(y,m);const dim=new Date(y,m,0).getDate();let n=0;
    const add=(o)=>{out.push({id:'ex-'+k+'-'+(n++),mes:k,demo:true,criadoPor:'demo',criadoEm:o.data+'T21:00:00.000Z',forma:'PIX',departamento:'Geral',situacao:'recebido',descricao:'',...o})};
    for(let day=1;day<=dim;day++){
      const iso=`${y}-${pad(m)}-${pad(day)}`;if(iso>hoje)break;
      const wd=new Date(y,m-1,day).getDay();
      if(wd===0){add({tipo:'entrada',data:iso,valor:val(2600,4600),categoria:'Dízimos',descricao:'Culto de domingo (noite)',forma:r()<.6?'PIX':'Dinheiro'});
        add({tipo:'entrada',data:iso,valor:val(500,1100),categoria:'Ofertas',descricao:'Culto de domingo (noite)',forma:'Dinheiro'});
        if(day<=7)add({tipo:'entrada',data:iso,valor:val(300,700),categoria:'Ofertas missionárias',descricao:'Domingo de missões',departamento:'Missões'})}
      if(wd===3)add({tipo:'entrada',data:iso,valor:val(200,480),categoria:'Ofertas',descricao:'Culto de quarta',forma:'Dinheiro'});
    }
    const contas=[[5,'Aluguel','Aluguel do templo',280000,280000,'Geral','Boleto'],[5,'Salários e prebendas','Prebenda pastoral',350000,350000,'Geral','Transferência'],
      [10,'Água e luz','Conta de luz',42000,56000,'Geral','Boleto'],[12,'Água e luz','Conta de água',15000,21000,'Geral','Boleto'],[15,'Internet e telefone','Internet do templo',12990,12990,'Geral','Boleto'],
      [18,'Material de limpeza','Produtos de limpeza',18000,26000,'Geral','Cartão'],[20,'Missões','Sustento missionário',80000,80000,'Missões','PIX'],
      [22,'Ação social','Cestas básicas',38000,52000,'Ação social','PIX'],[24,'Eventos','Lanche do culto de jovens',25000,42000,'Jovens','Dinheiro'],[26,'Manutenção e reformas','Material para o ministério infantil',15000,26000,'Infantil','Cartão']];
    if(i===2)contas.push([14,'Som e equipamentos','Manutenção da mesa de som',45000,45000,'Louvor','PIX']);
    contas.forEach(([dia,cat,desc,a,b,dep,forma])=>{const dd=Math.min(dia,dim);const iso=`${y}-${pad(m)}-${pad(dd)}`;const v=a===b?a:Math.round(a+r()*(b-a));
      add({tipo:'saida',data:iso,valor:v,categoria:cat,descricao:desc,departamento:dep,forma,situacao:iso>hoje?'a_pagar':'pago'})});
  }
  return out;
}
function montarPedidosExemplo(){
  const hoje=hojeISO();const cur=mesAtual();const hd=+hoje.slice(8,10);
  const k3=addMes(cur,-3),k2=addMes(cur,-2),k1=addMes(cur,-1);
  const dim=k=>{const[y,m]=k.split('-').map(Number);return new Date(y,m,0).getDate()};
  const d=(k,n)=>`${k}-${pad(Math.min(n,dim(k)))}`;
  const dc=n=>d(cur,Math.max(1,Math.min(hd,hd-n)));
  const ts=(iso,h)=>`${iso}T${pad(h||14)}:00:00.000Z`;
  const T={por:'demo',porNome:'Tesoureiro (exemplo)'},P={por:'demo',porNome:'Pastor (exemplo)'},Ld=dep=>'Líder '+(dep==='Jovens'?'dos Jovens':dep==='Infantil'?'do Infantil':dep==='Louvor'?'do Louvor':dep==='Mulheres'?'das Mulheres':dep==='Homens'?'dos Homens':dep==='Missões'?'de Missões':dep==='EBD'?'da EBD':'da '+dep)+' (exemplo)';
  const pedidos=[],lancs=[];
  function add(o){
    const total=sum(o.itens.map(i=>i.v));const contra=o.contrapartida||0;
    const p={id:'ex-ped-'+pad(o.numero),numero:o.numero,tipo:o.tipo,titulo:o.titulo,departamento:o.dep,dataNec:o.dataNec,itens:o.itens,total,contrapartida:contra,solicitado:total-contra,
      justificativa:o.just,urgente:false,anexo:null,status:'enviado',criadoPor:'demo',solicitanteNome:Ld(o.dep),criadoEm:ts(o.criado,13),demo:true};
    if(o.parecer)p.parecer={...T,texto:o.parecer[1],em:ts(o.parecer[0],16)};
    if(p.parecer)p.status='analise';
    if(o.dec){const [dia,tipo,valor,motivo]=o.dec;const v=tipo==='negado'?0:(tipo==='outro'?valor:Math.round(p.solicitado*Number(tipo)/100));
      p.decisao={...P,tipo,percentual:tipo==='negado'?0:Math.round(v/p.solicitado*100),valor:v,motivo,em:ts(dia,19)};p.aprovado=v;
      p.status=tipo==='negado'?'negado':(v>=p.solicitado?'aprovado':'parcial')}
    if(o.lib){const [dia,forma,cat]=o.lib;const lid='ex-pedl-'+pad(o.numero);
      p.liberacao={...T,valor:p.aprovado,data:dia,forma,categoria:cat,lancId:lid,em:ts(dia,15)};p.status='liberado';
      lancs.push({id:lid,tipo:'saida',data:dia,mes:dia.slice(0,7),valor:p.aprovado,categoria:cat,departamento:o.dep,forma,descricao:`Pedido #${pad(o.numero).padStart(3,'0')} · ${o.titulo}`,situacao:'pago',
        comprovanteId:null,comprovanteUrl:null,comprovanteTipo:null,criadoPor:'demo',criadoEm:ts(dia,15),demo:true,pedidoId:p.id})}
    if(o.prest){const [dia,gasto,obs]=o.prest;p.prestacao={por:'demo',porNome:Ld(o.dep),gasto,obs,arq:null,em:ts(dia,20)};p.status='concluido'}
    pedidos.push(p);
  }
  add({numero:1,tipo:'evento',dep:'Jovens',titulo:'Passeio dos jovens a Penedo',criado:d(k3,3),dataNec:d(k3,20),contrapartida:100000,
    itens:[{d:'Fretamento de ônibus (46 lugares)',v:180000},{d:'Lanche da viagem',v:45000},{d:'Ingressos do parque',v:60000}],
    just:'Passeio de integração com 40 jovens e adolescentes. A cantina dos jovens arrecadou R$ 1.000,00; pedimos ajuda da igreja com o restante.',
    parecer:[d(k3,5),'Há saldo suficiente e o passeio estava no planejamento do ano. Recomendo aprovar o valor integral.'],
    dec:[d(k3,6),'100',0,'Aprovado. Que seja um tempo abençoado para os jovens.'],lib:[d(k3,8),'PIX','Eventos'],
    prest:[d(k3,22),182000,'Ônibus, lanche e ingressos pagos. Sobraram R$ 30,00, devolvidos em dinheiro ao tesoureiro.']});
  add({numero:2,tipo:'aquisicao',dep:'Louvor',titulo:'Microfone sem fio e cabos',criado:d(k3,10),dataNec:d(k3,28),
    itens:[{d:'Microfone sem fio duplo',v:89000},{d:'Kit de cabos P10 e XLR',v:31000}],
    just:'O microfone atual está falhando nos cultos e os cabos estão com mau contato. Orçamento feito em 2 lojas; este é o menor preço.',
    parecer:[d(k3,12),'O valor cabe no caixa, mas este mês ainda tem a manutenção da mesa de som. Sugiro aprovar em parte.'],
    dec:[d(k3,13),'50',0,'Aprovamos 50% agora. O louvor completa o microfone com a oferta do ministério e os cabos entram num próximo pedido.'],
    lib:[d(k3,15),'Transferência','Som e equipamentos'],prest:[d(k3,25),60000,'Microfone comprado. Nota fiscal entregue ao tesoureiro.']});
  add({numero:3,tipo:'evento',dep:'Infantil',titulo:'Festa do Dia das Crianças',criado:d(k2,2),dataNec:d(k2,19),contrapartida:40000,
    itens:[{d:'Brinquedos e brindes (80 crianças)',v:120000},{d:'Lanche e bolo',v:50000},{d:'Decoração e pula-pula',v:30000}],
    just:'Festa aberta para as crianças da igreja e da comunidade. As professoras arrecadaram R$ 400,00 com um bazar.',
    parecer:[d(k2,4),'Saldo permite. Recomendo aprovar.'],
    dec:[d(k2,5),'outro',120000,'Aprovamos R$ 1.200,00. A decoração pode ser feita com o material que já temos no depósito.'],
    lib:[d(k2,7),'PIX','Eventos'],prest:[d(k2,21),118500,'Tudo comprado. Sobra de R$ 15,00 devolvida.']});
  add({numero:4,tipo:'evento',dep:'Mulheres',titulo:'Retiro de mulheres',criado:d(k2,12),dataNec:d(k1,10),contrapartida:50000,
    itens:[{d:'Hospedagem (30 vagas)',v:300000},{d:'Transporte',v:120000},{d:'Alimentação',v:80000}],
    just:'Retiro de fim de semana para 30 mulheres. As inscrições cobrem R$ 500,00.',
    parecer:[d(k2,14),'O valor equivale a quase 20 dias de entradas da igreja. Não recomendo neste momento.'],
    dec:[d(k2,15),'negado',0,'Neste trimestre já atendemos Jovens e Infantil e estamos guardando a reserva da obra. Sugerimos uma campanha de arrecadação e um novo pedido para o próximo trimestre.']});
  add({numero:5,tipo:'aquisicao',dep:'Ação social',titulo:'Cestas básicas extras',criado:d(k1,4),dataNec:d(k1,20),
    itens:[{d:'20 cestas básicas',v:160000}],
    just:'Aumentou o número de famílias atendidas. As 20 cestas extras atendem a lista de espera deste mês.',
    parecer:[d(k1,6),'Recomendo aprovar. Há saldo.'],dec:[d(k1,7),'100',0,'Aprovado.'],lib:[d(k1,8),'PIX','Ação social']});
  add({numero:6,tipo:'aquisicao',dep:'EBD',titulo:'Revistas da EBD do próximo trimestre',criado:d(k1,18),dataNec:addDias(d(k1,18),20),
    itens:[{d:'35 revistas de aluno',v:87500},{d:'5 revistas de professor',v:22500}],
    just:'Revistas da Escola Bíblica do próximo trimestre. O pedido precisa ser feito à editora até o fim do mês.',
    parecer:[d(k1,20),'Saldo permite.'],dec:[d(k1,21),'100',0,'Aprovado. A tesouraria libera na primeira semana do mês.']});
  add({numero:7,tipo:'evento',dep:'Jovens',titulo:'Acampamento de verão',criado:dc(5),dataNec:addDias(hoje,45),contrapartida:250000,
    itens:[{d:'Sítio (2 diárias)',v:280000},{d:'Ônibus ida e volta',v:220000},{d:'Alimentação',v:120000}],
    just:'Acampamento com 45 jovens. As inscrições e a cantina já garantem R$ 2.500,00.',
    parecer:[dc(4),'A verba livre cobre o pedido, mas o acampamento cai perto do pagamento do 13º da prebenda. Sugiro aprovar 50% agora.']});
  add({numero:8,tipo:'servico',dep:'Homens',titulo:'Conserto do portão do estacionamento',criado:dc(2),dataNec:addDias(hoje,20),
    itens:[{d:'Serralheiro (mão de obra)',v:45000},{d:'Material (dobradiças e trilho)',v:23000}],
    just:'O portão saiu do trilho e não fecha. Os homens fazem a pintura; precisamos do serralheiro e do material.'});
  add({numero:9,tipo:'outro',dep:'Missões',titulo:'Ajuda de custo para missionário visitante',criado:dc(0),dataNec:addDias(hoje,25),contrapartida:20000,
    itens:[{d:'Passagem de ônibus ida e volta',v:65000},{d:'Hospedagem (2 noites)',v:30000}],
    just:'Missionário vem apresentar o trabalho no culto de missões. A oferta missionária do mês cobre R$ 200,00.'});
  return {pedidos,lancs};
}
async function gerarExemplos(){
  const temBase=S.lanc.some(l=>l.demo&&!l.pedidoId);
  const pe=montarPedidosExemplo();
  const lancNovos=[...(temBase?[]:montarExemplos()),...pe.lancs.filter(x=>!S.lanc.some(l=>l.id===x.id))];
  const pedNovos=pe.pedidos.filter(x=>!S.pedidos.some(p=>p.id===x.id));
  if(!lancNovos.length&&!pedNovos.length){toast('Os dados de exemplo já estão carregados.');return}
  const r=await confirmar({titulo:'Gerar dados de exemplo?',texto:temBase?'Os lançamentos de exemplo já existem. Vou acrescentar 9 pedidos de verba fictícios, em todas as etapas, ligados a esses 4 meses.':'Cria cerca de 4 meses de cultos, contas e 9 pedidos de verba fictícios, marcados como exemplo. Você pode apagá-los depois em Ajustes, de uma vez.',botao:'Gerar exemplos'});
  if(!r.ok)return;
  if(S.demo){S.lanc.push(...lancNovos);S.pedidos.push(...pedNovos);render();toast('Exemplos carregados.');return}
  toast('Gerando exemplos… aguarde.');
  if(S.sb){
    for(const [col,arr] of [['lancamentos',lancNovos],['pedidos',pedNovos]]){
      for(let i=0;i<arr.length;i+=300){const {error}=await sb.from(col).upsert(arr.slice(i,i+300).map(x=>({id:x.id,data:semId(x)})));if(error){toast(erroSb(error).msg||'Não consegui gravar os exemplos. Tente de novo.',true);return}}
      recarregar(col);
    }
    registrar('Gerou dados de exemplo',`${lancNovos.length} lançamentos e ${pedNovos.length} pedidos`,'');toast('Exemplos carregados.');return;
  }
  const fila=[...lancNovos.map(x=>['lancamentos',x]),...pedNovos.map(x=>['pedidos',x])];
  for(const [col,x] of fila){const {id,...dd}=x;let ok=false;for(let t=0;t<3&&!ok;t++){try{await S.db.doc(col+'/'+id).set(dd);ok=true}catch(e){if(e&&e.code==='invalid_argument'){toast('Seu acesso não permite gravar.',true);return}await new Promise(r=>setTimeout(r,800*(t+1)))}}if(!ok){toast('Parei no meio: o servidor está ocupado. Tente de novo em instantes.',true);return}}
  registrar('Gerou dados de exemplo',`${lancNovos.length} lançamentos e ${pedNovos.length} pedidos`,'');
  toast('Exemplos carregados.');
}

