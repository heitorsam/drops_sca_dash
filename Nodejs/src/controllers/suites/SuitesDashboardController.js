const { sql, getPool } = require('../../config/dbSqlServer');

/*
 * MAPEAMENTO DE COLUNAS (MotelPlus_124) — conferido no banco
 *   Ocupacao(OcupacaoId, SuiteId, Entrada, Saida, TotalConsumo)
 *   OcupacaoConsumoProduto(OcupacaoId, ProdutoId, Quantidade, Preco, Desconto)
 *   OcupacaoClientes(OcupacaoId, ClienteId) | Suite(SuiteId, Nome, ClasseId) | SuiteClasse(ClasseId, Nome)
 * Grupo: ocupação com ClienteId vinculado em OcupacaoClientes (Cliente não tem coluna de grupo
 * e ClienteFidelidade está vazia).
 * Valor: Quantidade * Preco - Desconto bate com Ocupacao.TotalConsumo em ~99,9% das ocupações.
 */
const COL = {
  entrada: 'o.Entrada',
  saida: 'o.Saida',                                 // NULL = ocupação em andamento
  consumoQtd: 'ocp.Quantidade',
  consumoValor: 'ocp.Quantidade * ocp.Preco - ISNULL(ocp.Desconto, 0)',
};

const ok = (res, lista, extra = {}) => res.status(200).json({
  lista, total: lista.length, ...extra,
  codAcao: 0, msgInterna: '', msgExterna: '', msgExternaExibir: '1', statusVersao: 1, statusVersaoMsg: '',
});

const erro = (res, error) => {
  console.error('Erro ao processar a solicitação:', error.toString());
  return res.status(200).json({
    codAcao: 4, msgInterna: error.toString(), msgExterna: 'Função indisponível no momento',
    msgExternaExibir: '1', statusVersao: 1, statusVersaoMsg: '',
  });
};

// Período padrão: últimos 30 dias
function periodo(q) {
  const fim = q.dataFim ? new Date(`${q.dataFim}T00:00:00`) : new Date();
  const ini = q.dataInicio ? new Date(`${q.dataInicio}T00:00:00`) : new Date(fim.getTime() - 29 * 86400000);
  if (isNaN(ini) || isNaN(fim)) throw new Error('Período inválido');
  return { ini, fim };
}

module.exports = {

  //localhost:7098/suites/dashboard?dataInicio=2026-11-01&dataFim=2026-11-30&grupo=T|G|N
  // grupo: T = todas, G = só ocupações com ClienteId vinculado, N = só sem cliente
  async dashboard(req, res) {
    try {
      const { ini, fim } = periodo(req.query);
      const grupo = ['G', 'N'].includes(req.query.grupo) ? req.query.grupo : 'T';
      const pool = await getPool();

      const r = await pool.request()
        .input('ini', sql.Date, ini)
        .input('fim', sql.Date, fim)
        .input('grupo', sql.Char(1), grupo)
        .query(`
          WITH oc AS (
            SELECT o.OcupacaoId, o.SuiteId,
                   DATEDIFF(MINUTE, ${COL.entrada}, ${COL.saida}) AS minutos,
                   CASE WHEN EXISTS (
                     SELECT 1 FROM OcupacaoClientes ocl
                     WHERE ocl.OcupacaoId = o.OcupacaoId AND ocl.ClienteId IS NOT NULL
                   ) THEN 1 ELSE 0 END AS grupo
            FROM Ocupacao o
            WHERE ${COL.entrada} >= @ini AND ${COL.entrada} < DATEADD(DAY, 1, @fim)
          ),
          cons AS (
            SELECT ocp.OcupacaoId,
                   SUM(${COL.consumoQtd}) AS qtd,
                   SUM(${COL.consumoValor}) AS valor
            FROM OcupacaoConsumoProduto ocp
            WHERE ocp.OcupacaoId IN (SELECT OcupacaoId FROM oc)
            GROUP BY ocp.OcupacaoId
          ),
          base AS (
            SELECT oc.*, ISNULL(cons.qtd, 0) AS qtd, ISNULL(cons.valor, 0) AS valor
            FROM oc LEFT JOIN cons ON cons.OcupacaoId = oc.OcupacaoId
            WHERE @grupo = 'T' OR (@grupo = 'G' AND oc.grupo = 1) OR (@grupo = 'N' AND oc.grupo = 0)
          )
          SELECT s.SuiteId                                 AS suiteId,
                 s.Nome                                    AS suite,
                 sc.Nome                                   AS classe,
                 COUNT(*)                                  AS ocupacoes,
                 SUM(b.grupo)                              AS ocupacoesGrupo,
                 COUNT(*) - SUM(b.grupo)                   AS ocupacoesSemGrupo,
                 AVG(CAST(b.minutos AS FLOAT))             AS tempoMedioMin,
                 AVG(CAST(b.qtd AS FLOAT))                 AS consumoQtdMedio,
                 AVG(CAST(b.valor AS FLOAT))               AS consumoValorMedio,
                 SUM(CAST(b.qtd AS FLOAT))                 AS consumoQtdTotal,
                 SUM(CAST(b.valor AS FLOAT))               AS consumoValorTotal,
                 GROUPING(s.SuiteId)                       AS totalGeral
          FROM base b
          INNER JOIN Suite s        ON s.SuiteId = b.SuiteId
          INNER JOIN SuiteClasse sc ON sc.ClasseId = s.ClasseId
          GROUP BY GROUPING SETS ((s.SuiteId, s.Nome, sc.Nome), ())
          ORDER BY GROUPING(s.SuiteId), s.Nome`);

      const dias = Math.round((fim - ini) / 86400000) + 1;
      const linhas = r.recordset.map((l) => ({ ...l, ocupacoesDia: l.ocupacoes / dias }));
      const resumo = linhas.find((l) => l.totalGeral === 1) || null;

      return ok(res, linhas.filter((l) => l.totalGeral === 0), { resumo, dias });
    } catch (error) { return erro(res, error); }
  },

  //localhost:7098/suites/colunas  -> estrutura das tabelas usadas no dashboard
  async colunas(req, res) {
    try {
      const pool = await getPool();
      const r = await pool.request().query(`
        SELECT TABLE_NAME AS tabela, COLUMN_NAME AS coluna, DATA_TYPE AS tipo
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME IN ('Ocupacao','OcupacaoConsumoProduto','OcupacaoClientes','Cliente','Suite','SuiteClasse')
        ORDER BY TABLE_NAME, ORDINAL_POSITION`);
      return ok(res, r.recordset);
    } catch (error) { return erro(res, error); }
  },
};
