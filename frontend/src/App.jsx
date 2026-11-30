
import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

const API_URL = 'http://localhost:3000/api/obras'

// Chaves mantidas iguais às colunas originais da planilha e do SQLite.
const campos = [
    'nºDoc', 'tipo', 'tema', 'local', 'data', 'idioma', 'nome', 'cargo',
    'instituicao', 'conservacao', 'proprietario', 'local arquivo',
    'compartimento', 'sub compartimento', 'sublocal', 'localizacao',
    'data arquivamento', 'tempo', 'tipo de arquivo', 'retirada',
    'data de retirada', 'data devolucao', 'coluna1', 'coluna2', 'obs',
]

const rotulos = {
    id: 'Código de identificação',
    'nºDoc': 'Caminho do arquivo (nºDoc)',
    tipo: 'Tipo de documento',
    tema: 'Tema',
    local: 'Cidade de origem',
    data: 'Data do documento',
    idioma: 'Idioma',
    nome: 'Pessoa referida no documento',
    cargo: 'Cargo da pessoa referida',
    instituicao: 'Instituição da pessoa referida',
    conservacao: 'Conservação',
    proprietario: 'Proprietário',
    'local arquivo': 'Sala (local arquivo)',
    compartimento: 'Armário (compartimento)',
    'sub compartimento': 'Porta (sub compartimento)',
    sublocal: 'Fichário (sublocal)',
    localizacao: 'Saco (localização)',
    'data arquivamento': 'Data de arquivamento',
    tempo: 'Dias desde o arquivamento',
    'tipo de arquivo': 'Tipo de arquivo',
    retirada: 'Pessoa que retirou',
    'data de retirada': 'Data de retirada',
    'data devolucao': 'Data de devolução',
    coluna1: 'Original ou cópia (coluna1)',
    coluna2: 'Quantidade de folhas (coluna2)',
    obs: 'Descrição adicional / observações',
}

const valoresIniciais = {
    tipo: ['Carta', 'Bilhete', 'Rascunho', 'Carta+Rascunho'],
    tema: ['Pedido', 'Doação', 'Resposta', 'Solicitação', 'Agradecimento'],
    idioma: ['pt', 'ing', 'fr'],
    'tipo de arquivo': ['Digitalizado', 'Fotografado'],
    coluna1: ['orig', 'copia'],
}

const abas = [
    { id: 'geral', label: 'Geral' },
    { id: 'localizacao', label: 'Localização' },
    { id: 'conservacao', label: 'Conservação' },
    { id: 'movimentacao', label: 'Movimentação' },
]

const texto = (valor) => String(valor ?? '')
const normalizar = (valor) => texto(valor).toLocaleLowerCase('pt-BR')

function Campo({ label, valor, link = false }) {
    const valorTexto = texto(valor).trim()

    return (
        <div className="detail-field">
            <span>{label}</span>

            {link && valorTexto ? (
                <a
                    href={valorTexto}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="document-link"
                >
                    Abrir documento ↗
                </a>
            ) : (
                <strong>{valorTexto || 'Não informado'}</strong>
            )}
        </div>
    )
}

function DocumentoVisual({ grande = false }) {
    return (
        <div className={`artwork-visual artwork-default artwork-document ${grande ? 'artwork-large' : ''}`}>
            <div className="artwork-shape shape-one" />
            <div className="artwork-shape shape-two" />
            <div className="artwork-shape shape-three" />
            <span className="artwork-placeholder">Documento</span>
        </div>
    )
}

function CampoFormulario({ campo, obraEditando }) {
    const valor = texto(obraEditando?.[campo])
    const opcoes = valoresIniciais[campo]

    if (opcoes) {
        return (
            <label className="form-field" key={campo}>
                {rotulos[campo]}
                <select name={campo} defaultValue={valor}>
                    <option value="">Selecione (opcional)</option>
                    {opcoes.map((opcao) => (
                        <option key={opcao} value={opcao}>{opcao}</option>
                    ))}
                    {valor && !opcoes.includes(valor) && (
                        <option value={valor}>{valor}</option>
                    )}
                </select>
            </label>
        )
    }

    if (campo === 'obs') {
        return (
            <label className="form-field" key={campo}>
                {rotulos[campo]}
                <textarea name={campo} rows="3" defaultValue={valor} />
            </label>
        )
    }

    return (
        <label className="form-field" key={campo}>
            {rotulos[campo]}
            <input
                name={campo}
                type={campo === 'tempo' || campo === 'coluna2' ? 'number' : 'text'}
                inputMode={campo === 'tempo' || campo === 'coluna2' ? 'numeric' : undefined}
                defaultValue={valor}
                placeholder={campo === 'data' || campo.includes('data ') ? 'DD/MM/AAAA' : ''}
            />
        </label>
    )
}

function App() {
    const [documentos, setDocumentos] = useState([])
    const [documentoSelecionado, setDocumentoSelecionado] = useState(null)
    const [abaAtiva, setAbaAtiva] = useState('geral')
    const [busca, setBusca] = useState('')
    const [filtroTipo, setFiltroTipo] = useState('Todos')
    const [modalAberto, setModalAberto] = useState(false)
    const [documentoEditando, setDocumentoEditando] = useState(null)
    const [menuAberto, setMenuAberto] = useState(false)
    const [carregando, setCarregando] = useState(true)
    const [erro, setErro] = useState('')
    const [salvando, setSalvando] = useState(false)

    const carregarDocumentos = useCallback(async () => {
        setCarregando(true)
        setErro('')

        try {
            const resposta = await fetch(API_URL)

            if (!resposta.ok) {
                throw new Error('Não foi possível consultar os documentos na API.')
            }

            const dados = await resposta.json()

            setDocumentos(Array.isArray(dados) ? dados : [])

            setDocumentoSelecionado((selecionado) =>
                selecionado
                    ? (dados.find((item) => item.id === selecionado.id) || null)
                    : null
            )
        } catch (error) {
            setErro(`${error.message} Verifique se o servidor backend está iniciado e acessível.`)
        } finally {
            setCarregando(false)
        }
    }, [])

    useEffect(() => {
        carregarDocumentos()
    }, [carregarDocumentos])

    const tiposDisponiveis = useMemo(() => {
        return [...new Set(
            documentos.map((doc) => texto(doc.tipo).trim()).filter(Boolean)
        )].sort()
    }, [documentos])

    const documentosFiltrados = useMemo(() => {
        const termo = normalizar(busca)

        return documentos.filter((doc) => {
            const correspondeBusca = [
                doc.id, doc.tipo, doc.tema, doc.local, doc.nome
            ].some((valor) => normalizar(valor).includes(termo))

            const correspondeTipo = filtroTipo === 'Todos' || doc.tipo === filtroTipo

            return correspondeBusca && correspondeTipo
        })
    }, [documentos, busca, filtroTipo])

    function abrirCadastro() {
        setDocumentoEditando(null)
        setModalAberto(true)
    }

    function abrirEdicao() {
        setDocumentoEditando(documentoSelecionado)
        setModalAberto(true)
    }

    async function salvarDocumento(event) {
        event.preventDefault()
        setSalvando(true)
        setErro('')

        const form = new FormData(event.currentTarget)
        const dadosFormulario = Object.fromEntries(form.entries())

        const dados = Object.fromEntries(
            campos.map((campo) => [
                campo,
                dadosFormulario[campo]?.trim() || null
            ])
        )

        try {
            const editando = Boolean(documentoEditando)

            const url = editando
                ? `${API_URL}/${encodeURIComponent(documentoEditando.id)}`
                : API_URL

            const resposta = await fetch(url, {
                method: editando ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(dados),
            })

            const resultado = await resposta.json().catch(() => ({}))

            if (!resposta.ok) {
                throw new Error(resultado.message || 'Não foi possível salvar o documento.')
            }

            setModalAberto(false)
            await carregarDocumentos()

            const idFinal = editando ? documentoEditando.id : resultado.id

            if (idFinal != null) {
                const atualizado = await fetch(
                    `${API_URL}/${encodeURIComponent(idFinal)}`
                )

                if (atualizado.ok) {
                    const doc = await atualizado.json()
                    setDocumentoSelecionado(doc)
                    setAbaAtiva('geral')
                }
            }
        } catch (error) {
            setErro(error.message)
        } finally {
            setSalvando(false)
        }
    }

    async function excluirDocumento() {
        if (!documentoSelecionado) return

        const confirmar = window.confirm(
            `Deseja realmente excluir o documento #${documentoSelecionado.id}?`
        )

        if (!confirmar) return

        setErro('')

        try {
            const resposta = await fetch(
                `${API_URL}/${encodeURIComponent(documentoSelecionado.id)}`,
                { method: 'DELETE' }
            )

            const resultado = await resposta.json().catch(() => ({}))

            if (!resposta.ok) {
                throw new Error(resultado.message || 'Não foi possível excluir o documento.')
            }

            setDocumentoSelecionado(null)
            await carregarDocumentos()
        } catch (error) {
            setErro(error.message)
        }
    }

    const retirados = documentos.filter(
        (doc) => texto(doc.retirada).trim()
    ).length

    return (
        <div className={`app-shell ${documentoSelecionado ? 'detail-open' : ''}`}>
            <aside className={`sidebar ${menuAberto ? 'sidebar-open' : ''}`}>
                <div className="brand">
                    <div className="brand-symbol">A</div>
                    <div>
                        <strong>Acervo</strong>
                        <span>Gestão documental</span>
                    </div>
                    <button
                        className="mobile-close"
                        onClick={() => setMenuAberto(false)}
                        aria-label="Fechar menu"
                    >
                        ×
                    </button>
                </div>

                <div className="sidebar-section">
                    <span className="sidebar-label">MENU PRINCIPAL</span>
                    <button className="nav-item active">
                        <span className="nav-icon">▦</span>Catálogo
                    </button>
                    <button className="nav-item" onClick={abrirCadastro}>
                        <span className="nav-icon">＋</span>Cadastrar documento
                    </button>
                </div>

                <div className="sidebar-bottom">
                    <div className="sidebar-info">
                        <span className="status-dot" />
                        <div>
                            <strong>Acervo local</strong>
                            <span>Banco de dados SQLite</span>
                        </div>
                    </div>
                    <span className="sidebar-version">Inventário documental · v0.1</span>
                </div>
            </aside>

            {menuAberto && (
                <button
                    className="sidebar-backdrop"
                    onClick={() => setMenuAberto(false)}
                    aria-label="Fechar menu"
                />
            )}

            <main className="main-content">
                <header className="topbar">
                    <button
                        className="mobile-menu"
                        onClick={() => setMenuAberto(true)}
                        aria-label="Abrir menu"
                    >
                        ☰
                    </button>

                    <div className="breadcrumb">
                        Acervo <span>/</span> <strong>Catálogo</strong>
                    </div>

                    <div className="topbar-right">
                        <span className="topbar-status">
                            <span className="status-dot" />Ambiente local
                        </span>
                        <div className="user-avatar">A</div>
                    </div>
                </header>

                <section className="catalog-area">
                    <div className="page-heading">
                        <div>
                            <span className="eyebrow">ACERVO DOCUMENTAL</span>
                            <h1>Catálogo de documentos</h1>
                            <p>Consulte e gerencie os registros documentais.</p>
                        </div>

                        <button className="primary-button" onClick={abrirCadastro}>
                            <span>＋</span>Novo documento
                        </button>
                    </div>

                    {erro && (
                        <div className="error-message" role="alert">
                            {erro}
                            <button className="secondary-button" onClick={carregarDocumentos}>
                                Tentar novamente
                            </button>
                        </div>
                    )}

                    <div className="catalog-summary">
                        <div>
                            <span className="summary-number">
                                {carregando ? '—' : documentos.length}
                            </span>
                            <span className="summary-label">Documentos cadastrados</span>
                        </div>

                        <div className="summary-divider" />

                        <div>
                            <span className="summary-number">
                                {carregando ? '—' : documentos.length - retirados}
                            </span>
                            <span className="summary-label">Sem retirada registrada</span>
                        </div>
                    </div>

                    <div className="catalog-toolbar">
                        <div className="search-box">
                            <span className="search-icon">⌕</span>
                            <input
                                type="search"
                                placeholder="Buscar por código, pessoa, tipo, tema ou cidade..."
                                value={busca}
                                onChange={(event) => setBusca(event.target.value)}
                            />
                            {busca && (
                                <button
                                    className="clear-search"
                                    onClick={() => setBusca('')}
                                    aria-label="Limpar busca"
                                >
                                    ×
                                </button>
                            )}
                        </div>

                        <label className="filter-box">
                            <span>Tipo:</span>
                            <select
                                value={filtroTipo}
                                onChange={(event) => setFiltroTipo(event.target.value)}
                            >
                                <option value="Todos">Todos</option>
                                {tiposDisponiveis.map((tipo) => (
                                    <option key={tipo} value={tipo}>{tipo}</option>
                                ))}
                            </select>
                        </label>
                    </div>

                    <div className="results-heading">
                        <span>
                            {carregando
                                ? 'Carregando documentos...'
                                : `${documentosFiltrados.length} ${documentosFiltrados.length === 1 ? 'documento encontrado' : 'documentos encontrados'}`}
                        </span>
                        <span className="view-label">Visualização em lista</span>
                    </div>

                    {!carregando && documentosFiltrados.length > 0 ? (
                        <div className="artwork-grid">
                            {documentosFiltrados.map((doc) => (
                                <button
                                    key={doc.id}
                                    className={`artwork-card ${documentoSelecionado?.id === doc.id ? 'selected' : ''}`}
                                    onClick={() => {
                                        setDocumentoSelecionado(doc)
                                        setAbaAtiva('geral')
                                    }}
                                >
                                    <div className="card-image">
                                        <DocumentoVisual />
                                        <span className="card-id">#{doc.id}</span>
                                        {texto(doc.retirada).trim() && (
                                            <span className="loan-badge">Retirado</span>
                                        )}
                                    </div>

                                    <div className="card-content">
                                        <div className="card-type">
                                            {texto(doc.tipo) || 'Tipo não informado'}
                                        </div>
                                        <h3>{texto(doc.nome) || 'Pessoa não informada'}</h3>
                                        <div className="card-location">
                                            <span>⌖</span>
                                            {texto(doc.local) || 'Cidade não informada'}
                                            {doc.tema ? ` · ${doc.tema}` : ''}
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    ) : !carregando && (
                        <div className="empty-state">
                            <div className="empty-icon">⌕</div>
                            <h3>
                                {documentos.length === 0
                                    ? 'Nenhum documento cadastrado'
                                    : 'Nenhum documento encontrado'}
                            </h3>
                            <p>
                                {documentos.length === 0
                                    ? 'Cadastre um documento ou importe os registros da planilha.'
                                    : 'Tente alterar a busca ou remover os filtros.'}
                            </p>
                            <button
                                className="secondary-button"
                                onClick={() => {
                                    setBusca('')
                                    setFiltroTipo('Todos')
                                }}
                            >
                                Limpar filtros
                            </button>
                        </div>
                    )}
                </section>
            </main>

            {documentoSelecionado && (
                <aside className="detail-panel">
                    <div className="detail-header">
                        <div>
                            <span className="eyebrow">DETALHES DO DOCUMENTO</span>
                            <span className="detail-id">#{documentoSelecionado.id}</span>
                        </div>

                        <div className="detail-actions">
                            <button
                                className="icon-button"
                                onClick={() => setDocumentoSelecionado(null)}
                                title="Fechar detalhes"
                                aria-label="Fechar detalhes"
                            >
                                ×
                            </button>
                            <button
                                className="icon-button"
                                onClick={abrirEdicao}
                                title="Editar documento"
                                aria-label="Editar documento"
                            >
                                ✎
                            </button>
                            <button
                                className="icon-button delete-button"
                                onClick={excluirDocumento}
                                title="Excluir documento"
                                aria-label="Excluir documento"
                            >
                                ×
                            </button>
                        </div>
                    </div>

                    <div className="detail-scroll">
                        <div className="detail-artwork">
                            <DocumentoVisual grande />
                        </div>

                        <div className="detail-title">
                            <span className="detail-type">
                                {texto(documentoSelecionado.tipo) || 'Tipo não informado'}
                            </span>
                            <h2>
                                {texto(documentoSelecionado.nome) || 'Pessoa não informada'}
                            </h2>
                            <p>
                                {texto(documentoSelecionado.local) || 'Cidade de origem não informada'}
                            </p>
                        </div>

                        <div className="detail-tabs">
                            {abas.map((aba) => (
                                <button
                                    key={aba.id}
                                    className={abaAtiva === aba.id ? 'tab-active' : ''}
                                    onClick={() => setAbaAtiva(aba.id)}
                                >
                                    {aba.label}
                                </button>
                            ))}
                        </div>

                        <div className="detail-section">
                            {abaAtiva === 'geral' && (
                                <>
                                    <h3>Identificação do documento</h3>
                                    <div className="detail-fields">
                                        <Campo
                                            label={rotulos.id}
                                            valor={documentoSelecionado.id}
                                        />
                                        {[
                                            'tipo', 'tema', 'local', 'data', 'idioma',
                                            'nome', 'cargo', 'instituicao', 'proprietario',
                                            'coluna1', 'coluna2'
                                        ].map((campo) => (
                                            <Campo
                                                key={campo}
                                                label={rotulos[campo]}
                                                valor={documentoSelecionado[campo]}
                                            />
                                        ))}
                                    </div>
                                </>
                            )}

                            {abaAtiva === 'localizacao' && (
                                <>
                                    <h3>Local de armazenamento</h3>
                                    <div className="detail-fields">
                                        {[
                                            'local arquivo', 'compartimento',
                                            'sub compartimento', 'sublocal',
                                            'localizacao', 'data arquivamento',
                                            'tempo', 'tipo de arquivo'
                                        ].map((campo) => (
                                            <Campo
                                                key={campo}
                                                label={rotulos[campo]}
                                                valor={documentoSelecionado[campo]}
                                            />
                                        ))}

                                        <Campo
                                            label={rotulos['nºDoc']}
                                            valor={documentoSelecionado['nºDoc']}
                                            link
                                        />
                                    </div>
                                </>
                            )}

                            {abaAtiva === 'conservacao' && (
                                <>
                                    <h3>Conservação</h3>
                                    <div className="conservation-status">
                                        <span className="status-dot" />
                                        {texto(documentoSelecionado.conservacao) || 'Não informado'}
                                    </div>
                                    <h3 className="section-subheading">Descrição adicional</h3>
                                    <div className="observation-box">
                                        {texto(documentoSelecionado.obs) || 'Nenhuma descrição adicional registrada.'}
                                    </div>
                                </>
                            )}

                            {abaAtiva === 'movimentacao' && (
                                <>
                                    <h3>Movimentação do documento</h3>
                                    <div className="detail-fields">
                                        <Campo
                                            label={rotulos.retirada}
                                            valor={documentoSelecionado.retirada}
                                        />
                                        <Campo
                                            label={rotulos['data de retirada']}
                                            valor={documentoSelecionado['data de retirada']}
                                        />
                                        <Campo
                                            label={rotulos['data devolucao']}
                                            valor={documentoSelecionado['data devolucao']}
                                        />
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="detail-footer">
                        <span>Documento #{documentoSelecionado.id}</span>
                        <span>Detalhes do registro</span>
                    </div>
                </aside>
            )}

            {modalAberto && (
                <div
                    className="modal-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setModalAberto(false)
                        }
                    }}
                >
                    <form className="work-modal" onSubmit={salvarDocumento}>
                        <div className="modal-header">
                            <div>
                                <span className="eyebrow">CATÁLOGO DOCUMENTAL</span>
                                <h2>
                                    {documentoEditando
                                        ? 'Editar documento'
                                        : 'Cadastrar documento'}
                                </h2>
                            </div>
                            <button
                                type="button"
                                className="icon-button"
                                onClick={() => setModalAberto(false)}
                                aria-label="Fechar"
                            >
                                ×
                            </button>
                        </div>

                        <p className="modal-description">
                            Todos os campos são opcionais. O código de identificação é gerado automaticamente pelo sistema.
                        </p>

                        <div className="form-section">
                            <h3>Identificação e conteúdo</h3>
                            <div className="form-row">
                                {['tipo', 'tema'].map((campo) => (
                                    <CampoFormulario key={campo} campo={campo} obraEditando={documentoEditando} />
                                ))}
                            </div>
                            <div className="form-row">
                                {['local', 'data'].map((campo) => (
                                    <CampoFormulario key={campo} campo={campo} obraEditando={documentoEditando} />
                                ))}
                            </div>
                            <div className="form-row">
                                {['idioma', 'nome'].map((campo) => (
                                    <CampoFormulario key={campo} campo={campo} obraEditando={documentoEditando} />
                                ))}
                            </div>
                            <div className="form-row">
                                {['cargo', 'instituicao'].map((campo) => (
                                    <CampoFormulario key={campo} campo={campo} obraEditando={documentoEditando} />
                                ))}
                            </div>
                            <div className="form-row">
                                {['conservacao', 'proprietario'].map((campo) => (
                                    <CampoFormulario key={campo} campo={campo} obraEditando={documentoEditando} />
                                ))}
                            </div>
                            <CampoFormulario campo="nºDoc" obraEditando={documentoEditando} />
                        </div>

                        <div className="form-section">
                            <h3>Armazenamento e arquivamento</h3>
                            <div className="form-row">
                                {['local arquivo', 'compartimento'].map((campo) => (
                                    <CampoFormulario key={campo} campo={campo} obraEditando={documentoEditando} />
                                ))}
                            </div>
                            <div className="form-row">
                                {['sub compartimento', 'sublocal'].map((campo) => (
                                    <CampoFormulario key={campo} campo={campo} obraEditando={documentoEditando} />
                                ))}
                            </div>
                            <div className="form-row">
                                {['localizacao', 'data arquivamento'].map((campo) => (
                                    <CampoFormulario key={campo} campo={campo} obraEditando={documentoEditando} />
                                ))}
                            </div>
                            <div className="form-row">
                                {['tempo', 'tipo de arquivo'].map((campo) => (
                                    <CampoFormulario key={campo} campo={campo} obraEditando={documentoEditando} />
                                ))}
                            </div>
                        </div>

                        <div className="form-section">
                            <h3>Movimentação e informações adicionais</h3>
                            <div className="form-row">
                                {['retirada', 'data de retirada'].map((campo) => (
                                    <CampoFormulario key={campo} campo={campo} obraEditando={documentoEditando} />
                                ))}
                            </div>
                            <div className="form-row">
                                {['data devolucao', 'coluna1'].map((campo) => (
                                    <CampoFormulario key={campo} campo={campo} obraEditando={documentoEditando} />
                                ))}
                            </div>
                            <CampoFormulario campo="coluna2" obraEditando={documentoEditando} />
                            <CampoFormulario campo="obs" obraEditando={documentoEditando} />
                        </div>

                        <div className="modal-footer">
                            <button
                                type="button"
                                className="secondary-button"
                                onClick={() => setModalAberto(false)}
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                className="primary-button"
                                disabled={salvando}
                            >
                                {salvando
                                    ? 'Salvando...'
                                    : documentoEditando
                                        ? 'Salvar alterações'
                                        : 'Cadastrar documento'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    )
}

export default App
