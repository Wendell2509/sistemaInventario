
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';
import db from './src/database/connection.js';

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

const campos = [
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

function importar() {
    console.log('\n===== IMPORTAÇÃO DE DOCUMENTOS =====\n');

    if (!fs.existsSync(caminhoArquivo)) {
        throw new Error('Arquivo Excel não encontrado.');
    }

    const totalAtual = db.prepare(
        'SELECT COUNT(*) AS total FROM obras'
    ).get().total;

    if (totalAtual !== 0) {
        throw new Error(
            `O banco não está vazio. Foram encontrados ${totalAtual} registros.`
        );
    }

    const workbook = XLSX.readFile(caminhoArquivo);
    const worksheet = workbook.Sheets[nomeAba];

    if (!worksheet) {
        throw new Error(`A aba "${nomeAba}" não foi encontrada.`);
    }

    const linhas = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: '',
        raw: false
    });

    const cabecalhos = linhas[linhaCabecalho - 1].map(valor => {
        const nome = normalizar(valor);
        return aliases[nome] ?? '';
    });

    if (cabecalhos.length !== campos.length ||
        campos.some(campo => !cabecalhos.includes(campo)) ||
        new Set(cabecalhos).size !== campos.length) {
        throw new Error('A estrutura das colunas não corresponde ao esperado.');
    }

    const indices = Object.fromEntries(
        campos.map(campo => [campo, cabecalhos.indexOf(campo)])
    );

    const documentos = linhas.slice(linhaCabecalho)
        .filter(registro => {
            const id = String(registro[indices.id] ?? '').trim();

            const possuiDados = campos.some(campo => {
                if (campo === 'id' || campo === 'tempo') return false;
                return String(registro[indices[campo]] ?? '').trim() !== '';
            });

            return /^\d+$/.test(id) &&
                Number(id) >= 1 &&
                Number(id) <= idMaximoEsperado &&
                possuiDados;
        })
        .map(registro => {
            const documento = {};

            for (const campo of campos) {
                documento[campo] = campo === 'tempo'
                    ? '0'
                    : String(registro[indices[campo]] ?? '').trim() || null;
            }

            return documento;
        });

    if (documentos.length !== idMaximoEsperado) {
        throw new Error(
            `Esperados ${idMaximoEsperado} documentos, encontrados ${documentos.length}.`
        );
    }

    const ids = documentos.map(documento => documento.id);
    const idsUnicos = new Set(ids);

    if (idsUnicos.size !== idMaximoEsperado) {
        throw new Error('Foram encontrados IDs duplicados.');
    }

    for (let id = 1; id <= idMaximoEsperado; id++) {
        if (!idsUnicos.has(String(id))) {
            throw new Error(`O ID ${id} está ausente.`);
        }
    }

    const nomesColunas = campos.map(campo =>
        `"${campo.replaceAll('"', '""')}"`
    ).join(', ');

    const parametros = campos.map(() => '?').join(', ');

    const inserir = db.prepare(
        `INSERT INTO obras (${nomesColunas}) VALUES (${parametros})`
    );

    const transacao = db.transaction(() => {
        for (const documento of documentos) {
            inserir.run(...campos.map(campo => documento[campo]));
        }
    });

    transacao();

    console.log(`Documentos importados: ${documentos.length}`);
    console.log(`Primeiro ID: ${Math.min(...ids.map(Number))}`);
    console.log(`Último ID: ${Math.max(...ids.map(Number))}`);
    console.log('Campo tempo inicializado com 0.');
    console.log('\nImportação concluída com sucesso!');
}

try {
    importar();
} catch (erro) {
    console.error('\nERRO NA IMPORTAÇÃO:', erro.message);
} finally {
    db.close();
}
