
import db from './connection.js';

// Cria a tabela principal de obras, caso ainda não exista.
db.exec(`
    CREATE TABLE IF NOT EXISTS obras (
        id TEXT PRIMARY KEY NOT NULL,
        "nºDoc" TEXT,
        tipo TEXT,
        tema TEXT,
        local TEXT,
        data TEXT,
        idioma TEXT,
        nome TEXT,
        cargo TEXT,
        instituicao TEXT,
        conservacao TEXT,
        proprietario TEXT,
        "local arquivo" TEXT,
        compartimento TEXT,
        "sub compartimento" TEXT,
        sublocal TEXT,
        localizacao TEXT,
        "data arquivamento" TEXT,
        tempo TEXT,
        "tipo de arquivo" TEXT,
        retirada TEXT,
        "data de retirada" TEXT,
        "data devolucao" TEXT,
        coluna1 TEXT,
        coluna2 TEXT,
        obs TEXT
    );
`);

// Verifica se a coluna imagem já existe.
const colunas = db.prepare('PRAGMA table_info(obras)').all();

const possuiColunaImagem = colunas.some(
    (coluna) => coluna.name === 'imagem'
);

// Adiciona a coluna apenas se ainda não existir.
if (!possuiColunaImagem) {
    db.exec('ALTER TABLE obras ADD COLUMN imagem TEXT');
    console.log('Coluna imagem adicionada à tabela obras!');
} else {
    console.log('Coluna imagem já existe.');
}

console.log('Tabela de obras criada ou já existente!');
