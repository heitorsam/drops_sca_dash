require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const sql = require('mssql');

// Autenticação Windows via NTLM (tedious): funciona de uma máquina fora do
// domínio, informando DOMINIO\usuario + senha do Windows do servidor.
const config = {
  server: process.env.DB_SERVER,
  port: process.env.DB_INSTANCE ? undefined : Number(process.env.DB_PORT || 1433),
  database: process.env.DB_DATABASE || 'master',
  authentication: {
    type: 'ntlm',
    options: {
      domain: process.env.DB_DOMAIN,
      userName: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
    },
  },
  options: {
    instanceName: process.env.DB_INSTANCE || undefined,
    encrypt: false,               // Criptografia "Opcional" no SSMS
    trustServerCertificate: true,
  },
  connectionTimeout: 15000,
  requestTimeout: 60000,
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
};

let poolPromise;

// Pool único reaproveitado por todos os controllers
function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config).connect().catch((err) => {
      poolPromise = undefined;
      throw err;
    });
  }
  return poolPromise;
}

module.exports = { sql, getPool, config };
