const { sql, getPool } = require('../config/dbSqlServer');

const ok = (res, lista, extra = {}) => res.status(200).json({
  lista,
  total: lista.length,
  ...extra,
  codAcao: 0,
  msgInterna: '',
  msgExterna: '',
  msgExternaExibir: '1',
  statusVersao: 1,
  statusVersaoMsg: '',
});

const erro = (res, error) => {
  console.error('Erro ao processar a solicitação:', error.toString());
  return res.status(200).json({
    codAcao: 4,
    msgInterna: error.toString(),
    msgExterna: 'Função indisponível no momento',
    msgExternaExibir: '1',
    statusVersao: 1,
    statusVersaoMsg: '',
  });
};

// Confere se o banco existe (evita SQL injection no nome do banco)
async function validaBanco(pool, banco) {
  const r = await pool.request()
    .input('banco', sql.NVarChar, banco)
    .query('SELECT name FROM sys.databases WHERE name = @banco AND state_desc = \'ONLINE\'');
  if (!r.recordset.length) throw new Error(`Banco inválido: ${banco}`);
  return `[${banco.replace(/]/g, ']]')}]`;
}

module.exports = {

  //localhost:7098/teste/conexao
  async conexao(req, res) {
    try {
      const pool = await getPool();
      const r = await pool.request().query(`
        SELECT @@SERVERNAME AS servidor,
               DB_NAME() AS banco,
               SUSER_SNAME() AS usuario,
               CAST(SERVERPROPERTY('ProductVersion') AS VARCHAR(50)) AS versao,
               CAST(SERVERPROPERTY('Edition') AS VARCHAR(100)) AS edicao,
               GETDATE() AS data_hora`);
      return ok(res, r.recordset);
    } catch (error) { return erro(res, error); }
  },

  //localhost:7098/teste/bancos
  async bancos(req, res) {
    try {
      const pool = await getPool();
      const r = await pool.request().query(`
        SELECT name AS banco FROM sys.databases
        WHERE state_desc = 'ONLINE' AND HAS_DBACCESS(name) = 1
        ORDER BY CASE WHEN database_id <= 4 THEN 1 ELSE 0 END, name`);
      return ok(res, r.recordset);
    } catch (error) { return erro(res, error); }
  },

  //localhost:7098/teste/tabelas?banco=xxx
  async tabelas(req, res) {
    try {
      const pool = await getPool();
      const banco = await validaBanco(pool, req.query.banco);
      const r = await pool.request().query(`
        SELECT t.TABLE_SCHEMA AS esquema, t.TABLE_NAME AS tabela, t.TABLE_TYPE AS tipo
        FROM ${banco}.INFORMATION_SCHEMA.TABLES t
        ORDER BY t.TABLE_SCHEMA, t.TABLE_NAME`);
      return ok(res, r.recordset);
    } catch (error) { return erro(res, error); }
  },

  //localhost:7098/teste/select?banco=xxx&esquema=dbo&tabela=yyy&top=100
  async select(req, res) {
    try {
      const { esquema = 'dbo', tabela } = req.query;
      const top = Math.min(Math.max(parseInt(req.query.top, 10) || 100, 1), 1000);
      const pool = await getPool();
      const banco = await validaBanco(pool, req.query.banco);

      // Confere se a tabela existe antes de montar o SELECT
      const existe = await pool.request()
        .input('esquema', sql.NVarChar, esquema)
        .input('tabela', sql.NVarChar, tabela)
        .query(`SELECT 1 FROM ${banco}.INFORMATION_SCHEMA.TABLES
                WHERE TABLE_SCHEMA = @esquema AND TABLE_NAME = @tabela`);
      if (!existe.recordset.length) throw new Error(`Tabela inválida: ${esquema}.${tabela}`);

      const q = (s) => `[${s.replace(/]/g, ']]')}]`;
      const r = await pool.request().query(`SELECT TOP (${top}) * FROM ${banco}.${q(esquema)}.${q(tabela)}`);
      return ok(res, r.recordset, { colunas: Object.keys(r.recordset.columns || {}) });
    } catch (error) { return erro(res, error); }
  },
};
