
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import './App.css'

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

const BUCKET_DOCUMENTOS = 'documentos'
const TAMANHO_MAXIMO_ARQUIVO = 50 * 1024 * 1024
const TIPOS_ARQUIVO_PERMITIDOS = {
    'application/pdf': 'pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'image/jpeg': 'jpg',
    'image/png': 'png',
}

const texto = (valor) => String(valor ?? '')
const normalizar = (valor) => texto(valor).toLocaleLowerCase('pt-BR')

function dataParaTimestamp(valor) {
    const valorTexto = texto(valor).trim()
    if (!valorTexto) return null

    const brasileira = valorTexto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
    if (brasileira) {
        const dia = Number(brasileira[1])
        const mes = Number(brasileira[2])
        const ano = Number(brasileira[3])
        const data = new Date(ano, mes - 1, dia)

        if (
            data.getFullYear() !== ano ||
            data.getMonth() !== mes - 1 ||
            data.getDate() !== dia
        ) return null

        return data.getTime()
    }

    const iso = valorTexto.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (iso) {
        const ano = Number(iso[1])
        const mes = Number(iso[2])
        const dia = Number(iso[3])
        const data = new Date(ano, mes - 1, dia)

        if (
            data.getFullYear() !== ano ||
            data.getMonth() !== mes - 1 ||
            data.getDate() !== dia
        ) return null

        return data.getTime()
    }

    const data = new Date(valorTexto)
    return Number.isNaN(data.getTime()) ? null : data.getTime()
}


function Campo({ label, valor, copiar = false, aoCopiar, copiado = false }) {
    const valorTexto = texto(valor).trim()

    return (
        <div className="detail-field">
            <span>{label}</span>

            {copiar && valorTexto ? (
                <div className="caminho-copiavel">
                    <strong className="caminho-copiavel-texto" title={valorTexto}>
                        {valorTexto}
                    </strong>
                    <button
                        type="button"
                        className="copiar-caminho-button"
                        onClick={() => aoCopiar(valorTexto)}
                        title="Copiar caminho"
                        aria-label="Copiar caminho"
                    >
                        {copiado ? '✓' : '▢'}
                    </button>
                </div>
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

function VisualizadorArquivo({ documento, url }) {
    if (!documento?.arquivo_path || !url) {
        return <DocumentoVisual grande />
    }

    if (documento.arquivo_tipo?.startsWith('image/')) {
        return <img className="arquivo-preview-imagem" src={url} alt={documento.arquivo_nome || 'Documento anexado'} />
    }

    if (documento.arquivo_tipo === 'application/pdf') {
        return <iframe className="arquivo-preview-pdf" src={url} title={documento.arquivo_nome || 'Visualização do PDF'} />
    }

    return (
        <div className="arquivo-preview-docx">
            <span className="arquivo-preview-icone">DOCX</span>
            <strong>{documento.arquivo_nome || 'Documento Word'}</strong>
            <span>Este formato precisa ser baixado para visualização.</span>
            <a href={url} target="_blank" rel="noopener noreferrer" download>
                Baixar documento ↗
            </a>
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
    const [session, setSession] = useState(null)
    const [email, setEmail] = useState('')
    const [senha, setSenha] = useState('')
    const [entrando, setEntrando] = useState(false)
    const [documentos, setDocumentos] = useState([])
    const [documentoSelecionado, setDocumentoSelecionado] = useState(null)
    const [abaAtiva, setAbaAtiva] = useState('geral')
    const [busca, setBusca] = useState('')
    const [filtroTipo, setFiltroTipo] = useState('Todos')
    const [ordenacao, setOrdenacao] = useState('id-asc')
    const [modalAberto, setModalAberto] = useState(false)
    const [documentoEditando, setDocumentoEditando] = useState(null)
    const [menuAberto, setMenuAberto] = useState(false)
    const [carregando, setCarregando] = useState(true)
    const [erro, setErro] = useState('')
    const [salvando, setSalvando] = useState(false)
    const [arquivoSelecionado, setArquivoSelecionado] = useState(null)
    const [removerArquivo, setRemoverArquivo] = useState(false)
    const [urlArquivo, setUrlArquivo] = useState(null)
    const [urlsMiniaturas, setUrlsMiniaturas] = useState({})
    const [caminhoCopiado, setCaminhoCopiado] = useState(false)

    useEffect(() => {
        let ativo = true
        supabase.auth.getSession().then(({ data, error }) => {
            if (error) setErro(error.message)
            if (ativo) {
                setSession(data?.session ?? null)
                setCarregando(false)
            }
        })
        const { data: listener } = supabase.auth.onAuthStateChange((_event, novaSessao) => {
            setSession(novaSessao)
            setDocumentos([])
            setDocumentoSelecionado(null)
            setCarregando(Boolean(novaSessao))
        })
        return () => {
            ativo = false
            listener.subscription.unsubscribe()
        }
    }, [])

    // Esta função apenas consulta o Supabase; não altera o estado do React.
    const consultarDocumentos = useCallback(async () => {
        const { data, error } = await supabase
            .from('obras')
            .select('*')
            .order('id', { ascending: true })

        if (error) throw error
        return data ?? []
    }, [])

    const carregarDocumentos = useCallback(async () => {
        if (!session) return
        setCarregando(true)
        try {
            const dados = await consultarDocumentos()
            setDocumentos(dados)
            setDocumentoSelecionado((selecionado) =>
                selecionado ? (dados.find((item) => String(item.id) === String(selecionado.id)) || null) : null
            )
            setErro('')
        } catch (error) {
            setErro(`Não foi possível carregar os documentos: ${error.message}`)
        } finally {
            setCarregando(false)
        }
    }, [session, consultarDocumentos])

    useEffect(() => {
        if (!session) return

        let ativo = true

        async function carregarInicialmente() {
            try {
                // O estado é atualizado somente depois que a consulta assíncrona termina.
                const dados = await consultarDocumentos()
                if (!ativo) return
                setDocumentos(dados)
                setErro('')
            } catch (error) {
                if (ativo) setErro(`Não foi possível carregar os documentos: ${error.message}`)
            } finally {
                if (ativo) setCarregando(false)
            }
        }

        carregarInicialmente()

        return () => {
            ativo = false
        }
    }, [session, consultarDocumentos])

    const tiposDisponiveis = useMemo(() => {
        return [...new Set(
            documentos.map((doc) => texto(doc.tipo).trim()).filter(Boolean)
        )].sort()
    }, [documentos])

    const documentosFiltrados = useMemo(() => {
        const termo = normalizar(busca)

        const filtrados = documentos.filter((doc) => {
            const correspondeBusca = [
                doc.id, doc.tipo, doc.tema, doc.local, doc.nome
            ].some((valor) => normalizar(valor).includes(termo))

            const correspondeTipo = filtroTipo === 'Todos' || doc.tipo === filtroTipo

            return correspondeBusca && correspondeTipo
        })

        return [...filtrados].sort((a, b) => {
            if (ordenacao === 'id-asc' || ordenacao === 'id-desc') {
                const numeroA = Number(a.id)
                const numeroB = Number(b.id)
                const comparacao = Number.isFinite(numeroA) && Number.isFinite(numeroB)
                    ? numeroA - numeroB
                    : texto(a.id).localeCompare(texto(b.id), 'pt-BR', {
                        numeric: true,
                        sensitivity: 'base'
                    })

                return ordenacao === 'id-asc' ? comparacao : -comparacao
            }

            if (ordenacao === 'data-asc' || ordenacao === 'data-desc') {
                const dataA = dataParaTimestamp(a['data arquivamento'])
                const dataB = dataParaTimestamp(b['data arquivamento'])

                // Datas ausentes ou inválidas ficam sempre no final da lista.
                if (dataA === null && dataB !== null) return 1
                if (dataB === null && dataA !== null) return -1
                if (dataA === null && dataB === null) return 0

                return ordenacao === 'data-asc'
                    ? dataA - dataB
                    : dataB - dataA
            }

            const nomeA = texto(a.nome).trim()
            const nomeB = texto(b.nome).trim()

            // Nomes ausentes ficam sempre no final da lista.
            if (!nomeA && nomeB) return 1
            if (!nomeB && nomeA) return -1
            if (!nomeA && !nomeB) return 0

            const comparacao = nomeA.localeCompare(nomeB, 'pt-BR', {
                sensitivity: 'base',
                numeric: true
            })

            return ordenacao === 'nome-asc' ? comparacao : -comparacao
        })
    }, [documentos, busca, filtroTipo, ordenacao])

    function abrirCadastro() {
        setDocumentoEditando(null)
        setArquivoSelecionado(null)
        setRemoverArquivo(false)
        setModalAberto(true)
    }

    function abrirEdicao() {
        setDocumentoEditando(documentoSelecionado)
        setArquivoSelecionado(null)
        setRemoverArquivo(false)
        setModalAberto(true)
    }

    function selecionarArquivo(event) {
        const arquivo = event.target.files?.[0] || null
        setErro('')
        setArquivoSelecionado(null)
        setRemoverArquivo(false)

        if (!arquivo) return

        const tipo = arquivo.type || ''
        const extensao = arquivo.name.split('.').pop()?.toLowerCase()
        const extensaoNormalizada = extensao === 'jpeg' ? 'jpg' : extensao
        const tipoEsperado = Object.keys(TIPOS_ARQUIVO_PERMITIDOS).find(
            (mime) => TIPOS_ARQUIVO_PERMITIDOS[mime] === extensaoNormalizada
        )

        if (!tipoEsperado || (tipo && tipo !== tipoEsperado && tipo !== 'application/octet-stream')) {
            setErro('Formato não permitido ou extensão incompatível. Escolha um PDF, DOCX, JPG ou PNG.')
            event.target.value = ''
            return
        }

        if (arquivo.size > TAMANHO_MAXIMO_ARQUIVO) {
            setErro('O arquivo ultrapassa o limite de 50 MB.')
            event.target.value = ''
            return
        }

        setArquivoSelecionado(arquivo)
    }

    async function salvarDocumento(event) {
        event.preventDefault()
        setSalvando(true)
        setErro('')

        const form = new FormData(event.currentTarget)
        const dadosFormulario = Object.fromEntries(form.entries())
        const dados = Object.fromEntries(
            campos.map((campo) => [campo, dadosFormulario[campo]?.trim() || null])
        )

        try {
            const editando = Boolean(documentoEditando)
            let resultado

            if (editando) {
                const { data, error } = await supabase
                    .from('obras')
                    .update(dados)
                    .eq('id', documentoEditando.id)
                    .select()
                    .single()
                if (error) throw error
                resultado = data
            } else {
                // Mantém a sequência numérica já utilizada pelos registros importados.
                const idsNumericos = documentos
                    .map((doc) => Number(doc.id))
                    .filter((id) => Number.isSafeInteger(id) && id > 0)
                const proximoId = String(Math.max(0, ...idsNumericos) + 1)
                const { data, error } = await supabase
                    .from('obras')
                    .insert({ ...dados, id: proximoId })
                    .select()
                    .single()
                if (error) throw error
                resultado = data
            }

            const caminhoAnterior = resultado.arquivo_path || documentoEditando?.arquivo_path || null
            let atualizacaoArquivo = null

            if (arquivoSelecionado) {
                const extensao = arquivoSelecionado.name.split('.').pop()?.toLowerCase()
                const extensaoFinal = extensao === 'jpeg' ? 'jpg' : extensao
                const caminhoNovo = `${resultado.id}/${crypto.randomUUID()}.${extensaoFinal}`
                const tipoArquivo = ({
                    pdf: 'application/pdf',
                    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    png: 'image/png',
                    jpg: 'image/jpeg',
                })[extensaoFinal]

                const { error: erroUpload } = await supabase.storage
                    .from(BUCKET_DOCUMENTOS)
                    .upload(caminhoNovo, arquivoSelecionado, {
                        cacheControl: '3600',
                        contentType: tipoArquivo,
                        upsert: false,
                    })

                if (erroUpload) {
                    setDocumentoEditando(resultado)
                    throw new Error(`Os dados foram salvos, mas o envio do arquivo falhou: ${erroUpload.message}. Você pode tentar anexá-lo novamente editando o registro.`)
                }

                atualizacaoArquivo = {
                    arquivo_path: caminhoNovo,
                    arquivo_nome: arquivoSelecionado.name,
                    arquivo_tipo: tipoArquivo,
                }
            } else if (removerArquivo && caminhoAnterior) {
                atualizacaoArquivo = {
                    arquivo_path: null,
                    arquivo_nome: null,
                    arquivo_tipo: null,
                }
            }

            if (atualizacaoArquivo) {
                const { data, error } = await supabase
                    .from('obras')
                    .update(atualizacaoArquivo)
                    .eq('id', resultado.id)
                    .select()
                    .single()
                if (error) {
                    if (arquivoSelecionado && atualizacaoArquivo.arquivo_path) {
                        await supabase.storage.from(BUCKET_DOCUMENTOS).remove([atualizacaoArquivo.arquivo_path])
                    }
                    throw new Error(`Os dados foram salvos, mas não foi possível atualizar os dados do anexo: ${error.message}`)
                }
                resultado = data

                // Só remove o arquivo anterior depois que o novo caminho foi salvo no banco.
                if (caminhoAnterior && caminhoAnterior !== resultado.arquivo_path) {
                    const { error: erroRemocao } = await supabase.storage
                        .from(BUCKET_DOCUMENTOS)
                        .remove([caminhoAnterior])
                    if (erroRemocao) {
                        console.warn('Não foi possível remover o arquivo anterior do Storage:', erroRemocao.message)
                    }
                }
            }

            setModalAberto(false)
            setArquivoSelecionado(null)
            setRemoverArquivo(false)
            await carregarDocumentos()
            setDocumentoSelecionado(resultado)
            setAbaAtiva('geral')
        } catch (error) {
            setErro(`Não foi possível salvar o documento: ${error.message}`)
        } finally {
            setSalvando(false)
        }
    }

    async function copiarCaminho(caminho) {
        try {
            await navigator.clipboard.writeText(caminho)
            setCaminhoCopiado(true)
        } catch {
            setErro('Não foi possível copiar o caminho. Verifique as permissões do navegador.')
            setCaminhoCopiado(false)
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
            const { error } = await supabase
                .from('obras')
                .delete()
                .eq('id', documentoSelecionado.id)
            if (error) throw error

            let avisoRemocaoArquivo = ''
            if (documentoSelecionado.arquivo_path) {
                const { error: erroArquivo } = await supabase.storage
                    .from(BUCKET_DOCUMENTOS)
                    .remove([documentoSelecionado.arquivo_path])
                if (erroArquivo) {
                    avisoRemocaoArquivo = `O registro foi excluído, mas não foi possível remover o arquivo do Storage: ${erroArquivo.message}`
                }
            }

            setDocumentoSelecionado(null)
            await carregarDocumentos()
            if (avisoRemocaoArquivo) setErro(avisoRemocaoArquivo)
        } catch (error) {
            setErro(`Não foi possível excluir o documento: ${error.message}`)
        }
    }

    async function entrar(event) {
        event.preventDefault()
        setEntrando(true)
        setErro('')
        const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
        if (error) setErro(`Não foi possível entrar: ${error.message}`)
        setEntrando(false)
    }

    async function sair() {
        const { error } = await supabase.auth.signOut()
        if (error) setErro(`Não foi possível sair: ${error.message}`)
    }

    useEffect(() => {
        let ativo = true
        const caminho = documentoSelecionado?.arquivo_path

        if (!caminho) return () => { ativo = false }

        supabase.storage
            .from(BUCKET_DOCUMENTOS)
            .createSignedUrl(caminho, 3600)
            .then(({ data, error }) => {
                if (error) throw error
                if (ativo) setUrlArquivo({ caminho, url: data.signedUrl })
            })
            .catch((error) => {
                if (ativo) setErro(`Não foi possível abrir o arquivo anexado: ${error.message}`)
            })

        return () => { ativo = false }
    }, [documentoSelecionado?.arquivo_path])

    useEffect(() => {
        let ativo = true

        async function carregarMiniaturas() {
            const documentosComImagem = documentos.filter(
                (doc) => doc.arquivo_path && doc.arquivo_tipo?.startsWith('image/')
            )

            const resultados = await Promise.all(
                documentosComImagem.map(async (doc) => {
                    const { data, error } = await supabase.storage
                        .from(BUCKET_DOCUMENTOS)
                        .createSignedUrl(doc.arquivo_path, 3600)

                    if (error) {
                        console.warn(`Não foi possível carregar a miniatura do documento ${doc.id}:`, error.message)
                        return null
                    }

                    return [doc.id, data.signedUrl]
                })
            )

            if (!ativo) return

            setUrlsMiniaturas(
                Object.fromEntries(resultados.filter(Boolean))
            )
        }

        carregarMiniaturas()

        return () => {
            ativo = false
        }
    }, [documentos])

    const urlArquivoAtual = urlArquivo && urlArquivo.caminho === documentoSelecionado?.arquivo_path
        ? urlArquivo.url
        : ''

    const retirados = documentos.filter(
        (doc) => texto(doc.retirada).trim()
    ).length

    if (carregando && !session) {
        return <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f8f9f8', color: '#303a35' }}><div style={{ padding: 32 }}>Verificando acesso...</div></div>
    }

    if (!session) {
        return (
            <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#f8f9f8', color: '#303a35' }}>
                <form onSubmit={entrar} style={{ width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 18, padding: 32, background: '#ffffff', border: '1px solid #e5e9e6', borderRadius: 16, boxShadow: '0 12px 40px rgba(30,50,40,.08)' }}>
                    <div className="brand-symbol">A</div>
                    <span className="eyebrow">ACERVO DOCUMENTAL</span>
                    <h1>Acessar inventário</h1>
                    <p>Entre com seu usuário autorizado para consultar o acervo.</p>
                    {erro && <div className="error-message" role="alert">{erro}</div>}
                    <label className="form-field">E-mail
                        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required />
                    </label>
                    <label className="form-field">Senha
                        <input type="password" value={senha} onChange={(event) => setSenha(event.target.value)} autoComplete="current-password" required />
                    </label>
                    <button className="primary-button" type="submit" disabled={entrando}>
                        {entrando ? 'Entrando...' : 'Entrar'}
                    </button>
                </form>
            </div>
        )
    }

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
                            <strong>Acervo online</strong>
                            <span>Banco de dados Supabase</span>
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
                            <span className="status-dot" />Conectado
                        </span>
                        <button className="user-avatar" onClick={sair} title="Sair da conta" aria-label="Sair da conta">↪</button>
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

                        <label className="filter-box">
                            <span>Ordenar:</span>
                            <select
                                value={ordenacao}
                                onChange={(event) => setOrdenacao(event.target.value)}
                            >
                                <option value="id-asc">ID: crescente</option>
                                <option value="id-desc">ID: decrescente</option>
                                <option value="data-desc">Arquivamento: mais recente</option>
                                <option value="data-asc">Arquivamento: mais antigo</option>
                                <option value="nome-asc">Nome: A–Z</option>
                                <option value="nome-desc">Nome: Z–A</option>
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
                                        setCaminhoCopiado(false)
                                        setAbaAtiva('geral')
                                    }}
                                >
                                    <div className="card-image">
                                        {doc.arquivo_path && doc.arquivo_tipo?.startsWith('image/') && urlsMiniaturas[doc.id] ? (
                                            <img
                                                className="card-file-image"
                                                src={urlsMiniaturas[doc.id]}
                                                alt={doc.arquivo_nome || 'Imagem do documento'}
                                            />
                                        ) : doc.arquivo_tipo === 'application/pdf' ? (
                                            <div className="card-file-placeholder card-file-pdf">
                                                <span>PDF</span>
                                                <strong>Documento digital</strong>
                                            </div>
                                        ) : doc.arquivo_tipo === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ? (
                                            <div className="card-file-placeholder card-file-docx">
                                                <span>DOCX</span>
                                                <strong>Documento Word</strong>
                                            </div>
                                        ) : (
                                            <DocumentoVisual />
                                        )}

                                        <span className="card-id">#{doc.id}</span>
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
                                    ? 'Cadastre o primeiro documento para começar o inventário.'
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
                                className="secondary-button detail-close-button"
                                onClick={() => setDocumentoSelecionado(null)}
                            >
                                Fechar
                            </button>

                            <button
                                className="icon-button"
                                onClick={abrirEdicao}
                                title="Editar documento"
                                aria-label="Editar documento"
                            >
                                ✎
                            </button>
                        </div>

                    </div>

                    <style>{`
                        .caminho-copiavel {
                            display: flex;
                            align-items: center;
                            gap: 8px;
                            min-width: 0;
                        }
                        .caminho-copiavel-texto {
                            flex: 1;
                            min-width: 0;
                            overflow-wrap: anywhere;
                            font-weight: 500;
                        }
                        .copiar-caminho-button {
                            flex: 0 0 auto;
                            display: inline-grid;
                            place-items: center;
                            width: 32px;
                            height: 32px;
                            border: 1px solid #dce3de;
                            border-radius: 8px;
                            background: #fff;
                            color: #40564a;
                            cursor: pointer;
                            font-size: 17px;
                        }
                        .copiar-caminho-button:hover {
                            background: #f0f5f1;
                        }
                    `}</style>
                    <div className="detail-scroll">
                        <div className="detail-artwork">
                            {documentoSelecionado.arquivo_path && !urlArquivoAtual ? (
                                <div className="arquivo-preview-status">Carregando arquivo...</div>
                            ) : documentoSelecionado.arquivo_path ? (
                                <VisualizadorArquivo documento={documentoSelecionado} url={urlArquivoAtual} />
                            ) : (
                                <div className="arquivo-preview-status">
                                    <DocumentoVisual grande />
                                    <span>Nenhum arquivo digital anexado</span>
                                </div>
                            )}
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

                        {documentoSelecionado.arquivo_path && (
                            <div className="arquivo-anexo-info">
                                <span>{documentoSelecionado.arquivo_nome || 'Arquivo anexado'}</span>
                                {urlArquivoAtual && (
                                    <a href={urlArquivoAtual} target="_blank" rel="noopener noreferrer">
                                        {documentoSelecionado.arquivo_tipo === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                                            ? 'Abrir / baixar arquivo ↗'
                                            : 'Abrir em nova aba ↗'}
                                    </a>
                                )}
                            </div>
                        )}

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
                                    <div className="detail-danger-zone">
                                        <button
                                            className="danger-button"
                                            onClick={excluirDocumento}
                                        >
                                            Excluir documento
                                        </button>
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
                                            copiar
                                            aoCopiar={copiarCaminho}
                                            copiado={caminhoCopiado}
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

                        <div className="form-section">
                            <h3>Arquivo digital</h3>
                            <p className="arquivo-ajuda">
                                Anexe o documento original em PDF, DOCX, JPG ou PNG. Tamanho máximo: 50 MB.
                                {documentoEditando?.arquivo_nome && (
                                    <> Arquivo atual: <strong>{documentoEditando.arquivo_nome}</strong>.</>
                                )}
                            </p>
                            <label className="form-field">
                                Selecionar arquivo
                                <input
                                    type="file"
                                    accept=".pdf,.docx,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png"
                                    onChange={selecionarArquivo}
                                />
                            </label>
                            {arquivoSelecionado && (
                                <div className="arquivo-selecionado">
                                    <span>Selecionado: <strong>{arquivoSelecionado.name}</strong></span>
                                    <button type="button" className="secondary-button" onClick={() => setArquivoSelecionado(null)}>
                                        Remover seleção
                                    </button>
                                </div>
                            )}
                            {documentoEditando?.arquivo_path && !arquivoSelecionado && (
                                <label className="arquivo-remover-opcao">
                                    <input
                                        type="checkbox"
                                        checked={removerArquivo}
                                        onChange={(event) => setRemoverArquivo(event.target.checked)}
                                    />
                                    Remover o arquivo atualmente anexado ao salvar
                                </label>
                            )}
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
