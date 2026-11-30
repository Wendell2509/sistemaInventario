
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const caminhoArquivo = path.resolve(
    __dirname,
    '..',
    '..',
    'Cópia de ARQUIVO BANCO DE DADOS.xlsx'
);

const nomeAba = 'DOCUMENTOS';
const linhaCabecalho = 13;
const idMaximoEsperado = 117;

const camposEsperados = [
    'id', 'nºDoc', 'tipo', 'tema', 'local', 'data',
    'idioma', 'nome', 'cargo', 'instituicao',
    'conservacao', 'proprietario', 'local arquivo',
    'compartimento', 'sub compartimento', 'sublocal',
    'localizacao', 'data arquivamento', 'tempo',
    'tipo de arquivo', 'retirada', 'data de retirada',
    'data devolucao', 'coluna1', 'coluna2', 'obs'
];

function normalizar(texto) {
    return String(texto)
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, ' ')
        .trim();
}

const aliases = {
    'ID': 'id',
    'N DOC': 'nºDoc',
    'TIPO': 'tipo',
    'TEMA': 'tema',
    'LOCAL': 'local',
    'DATA': 'data',
    'IDIOMA': 'idioma',
    'NOME': 'nome',
    'CARGO': 'cargo',
    'INSTITUICAO': 'instituicao',
    'CONSERVACAO': 'conservacao',
    'PROPRIETARIO': 'proprietario',
    'LOCAL ARQUIV': 'local arquivo',
    'COMPARTIMENTO': 'compartimento',
    'SUB COMPART': 'sub compartimento',
    'SUBLOCAL': 'sublocal',
    'LOCALIZACAO': 'localizacao',
    'DATA ARQUIVAMENTO': 'data arquivamento',
    'TEMPO': 'tempo',
    'TIPO DE ARQUIVO': 'tipo de arquivo',
    'RETIRADA': 'retirada',
    'DATA RETIRADA': 'data de retirada',
    'DATA DEVOL': 'data devolucao',
    'COLUNA1': 'coluna1',
    'COLUNA2': 'coluna2',
    'OBS': 'obs'
};

function analisarPlanilha() {
    console.log('\n===== ANÁLISE LOCAL DA PLANILHA =====\n');

    if (!fs.existsSync(caminhoArquivo)) {
        console.log('ERRO: arquivo Excel não encontrado.');
        return;
    }

    const workbook = XLSX.readFile(caminhoArquivo);
    const worksheet = workbook.Sheets[nomeAba];

    if (!worksheet) {
        console.log(`ERRO: aba ${nomeAba} não encontrada.`);
        return;
    }

    const linhas = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: '',
        raw: false
    });

    const indiceCabecalho = linhaCabecalho - 1;
    const linha = linhas[indiceCabecalho];

    if (!linha) {
        console.log('ERRO: cabeçalho não encontrado.');
        return;
    }

    const cabecalhos = linha.map(valor => {
        const nomeNormalizado = normalizar(valor);
        return aliases[nomeNormalizado] ?? '';
    });

    const registros = linhas.slice(linhaCabecalho).filter(registro =>
        registro.some(valor => String(valor).trim() !== '')
    );

    console.log('ARQUIVO');
    console.log(`Aba analisada: ${nomeAba}`);
    console.log(`Linha do cabeçalho: ${linhaCabecalho}`);
    console.log(`Linhas com algum conteúdo: ${registros.length}`);

    // Verifica as colunas.
    const ausentes = camposEsperados.filter(
        campo => !cabecalhos.includes(campo)
    );

    const extras = cabecalhos.filter(campo => campo === '');

    const duplicadas = cabecalhos.filter(
        (campo, indice) =>
            campo !== '' && cabecalhos.indexOf(campo) !== indice
    );

    console.log('\nCOLUNAS');
    console.log(`Encontradas: ${cabecalhos.filter(Boolean).length}`);
    console.log(`Esperadas: ${camposEsperados.length}`);
    console.log(`Ausentes: ${ausentes.length}`);
    console.log(`Não reconhecidas: ${extras.length}`);
    console.log(`Duplicadas: ${duplicadas.length}`);

    if (ausentes.length) {
        console.log('Colunas ausentes:', ausentes);
    }

    if (extras.length) {
        console.log('Posições não reconhecidas:', extras.length);
    }

    if (duplicadas.length) {
        console.log('Colunas duplicadas:', duplicadas);
    }

    const indiceId = cabecalhos.indexOf('id');
    const indiceTempo = cabecalhos.indexOf('tempo');

    if (indiceId === -1) {
        console.log('\nERRO: coluna ID não reconhecida.');
        return;
    }

    // Separa as linhas conforme os dados que realmente possuem.
    const idsEncontrados = new Set();
    const idsDuplicados = new Set();
    const idsAcimaDoLimite = new Set();

    const idsInvalidos = [];

    let linhasComDadosDocumento = 0;
    let linhasComIdEOutrosDados = 0;
    let linhasSemIdEComOutrosDados = 0;
    let linhasComIdSemOutrosDados = 0;
    let linhasSemIdSemOutrosDados = 0;

    let linhasComIdNoIntervalo = 0;
    let linhasComIdAcimaDoLimite = 0;

    for (const registro of registros) {
        const id = String(registro[indiceId] ?? '').trim();

        // Ignora ID e TEMPO para verificar se há dados de documento.
        const possuiDadosDocumento = registro.some((valor, indice) => {
            if (indice === indiceId || indice === indiceTempo) {
                return false;
            }

            return String(valor ?? '').trim() !== '';
        });

        if (possuiDadosDocumento) {
            linhasComDadosDocumento++;

            if (id) {
                linhasComIdEOutrosDados++;
            } else {
                linhasSemIdEComOutrosDados++;
            }
        } else if (id) {
            linhasComIdSemOutrosDados++;
        } else {
            linhasSemIdSemOutrosDados++;
        }

        if (!id) continue;

        if (!/^\d+$/.test(id)) {
            idsInvalidos.push(id);
            continue;
        }

        if (idsEncontrados.has(id)) {
            idsDuplicados.add(id);
        }

        idsEncontrados.add(id);

        const idNumerico = Number(id);

        if (idNumerico >= 1 && idNumerico <= idMaximoEsperado) {
            linhasComIdNoIntervalo++;
        } else if (idNumerico > idMaximoEsperado) {
            linhasComIdAcimaDoLimite++;
            idsAcimaDoLimite.add(id);
        }
    }

    // Identifica os IDs ausentes entre 1 e 117.
    const idsAusentes = [];

    for (let id = 1; id <= idMaximoEsperado; id++) {
        if (!idsEncontrados.has(String(id))) {
            idsAusentes.push(id);
        }
    }

    console.log('\nIDENTIFICADORES');
    console.log(`IDs distintos encontrados: ${idsEncontrados.size}`);
    console.log(`IDs duplicados: ${idsDuplicados.size}`);
    console.log(`IDs inválidos: ${idsInvalidos.length}`);

    console.log(`\nANÁLISE DOS IDs DE 1 A ${idMaximoEsperado}`);
    console.log(`Linhas com ID nesse intervalo: ${linhasComIdNoIntervalo}`);
    console.log(`IDs ausentes: ${idsAusentes.length}`);

    if (idsAusentes.length) {
        console.log('IDs ausentes:', idsAusentes.join(', '));
    }

    console.log(`\nIDs ACIMA DE ${idMaximoEsperado}`);
    console.log(`Linhas encontradas: ${linhasComIdAcimaDoLimite}`);
    console.log(`IDs distintos: ${idsAcimaDoLimite.size}`);

    console.log('\nCLASSIFICAÇÃO DAS LINHAS');
    console.log(`Com dados além de ID e tempo: ${linhasComDadosDocumento}`);
    console.log(`Com ID e outros dados: ${linhasComIdEOutrosDados}`);
    console.log(`Sem ID, mas com outros dados: ${linhasSemIdEComOutrosDados}`);
    console.log(`Com ID, mas sem outros dados: ${linhasComIdSemOutrosDados}`);
    console.log(`Sem ID e sem outros dados: ${linhasSemIdSemOutrosDados}`);

    console.log('\nCAMPOS VAZIOS');

    for (let indice = 0; indice < cabecalhos.length; indice++) {
        if (!cabecalhos[indice]) continue;

        const quantidade = registros.filter(registro =>
            String(registro[indice] ?? '').trim() === ''
        ).length;

        console.log(`${cabecalhos[indice]}: ${quantidade}`);
    }

    console.log('\n===== FIM DA ANÁLISE =====');
    console.log('Nenhum dado da planilha foi alterado.');
}

try {
    analisarPlanilha();
} catch (erro) {
    console.log('\nNão foi possível analisar a planilha.');
    console.log('Detalhe técnico:', erro.message);
}
