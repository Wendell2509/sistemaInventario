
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

const workbook = XLSX.readFile(caminhoArquivo, {
    cellStyles: true
});

const worksheet = workbook.Sheets['DOCUMENTOS'];

if (!worksheet) {
    throw new Error('A aba DOCUMENTOS não foi encontrada.');
}

const linhas = XLSX.utils.sheet_to_json(worksheet, {
    header: 1,
    defval: '',
    raw: false
});

const linhaCabecalho = 13;
const cabecalhos = linhas[linhaCabecalho - 1];

const indiceId = cabecalhos.findIndex(
    valor => String(valor).trim().toUpperCase() === 'ID'
);

const indiceDoc = cabecalhos.findIndex(
    valor => String(valor).trim().toUpperCase().includes('DOC')
);

if (indiceId === -1 || indiceDoc === -1) {
    throw new Error('Não foi possível localizar ID ou N.º DOC.');
}

const colunaDoc = XLSX.utils.encode_col(indiceDoc);

console.log('\n===== VERIFICAÇÃO DE HIPERLINKS =====\n');

let encontrados = 0;

for (let i = linhaCabecalho; i < linhas.length; i++) {
    const registro = linhas[i];

    const id = String(registro[indiceId] ?? '').trim();

    if (!/^\d+$/.test(id) || Number(id) < 1 || Number(id) > 117) {
        continue;
    }

    const endereco = `${colunaDoc}${i + 1}`;
    const celula = worksheet[endereco];

    if (!celula) continue;

    const texto = String(celula.v ?? '');
    const destino = celula.l?.Target ?? '';

    if (destino) {
        encontrados++;

        console.log(`ID: ${id}`);
        console.log(`Texto: ${texto}`);
        console.log(`Destino: ${destino}`);
        console.log('-----------------------------');
    }
}

console.log(`\nTotal de hiperlinks encontrados: ${encontrados}`);
console.log('\nNenhum dado foi alterado.');
