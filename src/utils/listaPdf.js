// PDF da lista "Clientes cobrados" da Cobrança do dia (pedido do Marcus, 02/12/2026: exportar em PDF pelo botão Exportar).
// Sai a mesma lista que está na tela, com o filtro e a busca aplicados, na ordem da tela. Mesma identidade do relatório
// de cobrança (relatorioPdf.js): cabeçalho azul-marinho com o leão, cartões brancos, valores em azul. Montado no navegador
// com o jsPDF, em mm a partir do topo da página A4; a lista continua nas páginas seguintes quando não cabe em uma.

const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const C = {
  PG: '#F3F1EB', CARD: '#FFFFFF', TX: '#1F2D3D', TX2: '#586A7C', BRD: '#E3DFD3', TRACK: '#ECE8DE', CAB: '#F7F5F0',
  NAVY: '#00204D', GOLD: '#D2AD73', GOLDL: '#C89F50', HMUT: '#AEBFD8', CREME: '#F7F5F0', OK: '#1E6B42', NUM: '#00204D',
};

// Situações na ordem e nas cores do sistema (tokens.css, tema claro).
export const SIT_PDF = {
  pagou: { nome: 'Pagou', plural: 'Pagaram', cor: '#2F8F5B', tx: '#1E6B42' },
  pagou_parcial: { nome: 'Pagou uma parte', plural: 'Pagaram uma parte', cor: '#5FB585', tx: '#1E6B42' },
  disse_que_pagou: { nome: 'Diz que já pagou', plural: 'Dizem que já pagaram', cor: '#3E9C8F', tx: '#1D6359' },
  prometeu: { nome: 'Prometeu pagar', plural: 'Prometeram pagar', cor: '#3E7CB1', tx: '#275D8C' },
  respondeu_sem_pagar: { nome: 'Respondeu, sem pagamento', plural: 'Responderam, sem pagamento', cor: '#C89F50', tx: '#74500F' },
  sem_retorno: { nome: 'Não respondeu', plural: 'Não responderam', cor: '#C2453B', tx: '#9B2C24' },
  so_boleto: { nome: 'Só boleto', plural: 'Só receberam o boleto', cor: '#9AA3B2', tx: '#4F596A' },
};
const ORDEM = Object.keys(SIT_PDF);

const brl = (n) => `R$ ${Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const inteiro = (n) => Number(n || 0).toLocaleString('pt-BR');
const plural = (n, um, varios) => (n === 1 ? um : varios);
const respondeu = (c) => (c.do_cliente || 0) > 0 || (c.lig_atendidas || 0) > 0;

export const nomeDaLista = (iso) => `ClientesCobrados-${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}.pdf`;

// Números do topo do PDF, sempre da lista exportada (com filtro e busca).
export function resumoDaLista(clientes) {
  const lista = clientes || [];
  const comDado = lista.filter((c) => c.atraso_valor != null);
  const comAtraso = comDado.filter((c) => Number(c.atraso_valor) > 0);
  const porSituacao = {};
  for (const c of lista) porSituacao[c.situacao] = (porSituacao[c.situacao] || 0) + 1;
  return {
    clientes: lista.length,
    boletos: lista.reduce((s, c) => s + (Number(c.boletos) || 0), 0),
    responderam: lista.filter(respondeu).length,
    atraso: comDado.length ? Math.round(comAtraso.reduce((s, c) => s + Number(c.atraso_valor), 0) * 100) / 100 : null,
    clientesComAtraso: comAtraso.length,
    ligacoes: lista.reduce((t, c) => t + (Number(c.ligacoes) || 0), 0),
    ligAtendidas: lista.reduce((t, c) => t + (Number(c.lig_atendidas) || 0), 0),
    porSituacao,
  };
}

function horaBrasilia(agora) {
  const f = (o) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...o }).format(agora);
  return { data: f({ day: '2-digit', month: '2-digit', year: 'numeric' }), hora: f({ hour: '2-digit', minute: '2-digit' }) };
}

// d = { dia, clientes, filtro, busca, atrasoEm, atrasoFonte, ligacoesDia, quem, agora }
export async function gerarPdfLista(d, { leaoPng } = {}) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: 'Clientes Cobrados', author: 'Castelo Branco Contabilidade', creator: 'Contas a Receber' });
  const lista = d.clientes || [];
  const s = resumoDaLista(lista);
  const [ano, mesN, diaN] = String(d.dia).split('-').map(Number);
  const dt = new Date(Date.UTC(ano, mesN - 1, diaN));
  const dataLonga = `${DIAS[dt.getUTCDay()].charAt(0).toUpperCase()}${DIAS[dt.getUTCDay()].slice(1)}, ${diaN} de ${MESES[mesN - 1]} de ${ano}`;
  const gerado = horaBrasilia(d.agora || new Date());

  const fonte = (estilo, tam) => { doc.setFont('helvetica', estilo === 'b' ? 'bold' : 'normal'); doc.setFontSize(tam); };
  const largura = (t, estilo, tam) => { fonte(estilo, tam); return doc.getTextWidth(String(t)); };
  const fit = (t, estilo, tam, maxw, mn = 6.5) => { let z = tam; while (largura(t, estilo, z) > maxw && z > mn) z -= 0.1; return z; };
  const T = (x, yt, t, estilo = 'n', tam = 10, cor = C.TX, al = 'left') => { fonte(estilo, tam); doc.setTextColor(cor); doc.text(String(t), x, yt, { align: al, baseline: 'alphabetic' }); };
  const R = (x, yt, w, h, cor, rad = 3, borda = null) => {
    doc.setFillColor(cor);
    if (borda) { doc.setDrawColor(borda); doc.setLineWidth(0.21); }
    if (rad) doc.roundedRect(x, yt, w, h, rad, rad, borda ? 'FD' : 'F'); else doc.rect(x, yt, w, h, borda ? 'FD' : 'F');
  };
  const bolinha = (x, yt, cor, r = 1.05) => { doc.setFillColor(cor); doc.circle(x, yt, r, 'F'); };
  // Quebra o texto em linhas e corta com reticências quando passa do máximo.
  const linhas = (t, estilo, tam, w, max) => {
    if (!t) return [];
    fonte(estilo, tam);
    const ls = doc.splitTextToSize(String(t), w);
    if (ls.length <= max) return ls;
    const corte = ls.slice(0, max);
    let ult = corte[max - 1];
    while (ult.length && doc.getTextWidth(`${ult}…`) > w) ult = ult.slice(0, -1);
    corte[max - 1] = `${ult.trimEnd()}…`;
    return corte;
  };

  // Cabeçalho da primeira página.
  doc.setFillColor(C.PG); doc.rect(0, 0, 210, 297, 'F');
  doc.setFillColor(C.NAVY); doc.rect(0, 0, 210, 34, 'F');
  doc.setFillColor(C.GOLD); doc.rect(0, 33.2, 210, 0.8, 'F');
  if (leaoPng) doc.addImage(leaoPng, 'PNG', 14, 6.5, 21 * (277 / 320), 21);
  T(38, 12, 'Castelo Branco Contabilidade · Contas a Receber', 'b', 8.6, C.GOLD);
  T(38, 22, 'Clientes Cobrados', 'b', 23, C.CREME);
  T(38, 28.6, dataLonga, 'n', 9.5, C.HMUT);
  const recorte = [d.filtro, d.busca ? `Busca: “${d.busca}”` : ''].filter(Boolean);
  if (recorte.length) {
    const txt = recorte.join(' · ');
    const tz = fit(txt, 'b', 8.4, 70, 6.8);
    const w = largura(txt, 'b', tz) + 8;
    R(196 - w, 19.6, w, 6.6, '#0E3366', 3.3);
    T(196 - w / 2, 24, txt, 'b', tz, C.GOLD, 'center');
  }

  // Cartões do topo: clientes, responderam, ligações e em atraso no Omie (da lista exportada).
  const gap = 4; const yc = 41; const hc = 30;
  const ws = [38, 38, 44, 182 - 120 - 3 * gap];
  const xs = ws.map((_, i) => 14 + ws.slice(0, i).reduce((t, w) => t + w, 0) + i * gap);
  const cartao = (i, rotulo, valor, apoio, dinheiro = false) => {
    const x = xs[i]; const w = ws[i];
    R(x, yc, w, hc, C.CARD, 3.2, C.BRD);
    T(x + 5, yc + 8.2, rotulo, 'b', 9.2, C.TX);
    const tv = dinheiro ? fit(valor, 'b', 19, w - 10, 12) : 21;
    T(x + 5, yc + 18.6, valor, 'b', tv, valor === 'Sem dado' ? C.TX2 : C.NUM);
    linhas(apoio, 'n', 7.6, w - 10, 2).forEach((l, j) => T(x + 5, yc + 23.4 + j * 3.4, l, 'n', 7.6, C.TX2));
  };
  cartao(0, plural(s.clientes, 'Cliente cobrado', 'Clientes cobrados'), inteiro(s.clientes), `${inteiro(s.boletos)} ${plural(s.boletos, 'boleto enviado', 'boletos enviados')}`);
  cartao(1, 'Responderam', inteiro(s.responderam), `${s.clientes ? Math.round((s.responderam / s.clientes) * 100) : 0}% dos cobrados`);
  // Sem filtro e sem busca, as ligações são as do dia, iguais ao número da tela; com filtro, as dos clientes da lista.
  const ld = !d.filtro && !d.busca && d.ligacoesDia ? d.ligacoesDia : null;
  const lt = ld ? Number(ld.total) || 0 : s.ligacoes;
  const la = ld ? Number(ld.atendidas) || 0 : s.ligAtendidas;
  const apoioLig = ld
    ? `${inteiro(la)} ${plural(la, 'atendida', 'atendidas')}, ${inteiro(ld.feitas || 0)} ${plural(ld.feitas || 0, 'feita', 'feitas')} por nós e ${inteiro(lt - (ld.feitas || 0))} ${plural(lt - (ld.feitas || 0), 'recebida', 'recebidas')}`
    : `${inteiro(la)} ${plural(la, 'atendida', 'atendidas')} e ${inteiro(lt - la)} ${plural(lt - la, 'não atendida', 'não atendidas')}`;
  cartao(2, plural(lt, 'Ligação', 'Ligações'), inteiro(lt), apoioLig);
  const horaOmie = (() => {
    const t = Date.parse(d.atrasoEm || '');
    return Number.isNaN(t) ? '' : new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(t));
  })();
  const fonteAtraso = d.atrasoFonte === 'api' && horaOmie ? `Omie às ${horaOmie}` : 'relatório das 17h30';
  cartao(3, 'Em atraso no Omie', s.atraso == null ? 'Sem dado' : brl(s.atraso),
    s.atraso == null ? 'Sem cálculo do Omie para esses clientes' : `${inteiro(s.clientesComAtraso)} ${plural(s.clientesComAtraso, 'cliente com atraso', 'clientes com atraso')}, ${fonteAtraso}`, true);

  // Barra das situações com a legenda.
  const partes = ORDEM.filter((k) => s.porSituacao[k]).map((k) => [k, s.porSituacao[k]]);
  const outras = Object.keys(s.porSituacao).filter((k) => !SIT_PDF[k]);
  const yb = yc + hc + 6.5;
  R(14, yb, 182, 3, C.TRACK, 1.5);
  if (s.clientes) {
    const vis = [...partes, ...outras.map((k) => [k, s.porSituacao[k]])];
    const g = 0.6; const livre = 182 - g * (vis.length - 1);
    let cx = 14;
    for (const [k, n] of vis) { const ww = Math.max(3, (livre * n) / s.clientes); R(cx, yb, ww, 3, SIT_PDF[k]?.cor || '#C9CFD6', 1.5); cx += ww + g; }
  }
  let lx = 14; let ly = yb + 9;
  for (const [k, n] of partes) {
    const txt = `${plural(n, SIT_PDF[k].nome, SIT_PDF[k].plural)} ${n}`;
    const w = largura(txt, 'n', 8.2) + 8;
    if (lx + w > 196) { lx = 14; ly += 5.2; }
    bolinha(lx + 1.2, ly - 1.05, SIT_PDF[k].cor);
    T(lx + 3.6, ly, plural(n, SIT_PDF[k].nome, SIT_PDF[k].plural), 'n', 8.2, C.TX);
    T(lx + 3.6 + largura(`${plural(n, SIT_PDF[k].nome, SIT_PDF[k].plural)} `, 'n', 8.2), ly, String(n), 'b', 8.2, C.TX);
    lx += w;
  }

  // Tabela. Colunas como na tela: Cliente, Situação, Motivo, Última, Respostas, Em atraso.
  const COL = [
    { rot: 'Cliente', x: 14, w: 50 },
    { rot: 'Situação', x: 64, w: 31 },
    { rot: 'Motivo', x: 95, w: 32 },
    { rot: 'Última', x: 127, w: 12 },
    { rot: 'Respostas', x: 139, w: 20 },
    { rot: 'Ligações', x: 159, w: 17 },
    { rot: 'Em atraso', x: 176, w: 20, dir: true },
  ];
  const P = 3; // respiro dentro da célula
  const H_CAB = 7.4;
  const celulas = lista.map((c) => {
    const empresas = c.empresas || [];
    const textoEmp = empresas.length ? `${empresas.slice(0, 2).join(', ')}${empresas.length > 2 ? ` e mais ${empresas.length - 2}` : ''}` : '';
    const nome = linhas(c.nome || 'Sem nome', 'b', 8.4, COL[0].w - P - 1.5, 2);
    const emp = linhas(textoEmp, 'n', 7, COL[0].w - P - 1.5, 2);
    const sit = SIT_PDF[c.situacao] || { nome: c.situacao || '', cor: '#C9CFD6', tx: C.TX2 };
    const sitL = linhas(sit.nome, 'b', 7.6, COL[1].w - 5.5, 2);
    const mot = linhas(c.motivo, 'n', 7.6, COL[2].w - 2.5, 3);
    const nm = Number(c.do_cliente) || 0;
    const resp = nm ? `${nm} ${plural(nm, 'mensagem', 'mensagens')}` : 'Nenhuma';
    const nl = Number(c.ligacoes) || 0; const na = Number(c.lig_atendidas) || 0;
    const ligT = nl ? `${nl} ${plural(nl, 'ligação', 'ligações')}` : 'Nenhuma';
    const lig = nl ? linhas(na ? `${na} ${plural(na, 'atendida', 'atendidas')}` : 'nenhuma atendida', 'n', 7, COL[5].w - 2, 2) : [];
    const qt = Number(c.atraso_qtd) || 0;
    const h = Math.max(
      nome.length * 3.7 + emp.length * 3.2,
      sitL.length * 3.4,
      mot.length * 3.4,
      3.7 + lig.length * 3.2,
      qt ? 6.9 : 3.7,
    ) + 5.2;
    return { c, nome, emp, sit, sitL, mot, resp, nm, ligT, nl, lig, qt, h: Math.max(h, 10) };
  });

  // Páginas: a primeira começa abaixo da legenda; as outras, abaixo do cabeçalho curto.
  const topo1 = ly + 8.5; const topoN = 27; const fundo = 279;
  const paginas = [];
  let atual = []; let usado = 0; let limite = fundo - topo1 - H_CAB;
  for (const cel of celulas) {
    if (atual.length && usado + cel.h > limite) { paginas.push(atual); atual = []; usado = 0; limite = fundo - topoN - H_CAB; }
    atual.push(cel); usado += cel.h;
  }
  paginas.push(atual);

  paginas.forEach((pag, ip) => {
    let y;
    if (ip === 0) {
      y = topo1;
    } else {
      doc.addPage();
      doc.setFillColor(C.PG); doc.rect(0, 0, 210, 297, 'F');
      doc.setFillColor(C.NAVY); doc.rect(0, 0, 210, 18, 'F');
      doc.setFillColor(C.GOLD); doc.rect(0, 17.2, 210, 0.8, 'F');
      T(14, 11.4, 'Clientes Cobrados', 'b', 12, C.CREME);
      T(14 + largura('Clientes Cobrados', 'b', 12) + 3, 11.4, `${dataLonga}${recorte.length ? ` · ${recorte.join(' · ')}` : ''}`, 'n', 9, C.HMUT);
      y = topoN;
    }
    const alt = H_CAB + pag.reduce((t, cel) => t + cel.h, 0);
    R(14, y, 182, alt, C.CARD, 3.2, C.BRD);
    // Faixa do cabeçalho da tabela, com os cantos de cima arredondados.
    doc.setFillColor(C.CAB); doc.roundedRect(14.1, y + 0.1, 181.8, H_CAB, 3.1, 3.1, 'F'); doc.rect(14.1, y + 3.2, 181.8, H_CAB - 3.1, 'F');
    doc.setDrawColor(C.BRD); doc.setLineWidth(0.21); doc.line(14, y + H_CAB, 196, y + H_CAB);
    for (const col of COL) {
      const xr = col.dir ? col.x + col.w - P - 1 : col.x + (col === COL[0] ? P + 1.5 : 1);
      T(xr, y + 4.9, col.rot, 'b', 7.6, C.TX2, col.dir ? 'right' : 'left');
    }
    let yy = y + H_CAB;
    pag.forEach((cel, i) => {
      const { c } = cel;
      const t0 = yy + 5.4;
      // Cliente e empresas.
      let ty = t0;
      cel.nome.forEach((l) => { T(COL[0].x + P + 1.5, ty, l, 'b', 8.4, C.TX); ty += 3.7; });
      cel.emp.forEach((l) => { T(COL[0].x + P + 1.5, ty - 0.3, l, 'n', 7, C.TX2); ty += 3.2; });
      // Situação: bolinha e nome na cor da situação.
      bolinha(COL[1].x + 2.1, t0 - 1.05, cel.sit.cor);
      cel.sitL.forEach((l, j) => T(COL[1].x + 4.3, t0 + j * 3.4, l, 'b', 7.6, cel.sit.tx));
      // Motivo.
      cel.mot.forEach((l, j) => T(COL[2].x + 1, t0 + j * 3.4, l, 'n', 7.6, C.TX));
      // Última mensagem.
      if (c.ultima) T(COL[3].x + 1, t0, c.ultima, 'n', 8, C.TX);
      // Respostas (mensagens do cliente).
      T(COL[4].x + 1, t0, cel.resp, cel.nm ? 'b' : 'n', fit(cel.resp, 'b', 7.8, COL[4].w - 1.5, 6.8), cel.nm ? C.TX : C.TX2);
      // Ligações: quantas e quantas atendidas.
      T(COL[5].x + 1, t0, cel.ligT, cel.nl ? 'b' : 'n', fit(cel.ligT, 'b', 7.8, COL[5].w - 1.5, 6.8), cel.nl ? C.TX : C.TX2);
      cel.lig.forEach((l, j) => T(COL[5].x + 1, t0 + 3.6 + j * 3.2, l, 'n', 7, C.TX2));
      // Em atraso no Omie.
      const xd = COL[6].x + COL[6].w - P - 1;
      if (c.atraso_valor == null) T(xd, t0, 'sem dado', 'n', 7.6, C.TX2, 'right');
      else if (Number(c.atraso_valor) > 0) {
        const v = brl(c.atraso_valor);
        T(xd, t0, v, 'b', fit(v, 'b', 8.4, COL[6].w - P - 1, 6.8), C.NUM, 'right');
        if (cel.qt) T(xd, t0 + 3.4, `${inteiro(cel.qt)} ${plural(cel.qt, 'título', 'títulos')}`, 'n', 7, C.TX2, 'right');
      } else T(xd, t0, 'Em dia', 'b', 7.8, C.OK, 'right');
      yy += cel.h;
      if (i < pag.length - 1) { doc.setDrawColor(C.BRD); doc.setLineWidth(0.18); doc.line(17, yy, 193, yy); }
    });
  });

  // Rodapé em todas as páginas.
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p += 1) {
    doc.setPage(p);
    T(14, 289, `Gerado em ${gerado.data} às ${gerado.hora}${d.quem ? `, por ${d.quem}` : ''}`, 'n', 7.4, C.TX2);
    T(196, 289, total > 1 ? `Página ${p} de ${total}` : 'Contas a Receber', 'n', 7.4, C.TX2, 'right');
  }
  return doc;
}
