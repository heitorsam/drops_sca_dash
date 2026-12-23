// Teste rápido pelo terminal: npm run teste
const { getPool, config } = require('./config/dbSqlServer');

(async () => {
  console.log(`Conectando em ${config.server}${config.options.instanceName ? '\\' + config.options.instanceName : ':' + config.port} como ${config.authentication.options.domain}\\${config.authentication.options.userName}...`);
  try {
    const pool = await getPool();
    const info = await pool.request().query('SELECT @@SERVERNAME AS servidor, SUSER_SNAME() AS usuario, @@VERSION AS versao');
    console.table(info.recordset.map(r => ({ ...r, versao: r.versao.split('\n')[0] })));
    const bancos = await pool.request().query("SELECT name, create_date FROM sys.databases WHERE state_desc = 'ONLINE' ORDER BY name");
    console.table(bancos.recordset);
    await pool.close();
  } catch (err) {
    console.error('Falha:', err.message);
    process.exitCode = 1;
  }
})();
