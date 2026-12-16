# Gera a migração 0030 com a ampliação da lista base de exercícios.
# Formato: "Nome;EQ;músculo;secundários;tipo?"  EQ: B D M C S P K W O
# Tipo padrão: peso do corpo = reps, resto = weight_reps. ";w" ou ";r" força.
import io, re, sys

EQ = {"B": ("barbell", "Barra"), "D": ("dumbbell", "Halter"), "M": ("machine", "Máquina"),
      "C": ("cable", "Polia"), "S": ("smith", "Smith"), "P": ("plate", "Anilha"),
      "K": ("kettlebell", "Kettlebell"), "W": ("bodyweight", "Peso do corpo"), "O": ("other", "Outro")}
MUSCLES = {"chest", "lats", "traps", "lower_back", "shoulders", "biceps", "triceps", "forearms", "abs",
           "quads", "hamstrings", "glutes", "calves", "adductors", "abductors"}
TITLES = {"chest": "Peito", "lats": "Dorsais", "traps": "Trapézio", "lower_back": "Lombar", "shoulders": "Ombros",
          "biceps": "Bíceps", "triceps": "Tríceps", "forearms": "Antebraços", "abs": "Abdômen", "quads": "Quadríceps",
          "hamstrings": "Posteriores de coxa", "glutes": "Glúteos", "calves": "Panturrilhas", "adductors": "Adutores",
          "abductors": "Abdutores"}

LIST = r"""
# chest
Supino Reto Pegada Neutra;D;chest;triceps,shoulders
Supino Inclinado Pegada Neutra;D;chest;shoulders,triceps
Supino Declinado;S;chest;triceps
Supino no Chão;B;chest;triceps
Supino no Chão;D;chest;triceps
Supino Guilhotina;B;chest;shoulders,triceps
Supino Reto Unilateral;M;chest;triceps,shoulders
Supino Inclinado Unilateral;M;chest;shoulders,triceps
Supino Articulado;M;chest;triceps,shoulders
Supino Inclinado Articulado;M;chest;shoulders,triceps
Supino Reto;C;chest;triceps,shoulders
Supino Inclinado;C;chest;shoulders,triceps
Crossover Médio;C;chest;shoulders
Crossover Unilateral;C;chest;shoulders
Crossover Alto;C;chest;shoulders
Crucifixo Inclinado;C;chest;shoulders
Crucifixo Unilateral;C;chest;shoulders
Crucifixo Declinado;D;chest;shoulders
Pullover;B;chest;lats,triceps
Svend Press;P;chest;shoulders
Mergulho para Peito;W;chest;triceps,shoulders
Mergulho;M;chest;triceps,shoulders
Flexão Aberta;W;chest;triceps,shoulders
Flexão de Joelhos;W;chest;triceps,shoulders
Flexão Explosiva;W;chest;triceps,shoulders
Flexão Arqueiro;W;chest;triceps,shoulders
Flexão com Peso;P;chest;triceps,shoulders;w
Flexão com Pés Elevados;W;chest;shoulders,triceps
Flexão Suspensa;O;chest;triceps,shoulders,abs;r
# lats
Remada Curvada Supinada;B;lats;biceps,traps
Remada Pendlay;B;lats;traps,biceps,lower_back
Remada Landmine;B;lats;traps,biceps
Remada Cavalinho;M;lats;traps,biceps
Remada Apoiada no Banco;D;lats;traps,biceps
Remada Serrote;D;lats;traps,biceps
Remada Curvada Pegada Neutra;D;lats;traps,biceps
Remada Renegada;D;lats;abs,biceps
Remada Unilateral;K;lats;traps,biceps
Remada Baixa Pegada Aberta;C;lats;traps,biceps
Remada Baixa Pegada Supinada;C;lats;biceps,traps
Remada Baixa com Corda;C;lats;traps,biceps
Remada Unilateral;M;lats;traps,biceps
Remada Articulada;M;lats;traps,biceps
Remada Baixa;M;lats;traps,biceps
Puxada Frontal Pegada Neutra;C;lats;biceps
Puxada Frontal Pegada Aberta;C;lats;biceps
Puxada Atrás da Nuca;C;lats;biceps,shoulders
Puxada com Triângulo;C;lats;biceps
Puxada Articulada;M;lats;biceps
Puxada Unilateral;M;lats;biceps
Puxada Supinada;M;lats;biceps
Pullover;M;lats;chest
Pulldown com Corda;C;lats;triceps
Barra Fixa Pegada Neutra;W;lats;biceps
Barra Fixa Pegada Aberta;W;lats;biceps
Barra Fixa com Peso;P;lats;biceps;w
Barra Fixa Assistida;M;lats;biceps
Barra Fixa Negativa;W;lats;biceps
Remada Suspensa;O;lats;biceps,traps;r
# traps
Encolhimento;K;traps;forearms
Encolhimento;C;traps;forearms
Encolhimento Atrás do Corpo;B;traps;forearms
Encolhimento Atrás do Corpo;S;traps;forearms
Encolhimento Sentado;D;traps;forearms
Remada Alta;D;traps;shoulders
Remada Alta;S;traps;shoulders
Puxada Alta para Trapézio;C;traps;shoulders
Y no Banco Inclinado;D;traps;shoulders
Encolhimento Unilateral;D;traps;forearms
# lower_back
Levantamento Terra;D;lower_back;hamstrings,glutes,traps
Levantamento Terra;K;lower_back;hamstrings,glutes
Levantamento Terra no Trap Bar;O;lower_back;quads,glutes,hamstrings
Levantamento Terra com Déficit;B;lower_back;hamstrings,glutes,traps
Rack Pull;B;lower_back;traps,glutes
Bom Dia;S;lower_back;hamstrings,glutes
Hiperextensão Lombar;M;lower_back;glutes,hamstrings
Extensão Lombar Sentado;M;lower_back;glutes
Perdigueiro;W;lower_back;glutes,abs
# shoulders
Desenvolvimento Sentado;B;shoulders;triceps
Desenvolvimento por Trás da Nuca;B;shoulders;triceps
Desenvolvimento Militar em Pé;B;shoulders;triceps,abs
Push Press;B;shoulders;triceps,quads
Desenvolvimento Unilateral;D;shoulders;triceps,abs
Desenvolvimento em Pé;D;shoulders;triceps,abs
Desenvolvimento Pegada Neutra;D;shoulders;triceps
Desenvolvimento Articulado;M;shoulders;triceps
Desenvolvimento Landmine;B;shoulders;chest,triceps
Elevação Lateral Sentado;D;shoulders;traps
Elevação Lateral Inclinado;D;shoulders;traps
Elevação Lateral Unilateral;C;shoulders;traps
Elevação Lateral Atrás do Corpo;C;shoulders;traps
Elevação Lateral Deitado;D;shoulders;traps
Elevação Frontal;B;shoulders;chest
Elevação Frontal Pegada Neutra;D;shoulders;chest
Elevação Frontal Alternada;D;shoulders;chest
Elevação Frontal com Corda;C;shoulders;chest
Crucifixo Inverso Sentado;D;shoulders;traps
Crucifixo Inverso Deitado no Banco Inclinado;D;shoulders;traps
Crucifixo Inverso Unilateral;C;shoulders;traps
Face Pull Ajoelhado;C;shoulders;traps
Remada para Deltoide Posterior;D;shoulders;traps,lats
Remada para Deltoide Posterior;M;shoulders;traps,lats
Rotação Externa;C;shoulders;
Rotação Externa;D;shoulders;
Flexão Pike;W;shoulders;triceps
Flexão em Parada de Mão;W;shoulders;triceps
Levantamento Turco;K;shoulders;abs,glutes
Elevação em Y;C;shoulders;traps
# biceps
Rosca Direta Pegada Aberta;B;biceps;forearms
Rosca Direta Pegada Fechada;B;biceps;forearms
Rosca Spider;B;biceps;forearms
Rosca Spider;D;biceps;forearms
Rosca Arrastada;B;biceps;forearms
Rosca Direta;D;biceps;forearms
Rosca Simultânea;D;biceps;forearms
Rosca Zottman;D;biceps;forearms
Rosca Martelo Cruzada;D;biceps;forearms
Rosca Martelo Inclinada;D;biceps;forearms
Rosca Scott Unilateral;D;biceps;forearms
Rosca Scott;C;biceps;forearms
Rosca Scott Barra W;B;biceps;forearms
Rosca Concentrada;C;biceps;forearms
Rosca Unilateral;C;biceps;forearms
Rosca com Corda;C;biceps;forearms
Rosca Bayesiana;C;biceps;
Rosca Direta;M;biceps;forearms
Rosca Unilateral;M;biceps;forearms
Rosca Inclinada Alternada;D;biceps;forearms
Barra Fixa Supinada com Peso;P;biceps;lats;w
# triceps
Tríceps Testa Barra W;B;triceps;
Tríceps Testa;C;triceps;
Tríceps Testa Inclinado;D;triceps;
Tríceps Testa Unilateral;D;triceps;
Tríceps Francês;B;triceps;
Tríceps Francês Unilateral;D;triceps;
Tríceps Francês com Corda;C;triceps;
Tríceps Francês Unilateral;C;triceps;
Tríceps Pulley Unilateral;C;triceps;
Tríceps Pulley Pegada Inversa;C;triceps;
Tríceps Pulley com Barra V;C;triceps;
Tríceps Cruzado;C;triceps;
Tríceps Mergulho;M;triceps;chest,shoulders
Tríceps Francês;M;triceps;
Supino Fechado;D;triceps;chest
Supino Fechado;S;triceps;chest
Tríceps JM Press;B;triceps;chest
Tríceps Tate Press;D;triceps;chest
Flexão Diamante;W;triceps;chest,shoulders
Mergulho no Banco com Peso;P;triceps;chest,shoulders;w
Paralelas com Peso;P;triceps;chest,shoulders;w
Mergulho Assistido;M;triceps;chest,shoulders
# forearms
Rosca de Punho;C;forearms;
Rosca de Punho Inversa;D;forearms;
Rosca de Punho Inversa;C;forearms;
Rosca de Punho Atrás do Corpo;B;forearms;
Rosca Inversa;C;forearms;biceps
Rosca Inversa Barra W;B;forearms;biceps
Rosca Inversa;D;forearms;biceps
Enrolador de Punho;O;forearms;
# abs
Abdominal Supra com Peso;P;abs;;w
Abdominal Declinado;W;abs;
Abdominal Canivete;W;abs;
Abdominal Vela;W;abs;
Abdominal Tesoura;W;abs;
Abdominal Escalador;W;abs;shoulders
Abdominal Lateral;W;abs;
Abdominal na Bola;O;abs;;r
Abdominal Infra no Banco;W;abs;
Abdominal Infra na Paralela;W;abs;
Elevação de Joelhos na Barra;W;abs;forearms
Elevação de Joelhos na Paralela;W;abs;
Toque nos Pés na Barra;W;abs;lats,forearms
Abdominal Oblíquo;C;abs;
Rotação de Tronco;C;abs;
Lenhador Alto;C;abs;shoulders
Lenhador Baixo;C;abs;shoulders
Pallof Press;C;abs;
Abdominal Oblíquo;M;abs;
Rotação de Tronco;M;abs;
Flexão Lateral de Tronco;D;abs;
Giro Russo;D;abs;
Giro Russo;W;abs;
Roda Abdominal em Pé;O;abs;lats,shoulders;r
Abdominal Dragon Flag;W;abs;
Abdominal Hollow Rock;W;abs;
Abdominal Limpador de Para-brisa;W;abs;
Abdominal Landmine;B;abs;shoulders
# quads
Agachamento Pausado;B;quads;glutes,hamstrings
Agachamento Box;B;quads;glutes,hamstrings
Agachamento Zercher;B;quads;glutes,abs
Agachamento Búlgaro;B;quads;glutes,hamstrings
Agachamento Búlgaro;W;quads;glutes
Agachamento Frontal;S;quads;glutes
Agachamento Frontal;D;quads;glutes
Agachamento Sumô;B;quads;glutes,adductors
Agachamento Sumô;K;quads;glutes,adductors
Agachamento Landmine;B;quads;glutes
Agachamento com Salto;W;quads;glutes,calves
Agachamento Pistol;W;quads;glutes
Agachamento Sissy;W;quads;
Agachamento;D;quads;glutes,hamstrings
Agachamento Hack Invertido;M;quads;glutes
Agachamento Pêndulo;M;quads;glutes
Agachamento V Squat;M;quads;glutes
Agachamento Belt Squat;M;quads;glutes
Leg Press 45° Unilateral;M;quads;glutes,hamstrings
Leg Press Vertical;M;quads;glutes,hamstrings
Leg Press Pés Altos;M;glutes;quads,hamstrings
Leg Press Pés Baixos;M;quads;glutes
Cadeira Extensora Unilateral;M;quads;
Afundo Reverso;D;quads;glutes,hamstrings
Afundo Reverso;B;quads;glutes,hamstrings
Afundo Reverso;W;quads;glutes
Afundo Lateral;D;quads;adductors,glutes
Afundo Lateral;W;quads;adductors,glutes
Afundo;K;quads;glutes
Afundo;W;quads;glutes
Passada;B;quads;glutes,hamstrings
Passada;W;quads;glutes
Subida no Banco;B;quads;glutes
Subida no Banco;W;quads;glutes
# hamstrings
Stiff;S;hamstrings;glutes,lower_back
Stiff;K;hamstrings;glutes,lower_back
Stiff Unilateral;D;hamstrings;glutes,lower_back
Terra Romeno;D;hamstrings;glutes,lower_back
Terra Romeno;S;hamstrings;glutes,lower_back
Terra Romeno Unilateral;B;hamstrings;glutes
Mesa Flexora Unilateral;M;hamstrings;calves
Cadeira Flexora Unilateral;M;hamstrings;calves
Flexora Deitado;D;hamstrings;calves
Flexão Nórdica;W;hamstrings;glutes
Flexão Nórdica Assistida;M;hamstrings;glutes;r
Flexora em Pé;C;hamstrings;
Flexora na Bola Suíça;O;hamstrings;glutes;r
Glute Ham Raise;W;hamstrings;glutes
Bom Dia;D;hamstrings;lower_back,glutes
Swing Unilateral;K;hamstrings;glutes,lower_back
Stiff Pegada Sumô;B;hamstrings;glutes,adductors
# glutes
Elevação Pélvica;D;glutes;hamstrings
Elevação Pélvica Unilateral;W;glutes;hamstrings
Elevação Pélvica Unilateral;D;glutes;hamstrings
Elevação Pélvica com Pés Elevados;B;glutes;hamstrings
Ponte de Glúteo;B;glutes;hamstrings
Ponte de Glúteo;D;glutes;hamstrings
Ponte de Glúteo Unilateral;W;glutes;hamstrings
Coice;M;glutes;hamstrings
Coice em Pé;M;glutes;hamstrings
Coice com Tornozeleira;O;glutes;hamstrings
Coice Quatro Apoios;W;glutes;hamstrings
Coice em Pé;S;glutes;hamstrings
Abdução de Quadril em Pé;M;glutes;abductors
Pull Through;C;glutes;hamstrings
Agachamento Búlgaro Foco Glúteo;D;glutes;quads,hamstrings
Passada Cruzada;D;glutes;quads,adductors
Subida no Banco Lateral;D;glutes;quads
Hiperextensão para Glúteo;W;glutes;hamstrings,lower_back
Hiperextensão para Glúteo;P;glutes;hamstrings;w
Extensão de Quadril;C;glutes;hamstrings
Levantamento Terra Sumô;D;glutes;quads,adductors
# calves
Panturrilha Sentado;D;calves;
Panturrilha Sentado;B;calves;
Panturrilha em Pé;B;calves;
Panturrilha Unilateral;D;calves;
Panturrilha Unilateral;W;calves;
Panturrilha no Hack;M;calves;
Panturrilha Donkey;M;calves;
Panturrilha Vertical;M;calves;
Tibial Anterior;D;calves;
# adductors
Adução Deitado;W;adductors;
Adução Unilateral;C;adductors;
Adução em Pé;M;adductors;
Agachamento Sumô Pés no Step;D;adductors;quads,glutes
Afundo Lateral Cossaco;W;adductors;quads,glutes
Afundo Lateral Cossaco;K;adductors;quads,glutes
Adução com Bola;O;adductors;;r
Adução com Tornozeleira;O;adductors;
# abductors
Abdução Unilateral;C;abductors;glutes
Abdução em Pé;M;abductors;glutes
Abdução com Tornozeleira;O;abductors;glutes
Abdução Sentado Inclinado;M;abductors;glutes
Caminhada Lateral;D;abductors;glutes
Prancha Lateral com Abdução;W;abductors;abs,glutes
Abdução Quatro Apoios;W;abductors;glutes
"""


def load_existing(path):
    s = io.open(path, encoding="utf-8").read()
    return {m.lower() for m in re.findall(r"\(null, '([^']+)'", s)}


def main(existing_path, out_path):
    existing = load_existing(existing_path)
    seen, rows, errors = set(existing), [], []
    current = None
    for raw in LIST.strip().splitlines():
        line = raw.strip()
        if not line:
            continue
        if line.startswith("#"):
            current = line[1:].strip()
            rows.append(("section", current))
            continue
        parts = line.split(";")
        if len(parts) not in (4, 5):
            errors.append(f"formato: {line}")
            continue
        name, eq, muscle, sec = parts[:4]
        if eq not in EQ:
            errors.append(f"equipamento: {line}")
            continue
        equipment, label = EQ[eq]
        if muscle not in MUSCLES:
            errors.append(f"músculo: {line}")
            continue
        secs = [x for x in sec.split(",") if x]
        bad = [x for x in secs if x not in MUSCLES or x == muscle]
        if bad:
            errors.append(f"secundário {bad}: {line}")
        kind = "reps" if equipment == "bodyweight" else "weight_reps"
        if len(parts) == 5:
            kind = {"w": "weight_reps", "r": "reps"}[parts[4]]
        full = f"{name} ({label})"
        if len(full) > 80:
            errors.append(f"nome longo: {full}")
        if full.lower() in seen:
            print(f"repetido, ignorado: {full}")
            continue
        seen.add(full.lower())
        rows.append(("row", (full, equipment, muscle, secs, kind)))
    if errors:
        print("\n".join(errors))
        sys.exit(1)

    out = ["-- Ampliação da lista base da Academia (16/12/2026): de 148 para perto de 450 exercícios.",
           "-- Só musculação (carga × repetições ou só repetições). Só acrescenta: não mexe nos que já existem,",
           "-- e o índice único por nome (lower) da lista base faz o on conflict ignorar repetidos.",
           "insert into public.gym_exercises (user_id, name, equipment, primary_muscle, secondary_muscles, kind) values"]
    body, count = [], {}
    for kind_, val in rows:
        if kind_ == "section":
            body.append(f"-- {TITLES[val]}")
            continue
        full, equipment, muscle, secs, kind = val
        count[muscle] = count.get(muscle, 0) + 1
        esc = full.replace("'", "''")
        body.append(f"(null, '{esc}', '{equipment}', '{muscle}', '{{{','.join(secs)}}}', '{kind}'),")
    last = max(i for i, l in enumerate(body) if l.startswith("(null"))
    body[last] = body[last].rstrip(",")
    out += body + ["on conflict do nothing;", ""]
    io.open(out_path, "w", encoding="utf-8", newline="\n").write("\n".join(out))
    total = sum(count.values())
    print(f"novos: {total}  total: {total + len(existing)}")
    for m, n in sorted(count.items(), key=lambda x: -x[1]):
        print(f"  {TITLES[m]}: +{n}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
