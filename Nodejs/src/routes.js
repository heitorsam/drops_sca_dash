const express = require('express');

const TesteController = require('./controllers/TesteController');
const SuitesDashboardController = require('./controllers/suites/SuitesDashboardController');
const PerfilController = require('./controllers/perfil/PerfilController');

const routes = express.Router();

/* DROPS SCA DASH */

/* TESTE DE CONEXAO */

//localhost:7098/teste/conexao
routes.get('/teste/conexao', TesteController.conexao);

//localhost:7098/teste/bancos
routes.get('/teste/bancos', TesteController.bancos);

//localhost:7098/teste/tabelas?banco=xxx
routes.get('/teste/tabelas', TesteController.tabelas);

//localhost:7098/teste/select?banco=xxx&esquema=dbo&tabela=yyy&top=100
routes.get('/teste/select', TesteController.select);

/* SUITES */

//localhost:7098/suites/dashboard?dataInicio=2026-11-01&dataFim=2026-11-30&grupo=T
routes.get('/suites/dashboard', SuitesDashboardController.dashboard);

//localhost:7098/suites/colunas
routes.get('/suites/colunas', SuitesDashboardController.colunas);

/* PERFIL */

//localhost:7098/perfil/visitas?dataInicio=2026-09-01&dataFim=2026-11-30
routes.get('/perfil/visitas', PerfilController.visitas);

//localhost:7098/perfil/visitas/previsao
routes.get('/perfil/visitas/previsao', PerfilController.visitasPrevisao);

//localhost:7098/perfil/consumo?dataInicio=2026-09-01&dataFim=2026-11-30
routes.get('/perfil/consumo', PerfilController.consumo);

//localhost:7098/perfil/suites?dataInicio=2026-09-01&dataFim=2026-11-30
routes.get('/perfil/suites', PerfilController.suites);

//localhost:7098/perfil/clientes
routes.get('/perfil/clientes', PerfilController.clientes);

module.exports = routes;
