const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

/*
 * Previsão de visitas (python/previsao.py). O cálculo leva cerca de 1 minuto, então roda em
 * segundo plano no máximo uma vez por dia; o resultado fica em cache/previsao-visitas.json.
 */
const RAIZ = path.join(__dirname, '..', '..');
const SCRIPT = path.join(RAIZ, 'python', 'previsao.py');
const CACHE = path.join(RAIZ, 'cache', 'previsao-visitas.json');
const PYTHON = process.env.PYTHON_BIN || path.join(
  RAIZ, 'python', '.venv', ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']));
const LIMITE_MS = 5 * 60000;
const ESPERA_APOS_ERRO_MS = 10 * 60000;

let calculando = false;
let falha = null; // { em, msg }

function lerCache() {
  try { return JSON.parse(fs.readFileSync(CACHE, 'utf8')); } catch { return null; }
}

function executarPython(entrada) {
  return new Promise((resolve, reject) => {
    const p = spawn(PYTHON, [SCRIPT], { windowsHide: true, timeout: LIMITE_MS });
    let saida = '';
    let erros = '';
    p.stdout.on('data', (d) => { saida += d; });
    p.stderr.on('data', (d) => { erros += d; });
    p.stdin.on('error', () => {}); // o motivo real chega por 'error' ou 'close'
    p.on('error', reject);
    p.on('close', (codigo) => {
      if (codigo !== 0) return reject(new Error(erros.trim().split('\n').pop() || `Python encerrou (${codigo})`));
      try { return resolve(JSON.parse(saida)); } catch (e) { return reject(e); }
    });
    p.stdin.end(JSON.stringify(entrada));
  });
}

async function calcular(serie, horizonte) {
  calculando = true;
  try {
    const r = await executarPython({ serie, horizonte });
    fs.mkdirSync(path.dirname(CACHE), { recursive: true });
    fs.writeFileSync(`${CACHE}.tmp`, JSON.stringify(r));
    fs.renameSync(`${CACHE}.tmp`, CACHE);
    falha = null;
  } catch (e) {
    console.error('Erro na previsão de visitas:', e.message);
    falha = { em: Date.now(), msg: e.message };
  } finally { calculando = false; }
}

// serie: dias completos [{ data, ocupacoes }]. Devolve o que houver no cache e recalcula se estiver vencido.
function obterPrevisao(serie, horizonte) {
  const cache = lerCache();
  const atual = cache?.treino.fim === serie.at(-1)?.data;
  const emEspera = falha && Date.now() - falha.em < ESPERA_APOS_ERRO_MS;
  if (!atual && !calculando && !emEspera) calcular(serie, horizonte);
  return { resultado: cache, atual, calculando, falhou: !atual && !calculando && !!falha };
}

module.exports = { obterPrevisao };
