const { sql, getPool } = require('../../config/dbSqlServer');
const { obterPrevisao } = require('../../services/previsaoVisitas');

/*
 * PERFIL — visitas, consumo, suítes e clientes (MotelPlus_124)
 *
 * Segmento da ocupação pela cesta de consumo (prioridade de cima para baixo):
 *   Gastronomia  -> GASTRONOMIA, CARNES, PEIXES, CAFÉ DA MANHÃ
 *   Celebração   -> ESPUMANTES, VINHOS, EROTICOS, ENXOVAL
 *   Festa        -> CERVEJAS, DESTILADOS
 *   Básico       -> qualquer outro consumo (bebidas, higiene, snacks...)
 *   Sem consumo  -> TotalConsumo = 0
 * Turno (hora de entrada): 1 Manhã 06-11 | 2 Tarde 12-17 | 3 Noite 18-23 | 4 Madrugada 00-05
 * Dia da semana: 1 = domingo ... 7 = sábado (independe de SET DATEFIRST)
 */

const ok = (res, dados) => res.status(200).json({
  ...dados,
  codAcao: 0, msgInterna: '', msgExterna: '', msgExternaExibir: '1', statusVersao: 1, statusVersaoMsg: '',
});

const erro = (res, error) => {
  console.error('Erro ao processar a solicitação:', error.toString());
  return res.status(200).json({
    codAcao: 4, msgInterna: error.toString(), msgExterna: 'Função indisponível no momento',
    msgExternaExibir: '1', statusVersao: 1, statusVersaoMsg: '',
  });
};

// Período padrão: últimos 90 dias
function periodo(q) {
  const fim = q.dataFim ? new Date(`${q.dataFim}T00:00:00`) : new Date();
  const ini = q.dataInicio ? new Date(`${q.dataInicio}T00:00:00`) : new Date(fim.getTime() - 89 * 86400000);
  if (isNaN(ini) || isNaN(fim)) throw new Error('Período inválido');
  return { ini, fim };
}

// Completa a série diária com zero nos dias sem visita, de ini até fim (AAAA-MM-DD)
function serieDiaria(linhas, ini, fim) {
  const porDia = new Map(linhas.map((l) => [l.data, l.ocupacoes]));
  const serie = [];
  for (let t = Date.parse(ini); t <= Date.parse(fim); t += 86400000) {
    const data = new Date(t).toISOString().slice(0, 10);
    serie.push({ data, ocupacoes: porDia.get(data) ?? 0 });
  }
  return serie;
}

const TURNO = (col) => `CASE WHEN DATEPART(HOUR, ${col}) BETWEEN 6 AND 11 THEN 1
                             WHEN DATEPART(HOUR, ${col}) BETWEEN 12 AND 17 THEN 2
                             WHEN DATEPART(HOUR, ${col}) BETWEEN 18 AND 23 THEN 3 ELSE 4 END`;

// Monta #base: ocupações finalizadas do período, com segmento, turno e uso de cupom
const BASE = `
  SET NOCOUNT ON;
  IF OBJECT_ID('tempdb..#base') IS NOT NULL DROP TABLE #base;

  SELECT o.OcupacaoId, o.SuiteId, o.Modo, o.TipoConducao,
         CAST(ISNULL(o.TotalConsumo, 0) AS FLOAT)  AS consumo,
         CAST(ISNULL(o.TotalRecebido, 0) AS FLOAT) AS recebido,
         CAST(DATEDIFF(MINUTE, o.Entrada, o.Saida) AS FLOAT) AS minutos,
         (DATEDIFF(DAY, '19000107', o.Entrada) % 7) + 1 AS dia,
         DATEPART(HOUR, o.Entrada) AS hora,
         ${TURNO('o.Entrada')} AS turno,
         CASE WHEN o.ReservaId IS NOT NULL THEN 1 ELSE 0 END AS reserva,
         0 AS cupom,
         CAST(NULL AS NVARCHAR(20)) AS segmento
  INTO #base
  FROM Ocupacao o
  WHERE o.Entrada >= @ini AND o.Entrada < DATEADD(DAY, 1, @fim) AND o.Saida IS NOT NULL;

  CREATE CLUSTERED INDEX ix_base ON #base (OcupacaoId);

  UPDATE b SET segmento = CASE WHEN ce.gastro = 1 THEN N'Gastronomia'
                               WHEN ce.celeb = 1 THEN N'Celebração'
                               WHEN ce.festa = 1 THEN N'Festa'
                               WHEN b.consumo > 0 THEN N'Básico'
                               ELSE N'Sem consumo' END
  FROM #base b
  LEFT JOIN (
    SELECT c.OcupacaoId,
           MAX(CASE WHEN g.Nome IN ('GASTRONOMIA','CARNES','PEIXES') OR g.Nome LIKE 'CAF% DA MANH%' THEN 1 ELSE 0 END) AS gastro,
           MAX(CASE WHEN g.Nome IN ('ESPUMANTES','VINHOS','EROTICOS','ENXOVAL') THEN 1 ELSE 0 END) AS celeb,
           MAX(CASE WHEN g.Nome IN ('CERVEJAS','DESTILADOS') THEN 1 ELSE 0 END) AS festa
    FROM OcupacaoConsumoProduto c
    INNER JOIN #base x ON x.OcupacaoId = c.OcupacaoId
    INNER JOIN Produto p ON p.ProdutoId = c.ProdutoId
    LEFT JOIN ProdutoGrupo g ON g.GrupoId = p.GrupoId
    GROUP BY c.OcupacaoId
  ) ce ON ce.OcupacaoId = b.OcupacaoId;

  UPDATE b SET cupom = 1 FROM #base b
  WHERE EXISTS (SELECT 1 FROM CupomPromocaoOcupacao co WHERE co.OcupacaoId = b.OcupacaoId);
`;

// Métricas padrão de qualquer recorte
const METRICAS = `COUNT(*) AS ocupacoes,
  AVG(consumo) AS consumoMedio, AVG(recebido) AS recebidoMedio, AVG(minutos) AS tempoMedioMin,
  SUM(consumo) AS consumoTotal, SUM(recebido) AS recebidoTotal,
  SUM(CASE WHEN Modo = 1 THEN 1 ELSE 0 END) AS pernoites`;

const dimensao = (col) => `SELECT ${col} AS chave, ${METRICAS} FROM #base GROUP BY ${col} ORDER BY 1;`;

async function executar(req, corpo) {
  const { ini, fim } = periodo(req.query);
  const pool = await getPool();
  const r = await pool.request()
    .input('ini', sql.Date, ini)
    .input('fim', sql.Date, fim)
    .query(`${BASE}\n${corpo}\nDROP TABLE #base;`);
  return r.recordsets;
}

module.exports = {

  //localhost:7098/perfil/visitas?dataInicio=2026-09-01&dataFim=2026-11-30
  async visitas(req, res) {
    try {
      const [resumo, mapa, modo, turno, conducao, dia, pagamento] = await executar(req, `
        SELECT ${METRICAS}, SUM(reserva) AS viaReserva, SUM(cupom) AS comCupom FROM #base;
        SELECT dia, hora, COUNT(*) AS ocupacoes, AVG(consumo) AS consumoMedio FROM #base GROUP BY dia, hora;
        ${dimensao('Modo')}
        ${dimensao('turno')}
        ${dimensao('TipoConducao')}
        ${dimensao('dia')}
        SELECT f.Descricao AS chave, COUNT(DISTINCT p.OcupacaoId) AS ocupacoes, SUM(p.Valor) AS valor
        FROM OcupacaoPagamento p
        INNER JOIN #base b ON b.OcupacaoId = p.OcupacaoId
        INNER JOIN FormaPagamento f ON f.FormaPagamentoId = p.FormaPagamentoId
        GROUP BY f.Descricao ORDER BY 2 DESC;`);
      return ok(res, { resumo: resumo[0], mapa, modo, turno, conducao, dia, pagamento });
    } catch (error) { return erro(res, error); }
  },

  //localhost:7098/perfil/visitas/previsao  -> ano corrente até ontem + previsão de hoje e dos próximos 30 dias
  async visitasPrevisao(req, res) {
    try {
      const pool = await getPool();
      // Hoje fica fora (dia incompleto). Ocupação recente ainda aberta conta: a visita já aconteceu.
      const r = await pool.request().query(`
        SELECT CONVERT(CHAR(10), Entrada, 23) AS data, COUNT(*) AS ocupacoes, CONVERT(CHAR(10), GETDATE(), 23) AS hoje
        FROM Ocupacao
        WHERE Entrada < CAST(GETDATE() AS DATE)
          AND (Saida IS NOT NULL OR Entrada >= DATEADD(DAY, -3, GETDATE()))
        GROUP BY CONVERT(CHAR(10), Entrada, 23) ORDER BY 1;`);
      const serie = r.recordset.map(({ data, ocupacoes }) => ({ data, ocupacoes }));
      if (!serie.length) return ok(res, { real: [], previsao: [], calculando: false, aviso: '' });

      const { hoje } = r.recordset[0];
      const ontem = new Date(Date.parse(hoje) - 86400000).toISOString().slice(0, 10);
      const ano = ontem.slice(0, 4);
      const { resultado, atual, calculando, falhou } = obterPrevisao(serie, 31);

      const av = resultado?.avaliacao;
      const confiavel = !!av && av.erroPct < av.erroSemanaAnteriorPct;
      const previsao = confiavel ? resultado.previsao.filter((p) => p.data >= hoje) : [];
      let aviso = '';
      if (falhou) aviso = previsao.length ? 'Não foi possível atualizar a previsão; exibindo a última calculada.' : 'Previsão indisponível no momento.';
      else if (atual && !confiavel) aviso = 'Previsão oculta: nos testes, ela errou mais do que repetir a semana anterior.';

      return ok(res, {
        ano: Number(ano), real: serieDiaria(serie, `${ano}-01-01`, ontem), previsao,
        avaliacao: av, treino: resultado?.treino, calculando, aviso,
      });
    } catch (error) { return erro(res, error); }
  },

  //localhost:7098/perfil/consumo?dataInicio=2026-09-01&dataFim=2026-11-30
  async consumo(req, res) {
    try {
      const [segmentos, grupos, produtos, pares, cupom, cupons] = await executar(req, `
        ${dimensao('segmento')}

        SELECT ISNULL(g.Nome, 'SEM GRUPO') AS grupo,
               COUNT(DISTINCT c.OcupacaoId) AS ocupacoes,
               SUM(c.Quantidade) AS quantidade,
               SUM(c.Quantidade * c.Preco - ISNULL(c.Desconto, 0)) AS valor
        FROM OcupacaoConsumoProduto c
        INNER JOIN #base b ON b.OcupacaoId = c.OcupacaoId
        INNER JOIN Produto p ON p.ProdutoId = c.ProdutoId
        LEFT JOIN ProdutoGrupo g ON g.GrupoId = p.GrupoId
        GROUP BY g.Nome ORDER BY 4 DESC;

        SELECT TOP 15 p.Nome AS produto, ISNULL(g.Nome, 'SEM GRUPO') AS grupo,
               COUNT(DISTINCT c.OcupacaoId) AS ocupacoes,
               SUM(c.Quantidade) AS quantidade,
               SUM(c.Quantidade * c.Preco - ISNULL(c.Desconto, 0)) AS valor
        FROM OcupacaoConsumoProduto c
        INNER JOIN #base b ON b.OcupacaoId = c.OcupacaoId
        INNER JOIN Produto p ON p.ProdutoId = c.ProdutoId
        LEFT JOIN ProdutoGrupo g ON g.GrupoId = p.GrupoId
        GROUP BY p.Nome, g.Nome ORDER BY 5 DESC;

        WITH pp AS (
          SELECT DISTINCT c.OcupacaoId, c.ProdutoId
          FROM OcupacaoConsumoProduto c INNER JOIN #base b ON b.OcupacaoId = c.OcupacaoId
        )
        SELECT TOP 15 p1.Nome AS produtoA, p2.Nome AS produtoB, COUNT(*) AS ocupacoes
        FROM pp a
        INNER JOIN pp z ON z.OcupacaoId = a.OcupacaoId AND z.ProdutoId > a.ProdutoId
        INNER JOIN Produto p1 ON p1.ProdutoId = a.ProdutoId
        INNER JOIN Produto p2 ON p2.ProdutoId = z.ProdutoId
        GROUP BY p1.Nome, p2.Nome ORDER BY 3 DESC;

        ${dimensao('cupom')}

        SELECT TOP 10 cp.Descricao AS chave, COUNT(DISTINCT b.OcupacaoId) AS ocupacoes,
               AVG(b.consumo) AS consumoMedio, AVG(b.recebido) AS recebidoMedio
        FROM #base b
        INNER JOIN CupomPromocaoOcupacao co ON co.OcupacaoId = b.OcupacaoId
        INNER JOIN CupomPromocao cp ON cp.Id = co.PromocaoId
        GROUP BY cp.Descricao ORDER BY 2 DESC;`);
      return ok(res, { segmentos, grupos, produtos, pares, cupom, cupons });
    } catch (error) { return erro(res, error); }
  },

  //localhost:7098/perfil/suites?dataInicio=2026-09-01&dataFim=2026-11-30
  async suites(req, res) {
    try {
      const [lista] = await executar(req, `
        SELECT s.SuiteId AS suiteId, s.Nome AS suite, sc.Nome AS classe, ${METRICAS},
               SUM(CASE WHEN segmento = N'Gastronomia' THEN 1 ELSE 0 END) AS gastronomia,
               SUM(CASE WHEN segmento = N'Celebração'  THEN 1 ELSE 0 END) AS celebracao,
               SUM(CASE WHEN segmento = N'Festa'       THEN 1 ELSE 0 END) AS festa,
               SUM(CASE WHEN segmento = N'Básico'      THEN 1 ELSE 0 END) AS basico,
               SUM(CASE WHEN segmento = N'Sem consumo' THEN 1 ELSE 0 END) AS semConsumo,
               SUM(CASE WHEN turno = 1 THEN 1 ELSE 0 END) AS manha,
               SUM(CASE WHEN turno = 2 THEN 1 ELSE 0 END) AS tarde,
               SUM(CASE WHEN turno = 3 THEN 1 ELSE 0 END) AS noite,
               SUM(CASE WHEN turno = 4 THEN 1 ELSE 0 END) AS madrugada
        FROM #base b
        INNER JOIN Suite s        ON s.SuiteId = b.SuiteId
        INNER JOIN SuiteClasse sc ON sc.ClasseId = s.ClasseId
        GROUP BY s.SuiteId, s.Nome, sc.Nome
        ORDER BY s.Nome;`);
      return ok(res, { lista, total: lista.length });
    } catch (error) { return erro(res, error); }
  },

  //localhost:7098/perfil/clientes  -> histórico completo (pessoas identificadas por CPF da reserva ou cadastro)
  async clientes(req, res) {
    try {
      const pool = await getPool();
      const cpf = (col) => `REPLACE(REPLACE(REPLACE(REPLACE(ISNULL(${col}, ''), '.', ''), '-', ''), ' ', ''), '/', '')`;
      const r = await pool.request().query(`
        SET NOCOUNT ON;
        WITH pessoas AS (
          SELECT 'CPF:' + d.doc AS chave, r.Nome AS nome, r.Telefone AS telefone, r.Email AS email,
                 r.OcupacaoId, 1 AS prioridade
          FROM Reserva r
          CROSS APPLY (SELECT ${cpf('r.CPF')} AS doc) d
          WHERE r.OcupacaoId IS NOT NULL AND ISNULL(r.Cancelada, 0) = 0 AND LEN(d.doc) >= 11
          UNION ALL
          SELECT CASE WHEN LEN(d.doc) >= 11 THEN 'CPF:' + d.doc ELSE 'CLI:' + CAST(c.ClienteId AS VARCHAR(10)) END,
                 c.Nome, c.Telefone, c.Email, oc.OcupacaoId, 0
          FROM OcupacaoClientes oc
          INNER JOIN Cliente c ON c.ClienteId = oc.ClienteId
          CROSS APPLY (SELECT ${cpf('c.CnpjCpf')} AS doc) d
        ),
        v AS (
          SELECT DISTINCT p.chave, o.OcupacaoId, o.Entrada, o.SuiteId,
                 CAST(ISNULL(o.TotalRecebido, 0) AS FLOAT) AS recebido,
                 CAST(ISNULL(o.TotalConsumo, 0) AS FLOAT) AS consumo,
                 ${TURNO('o.Entrada')} AS turno
          FROM pessoas p INNER JOIN Ocupacao o ON o.OcupacaoId = p.OcupacaoId
          WHERE o.Saida IS NOT NULL
        ),
        agg AS (
          SELECT chave, COUNT(*) AS visitas, MIN(Entrada) AS primeira, MAX(Entrada) AS ultima,
                 SUM(recebido) AS totalRecebido, AVG(recebido) AS ticketMedio, AVG(consumo) AS consumoMedio
          FROM v GROUP BY chave
        ),
        suiteFav AS (
          SELECT chave, SuiteId, ROW_NUMBER() OVER (PARTITION BY chave ORDER BY COUNT(*) DESC, MAX(Entrada) DESC) AS rn
          FROM v GROUP BY chave, SuiteId
        ),
        turnoFav AS (
          SELECT chave, turno, ROW_NUMBER() OVER (PARTITION BY chave ORDER BY COUNT(*) DESC, MAX(Entrada) DESC) AS rn
          FROM v GROUP BY chave, turno
        ),
        info AS (
          SELECT chave, nome, telefone, email,
                 ROW_NUMBER() OVER (PARTITION BY chave ORDER BY prioridade, OcupacaoId DESC) AS rn
          FROM pessoas
        )
        SELECT a.chave, i.nome, i.telefone, i.email, a.visitas, a.primeira, a.ultima,
               DATEDIFF(DAY, a.ultima, GETDATE()) AS recenciaDias,
               a.totalRecebido, a.ticketMedio, a.consumoMedio,
               s.Nome AS suiteFavorita, t.turno AS turnoFavorito
        FROM agg a
        INNER JOIN info i ON i.chave = a.chave AND i.rn = 1
        LEFT JOIN suiteFav sf ON sf.chave = a.chave AND sf.rn = 1
        LEFT JOIN Suite s ON s.SuiteId = sf.SuiteId
        LEFT JOIN turnoFav t ON t.chave = a.chave AND t.rn = 1
        ORDER BY a.totalRecebido DESC;`);

      // Não expõe o CPF: devolve id sequencial e documento mascarado
      const lista = r.recordset.map(({ chave, ...c }, i) => ({
        id: i + 1,
        documento: chave.startsWith('CPF:') ? `***.${chave.slice(7, 10)}.${chave.slice(10, 13)}-**` : 'sem CPF',
        ...c,
      }));
      return ok(res, { lista, total: lista.length });
    } catch (error) { return erro(res, error); }
  },
};
