
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import './database/init.js';
import obrasRoutes from './routes/obras.js';

const app = express();
const PORT = 3000;

// Identifica o diretório atual.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Caminho da pasta de imagens.
const uploadsPath = path.resolve(__dirname, '../uploads');

// Permite que o frontend Vite consulte a API.
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.sendStatus(204);
    }

    next();
});

// Permite receber dados JSON.
app.use(express.json());

// Disponibiliza as imagens armazenadas em uploads.
app.use('/uploads', express.static(uploadsPath));

app.get('/', (req, res) => {
    res.json({
        message: 'API do Sistema de Inventário de Documentos funcionando!'
    });
});

// Rotas dos documentos.
app.use('/api/obras', obrasRoutes);

app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
    console.log(`Imagens disponíveis em http://localhost:${PORT}/uploads/`);
});
