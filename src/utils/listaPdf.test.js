import { describe, expect, it } from 'vitest';
import { gerarPdfLista, nomeDaLista, resumoDaLista } from './listaPdf.js';

const cliente = (i, extra = {}) => ({
  contato_id: i, nome: `Cliente ${i}`, empresas: [`EMPRESA ${i} LTDA`], situacao: 'sem_retorno', motivo: 'cobrado e sem resposta',
  ultima: '08:48', do_cliente: 0, boletos: 1, ligacoes: 0, lig_atendidas: 0, atraso_qtd: 1, atraso_valor: 100, ...extra,
});

describe('PDF da lista de clientes cobrados', () => {
  it('resume só a lista exportada', () => {
    const s = resumoDaLista([
      cliente(1, { boletos: 2, atraso_valor: 3341.59 }),
      cliente(2, { situacao: 'pagou', do_cliente: 2, atraso_valor: 0 }),
      cliente(3, { situacao: 'prometeu', ligacoes: 2, lig_atendidas: 1, atraso_valor: null }),
    ]);
    expect(s).toMatchObject({ clientes: 3, boletos: 4, responderam: 2, atraso: 3341.59, clientesComAtraso: 1, ligacoes: 2, ligAtendidas: 1 });
    expect(s.porSituacao).toEqual({ sem_retorno: 1, pagou: 1, prometeu: 1 });
    expect(resumoDaLista([cliente(1, { atraso_valor: null })]).atraso).toBe(null);
  });

  it('nome do arquivo com a data do dia', () => {
    expect(nomeDaLista('2026-12-02')).toBe('ClientesCobrados-02-12-2026.pdf');
  });

  it('cabe em uma página com poucos clientes e continua nas seguintes com muitos', async () => {
    const base = { dia: '2026-12-02', filtro: 'Não responderam', atrasoEm: '2026-12-02T11:49:00Z', atrasoFonte: 'api', quem: 'Maria Clara' };
    const um = await gerarPdfLista({ ...base, clientes: [cliente(1)] });
    expect(um.getNumberOfPages()).toBe(1);
    expect(um.output().startsWith('%PDF')).toBe(true);
    const muitos = await gerarPdfLista({ ...base, clientes: Array.from({ length: 60 }, (_, i) => cliente(i, { motivo: 'disse que paga na sexta-feira depois de receber de um cliente grande' })) });
    expect(muitos.getNumberOfPages()).toBeGreaterThan(2);
  });
});
