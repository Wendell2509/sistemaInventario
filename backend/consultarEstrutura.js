
import db from './src/database/connection.js';

try {
    console.log('\n===== ESTRUTURA DA TABELA OBRAS =====\n');

    const colunas = db.prepare(`
        PRAGMA table_info(obras)
    `).all();

    for (const coluna of colunas) {
        console.log(
            `${coluna.name} | Tipo: ${coluna.type} | ` +
            `Obrigatório: ${coluna.notnull ? 'Sim' : 'Não'} | ` +
            `Chave primária: ${coluna.pk ? 'Sim' : 'Não'}`
        );
    }

    const total = db.prepare(`
        SELECT COUNT(*) AS quantidade FROM obras
    `).get();

    console.log(`\nTotal de registros: ${total.quantidade}`);
    console.log('\nNenhum dado foi alterado.');

} catch (erro) {
    console.error('Erro:', erro.message);
} finally {
    db.close();
}
