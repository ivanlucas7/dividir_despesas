# 💰 Sistema de Divisão de Despesas

Sistema web para controle colaborativo de despesas entre múltiplas pessoas, com backend no Supabase.

## 🚀 Tecnologias

- **Front-end**: HTML5, CSS3, JavaScript puro
- **Backend**: Supabase (PostgreSQL + Auth)
- **Hospedagem**: Qualquer servidor estático (GitHub Pages, Vercel, Netlify, etc.)

## 📁 Estrutura de Arquivos

```
dividir_despesas/
├── index.html              # Página principal (saldos)
├── despesas.html           # Página de gerenciamento de despesas
├── pagamentos.html         # Página de registro de pagamentos
├── css/
│   └── style.css          # Estilos do sistema
├── js/
│   ├── config.js          # Configuração do Supabase
│   ├── app.js             # Script da página inicial
│   ├── despesas.js        # Script da página de despesas
│   └── pagamentos.js      # Script da página de pagamentos
├── database/
│   └── schema.sql         # Script SQL do banco de dados
└── README.md              # Este arquivo
```

## ⚙️ Configuração do Supabase

### 1. Criar conta no Supabase

1. Acesse [https://supabase.com](https://supabase.com)
2. Crie uma conta gratuita
3. Crie um novo projeto
4. Anote a **URL** e a **chave anon/public** do projeto

### 2. Configurar o banco de dados

1. No painel do Supabase, vá em **SQL Editor**
2. Crie uma nova query
3. Copie todo o conteúdo do arquivo `database/schema.sql`
4. Cole no editor e execute (clique em "Run")
5. Verifique se todas as tabelas foram criadas:
   - `pessoas`
   - `despesas`
   - `pagamentos`
   - `view_saldos`

### 3. Configurar autenticação (Admin)

1. No Supabase, vá em **Authentication** > **Users**
2. Clique em **Add user** > **Create new user**
3. Insira um email e senha para o administrador
4. Confirme a criação

### 4. Adicionar dados iniciais (opcional)

Execute no SQL Editor:

```sql
-- Adicionar pessoas
INSERT INTO pessoas (nome) VALUES 
    ('João Silva'),
    ('Maria Santos'),
    ('Pedro Oliveira'),
    ('Ana Costa');

-- Adicionar despesas
INSERT INTO despesas (descricao, valor) VALUES 
    ('Aluguel', 0.0),
    ('Conta de Luz', 0.0),
    ('Conta de Água', 0.0),
    ('Internet', 0.0),
    ('Mercado', 0.0);
```

### 5. Configurar o front-end

1. Abra o arquivo `js/config.js`
2. Substitua as credenciais:

```javascript
const SUPABASE_URL = 'https://seu-projeto.supabase.co';
const SUPABASE_ANON_KEY = 'sua-chave-anonima-aqui';
```

Para encontrar suas credenciais:
- No Supabase, vá em **Settings** > **API**
- Copie a **Project URL**
- Copie a **anon/public key**

## 🎯 Como usar

### Página Inicial (Saldos)

- Visualize os saldos de todas as pessoas
- **Verde** = crédito (pessoa tem a receber)
- **Vermelho** = débito (pessoa tem a pagar)
- Login de administrador no navbar (clique em "Entrar")

### Página de Despesas

- Lista todas as despesas cadastradas
- Só o administrador logado pode alterar valores e pesos, adicionar ou excluir despesas
- **Editar valor**: Clique no valor, altere e clique em "Salvar"
- **Sistema de Pesos**: Defina o peso de participação de cada pessoa na despesa
  - Peso 1.0 = participação integral
  - Peso 0.5 = participação pela metade (ex: criança)
  - Peso 0.0 = não participa desta despesa
  - A divisão é proporcional aos pesos definidos
- **Exemplo prático**: Despesa de R$ 100,00
  - Pessoa A (peso 1.0): paga R$ 40,00
  - Pessoa B (peso 1.0): paga R$ 40,00
  - Criança (peso 0.5): paga R$ 20,00
  - Total pesos: 2.5
- Clique em "Excluir" para remover uma despesa
- Clique em "+ Nova Despesa" para adicionar

### Página de Pagamentos

- Registre novos pagamentos informando:
  - Quem pagou
  - Valor pago (decimal, 1 casa)
  - Tipo: despesa geral ou pagamento direto
  - Destinatário (pessoa ou despesa)
- Visualize o histórico completo de pagamentos, organizado por data ou por pessoa

## 🔒 Segurança

### Configuração Atual

- **Leitura**: Totalmente pública
- **Escrita**: Totalmente pública (despesas e pagamentos)
- **Admin**: Login implementado para futuras funcionalidades

### Para Aumentar Segurança (Opcional)

Edite as políticas RLS no SQL Editor:

```sql
-- Exemplo: Apenas usuários autenticados podem inserir/editar
DROP POLICY IF EXISTS "Escrita pública de despesas" ON despesas;
CREATE POLICY "Apenas autenticados podem editar despesas"
    ON despesas FOR ALL
    USING (auth.uid() IS NOT NULL)
    WITH CHECK (auth.uid() IS NOT NULL);
```

## 📊 Estrutura do Banco de Dados

### Tabela `pessoas`
- `id`: UUID (chave primária)
- `nome`: VARCHAR(100)
- `created_at`: TIMESTAMP

### Tabela `despesas`
- `id`: UUID (chave primária)
- `descricao`: VARCHAR(255)
- `valor`: NUMERIC(10,1)
- `created_at`: TIMESTAMP
- `updated_at`: TIMESTAMP

### Tabela `despesas_pesos`
- `id`: UUID (chave primária)
- `despesa_id`: UUID (FK -> despesas)
- `pessoa_id`: UUID (FK -> pessoas)
- `peso`: NUMERIC(3,1) - Peso da pessoa na divisão (padrão: 1.0)
- `created_at`: TIMESTAMP
- **Constraint**: UNIQUE(despesa_id, pessoa_id)

### Tabela `pagamentos`
- `id`: UUID (chave primária)
- `pagador_id`: UUID (FK -> pessoas)
- `recebedor_id`: UUID (FK -> pessoas, nullable)
- `despesa_id`: UUID (FK -> despesas, nullable)
- `valor`: NUMERIC(10,1)
- `observacao`: TEXT
- `data_pagamento`: TIMESTAMP

### View `view_saldos`
Calcula automaticamente considerando pesos:
- Total pago por pessoa
- Total recebido por pessoa
- Total que deve nas despesas (baseado nos pesos)
- Saldo final (recebido - pago - deve)

**Exemplo de cálculo:**
- Maria pagou R$ 100 de aluguel (despesa compartilhada)
- João tem peso 1.0 na despesa (paga R$ 50)
- Criança tem peso 0.5 na despesa (paga R$ 25)
- Maria tem peso 1.0 (já pagou tudo, então tem crédito de R$ 75)

## 🌐 Deploy

### GitHub Pages

1. Suba o projeto para um repositório GitHub
2. Vá em **Settings** > **Pages**
3. Selecione a branch e pasta raiz
4. Acesse em: `https://seu-usuario.github.io/dividir_despesas`

### Vercel

1. Instale Vercel CLI: `npm i -g vercel`
2. Na pasta do projeto: `vercel`
3. Siga as instruções

### Netlify

1. Arraste a pasta do projeto no [Netlify Drop](https://app.netlify.com/drop)
2. Ou conecte ao GitHub para deploy automático

## 🐛 Solução de Problemas

### Dados não carregam

1. Verifique se as credenciais em `config.js` estão corretas
2. Abra o Console do navegador (F12) e veja erros
3. Verifique se as tabelas existem no Supabase
4. Verifique se as políticas RLS estão configuradas

### Erro ao editar despesas

1. Verifique se o valor está no formato correto (número com 1 decimal)
2. Veja erros no Console
3. Verifique políticas RLS

### Login não funciona

1. Verifique se o usuário foi criado no Supabase Auth
2. Verifique se a senha está correta
3. Veja erros no Console

## 📝 Funcionalidades Futuras

- [ ] Diferenciação de permissões admin vs usuário comum
- [ ] Exportar relatórios em PDF
- [ ] Gráficos de gastos
- [ ] Notificações por email
- [ ] Divisão proporcional automática de despesas
- [ ] Histórico de alterações

## 📄 Licença

Projeto livre para uso pessoal e educacional.

## 👥 Suporte

Para dúvidas sobre:
- **Supabase**: [Documentação oficial](https://supabase.com/docs)
- **JavaScript**: [MDN Web Docs](https://developer.mozilla.org/)
- **SQL/PostgreSQL**: [PostgreSQL Docs](https://www.postgresql.org/docs/)

---

Desenvolvido com ❤️ para facilitar a divisão de despesas entre amigos e familiares!
