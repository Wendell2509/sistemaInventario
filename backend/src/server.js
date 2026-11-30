import express from 'express';
import './database/init.js';
import obrasRoutes from './routes/obras.js';

const app = express();
const PORT = 3000;

// Permite que o frontend Vite (porta 5173) consulte a API (porta 3000).
app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
});

app.use(express.json());

app.get('/', (req, res) => {
    res.json({ message: 'API do Sistema de Inventário de Documentos funcionando!' });
});

app.use('/api/obras', obrasRoutes);

app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
});
