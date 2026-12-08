// Dados inventados para os testes da importação (nunca dados reais do dono).

/** Monta PdfLine[] a partir de "texto@x | texto@x", uma string por linha. */
export function L(page, ...rows) {
  return rows.map((r) => ({
    page,
    cells: r.split(" | ").map((p) => {
      const at = p.lastIndexOf("@");
      return { s: p.slice(0, at), x: Number(p.slice(at + 1)) };
    }),
  }));
}

export const BRADESCO_CONTA = L(1,
  "Bradesco Celular@200",
  "Nome: MARIA TITULAR DA CONTA SILVA@200",
  "Extrato de: Agência: 1234 | Conta: 99999-9@46 | Folha: 1/1@518",
  "Data@46 | Histórico@111 | Docto.@305 | Crédito (R$)@385 | Débito (R$)@452 | Saldo (R$)@520",
  "PIX RECEBIDO@110",
  "09/11/2026@46 | 0652033@303 | 725,00@405 | 725,00@529",
  "REM: Fulano de Tal 09/11@110",
  "PIX ENVIADO@110",
  "0653297@303 | 725,00@469 | 0,00@537",
  "DES: MARIA TITULAR DA CO 09/11@110",
  "PAGTO ELETRON COBRANCA@110",
  "23/11/2026@46 | 0000016@303 | 2.310,68@463 | 3.372,32@523",
  "ADMINISTRADORA EXEMPLO@110",
  "PIX ENVIADO@110",
  "2247524@303 | 1.235,00@463 | 1.109,19@523",
  "DES: Beltrano Souza 22/11@110",
  "26/11/2026@46 | RENTAB.INVEST FACILCRED*@110 | 9937606@303 | 0,01@413 | 1.109,20@523",
  "Total@46 | 725,01@399 | 4.270,68@463 | 25,00@533",
);


export const INTER_CONTA = L(1,
  "Solicitado em:@457 | 08/12/2026 - 12h11@500",
  "MARIA TITULAR DA CONTA SILVA@39",
  "CPF/CNPJ:@39 | 000.000.000-00@81 | ,@137 | Instituição:@141 | Banco Inter@178",
  "Período:@39 | 01/12/2026 a 08/12/2026@69",
  "R$ 632,73@39 | R$ 632,73@120 | R$ 0,00@201",
  "1 de Dezembro de 2026@42 | Saldo do dia:@128 | R$ 996,38@172 | Valor@435 | Saldo por transação@479",
  'Pix enviado: "Cp :90400888-Fulano de Tal"@44 | -R$ 26,00@421 | R$ 996,38@518',
  "4 de Dezembro de 2026@42 | Saldo do dia:@128 | R$ 657,98@172",
  'Pagamento de Titulo: "BANCO BRADESCO S.A."@44 | -R$ 1.330,28@411 | -R$ 529,12@515',
  'Pix recebido: "Cp :02843443-EMPRESA EXEMPLO"@44 | R$ 2.246,00@413 | R$ 657,98@518',
  "SAC:@38 | 0800 940 9999@57 | De@385 | ciência@397",
);
