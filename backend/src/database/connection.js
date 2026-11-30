
import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Identifica o diretório atual deste arquivo
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define onde o arquivo do banco será armazenado
const databasePath = path.resolve(__dirname, '../../database/inventario.db');

// Cria ou abre o banco de dados
const db = new Database(databasePath);

// Habilita as chaves estrangeiras
db.pragma('foreign_keys = ON');

console.log('Conexão com SQLite estabelecida!');

export default db;
