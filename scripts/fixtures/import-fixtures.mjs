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
  "DES: MARIA TITULAR DA CONT 09/11@110",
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

export const BRADESCO_CARTAO = [
  ...L(1,
    "Fatura Mensal@54",
    "Total de fatura@50 | Vencimento@177 | Limite de compras@285",
    "R$ 517,15@65 | 08/01/2027@180 | R$ 8.300,00@307",
  ),
  ...L(2,
    "Número do Cartão@40 | 4532 XXXX XXXX 1111@130",
    "Data@45 | Histórico de Lançamentos@67 | Cidade@204 | US$@253 | R$@332 | Limites@365",
    "06/12@45 | PAG BOLETO BANCARIO@74 | 1.225,59 -@321 | Total@401",
    "MARIA TITULAR@45 | Cartão@210 | 4532 XXXX XXXX 1111@232",
    "04/03@45 | LOJA EXEMPLO@67 | 09/10@115 | JOINVILLE@205 | 298,95@326 | Compras@364 | R$ 8.300,00@401",
    "31/12@45 | CEA MODAS 0247 RIO G01/02@67 | DE DO SUL@205 | 65,00@329",
    "02/01@45 | 99@67 | SAO PAULO@205 | 7,20@332",
    "Total para MARIA TITULAR@45 | 371,15@318",
    "MARIA TITULAR@45 | Cartão@210 | 4532 XXXX XXXX 2222@232",
    "01/10@45 | LOJA DOIS 02/06@67 | JOINVILLE@205 | 146,00@326",
    "Total da fatura em real@45 | 517,15@317",
  ),
];


export const INTER_CARTAO = [
  ...L(1,
    "Resumo da fatura@336",
    "Data de Vencimento@328",
    "Este é o valor que você precisa pagar nesse mês@52 | 12/12/2026@328",
  ),
  ...L(3,
    "Fatura atual@30 | R$@373 | 382,89@385",
    "MARIA TITULAR DA SILVA@208",
    "2306****1111@256 | 12/12/2026@328 | R$@387 | 382,89@395",
    "Despesas da fatura@18",
    "CARTÃO@24 | 2306****1111@57",
    "08 de jul. 2026@24 | LOJA EXEMPLO@77 | (Parcela 05 de 12)@138 | -@300 | R$ 185,69@392",
    "11 de nov. 2026@24 | PAGAMENTO ON LINE@77 | -@300 | + R$ 1.798,92@380",
    "Total CARTÃO@24 | 2306****1111@64 | R$@392 | 185,69@401",
    "CARTÃO@24 | 2306****2222@57",
    "05 de nov. 2026@24 | DL *UberRides@77 | -@300 | R$ 5,32@400",
    "01 de dez. 2026@24 | IFD*IFOOD CLUB@77 | -@300 | R$ 191,88@396",
  ),
  ...L(6,
    "Próxima fatura@237",
    "08 de jan. 2027@24 | NAO ENTRA@77 | R$ 10,00@392",
  ),
];

export const CATS = [
  { id: 1, name: "Alimentação", kind: "expense" },
  { id: 2, name: "Transporte", kind: "expense" },
  { id: 3, name: "Lazer", kind: "expense" },
  { id: 4, name: "Outras Receitas", kind: "income" },
];
