# Resumo diário das temperaturas — GESTO
#
# Lê as leituras de cada dia encerrado (coleção temperatura_leituras) e grava um
# resumo por equipamento em temperatura_dias: média, mínima, máxima e os períodos
# com mais de 10 minutos seguidos fora da faixa. É o mesmo cálculo que o app
# Gesto Operação faz ao abrir a aba Temperaturas; com este script rodando no PC,
# o mapa e o relatório ficam prontos sem depender de um gestor abrir o app.
#
# Fica na MESMA pasta do agente (usa o config.json e o chave_firebase.json dele).
# Não mexe no agente.py nem nas leituras: só lê leituras e grava resumos.
#
# Uso:  python resumo_diario.py            (dias pendentes dos últimos 35 dias)
#       python resumo_diario.py --dias 60  (olha mais para trás)
#       python resumo_diario.py --teste    (calcula e mostra, sem gravar nada)
import datetime, json, logging, math, os, re, sys

BASE = os.path.dirname(os.path.abspath(__file__))
FUSO = datetime.timezone(datetime.timedelta(hours=-3))   # horário de Brasília
COL_LEITURAS_PADRAO = "temperatura_leituras"
COL_DIAS = "temperatura_dias"
VERSAO = 2                    # versão do formato do resumo (igual à do app)
BURACO_MS = 5 * 60000         # intervalo sem leitura acima disso não conta como tempo medido
FORA_MIN_MS = 10 * 60000      # só conta como "fora da faixa" o que passa de 10 min seguidos
MAX_PERIODOS = 40
ESTADO = os.path.join(BASE, "resumo_estado.json")


def arred(x):                 # arredonda como o JavaScript (meio sempre para cima)
    return math.floor(x + 0.5)


def dia_ini_ms(dia):          # meia-noite de Brasília do dia 'AAAA-MM-DD', em ms
    d = datetime.datetime.strptime(dia, "%Y-%m-%d").replace(tzinfo=FUSO)
    return int(d.timestamp()) * 1000


def dia_de_ms(ms):
    return datetime.datetime.fromtimestamp(ms / 1000, FUSO).strftime("%Y-%m-%d")


def ts_ms(ts):
    """Horário da leitura em ms. Aceita Timestamp do Firestore/datetime ou texto ISO."""
    if ts is None:
        return None
    if isinstance(ts, datetime.datetime):
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=datetime.timezone.utc)
        return int(ts.timestamp()) * 1000
    s = re.sub(r"\.\d+", "", str(ts)).strip().replace(" ", "T")
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    try:
        d = datetime.datetime.fromisoformat(s)
    except ValueError:
        return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=FUSO)
    return int(d.timestamp()) * 1000


def limite_ts(ms, amostra):
    """Limite de consulta no mesmo formato em que o agente grava o ts."""
    if not isinstance(amostra, str):
        return datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc)
    utc = re.search(r"(Z|[+-]00:?00)$", amostra) is not None
    d = datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc if utc else FUSO)
    iso = d.strftime("%Y-%m-%dT%H:%M:%S")
    return iso.replace("T", " ") if len(amostra) > 10 and amostra[10] == " " else iso


def fora(temp, fmin, fmax):
    return temp is not None and ((fmax is not None and temp > fmax) or (fmin is not None and temp < fmin))


def resumir(dia, nome, leituras, cadastro):
    """leituras: lista de dicts {ms, temp, r} do equipamento, em ordem de horário."""
    eq = cadastro.get(nome)
    base = leituras[-1]["r"] if leituras else None
    if eq:
        fmin, fmax = eq.get("faixa_min"), eq.get("faixa_max")
    else:
        fmin = base.get("faixa_min") if base else None
        fmax = base.get("faixa_max") if base else None
    ini = dia_ini_ms(dia)
    fim = ini + 86400000
    o = {"v": VERSAO, "dia": dia, "equipamento": nome,
         "setor": eq["setor"] if eq else ((base or {}).get("setor") or "Sem cadastro"),
         "tipo": eq["tipo"] if eq else ((base or {}).get("tipo") or ""),
         "faixa_min": fmin, "faixa_max": fmax, "n": 0, "min": None, "max": None, "media": None,
         "cob_min": 0, "fora_min": 0, "fora_n": 0, "fora": [], "serie": []}
    val = [l for l in leituras if l["temp"] is not None]
    o["n"] = len(val)
    if not val:
        return o
    soma, cob, fora_ms = 0.0, 0, 0
    run = None
    sl = [[0.0, 0] for _ in range(48)]

    def dist(t):
        if fmax is not None and t > fmax:
            return t - fmax
        return (fmin - t) if fmin is not None else 0

    def fecha():
        nonlocal run, fora_ms
        if run is None:
            return
        if run["fim"] - run["ini"] > FORA_MIN_MS:
            fora_ms += run["fim"] - run["ini"]
            o["fora_n"] += 1
            if len(o["fora"]) < MAX_PERIODOS:
                o["fora"].append(run)
        run = None

    for i, l in enumerate(val):
        t = l["temp"]
        soma += t
        if o["min"] is None or t < o["min"]:
            o["min"] = t
        if o["max"] is None or t > o["max"]:
            o["max"] = t
        k = min(47, max(0, (l["ms"] - ini) // 1800000))
        sl[k][0] += t
        sl[k][1] += 1
        gap = (val[i + 1]["ms"] - l["ms"]) if i + 1 < len(val) else 60000
        buraco = gap > BURACO_MS
        if buraco:
            gap = 60000
        passo = max(0, min(gap, fim - l["ms"]))
        cob += passo
        if fora(t, fmin, fmax):
            if run is None:
                run = {"ini": l["ms"], "fim": l["ms"] + passo, "pico": t}
            else:
                run["fim"] = l["ms"] + passo
                if dist(t) > dist(run["pico"]):
                    run["pico"] = t
            if buraco:
                fecha()
        else:
            fecha()
    fecha()
    o["media"] = arred(soma / len(val) * 100) / 100
    o["cob_min"] = arred(cob / 60000)
    o["fora_min"] = max(1, arred(fora_ms / 60000)) if fora_ms > 0 else 0
    o["serie"] = [(arred(s[0] / s[1] * 10) / 10) if s[1] else None for s in sl]
    return o


def doc_id(dia, nome):
    return dia + "_" + re.sub(r"[^A-Za-z0-9]+", "-", str(nome))


def ler_dia(db, col, dia, amostra):
    ini = dia_ini_ms(dia)
    q = (db.collection(col).where("ts", ">=", limite_ts(ini, amostra))
         .where("ts", "<", limite_ts(ini + 86400000, amostra)))
    por_eq = {}
    for d in q.stream():
        r = d.to_dict() or {}
        ms = ts_ms(r.get("ts"))
        nome = r.get("equipamento")
        if ms is None or not nome or not (ini <= ms < ini + 86400000):
            continue
        t = r.get("temp")
        t = t if isinstance(t, (int, float)) and not isinstance(t, bool) else None
        por_eq.setdefault(nome, []).append({"ms": ms, "temp": t, "r": r})
    for ls in por_eq.values():
        ls.sort(key=lambda l: l["ms"])
    return por_eq


def rodar(db, config, dias_atras=35, teste=False, agora_ms=None, saida=print):
    col = config.get("colecao_destino") or COL_LEITURAS_PADRAO
    cadastro = {e["nome"]: e for e in config.get("equipamentos", [])}
    agora_ms = agora_ms or int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000)
    hoje = dia_de_ms(agora_ms)
    # leitura mais antiga e mais recente: de onde começar e em que formato o ts é gravado
    prim = [d.to_dict() for d in db.collection(col).order_by("ts").limit(1).stream()]
    if not prim:
        saida("Nenhuma leitura no banco ainda.")
        return 0
    ult = [d.to_dict() for d in db.collection(col).order_by("ts", direction="DESCENDING").limit(1).stream()]
    amostra = (ult[0] if ult else prim[0]).get("ts")
    primeiro_dia = dia_de_ms(ts_ms(prim[0].get("ts")))
    inicio = max(primeiro_dia, dia_de_ms(agora_ms - dias_atras * 86400000))
    # resumos que já existem (versão atual) e resumos antigos
    prontos, antigos = set(), set()
    for d in db.collection(COL_DIAS).where("dia", ">=", inicio).where("dia", "<", hoje).stream():
        r = d.to_dict() or {}
        if not r.get("dia") or not r.get("equipamento"):
            continue
        (prontos if (r.get("v") or 1) >= VERSAO else antigos).add((r["dia"], r["equipamento"]))
    feitos = 0
    dia = inicio
    while dia < hoje:
        if not all((dia, n) in prontos for n in cadastro):
            por_eq = ler_dia(db, col, dia, amostra)
            if not por_eq and any(a[0] == dia for a in antigos):
                saida(dia + ": sem leituras para refazer; fica o resumo que já existia.")
            else:
                nomes = list(cadastro) + [n for n in por_eq if n not in cadastro]
                lote = None if teste else db.batch()
                for n in nomes:
                    r = resumir(dia, n, por_eq.get(n, []), cadastro)
                    r["fechadoEm"] = agora_ms
                    r["fechadoPor"] = "agente do PC"
                    if teste:
                        saida("  %s %-20s n=%d media=%s min=%s max=%s fora=%d min (%d per.)" % (
                            dia, n, r["n"], r["media"], r["min"], r["max"], r["fora_min"], r["fora_n"]))
                    else:
                        lote.set(db.collection(COL_DIAS).document(doc_id(dia, n)), r)
                if not teste:
                    lote.commit()
                feitos += 1
                saida(dia + ": resumo " + ("calculado (teste, nada gravado)." if teste else "gravado."))
        dia = dia_de_ms(dia_ini_ms(dia) + 36 * 3600000)   # dia seguinte
    return feitos


def main():
    logging.basicConfig(filename=os.path.join(BASE, "resumo.log"), level=logging.INFO,
                        format="%(asctime)s %(levelname)s %(message)s")
    teste = "--teste" in sys.argv
    dias = 35
    if "--dias" in sys.argv:
        dias = int(sys.argv[sys.argv.index("--dias") + 1])
    hoje = dia_de_ms(int(datetime.datetime.now(datetime.timezone.utc).timestamp() * 1000))
    # já rodou hoje com sucesso: sai sem consultar o banco (a tarefa agendada chama de hora em hora)
    if not teste and "--dias" not in sys.argv:
        try:
            if json.load(open(ESTADO, encoding="utf-8")).get("ate") == hoje:
                return 0
        except Exception:
            pass

    def saida(msg):
        logging.info(msg)
        try:
            print(msg)
        except Exception:
            pass

    try:
        config = json.load(open(os.path.join(BASE, "config.json"), encoding="utf-8"))
        import firebase_admin
        from firebase_admin import credentials, firestore
        if not firebase_admin._apps:
            firebase_admin.initialize_app(credentials.Certificate(os.path.join(BASE, "chave_firebase.json")))
        n = rodar(firestore.client(), config, dias, teste, saida=saida)
        saida("Pronto: %d dia(s) %s." % (n, "calculados" if teste else "gravados"))
        if not teste:
            json.dump({"ate": hoje}, open(ESTADO, "w", encoding="utf-8"))
        return 0
    except Exception as e:
        logging.exception("falhou")
        try:
            print("ERRO:", e)
        except Exception:
            pass
        return 1


if __name__ == "__main__":
    sys.exit(main())
