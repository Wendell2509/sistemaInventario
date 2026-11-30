

import db from './src/database/connection.js';

try {
    console.log('\n===== VERIFICAÇÃO DO BANCO =====\n');

    const tabelas = db.prepare(`
        SELECT name
        FROM sqlite_master
        WHERE type = 'table'
        AND name NOT LIKE 'sqlite_%'
    `).all();

    console.log('TABELAS ENCONTRADAS:');

    if (tabelas.length === 0) {
        console.log('Nenhuma tabela encontrada.');
    }

    for (const tabela of tabelas) {
        console.log(`\nTabela: ${tabela.name}`);

        const resultado = db.prepare(
            `SELECT COUNT(*) AS quantidade FROM "${tabela.name}"`
        ).get();

        console.log(`Registros: ${resultado.quantidade}`);
    }

    console.log('\n===== FIM DA VERIFICAÇÃO =====');
    console.log('Nenhum registro foi alterado.');

} catch (erro) {
    console.error('Erro ao verificar banco:', erro.message);
} finally {
    db.close();
}
