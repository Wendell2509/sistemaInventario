# Sistema de Inventário de Documentos

Sistema web para catalogação, organização e gerenciamento de documentos digitais. Desenvolvido para facilitar o registro, a consulta e o acesso a um acervo documental por meio de uma interface simples e responsiva.

A aplicação permite cadastrar informações, organizar registros, anexar documentos e consultar arquivos armazenados na nuvem.

## Funcionalidades

- Cadastro e gerenciamento de registros documentais.
- Consulta e organização dos registros.
- Edição e exclusão de documentos cadastrados.
- Upload e armazenamento de arquivos na nuvem.
- Visualização de imagens e arquivos PDF.
- Acesso e download de documentos DOCX.
- Substituição e remoção de anexos.
- Autenticação de usuários.
- Interface responsiva para computadores e dispositivos móveis.

## Tecnologias utilizadas

### Frontend
- React
- Vite
- JavaScript
- CSS

### Backend e infraestrutura
- Supabase
  - PostgreSQL para armazenamento dos dados.
  - Supabase Auth para autenticação.
  - Supabase Storage para armazenamento dos arquivos.
  - Row Level Security (RLS) para controle de acesso.
- Netlify para hospedagem do frontend.
- Git e GitHub para versionamento do código.

## Tipos de arquivos aceitos

A aplicação permite anexar os seguintes formatos:

| Formato | Funcionalidade |
|---|---|
| PDF | Visualização no sistema |
| DOCX | Download do documento |
| JPG / JPEG | Miniatura e visualização |
| PNG | Miniatura e visualização |

Os arquivos originais são armazenados no Supabase Storage. O banco de dados mantém as informações e o caminho de armazenamento dos anexos.

## Arquitetura

O sistema utiliza uma arquitetura baseada em serviços:

- **Frontend:** aplicação React desenvolvida com Vite.
- **Banco de dados:** PostgreSQL disponibilizado pelo Supabase.
- **Autenticação:** Supabase Auth.
- **Armazenamento:** Supabase Storage com bucket privado.
- **Hospedagem:** Netlify.

O frontend se comunica diretamente com o Supabase utilizando a biblioteca oficial `@supabase/supabase-js`.

## Configuração do ambiente de desenvolvimento

### Pré-requisitos

- Node.js
- npm
- Conta e projeto configurados no Supabase.

### 1. Clonar o repositório

```bash
git clone https://github.com/Wendell2509/sistemaInventario.git
```

### 2. Acessar a pasta do frontend

```bash
cd sistemaInventario/frontend
```

### 3. Instalar as dependências

```bash
npm install
```

### 4. Configurar as variáveis de ambiente

Crie um arquivo `.env` dentro da pasta `frontend`, utilizando o seguinte modelo:

```env
VITE_SUPABASE_URL=sua_project_url
VITE_SUPABASE_ANON_KEY=sua_chave_publica
```

Substitua os valores pelas credenciais públicas do seu projeto Supabase.

**Importante:** nunca utilize chaves `secret` ou `service_role` no frontend. As credenciais privadas não devem ser compartilhadas ou versionadas no GitHub.

### 5. Executar o projeto

```bash
npm run dev
```

O Vite iniciará o servidor de desenvolvimento e exibirá o endereço local para acessar a aplicação.

## Banco de dados e armazenamento

O projeto utiliza uma tabela chamada `obras` no PostgreSQL do Supabase para manter os registros documentais.

As informações dos anexos são armazenadas nas seguintes colunas:

| Coluna | Descrição |
|---|---|
| `arquivo_path` | Caminho do arquivo dentro do Storage |
| `arquivo_nome` | Nome original do arquivo |
| `arquivo_tipo` | Tipo MIME do arquivo |

Os documentos são armazenados em um bucket privado chamado `documentos`.

O acesso aos registros e arquivos é controlado por autenticação e políticas de segurança.

## Segurança

O sistema utiliza recursos de segurança do Supabase:

- Autenticação para acesso à aplicação.
- Cadastro público de usuários desabilitado.
- Row Level Security (RLS) habilitada na tabela de registros.
- Políticas de acesso para usuários autenticados.
- Bucket privado para armazenamento dos documentos.
- URLs assinadas para acesso temporário aos arquivos.

As chaves privadas do Supabase não devem ser incluídas no código-fonte ou no repositório.

## Build de produção

Para gerar a versão otimizada da aplicação:

```bash
npm run build
```

Os arquivos de produção são gerados na pasta `frontend/dist`.

Para executar uma pré-visualização local da versão compilada:

```bash
npm run preview
```

## Publicação

O frontend está hospedado no Netlify, integrado ao repositório do GitHub.

Configurações utilizadas:

| Configuração | Valor |
|---|---|
| Branch | `master` |
| Base directory | `frontend` |
| Build command | `npm run build` |
| Publish directory | `dist` |

As variáveis de ambiente do Supabase também devem ser configuradas nas definições do projeto no Netlify.

Após a integração, novas atualizações enviadas à branch configurada podem disparar automaticamente um novo deploy.

## Objetivo do projeto

Desenvolver uma solução digital para facilitar a organização, catalogação e consulta de documentos, substituindo processos manuais por uma aplicação web centralizada, acessível e de fácil utilização.

O projeto prioriza simplicidade, organização, segurança dos dados e possibilidade de utilização em diferentes dispositivos.

---

**Desenvolvido por Wendell Franco.**
