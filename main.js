const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');

const raiz = path.normalize(
  decodeURI(window.__adobe_cep__.getSystemPath('extension')).replace(/^file:\/{1,3}/, ''));
const $ = id => document.getElementById(id);
const status = texto => { $('status').textContent = texto; };
const premiere = codigo => new Promise(r => window.__adobe_cep__.evalScript(codigo, r));

const pastaModelos = path.join(raiz, 'models');
fs.readdirSync(pastaModelos)
  .filter(f => f.endsWith('.bin'))
  .forEach(f => $('modelo').add(new Option(f, f)));

// seletor de faixa de áudio: mostra só as faixas que existem na sequência
const faixa = document.createElement('select');
faixa.add(new Option('Todas as faixas', -1));
const rotulo = document.createElement('label');
rotulo.append('Faixa de áudio', faixa);
$('gerar').before(rotulo);

let totalFaixas = -1;
async function atualizarFaixas() {
  const n = parseInt(await premiere('contarFaixas()'), 10);
  if (isNaN(n) || n === totalFaixas) return;
  const atual = Number(faixa.value);
  totalFaixas = n;
  faixa.innerHTML = '';
  faixa.add(new Option('Todas as faixas', -1));
  for (let i = 0; i < n; i++) faixa.add(new Option('Somente A' + (i + 1), i));
  faixa.value = atual < n ? atual : -1;
}
atualizarFaixas();
setInterval(() => { if (!$('gerar').disabled) atualizarFaixas(); }, 2000);

function transcrever(exe, args) {
  return new Promise((ok, falha) => {
    execFile(exe, args, { maxBuffer: 50 * 1024 * 1024, windowsHide: true },
      (erro, saida, log) => erro ? falha(new Error(String(log).slice(-600) || erro.message)) : ok());
  });
}

// lembra o último limite de caracteres usado
const arquivoConfig = path.join(os.homedir(), 'Documents', 'LegendasLocais', 'config.json');
try {
  const salvo = JSON.parse(fs.readFileSync(arquivoConfig, 'utf8'));
  if (salvo.max) $('max').value = salvo.max;
} catch (e) { /* primeira vez: usa o valor padrão */ }

$('gerar').onclick = async () => {
  const exe = path.join(raiz, 'bin', 'whisper-cli.exe');
  const preset = path.join(raiz, 'presets', 'wav.epr');
  const modelo = $('modelo').value;
  if (!fs.existsSync(exe)) return status('Falta o arquivo bin\\whisper-cli.exe (veja o LEIA-ME).');
  if (!fs.existsSync(preset)) return status('Falta o arquivo presets\\wav.epr (veja o LEIA-ME).');
  if (!modelo) return status('Coloque um modelo .bin na pasta models e reabra o painel.');

  const pasta = path.join(os.homedir(), 'Documents', 'LegendasLocais');
  const base = path.join(pasta, 'legendas-' + Date.now());
  const wav = base + '.wav';
  $('gerar').disabled = true;
  try {
    fs.mkdirSync(pasta, { recursive: true });
    const max = Math.min(90, Math.max(10, Number($('max').value) || 42));
    $('max').value = max;
    fs.writeFileSync(arquivoConfig, JSON.stringify({ max }));
    status('Exportando o áudio da timeline...');
    await new Promise(r => setTimeout(r, 100));
    const exportado = await premiere(`exportarAudio(${JSON.stringify(wav)}, ${JSON.stringify(preset)}, ${Number(faixa.value)})`);
    if (!fs.existsSync(wav)) throw new Error('O áudio não foi exportado. ' + exportado);

    status('Transcrevendo no seu computador. Vídeos longos demoram...');
    await transcrever(exe, ['-m', path.join(pastaModelos, modelo), '-f', wav,
      '-l', $('idioma').value, '-ml', String(max), '-sow',
      '-osrt', '-of', base]);

    status('Criando a faixa de legendas...');
    const resposta = await premiere(`criarLegendas(${JSON.stringify(base + '.srt')})`);
    if (resposta !== 'OK') throw new Error(resposta);
    status('Legendas criadas. Edite em Janela > Texto > Legendas.');
  } catch (e) {
    status('Não deu certo:\n' + e.message);
  } finally {
    if (fs.existsSync(wav)) fs.unlinkSync(wav);
    $('gerar').disabled = false;
  }
};
