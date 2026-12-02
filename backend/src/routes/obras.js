
import express from 'express';
import db from '../database/connection.js';

import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const router = express.Router();

// Configuração do diretório de imagens.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsPath = path.resolve(__dirname, '../../uploads');

fs.mkdirSync(uploadsPath, { recursive: true });

// Nomes exatamente iguais aos campos da planilha e às colunas do SQLite.
const campos = [
    'nºDoc', 'tipo', 'tema', 'local', 'data', 'idioma', 'nome', 'cargo',
    'instituicao', 'conservacao', 'proprietario', 'local arquivo',
    'compartimento', 'sub compartimento', 'sublocal', 'localizacao',
    'data arquivamento', 'tempo', 'tipo de arquivo', 'retirada',
    'data de retirada', 'data devolucao', 'coluna1', 'coluna2', 'obs'
];

const identificadoresSQL = campos
    .map((campo) => `"${campo.replaceAll('"', '""')}"`)
    .join(', ');

const parametrosSQL = campos.map(() => '?').join(', ');

const atribuicoesSQL = campos
    .map((campo) => `"${campo.replaceAll('"', '""')}" = ?`)
    .join(', ');

// Formatos de imagem permitidos.
const formatosPermitidos = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp'
};

// Configuração do armazenamento.
const armazenamento = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, uploadsPath);
    },

    filename: (req, file, callback) => {
        const extensao = formatosPermitidos[file.mimetype];
        callback(null, `${randomUUID()}${extensao}`);
    }
});

// Configuração do Multer.
const upload = multer({
    storage: armazenamento,

    fileFilter: (req, file, callback) => {
        if (!formatosPermitidos[file.mimetype]) {
            return callback(
                new Error('Formato inválido. Envie uma imagem JPG, PNG ou WEBP.')
            );
        }

        callback(null, true);
    }
});

// Remove um arquivo de imagem da pasta uploads.
function removerArquivoImagem(caminhoImagem) {
    if (!caminhoImagem) return;

    const nomeArquivo = path.basename(String(caminhoImagem));
    if (!nomeArquivo) return;

    const caminhoCompleto = path.join(uploadsPath, nomeArquivo);

    try {
        if (fs.existsSync(caminhoCompleto)) {
            fs.unlinkSync(caminhoCompleto);
        }
    } catch (error) {
        console.error('Erro ao remover arquivo de imagem:', error);
    }
}

// Lista todos os documentos.
router.get('/', (req, res) => {
    try {
        const documentos = db.prepare(
            'SELECT * FROM obras ORDER BY CAST(id AS INTEGER)'
        ).all();

        res.json(documentos);
    } catch (error) {
        console.error('Erro ao consultar documentos:', error);
        res.status(500).json({
            message: 'Erro ao consultar os documentos.'
        });
    }
});

// Consulta um documento pelo código.
router.get('/:id', (req, res) => {
    try {
        const documento = db.prepare(
            'SELECT * FROM obras WHERE id = ?'
        ).get(req.params.id);

        if (!documento) {
            return res.status(404).json({
                message: 'Documento não encontrado.'
            });
        }

        res.json(documento);
    } catch (error) {
        console.error('Erro ao consultar documento:', error);
        res.status(500).json({
            message: 'Erro ao consultar o documento.'
        });
    }
});

// Cadastra um documento. O ID é gerado pelo backend.
router.post('/', (req, res) => {
    try {
        const maior = db.prepare(
            'SELECT MAX(CAST(id AS INTEGER)) AS maiorId FROM obras'
        ).get();

        const novoId = String((maior?.maiorId || 0) + 1);
        const valores = campos.map((campo) => req.body?.[campo] ?? null);

        db.prepare(
            `INSERT INTO obras (id, ${identificadoresSQL})
             VALUES (?, ${parametrosSQL})`
        ).run(novoId, ...valores);

        res.status(201).json({
            message: 'Documento cadastrado com sucesso!',
            id: novoId
        });
    } catch (error) {
        console.error('Erro ao cadastrar documento:', error);
        res.status(500).json({
            message: 'Erro ao cadastrar o documento.'
        });
    }
});

// Atualiza todos os campos do documento, mantendo o ID.
router.put('/:id', (req, res) => {
    try {
        const existe = db.prepare(
            'SELECT id FROM obras WHERE id = ?'
        ).get(req.params.id);

        if (!existe) {
            return res.status(404).json({
                message: 'Documento não encontrado.'
            });
        }

        const valores = campos.map((campo) => req.body?.[campo] ?? null);

        db.prepare(
            `UPDATE obras SET ${atribuicoesSQL} WHERE id = ?`
        ).run(...valores, req.params.id);

        res.json({
            message: 'Documento atualizado com sucesso!',
            id: req.params.id
        });
    } catch (error) {
        console.error('Erro ao atualizar documento:', error);
        res.status(500).json({
            message: 'Erro ao atualizar o documento.'
        });
    }
});

// Envia ou substitui a imagem de um documento.
router.post('/:id/imagem', (req, res, next) => {
    try {
        const documento = db.prepare(
            'SELECT id, imagem FROM obras WHERE id = ?'
        ).get(req.params.id);

        if (!documento) {
            return res.status(404).json({
                message: 'Documento não encontrado.'
            });
        }

        upload.single('imagem')(req, res, (error) => {
            if (error) {
                return res.status(400).json({
                    message: error.message || 'Erro ao enviar a imagem.'
                });
            }

            if (!req.file) {
                return res.status(400).json({
                    message: 'Nenhuma imagem foi enviada.'
                });
            }

            const novoCaminho = `/uploads/${req.file.filename}`;

            try {
                db.prepare(
                    'UPDATE obras SET imagem = ? WHERE id = ?'
                ).run(novoCaminho, req.params.id);

                // Remove a imagem anterior somente após atualizar o banco.
                if (documento.imagem) {
                    removerArquivoImagem(documento.imagem);
                }

                res.json({
                    message: 'Imagem enviada com sucesso!',
                    imagem: novoCaminho
                });
            } catch (dbError) {
                // Se o banco falhar, remove o arquivo recém-enviado.
                removerArquivoImagem(novoCaminho);

                console.error('Erro ao salvar imagem no banco:', dbError);

                res.status(500).json({
                    message: 'Erro ao associar a imagem ao documento.'
                });
            }
        });
    } catch (error) {
        next(error);
    }
});

// Remove a imagem de um documento.
router.delete('/:id/imagem', (req, res) => {
    try {
        const documento = db.prepare(
            'SELECT id, imagem FROM obras WHERE id = ?'
        ).get(req.params.id);

        if (!documento) {
            return res.status(404).json({
                message: 'Documento não encontrado.'
            });
        }

        if (!documento.imagem) {
            return res.status(404).json({
                message: 'Este documento não possui imagem.'
            });
        }

        db.prepare(
            'UPDATE obras SET imagem = NULL WHERE id = ?'
        ).run(req.params.id);

        removerArquivoImagem(documento.imagem);

        res.json({
            message: 'Imagem removida com sucesso!'
        });
    } catch (error) {
        console.error('Erro ao remover imagem:', error);

        res.status(500).json({
            message: 'Erro ao remover a imagem.'
        });
    }
});

// Exclui um documento e sua imagem associada.
router.delete('/:id', (req, res) => {
    try {
        const documento = db.prepare(
            'SELECT imagem FROM obras WHERE id = ?'
        ).get(req.params.id);

        const resultado = db.prepare(
            'DELETE FROM obras WHERE id = ?'
        ).run(req.params.id);

        if (resultado.changes === 0) {
            return res.status(404).json({
                message: 'Documento não encontrado.'
            });
        }

        if (documento?.imagem) {
            removerArquivoImagem(documento.imagem);
        }

        res.json({
            message: 'Documento excluído com sucesso!',
            id: req.params.id
        });
    } catch (error) {
        console.error('Erro ao excluir documento:', error);

        res.status(500).json({
            message: 'Erro ao excluir o documento.'
        });
    }
});

export default router;
