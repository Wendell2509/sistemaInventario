
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import db from './database/connection.js';

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !supabaseSecretKey) {
    throw new Error('Verifique as credenciais do Supabase no arquivo .env');
}

const supabase = createClient(supabaseUrl, supabaseSecretKey);

async function migrar() {
    try {
        const obras = db.prepare('SELECT * FROM obras').all();

        console.log(`Registros encontrados no SQLite: ${obras.length}`);

        const tamanhoLote = 25;

        for (let i = 0; i < obras.length; i += tamanhoLote) {
            const lote = obras.slice(i, i + tamanhoLote);

            const { error } = await supabase
                .from('obras')
                .upsert(lote, { onConflict: 'id' });

            if (error) {
                throw error;
            }

            console.log(
                `Lote transferido: ${Math.min(i + lote.length, obras.length)} de ${obras.length}`
            );
        }

        console.log('Migração dos registros concluída!');
    } catch (error) {
        console.error('Erro durante a migração:', error.message);
    } finally {
        db.close();
    }
}

migrar();
