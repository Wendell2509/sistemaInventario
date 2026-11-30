import express from 'express';
import db from '../database/connection.js';

const router = express.Router();

// Nomes exatamente iguais aos campos da planilha e às colunas do SQLite.
const campos = [
    'nºDoc', 'tipo', 'tema', 'local', 'data', 'idioma', 'nome', 'cargo',
    'instituicao', 'conservacao', 'proprietario', 'local arquivo',
    'compartimento', 'sub compartimento', 'sublocal', 'localizacao',
    'data arquivamento', 'tempo', 'tipo de arquivo', 'retirada',
    'data de retirada', 'data devolucao', 'coluna1', 'coluna2', 'obs'
];

const identificadoresSQL = campos.map((campo) => `"${campo.replaceAll('"', '""')}"`).join(', ');
const parametrosSQL = campos.map(() => '?').join(', ');
const atribuicoesSQL = campos.map((campo) => `"${campo.replaceAll('"', '""')}" = ?`).join(', ');

// Lista todos os documentos.
router.get('/', (req, res) => {
    try {
        const documentos = db.prepare('SELECT * FROM obras ORDER BY CAST(id AS INTEGER)').all();
        res.json(documentos);
    } catch (error) {
        console.error('Erro ao consultar documentos:', error);
        res.status(500).json({ message: 'Erro ao consultar os documentos.' });
    }
});

// Consulta um documento pelo código.
router.get('/:id', (req, res) => {
    try {
        const documento = db.prepare('SELECT * FROM obras WHERE id = ?').get(req.params.id);
        if (!documento) return res.status(404).json({ message: 'Documento não encontrado.' });
        res.json(documento);
    } catch (error) {
        console.error('Erro ao consultar documento:', error);
        res.status(500).json({ message: 'Erro ao consultar o documento.' });
    }
});

// Cadastra um documento. O ID é gerado pelo backend.
router.post('/', (req, res) => {
    try {
        const maior = db.prepare('SELECT MAX(CAST(id AS INTEGER)) AS maiorId FROM obras').get();
        const novoId = String((maior?.maiorId || 0) + 1);
        const valores = campos.map((campo) => req.body?.[campo] ?? null);

        db.prepare(`INSERT INTO obras (id, ${identificadoresSQL}) VALUES (?, ${parametrosSQL})`)
            .run(novoId, ...valores);

        res.status(201).json({ message: 'Documento cadastrado com sucesso!', id: novoId });
    } catch (error) {
        console.error('Erro ao cadastrar documento:', error);
        res.status(500).json({ message: 'Erro ao cadastrar o documento.' });
    }
});

// Atualiza todos os campos do documento, mantendo o ID.
router.put('/:id', (req, res) => {
    try {
        const existe = db.prepare('SELECT id FROM obras WHERE id = ?').get(req.params.id);
        if (!existe) return res.status(404).json({ message: 'Documento não encontrado.' });

        const valores = campos.map((campo) => req.body?.[campo] ?? null);
        db.prepare(`UPDATE obras SET ${atribuicoesSQL} WHERE id = ?`).run(...valores, req.params.id);

        res.json({ message: 'Documento atualizado com sucesso!', id: req.params.id });
    } catch (error) {
        console.error('Erro ao atualizar documento:', error);
        res.status(500).json({ message: 'Erro ao atualizar o documento.' });
    }
});

// Exclui um documento.
router.delete('/:id', (req, res) => {
    try {
        const resultado = db.prepare('DELETE FROM obras WHERE id = ?').run(req.params.id);
        if (resultado.changes === 0) return res.status(404).json({ message: 'Documento não encontrado.' });
        res.json({ message: 'Documento excluído com sucesso!', id: req.params.id });
    } catch (error) {
        console.error('Erro ao excluir documento:', error);
        res.status(500).json({ message: 'Erro ao excluir o documento.' });
    }
});

export default router;
