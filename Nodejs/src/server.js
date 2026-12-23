require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const express = require('express');

try {

    const app = express();
    const routes = require('./routes');

    // CORS (antes do parser para que erros de payload também recebam o header)
    app.use((req, res, next) => {
        res.header('Access-Control-Allow-Origin', '*');
        res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
        res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
        next();
    });

    app.use(express.urlencoded({ extended: true, limit: '50mb' }));
    app.use(express.json({ limit: '50mb' }));

    app.use(routes);

    // Handler de erro: sempre devolve JSON no padrão do portal
    app.use((err, req, res, next) => {
        console.error('Erro no middleware:', err.toString());
        res.status(200).json({
            codAcao: 4,
            msgInterna: err.toString(),
            msgExterna: err.type === 'entity.too.large'
                ? 'Arquivo muito grande.'
                : 'Erro ao processar a requisição.',
            msgExternaExibir: '1',
            statusVersao: 1,
            statusVersaoMsg: ''
        });
    });

    const porta = Number(process.env.PORT || 7098);

    app.listen(porta, '0.0.0.0', () => {
        console.log('Servidor iniciado na porta:', porta);
    });

} catch (err) {

    console.log(err.toString());

}
