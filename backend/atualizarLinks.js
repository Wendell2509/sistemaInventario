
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

const linhaCabecalho = 13;
const totalEsperado = 117;

function atualizarLinks() {
    console.log('\n===== ATUALIZAÇÃO DOS HIPERLINKS =====\n');

    if (!fs.existsSync(caminhoArquivo)) {
        throw new Error('Arquivo Excel não encontrado.');
    }

    const workbook = XLSX.readFile(caminhoArquivo);
    const worksheet = workbook.Sheets['DOCUMENTOS'];

    if (!worksheet) {
        throw new Error('A aba DOCUMENTOS não foi encontrada.');
    }

    const linhas = XLSX.utils.sheet_to_json(worksheet, {
        header: 1,
        defval: '',
        raw: false
    });

    const cabecalhos = linhas[linhaCabecalho - 1];

    const indiceId = cabecalhos.findIndex(
        valor => String(valor).trim().toUpperCase() === 'ID'
    );

    const indiceDoc = cabecalhos.findIndex(
        valor => String(valor).trim().toUpperCase().includes('DOC')
    );

    if (indiceId === -1 || indiceDoc === -1) {
        throw new Error('Colunas ID ou N.º DOC não encontradas.');
    }

    const colunaDoc = XLSX.utils.encode_col(indiceDoc);
    const links = [];

    for (let i = linhaCabecalho; i < linhas.length; i++) {
        const registro = linhas[i];
        const id = String(registro[indiceId] ?? '').trim();

        if (!/^\d+$/.test(id) ||
            Number(id) < 1 ||
            Number(id) > totalEsperado) {
            continue;
        }

        const endereco = `${colunaDoc}${i + 1}`;
        const destino = worksheet[endereco]?.l?.Target;

        if (!destino) {
            throw new Error(`Hiperlink ausente no documento ID ${id}.`);
        }

        links.push({
            id,
            destino
        });
    }

    if (links.length !== totalEsperado) {
        throw new Error(
            `Esperados ${totalEsperado} links, encontrados ${links.length}.`
        );
    }

    const idsUnicos = new Set(links.map(link => link.id));

    if (idsUnicos.size !== totalEsperado) {
        throw new Error('Existem IDs duplicados na planilha.');
    }

    for (let id = 1; id <= totalEsperado; id++) {
        if (!idsUnicos.has(String(id))) {
            throw new Error(`ID ${id} não encontrado.`);
        }
    }

    const totalBanco = db.prepare(
        'SELECT COUNT(*) AS total FROM obras'
    ).get().total;

    if (totalBanco !== totalEsperado) {
        throw new Error(
            `O banco possui ${totalBanco} registros, não ${totalEsperado}.`
        );
    }

    const atualizar = db.prepare(
        'UPDATE obras SET "nºDoc" = ? WHERE id = ?'
    );

    const verificar = db.prepare(
        'SELECT id FROM obras WHERE id = ?'
    );

    const transacao = db.transaction(() => {
        for (const link of links) {
            if (!verificar.get(link.id)) {
                throw new Error(`Documento ID ${link.id} não existe no banco.`);
            }

            atualizar.run(link.destino, link.id);
        }
    });

    transacao();

    console.log(`Links atualizados: ${links.length}`);
    console.log('Campo atualizado: nºDoc');
    console.log('Demais campos preservados.');
    console.log('\nAtualização concluída com sucesso!');
}

try {
    atualizarLinks();
} catch (erro) {
    console.error('\nERRO:', erro.message);
} finally {
    db.close();
}
