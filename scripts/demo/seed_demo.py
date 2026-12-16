"""Gera o SQL de dados fictícios da conta de demonstração do Zênite.

Tudo é inventado. O SQL só age na conta DEMO_EMAIL e para se ela já tiver lançamentos.
Uso: python scripts/demo/seed_demo.py .env.local <saida.sql> <e-mail da conta demo>
Depois: supabase db query --remote -f <saida.sql> (só com o OK do dono). Para refazer, apague antes os dados da conta demo.
"""
import json
import random
import secrets
import string
import subprocess
import sys
import uuid
from datetime import date, timedelta
from pathlib import Path

DEMO_EMAIL = sys.argv[3]
TODAY = date(2026, 12, 15)
START = date(2026, 9, 1)
rnd = random.Random(2026)


def q(s):
    return "null" if s is None else "'" + str(s).replace("'", "''") + "'"


def money(v):
    return f"{v:.2f}"


def add_months(d, n):
    m = d.month - 1 + n
    y = d.year + m // 12
    m = m % 12 + 1
    last = [31, 29 if y % 4 == 0 else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
    return date(y, m, min(d.day, last))


CAT = lambda n: f"(select id from categories where user_id=u and name={q(n)})"
BANK = lambda n: f"(select id from banks where user_id=u and name={q(n)})"
CARD = lambda n: f"(select id from credit_cards where user_id=u and name={q(n)})"
TCAT = lambda n: f"(select id from task_categories where user_id=u and name={q(n)})"

sql = []
S = sql.append

# ---------------- cadastros ----------------
categories = [
    ("Moradia", "home", "expense", 3200), ("Alimentação", "utensils", "expense", 1600),
    ("Transporte", "car", "expense", 600), ("Lazer", "gamepad-2", "expense", 700),
    ("Saúde", "heart-pulse", "expense", 600), ("Educação", "graduation-cap", "expense", None),
    ("Assinaturas", "repeat", "expense", 150), ("Compras", "shopping-cart", "expense", 800),
    ("Viagens", "plane", "expense", None), ("Pets", "dog", "expense", None),
    ("Outros", "tag", "expense", None),
    ("Salário", "briefcase", "income", None), ("Freelance", "laptop", "income", None),
    ("Investimentos", "trending-up", "income", None), ("Outras Receitas", "banknote", "income", None),
]
for n, ic, k, lim in categories:
    S(f"insert into categories (user_id,name,icon,kind,monthly_limit) values (u,{q(n)},{q(ic)},{q(k)},{lim if lim else 'null'});")

banks = [("Itaú", "bank:itau", 6200.00), ("Nubank", "bank:nubank", 1850.00),
         ("Inter", "bank:inter", 940.00), ("XP Investimentos", "bank:xp", 18500.00)]
bal = {}
for n, ic, ob in banks:
    S(f"insert into banks (user_id,name,icon,opening_balance) values (u,{q(n)},{q(ic)},{money(ob)});")
    bal[n] = ob

cards = {
    "Nubank Ultravioleta": dict(bank="Nubank", limit=12000, closing=3, due=10, color="#8b5cf6", network="mastercard", last4="4821", tier="black"),
    "Itaú Personnalité": dict(bank="Itaú", limit=9000, closing=25, due=5, color="#f97316", network="visa", last4="7350", tier="platinum"),
    "Inter Gold": dict(bank="Inter", limit=3500, closing=5, due=12, color="#f59e0b", network="mastercard", last4="1964", tier="gold"),
}
for n, c in cards.items():
    S(f"insert into credit_cards (user_id,name,bank_id,credit_limit,closing_day,due_day,color,network,holder,last4,tier) values "
      f"(u,{q(n)},{BANK(c['bank'])},{c['limit']},{c['closing']},{c['due']},{q(c['color'])},{q(c['network'])},'Pedro Victor',{q(c['last4'])},{q(c['tier'])});")

# ---------------- lançamentos ----------------
txs = []  # dicts


def tx(desc, amount, typ, d, cat=None, bank=None, card=None, **kw):
    t = dict(desc=desc, amount=round(amount, 2), type=typ, d=d, cat=cat, bank=bank, card=card,
             is_card_payment=False, is_transfer=False, group=None, n=1, k=1, tgroup=None,
             reviewed=True, source="manual", var=None)
    t.update(kw)
    txs.append(t)
    return t


months = [date(2026, 9, 1), date(2026, 10, 1), date(2026, 11, 1), date(2026, 12, 1)]


def on(m, day):
    d = date(m.year, m.month, day)
    return d if d <= TODAY else None


bill_tx = {}  # (bill, period) -> var
for m in months:
    p = m.isoformat()
    if d := on(m, 5):
        tx("Salário - Lumen Tecnologia", 9800, "income", d, "Salário", "Itaú")
    if d := on(m, 1):
        tx("Rendimento CDB XP", rnd.uniform(140, 175), "income", d, "Investimentos", "XP Investimentos")
    if d := on(m, 6):
        g = str(uuid.uuid4())
        tx("Transferência para o Nubank", 1500, "expense", d, None, "Itaú", is_transfer=True, tgroup=g)
        tx("Transferência para o Nubank", 1500, "income", d, None, "Nubank", is_transfer=True, tgroup=g)
        g = str(uuid.uuid4())
        tx("Transferência para o Inter", 1700, "expense", d, None, "Itaú", is_transfer=True, tgroup=g)
        tx("Transferência para o Inter", 1700, "income", d, None, "Inter", is_transfer=True, tgroup=g)
        g = str(uuid.uuid4())
        tx("Aporte mensal investimentos", 1200, "expense", d, None, "Itaú", is_transfer=True, tgroup=g)
        tx("Aporte mensal investimentos", 1200, "income", d, None, "XP Investimentos", is_transfer=True, tgroup=g)
    # contas fixas pagas (ligadas às contas a pagar)
    fixed = [("Aluguel", 2300, 10, "Moradia", "Itaú"), ("Condomínio", 480, 10, "Moradia", "Itaú"),
             ("Internet Vivo Fibra", 119.90, 12, "Moradia", "Inter"), ("Plano de celular", 59.90, 8, "Outros", "Inter"),
             ("Energia - Enel", None, 15, "Moradia", "Nubank"), ("Plano de saúde", 389, 20, "Saúde", "Itaú")]
    for name, val, day, cat, bank in fixed:
        d = on(m, day)
        if not d or (d == TODAY and name.startswith("Energia")):
            continue
        v = val if val else rnd.uniform(168, 236)
        t = tx(name, v, "expense", d, cat, bank)
        t["var"] = f"t_{len(txs)}"
        bill_tx[(name, p)] = t
    # freelance
    if m.month in (9, 11):
        tx("Projeto freelance - site institucional", 2400 if m.month == 9 else 3100, "income", date(m.year, m.month, 22), "Freelance", "Nubank")
    if m.month == 10:
        tx("Consultoria UX - Studio Lume", 1650, "income", date(2026, 10, 18), "Freelance", "Nubank")
    if m.month == 12:
        tx("Venda de bicicleta usada", 850, "income", date(2026, 12, 3), "Outras Receitas", "Nubank")
    if m.month == 11:
        tx("Reembolso de despesas - empresa", 412.30, "income", date(2026, 11, 14), "Outras Receitas", "Itaú")

# compras no cartão
mercados = ["Pão de Açúcar", "Assaí Atacadista", "Carrefour", "Hortifruti Natural da Terra", "Padaria Real"]
restaurantes = ["iFood *Burger King", "iFood *Sushi Kento", "Outback Steakhouse", "Coco Bambu", "Madero",
                "iFood *Pizzaria Bráz", "Starbucks", "Café Cultura", "Restaurante Oliva"]
lazer = [("Cinemark", 64), ("Ingresso Rápido - show", 280), ("Steam", 89.9), ("Livraria Cultura", 112),
         ("Parque Beto Carrero", 0), ("Bar do Zé", 96), ("Escape Room", 140)]
compras = [("Amazon.com.br", 0), ("Mercado Livre", 0), ("Renner", 0), ("Shopee", 0), ("Leroy Merlin", 0), ("Zara", 0)]
saude = [("Drogasil", 0), ("Droga Raia", 0), ("Clínica Sorriso - dentista", 250)]


def card_buy(desc, v, d, cat, card, **kw):
    return tx(desc, v, "expense", d, cat, None, card, **kw)


d = START
while d <= TODAY:
    wd = d.weekday()
    if wd in (5,) or rnd.random() < 0.12:
        card_buy(rnd.choice(mercados), rnd.uniform(90, 420), d, "Alimentação", rnd.choice(["Nubank Ultravioleta", "Itaú Personnalité"]))
    if rnd.random() < 0.32:
        card_buy(rnd.choice(restaurantes), rnd.uniform(28, 180), d, "Alimentação", rnd.choice(list(cards)))
    if rnd.random() < 0.38:
        card_buy("Uber *Trip", rnd.uniform(14, 48), d, "Transporte", "Nubank Ultravioleta")
    if rnd.random() < 0.07:
        card_buy("Posto Shell", rnd.uniform(180, 260), d, "Transporte", "Itaú Personnalité")
    if rnd.random() < 0.09:
        n, v = rnd.choice(lazer)
        card_buy(n, v or rnd.uniform(60, 220), d, "Lazer", rnd.choice(list(cards)))
    if rnd.random() < 0.08:
        n, v = rnd.choice(compras)
        card_buy(n, rnd.uniform(70, 390), d, "Compras", rnd.choice(list(cards)))
    if rnd.random() < 0.05:
        n, v = rnd.choice(saude)
        card_buy(n, v or rnd.uniform(35, 140), d, "Saúde", "Inter Gold")
    if rnd.random() < 0.03:
        card_buy("Petz", rnd.uniform(110, 260), d, "Pets", "Inter Gold")
    d += timedelta(days=1)

for m in months:
    for name, v, day, card in [("Netflix", 55.90, 7, "Nubank Ultravioleta"), ("Spotify", 21.90, 9, "Nubank Ultravioleta"),
                               ("Amazon Prime", 19.90, 14, "Itaú Personnalité"), ("ChatGPT Plus", 104.90, 16, "Itaú Personnalité"),
                               ("iCloud+", 14.90, 2, "Inter Gold")]:
        if dd := on(m, day):
            card_buy(name, v, dd, "Assinaturas", card)
    if dd := on(m, 4):
        card_buy("Smart Fit", 129.90, dd, "Saúde", "Inter Gold")
    if dd := on(m, 11):
        card_buy("Alura - assinatura", 99.90, dd, "Educação", "Nubank Ultravioleta")

# parceladas (todas as parcelas, como o app grava)
for desc, total, n, d0, cat, card in [
    ("iPhone 16", 6599.04, 12, date(2026, 9, 14), "Compras", "Nubank Ultravioleta"),
    ("Sofá retrátil - Tok&Stok", 2890.00, 10, date(2026, 9, 2), "Moradia", "Inter Gold"),
    ("Passagens Latam - Florianópolis", 1874.40, 6, date(2026, 11, 8), "Viagens", "Itaú Personnalité"),
    ("Curso de inglês - Wizard", 1782.00, 6, date(2026, 10, 20), "Educação", "Itaú Personnalité"),
    ("Air Fryer Philco", 479.70, 3, date(2026, 12, 1), "Compras", "Nubank Ultravioleta"),
]:
    g = str(uuid.uuid4())
    for k in range(1, n + 1):
        card_buy(f"{desc} ({k}/{n})", total / n, add_months(d0, k - 1), cat, card, group=g, n=n, k=k)

# estorno no cartão
tx("Estorno Amazon.com.br", 129.90, "income", date(2026, 11, 21), "Compras", None, "Itaú Personnalité")

# para revisar (vieram de um extrato e ainda sem categoria)
for desc, v, dd, bank in [("PIX ENVIADO - MARIA S", 85.00, date(2026, 12, 13), "Nubank"),
                          ("COMPRA CARTAO DEB - LOJA 2291", 42.50, date(2026, 12, 14), "Inter"),
                          ("PIX RECEBIDO - LUCAS A", 150.00, date(2026, 12, 14), "Nubank")]:
    tx(desc, v, "income" if "RECEBIDO" in desc else "expense", dd, None, bank, reviewed=False, source="ofx")


# pagamentos de fatura: fecha cada fatura vencida até hoje e paga pelo banco do cartão
def due_of(card, d):
    c = cards[card]
    close_m = date(d.year, d.month, 1) if d.day <= c["closing"] else add_months(date(d.year, d.month, 1), 1)
    due_m = close_m if c["closing"] < c["due"] else add_months(close_m, 1)
    return date(due_m.year, due_m.month, c["due"])


inv = {}
for t in txs:
    if t["card"] and not t["is_card_payment"]:
        key = (t["card"], due_of(t["card"], t["d"]))
        inv[key] = inv.get(key, 0) + (-t["amount"] if t["type"] == "income" else t["amount"])
for (card, due), total in sorted(inv.items(), key=lambda x: x[0][1]):
    if due <= TODAY:
        tx(f"Pagamento de fatura - {card}", total, "expense", due, None, cards[card]["bank"], card, is_card_payment=True)

# ---------------- grava lançamentos ----------------
declares = []
for t in txs:
    cols = "user_id,description,amount,type,category_id,bank_id,card_id,is_card_payment,occurred_on,purchase_group,installments,installment_no,is_transfer,transfer_group,source,reviewed"
    vals = (f"u,{q(t['desc'])},{money(t['amount'])},{q(t['type'])},{CAT(t['cat']) if t['cat'] else 'null'},"
            f"{BANK(t['bank']) if t['bank'] else 'null'},{CARD(t['card']) if t['card'] else 'null'},{str(t['is_card_payment']).lower()},"
            f"{q(t['d'].isoformat())},{q(t['group']) + '::uuid' if t['group'] else 'null'},{t['n']},{t['k']},{str(t['is_transfer']).lower()},"
            f"{q(t['tgroup']) + '::uuid' if t['tgroup'] else 'null'},{q(t['source'])},{str(t['reviewed']).lower()}")
    if t["var"]:
        declares.append(t["var"])
        S(f"insert into transactions ({cols}) values ({vals}) returning id into {t['var']};")
    else:
        S(f"insert into transactions ({cols}) values ({vals});")
    if t["bank"] and t["d"] <= TODAY:
        bal[t["bank"]] += t["amount"] if t["type"] == "income" else -t["amount"]

# ---------------- contas a pagar e a receber ----------------
bills = [
    ("Aluguel", 2300, "expense", "Moradia", "Itaú", "monthly", date(2026, 9, 10)),
    ("Condomínio", 480, "expense", "Moradia", "Itaú", "monthly", date(2026, 9, 10)),
    ("Internet Vivo Fibra", 119.90, "expense", "Moradia", "Inter", "monthly", date(2026, 9, 12)),
    ("Plano de celular", 59.90, "expense", "Outros", "Inter", "monthly", date(2026, 9, 8)),
    ("Energia - Enel", 210, "expense", "Moradia", "Nubank", "monthly", date(2026, 9, 15)),
    ("Plano de saúde", 389, "expense", "Saúde", "Itaú", "monthly", date(2026, 9, 20)),
    ("IPVA 2027 - cota única", 1486.20, "expense", "Transporte", "Itaú", "once", date(2027, 1, 20)),
    ("Seguro do carro", 2140.00, "expense", "Transporte", "Itaú", "yearly", date(2026, 12, 28)),
    ("Mensalidade pós-graduação", 690, "expense", "Educação", "Nubank", "monthly", date(2027, 1, 10)),
    ("Projeto app - Studio Lume", 3800, "income", "Freelance", "Nubank", "once", date(2026, 12, 22)),
    ("Aluguel da sala comercial", 1250, "income", "Outras Receitas", "Itaú", "monthly", date(2026, 12, 18)),
    ("Lucas - empréstimo", 500, "income", "Outras Receitas", "Nubank", "once", date(2026, 12, 28)),
    ("13º salário - 2ª parcela", 4900, "income", "Salário", "Itaú", "once", date(2026, 12, 20)),
]
for desc, v, typ, cat, bank, rep, due in bills:
    S(f"insert into bills (user_id,description,amount,type,category_id,bank_id,repeat,due_date) values "
      f"(u,{q(desc)},{money(v)},{q(typ)},{CAT(cat)},{BANK(bank)},{q(rep)},{q(due.isoformat())});")
for (name, period), t in bill_tx.items():
    S(f"insert into bill_payments (user_id,bill_id,period,transaction_id,auto) values "
      f"(u,(select id from bills where user_id=u and description={q(name)}),{q(period)},{t['var']},false);")

# ---------------- agenda ----------------
EVC = {"Trabalho": "#3b82f6", "Pessoal": "#10b981", "Saúde": "#ef4444", "Estudos": "#f59e0b", "Finanças": "#8b5cf6", "Lazer": "#ec4899"}


def ev(title, cat, d, h=None, dur=60, desc=None, rep="none", rem=15, all_day=False, end_day=None):
    if all_day:  # vários dias: grava com horário, como o app faz
        s = f"{d.isoformat()}T06:00:00-03:00"
        e = f"{(end_day or d).isoformat()}T20:00:00-03:00"
        all_day = False
    else:
        hh, mm = h
        s = f"{d.isoformat()}T{hh:02d}:{mm:02d}:00-03:00"
        em = hh * 60 + mm + dur
        e = f"{d.isoformat()}T{em // 60:02d}:{em % 60:02d}:00-03:00"
    S(f"insert into events (user_id,title,description,starts_at,ends_at,all_day,color,category,repeat,reminder_minutes) values "
      f"(u,{q(title)},{q(desc)},{q(s)},{q(e)},{str(all_day).lower()},{q(EVC[cat])},{q(cat)},{q(rep)},{rem if rem is not None else 'null'});")


D = lambda m, dd, y=2026: date(y, m, dd)
# recorrentes
ev("Reunião semanal da equipe", "Trabalho", D(11, 2), (9, 30), 60, "Pauta: status das entregas e bloqueios", "weekly", 15)
ev("Aula de inglês", "Estudos", D(11, 3), (19, 0), 90, "Wizard - unidade Centro", "weekly", 30)
ev("Futebol com a galera", "Lazer", D(11, 5), (20, 0), 120, "Quadra do Clube Atlético", "weekly", 60)
ev("Revisar orçamento do mês", "Finanças", D(10, 1), (21, 0), 30, "Conferir faturas e contas a pagar no Zênite", "monthly", 60)
ev("Pilates", "Saúde", D(11, 4), (7, 0), 60, None, "weekly", 30)
# avulsos
items = [
    ("1:1 com a gestora", "Trabalho", D(11, 24), (14, 0), 45, None),
    ("Consulta - dermatologista", "Saúde", D(11, 26), (10, 30), 40, "Dra. Helena Prado - trazer exames"),
    ("Jantar com a Ana", "Pessoal", D(11, 28), (20, 0), 120, "Restaurante Oliva"),
    ("Workshop de design de produto", "Estudos", D(11, 30), (9, 0), 240, "Online, link no e-mail"),
    ("Apresentação dos resultados do trimestre", "Trabalho", D(12, 1), (15, 0), 90, "Sala Paraná, levar notebook"),
    ("Exame de sangue (jejum)", "Saúde", D(12, 2), (7, 30), 30, "Laboratório Fleury"),
    ("Corte de cabelo", "Pessoal", D(12, 3), (18, 30), 45, None),
    ("Reunião com o contador", "Finanças", D(12, 4), (11, 0), 60, "Planejamento do IR 2027"),
    ("Show - Coldplay tribute", "Lazer", D(12, 5), (21, 0), 180, "Ópera de Arame"),
    ("Call com cliente - Studio Lume", "Trabalho", D(12, 8), (10, 0), 60, "Aprovação do protótipo"),
    ("Dentista - limpeza", "Saúde", D(12, 9), (16, 0), 45, "Clínica Sorriso"),
    ("Entrega do projeto Lume", "Trabalho", D(12, 11), (18, 0), 30, None),
    ("Cinema com os amigos", "Lazer", D(12, 12), (19, 30), 150, "Cinemark Barigui"),
    ("Mentoria de carreira", "Estudos", D(12, 14), (19, 0), 60, None),
    ("Revisão do carro - 30 mil km", "Pessoal", D(12, 15), (8, 0), 120, "Concessionária Toyota"),
    ("Planejamento de 2027 com o time", "Trabalho", D(12, 15), (14, 0), 120, None),
    ("Nutricionista - retorno", "Saúde", D(12, 16), (17, 30), 50, "Levar diário alimentar"),
    ("Pagar seguro do carro", "Finanças", D(12, 17), (9, 0), 15, None),
    ("Confraternização da empresa", "Trabalho", D(12, 18), (19, 0), 240, "Espaço Villa Bella"),
    ("Prova de certificação AWS", "Estudos", D(12, 19), (9, 0), 180, "Centro Pearson VUE"),
    ("Amigo secreto da família", "Pessoal", D(12, 20), (13, 0), 240, "Casa da vó"),
    ("Compras de Natal", "Pessoal", D(12, 21), (15, 0), 180, "Shopping Pátio Batel"),
    ("Receber pagamento do Studio Lume", "Finanças", D(12, 22), (10, 0), 15, None),
    ("Ceia de Natal", "Pessoal", D(12, 24), (20, 0), 240, "Na casa dos meus pais"),
    ("Vôo para Florianópolis", "Lazer", D(12, 27), (7, 40), 75, "LATAM LA3301 - check-in pelo app"),
    ("Passeio de barco - Ilha do Campeche", "Lazer", D(12, 29), (9, 0), 360, None),
    ("Festa de Réveillon - Jurerê", "Lazer", D(12, 31), (22, 0), 120, None),
    ("Vôo de volta", "Lazer", D(1, 2, 2027), (18, 10), 75, "LATAM LA3308"),
    ("Retorno ao trabalho - kickoff 2027", "Trabalho", D(1, 5, 2027), (9, 0), 120, None),
    ("Check-up anual", "Saúde", D(1, 7, 2027), (8, 0), 120, "Hospital Marcelino Champagnat"),
    ("Matrícula da pós-graduação", "Estudos", D(1, 8, 2027), (14, 0), 60, "PUC - levar documentos"),
    ("Aniversário do Rafael", "Pessoal", D(1, 10, 2027), (19, 0), 180, "Bar Lado B"),
    ("Pagar IPVA", "Finanças", D(1, 15, 2027), (9, 0), 15, "Cota única com desconto"),
    ("Sprint review", "Trabalho", D(1, 16, 2027), (16, 0), 60, None),
    ("Início das aulas da pós", "Estudos", D(1, 18, 2027), (19, 0), 180, None),
    ("Trilha no Pico do Marumbi", "Lazer", D(1, 23, 2027), (6, 0), 480, "Levar água e lanche"),
    ("Oftalmologista", "Saúde", D(1, 26, 2027), (15, 30), 40, None),
    ("Revisão de metas financeiras", "Finanças", D(1, 30, 2027), (10, 0), 60, None),
    ("Visita ao apartamento novo", "Pessoal", D(11, 21), (10, 0), 60, "Corretora Juliana"),
    ("Hackathon interno", "Trabalho", D(11, 19), (9, 0), 480, None),
    ("Palestra: IA no dia a dia", "Estudos", D(11, 17), (19, 30), 90, None),
]
for t, c, dd, h, dur, desc in items:
    ev(t, c, dd, h, dur, desc)
# o formulário do app não cria evento de dia inteiro, então tudo aqui tem horário
ev("Almoço de aniversário da mãe", "Pessoal", D(12, 23), (12, 0), 150, rem=1440)
ev("Almoço de Natal", "Pessoal", D(12, 25), (12, 30), 180, rem=None)
ev("Férias em Florianópolis", "Lazer", D(12, 27), all_day=True, end_day=D(1, 2, 2027), rem=None)
ev("Almoço de Ano Novo", "Pessoal", D(1, 1, 2027), (13, 0), 180, rem=None)
ev("Dia de folga (banco de horas)", "Trabalho", D(12, 26), (8, 0), 600, rem=None)

# ---------------- tarefas ----------------
tcats = [("Trabalho", "#3b82f6"), ("Pessoal", "#10b981"), ("Estudos", "#f59e0b"), ("Casa", "#8b5cf6"), ("Saúde", "#ef4444")]
for n, c in tcats:
    S(f"insert into task_categories (user_id,name,color) values (u,{q(n)},{q(c)});")
tasks = [
    ("Finalizar relatório de resultados", "Consolidar os números de novembro e enviar à diretoria", "in_progress", "high", D(12, 16), "18:00", "Trabalho", 60),
    ("Revisar proposta do Studio Lume", None, "pending", "high", D(12, 15), "16:00", "Trabalho", 30),
    ("Responder e-mails pendentes", None, "pending", "medium", D(12, 15), None, "Trabalho", None),
    ("Preparar slides do planejamento 2027", "Metas, orçamento e cronograma", "pending", "medium", D(12, 17), None, "Trabalho", None),
    ("Atualizar documentação da API", None, "pending", "low", D(12, 22), None, "Trabalho", None),
    ("Comprar presentes de Natal", "Mãe, pai, Ana, amigo secreto", "in_progress", "high", D(12, 21), None, "Pessoal", None),
    ("Agendar revisão da bicicleta", None, "pending", "low", None, None, "Pessoal", None),
    ("Renovar a CNH", "Exame médico + taxa no Detran", "pending", "medium", D(12, 12), None, "Pessoal", 1440),
    ("Fazer check-in do vôo", None, "pending", "medium", D(12, 26), "08:00", "Pessoal", 0),
    ("Estudar para a certificação AWS", "Simulados 3 e 4", "in_progress", "high", D(12, 18), "20:00", "Estudos", 30),
    ("Ler 'Hábitos Atômicos' cap. 8 a 12", None, "pending", "low", D(12, 20), None, "Estudos", None),
    ("Enviar documentos da pós", None, "pending", "medium", D(1, 5, 2027), None, "Estudos", None),
    ("Trocar o filtro do purificador", None, "pending", "low", D(12, 19), None, "Casa", None),
    ("Pagar seguro do carro", None, "pending", "high", D(12, 28), None, "Casa", 1440),
    ("Organizar o armário", None, "pending", "low", None, None, "Casa", None),
    ("Marcar dentista para fevereiro", None, "pending", "low", D(1, 15, 2027), None, "Saúde", None),
    ("Beber 2L de água por dia", None, "in_progress", "medium", None, None, "Saúde", None),
    # concluídas
    ("Enviar nota fiscal do freelance", None, "completed", "high", D(12, 1), None, "Trabalho", None),
    ("Configurar o Zênite com minhas contas", None, "completed", "medium", D(11, 20), None, "Pessoal", None),
    ("Pagar condomínio de dezembro", None, "completed", "high", D(12, 10), None, "Casa", None),
    ("Agendar exame de sangue", None, "completed", "medium", D(11, 28), None, "Saúde", None),
    ("Entregar o projeto Lume", None, "completed", "high", D(12, 11), "18:00", "Trabalho", None),
    ("Concluir módulo 5 do curso de inglês", None, "completed", "medium", D(12, 6), None, "Estudos", None),
    ("Comprar ração do Thor", None, "completed", "low", D(12, 7), None, "Casa", None),
    ("Reservar hotel em Florianópolis", None, "completed", "high", D(11, 10), None, "Pessoal", None),
]
for i, (t, desc, st, pr, due, tm, cat, rem) in enumerate(tasks):
    S(f"insert into tasks (user_id,title,description,status,priority,due_on,due_time,category_id,reminder_minutes,position) values "
      f"(u,{q(t)},{q(desc)},{q(st)},{q(pr)},{q(due.isoformat()) if due else 'null'},{q(tm)},{TCAT(cat)},{rem if rem is not None else 'null'},{i});")


# ---------------- senhas (fictícias, cifradas como o app faz) ----------------
def pw(n=14):
    al = string.ascii_letters + string.digits + "!@#$%&*"
    while True:
        s = "".join(secrets.choice(al) for _ in range(n))
        if any(c.isdigit() for c in s) and any(c in "!@#$%&*" for c in s):
            return s


pwds = [
    ("Netflix", "pedro.demo@exemplo.com.br", "https://www.netflix.com", "Plano Padrão, perfil compartilhado com a Ana"),
    ("Spotify", "pedro.demo@exemplo.com.br", "https://www.spotify.com", None),
    ("Amazon", "pedro.demo@exemplo.com.br", "https://www.amazon.com.br", "Prime ativo até 03/2027"),
    ("iFood", "pedro.demo@exemplo.com.br", "https://www.ifood.com.br", None),
    ("Instagram", "@pedro.demo", "https://www.instagram.com", "Autenticação em 2 fatores ligada"),
    ("LinkedIn", "pedro.demo@exemplo.com.br", "https://www.linkedin.com", None),
    ("GitHub", "pedro-demo", "https://github.com", "Chave SSH no notebook do trabalho"),
    ("Uber", "(41) 90000-0000", "https://www.uber.com", None),
    ("Disney+", "pedro.demo@exemplo.com.br", "https://www.disneyplus.com", None),
    ("Notion", "pedro.demo@exemplo.com.br", "https://www.notion.so", "Workspace pessoal e do time"),
    ("Wi-Fi de casa", "Rede: Casa_5G", None, "Roteador na sala, atrás da TV"),
    ("Portal da faculdade", "2027104455", "https://portal.exemplo.edu.br", "Matrícula da pós"),
    ("Steam", "pedrodemo_gamer", "https://store.steampowered.com", None),
    ("Canva", "pedro.demo@exemplo.com.br", "https://www.canva.com", "Plano Pro"),
]
plains = [pw() for _ in pwds]
enc = json.loads(subprocess.run(["node", str(Path(__file__).with_name("enc.mjs")), sys.argv[1]],
                                input=json.dumps(plains), capture_output=True, text=True, check=True).stdout)
for (title, user, url, notes), e in zip(pwds, enc):
    S(f"insert into passwords (user_id,title,username,secret,url,notes) values (u,{q(title)},{q(user)},{q(e)},{q(url)},{q(notes)});")

# ---------------- monta o bloco ----------------
head = [
    "do $$",
    "declare",
    f"  u uuid := (select id from auth.users where email = {q(DEMO_EMAIL)});",
] + [f"  {v} bigint;" for v in declares] + [
    "begin",
    "  if u is null then raise exception 'conta demo não encontrada'; end if;",
    "  if exists (select 1 from transactions where user_id = u) or exists (select 1 from events where user_id = u) "
    "then raise exception 'conta demo já tem dados'; end if;",
]
out = "\n".join(head + ["  " + s for s in sql] + ["end $$;"])
Path(sys.argv[2]).write_text(out, encoding="utf-8")
print("lançamentos:", len(txs), "| eventos+tarefas+senhas ok | bytes:", len(out.encode()))
print("saldos finais:", {k: round(v, 2) for k, v in bal.items()})
inv_open = {}
for (card, due), total in inv.items():
    if due > TODAY:
        inv_open.setdefault(card, []).append((due.isoformat(), round(total, 2)))
print("faturas futuras:", {k: sorted(v)[:2] for k, v in inv_open.items()})
