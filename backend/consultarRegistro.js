
import db from './src/database/connection.js';

try {
    const registros = db.prepare(`
        SELECT id
        FROM obras
    `).all();

    console.log('\n===== REGISTROS EXISTENTES =====');
    console.log(`Quantidade: ${registros.length}`);

    for (const registro of registros) {
        console.log(`ID: ${registro.id}`);
    }

    console.log('\nNenhum dado foi alterado.');

} catch (erro) {
    console.error('Erro:', erro.message);
} finally {
    db.close();
}
