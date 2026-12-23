"""
Previsão de visitas por dia (SARIMAX).

Entrada (stdin, JSON): {"serie": [{"data": "AAAA-MM-DD", "ocupacoes": n}, ...], "horizonte": 31}
  A série deve conter só dias completos; dias ausentes são tratados como sem dado.
Saída (stdout, JSON): {"previsao": [{data, valor, min, max}], "avaliacao": {...}, "modelo": "..."}
"""
import os

# Uma thread por cálculo: o servidor também atende o painel
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")

import json
import sys
import warnings
from concurrent.futures import ProcessPoolExecutor

import holidays
import numpy as np
import pandas as pd
from dateutil.easter import easter
from statsmodels.tsa.statespace.sarimax import SARIMAX

ORDEM = (1, 0, 1)
SAZONAL = (0, 1, 1, 7)      # semana
HARMONICOS = 2              # ano (Fourier)
CONFIANCA = 0.80
RODADAS, PASSO = 6, 30      # avaliação: 6 previsões de 30 dias em meses já passados
PROCESSOS = 2               # não ocupa a máquina toda: o painel continua respondendo
MINIMO_DIAS = 730           # duas voltas do ano para estimar a sazonalidade anual


def carregar(serie):
    s = pd.Series({pd.Timestamp(d["data"]): float(d["ocupacoes"]) for d in serie}).sort_index().asfreq("D")
    # Descarta o começo da implantação do sistema: inicia na 1ª semana com movimento normal
    normal = (s >= 0.3 * s.median()).rolling(7).sum().shift(-6) == 7
    return s[normal.idxmax():]


def exogenas(dias):
    """Curva do ano e datas especiais; só depende do calendário, então é conhecida no futuro."""
    x = pd.DataFrame(index=dias)
    t = 2 * np.pi * dias.day_of_year.to_numpy() / 365.25
    for k in range(1, HARMONICOS + 1):
        x[f"sen{k}"], x[f"cos{k}"] = np.sin(k * t), np.cos(k * t)

    anos = range(dias[0].year, dias[-1].year + 2)
    fixas = lambda *dm: {pd.Timestamp(a, m, d) for a in anos for d, m in dm}
    um = pd.Timedelta(days=1)
    natal, virada = fixas((24, 12), (25, 12)), fixas((31, 12), (1, 1))
    namorados = fixas((12, 6))
    carnaval = {pd.Timestamp(easter(a)) - n * um for a in anos for n in range(47, 51)}  # sábado a terça
    outros = natal | virada | carnaval
    feriados = {pd.Timestamp(d) for d in holidays.Brazil(years=anos)} - outros
    vesperas = {d - um for d in feriados} - feriados - outros
    for nome, datas in dict(natal=natal, virada=virada, namorados=namorados, carnaval=carnaval,
                            feriado=feriados, vespera=vesperas).items():
        x[nome] = dias.isin(list(datas)).astype(float)
    return x


def prever(s, horizonte):
    """Ajusta em log (efeitos proporcionais, nunca negativo) e volta para visitas."""
    futuro = pd.date_range(s.index[-1] + pd.Timedelta(days=1), periods=horizonte)
    x = exogenas(s.index.append(futuro))
    x = x.loc[:, (x.loc[s.index] != 0).any()]  # data especial nunca vista não tem efeito estimável
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        r = SARIMAX(np.log(s.clip(lower=1)), exog=x.loc[s.index], order=ORDEM, seasonal_order=SAZONAL).fit(
            disp=False, maxiter=100)
    p = r.get_forecast(horizonte, exog=x.loc[futuro])
    faixa = np.exp(p.conf_int(alpha=1 - CONFIANCA))
    return pd.DataFrame({"valor": np.exp(p.predicted_mean), "min": faixa.iloc[:, 0], "max": faixa.iloc[:, 1]})


def avaliar(s):
    """Prevê meses passados só com o que se sabia na época e compara com o que aconteceu."""
    cortes = [len(s) - i * PASSO for i in range(RODADAS, 0, -1)]
    with ProcessPoolExecutor(PROCESSOS) as grupo:
        previsoes = list(grupo.map(prever, [s.iloc[:c] for c in cortes], [PASSO] * RODADAS))
    linhas = []
    for i, (corte, p) in enumerate(zip(cortes, previsoes)):
        treino, real = s.iloc[:corte], s.iloc[corte:corte + PASSO]
        linhas.append(pd.DataFrame({
            "rodada": i, "real": real, "sarimax": p["valor"], "min": p["min"], "max": p["max"],
            "semana": np.resize(treino.iloc[-7:].to_numpy(), PASSO),
            "media8": np.resize(treino.iloc[-56:].to_numpy().reshape(8, 7).mean(axis=0), PASSO),
        }))
    a = pd.concat(linhas).dropna()
    erro = lambda c, d=a: float((d["real"] - d[c]).abs().sum() / d["real"].sum() * 100)
    total = a.groupby("rodada")[["real", "sarimax"]].sum()
    return {
        "erroPct": round(erro("sarimax"), 1),
        "erroSemanaAnteriorPct": round(erro("semana"), 1),
        "erroMedia8SemanasPct": round(erro("media8"), 1),
        "erroTotalMesPct": round(float(((total["sarimax"] - total["real"]).abs() / total["real"]).mean() * 100), 1),
        "coberturaFaixaPct": round(float(a["real"].between(a["min"], a["max"]).mean() * 100), 1),
        "diasAvaliados": len(a),
    }


def main():
    entrada = json.load(sys.stdin)
    s = carregar(entrada["serie"])
    if len(s) < MINIMO_DIAS + RODADAS * PASSO:
        raise ValueError(f"Histórico insuficiente para a previsão: {len(s)} dias")
    p = prever(s, int(entrada.get("horizonte", 31)))
    json.dump({
        "previsao": [{"data": d.strftime("%Y-%m-%d"), "valor": round(l["valor"]), "min": round(l["min"]),
                      "max": round(l["max"])} for d, l in p.iterrows()],
        "avaliacao": avaliar(s),
        "treino": {"inicio": s.index[0].strftime("%Y-%m-%d"), "fim": s.index[-1].strftime("%Y-%m-%d")},
        "modelo": f"SARIMAX{ORDEM}x{SAZONAL}",
    }, sys.stdout)


if __name__ == "__main__":
    main()
