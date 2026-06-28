-- Schema do banco de dados para o sistema de divisão de despesas
-- Execute este script no SQL Editor do Supabase

-- ==============================================
-- 1. TABELA DE PESSOAS
-- ==============================================
CREATE TABLE IF NOT EXISTS pessoas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==============================================
-- 2. TABELA DE DESPESAS
-- ==============================================
CREATE TABLE IF NOT EXISTS despesas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    descricao VARCHAR(255) NOT NULL,
    valor NUMERIC(10, 2) DEFAULT 0.0 CHECK (valor >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==============================================
-- 3. TABELA DE PAGAMENTOS
-- ==============================================
CREATE TABLE IF NOT EXISTS pagamentos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pagador_id UUID NOT NULL REFERENCES pessoas(id) ON DELETE CASCADE,
    recebedor_id UUID REFERENCES pessoas(id) ON DELETE CASCADE,
    despesa_id UUID REFERENCES despesas(id) ON DELETE CASCADE,
    valor NUMERIC(10, 2) NOT NULL CHECK (valor > 0),
    observacao TEXT,
    anexo_url TEXT,
    anexo_nome TEXT,
    data_pagamento TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ==============================================
-- 3.1. TABELA DE PESOS DAS DESPESAS
-- ==============================================
-- Armazena o peso de cada pessoa em cada despesa
CREATE TABLE IF NOT EXISTS despesas_pesos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    despesa_id UUID NOT NULL REFERENCES despesas(id) ON DELETE CASCADE,
    pessoa_id UUID NOT NULL REFERENCES pessoas(id) ON DELETE CASCADE,
    peso NUMERIC(3, 1) DEFAULT 1.0 CHECK (peso >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(despesa_id, pessoa_id)
);

-- ==============================================
-- 4. VIEW PARA CALCULAR SALDOS
-- ==============================================
-- Esta view calcula automaticamente os saldos de cada pessoa
-- considerando os pesos na divisão das despesas
DROP VIEW IF EXISTS view_saldos;
CREATE VIEW view_saldos AS
WITH 
-- Total pago por cada pessoa
pagos AS (
    SELECT 
        pagador_id AS pessoa_id,
        SUM(valor) AS total_pago
    FROM pagamentos
    GROUP BY pagador_id
),
-- Total recebido por cada pessoa (pagamentos diretos)
recebidos AS (
    SELECT 
        recebedor_id AS pessoa_id,
        SUM(valor) AS total_recebido
    FROM pagamentos
    WHERE recebedor_id IS NOT NULL
    GROUP BY recebedor_id
),
-- Calcular quanto cada pessoa deve de cada despesa baseado nos pesos
despesas_divididas AS (
    SELECT 
        dp.pessoa_id,
        d.id AS despesa_id,
        d.valor AS valor_despesa,
        COALESCE(dp.peso, 1.0) AS peso_pessoa,
        -- Soma total dos pesos para esta despesa
        (SELECT COALESCE(SUM(peso), 0) 
         FROM despesas_pesos 
         WHERE despesa_id = d.id) AS soma_pesos,
        -- Valor que esta pessoa deve pagar (proporcional ao peso)
        CASE 
            WHEN (SELECT COALESCE(SUM(peso), 0) FROM despesas_pesos WHERE despesa_id = d.id) > 0 
            THEN d.valor * COALESCE(dp.peso, 1.0) / (SELECT SUM(peso) FROM despesas_pesos WHERE despesa_id = d.id)
            ELSE 0
        END AS valor_a_pagar
    FROM despesas d
    LEFT JOIN despesas_pesos dp ON d.id = dp.despesa_id
    WHERE d.valor > 0
),
-- Total que cada pessoa deve pagar nas despesas
deve_despesas AS (
    SELECT 
        pessoa_id,
        SUM(valor_a_pagar) AS total_deve
    FROM despesas_divididas
    GROUP BY pessoa_id
)
SELECT 
    p.id,
    p.nome,
    COALESCE(pg.total_pago, 0) AS total_pago,
    COALESCE(rc.total_recebido, 0) AS total_recebido,
    COALESCE(dd.total_deve, 0) AS total_deve,
    -- Saldo = Pago - Recebido - Deve (o que pagou menos o que recebeu e deve nas despesas)
    (COALESCE(pg.total_pago, 0) - COALESCE(rc.total_recebido, 0) - COALESCE(dd.total_deve, 0)) AS saldo_final
FROM pessoas p
LEFT JOIN pagos pg ON p.id = pg.pessoa_id
LEFT JOIN recebidos rc ON p.id = rc.pessoa_id
LEFT JOIN deve_despesas dd ON p.id = dd.pessoa_id
ORDER BY p.nome;

-- ==============================================
-- 5. FUNÇÃO PARA ATUALIZAR TIMESTAMP
-- ==============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- ==============================================
-- 6. TRIGGER PARA ATUALIZAR TIMESTAMP AUTOMATICAMENTE
-- ==============================================
DROP TRIGGER IF EXISTS update_despesas_updated_at ON despesas;
CREATE TRIGGER update_despesas_updated_at
    BEFORE UPDATE ON despesas
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==============================================
-- 7. POLÍTICAS DE SEGURANÇA (ROW LEVEL SECURITY)
-- ==============================================

-- Habilitar RLS em todas as tabelas
ALTER TABLE pessoas ENABLE ROW LEVEL SECURITY;
ALTER TABLE despesas ENABLE ROW LEVEL SECURITY;
ALTER TABLE pagamentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE despesas_pesos ENABLE ROW LEVEL SECURITY;

-- PESSOAS: Leitura pública, escrita apenas para autenticados
DROP POLICY IF EXISTS "Leitura pública de pessoas" ON pessoas;
CREATE POLICY "Leitura pública de pessoas"
    ON pessoas FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Escrita pública de pessoas" ON pessoas;
CREATE POLICY "Escrita pública de pessoas"
    ON pessoas FOR ALL
    USING (true)
    WITH CHECK (true);

-- DESPESAS: Leitura e escrita públicas
DROP POLICY IF EXISTS "Leitura pública de despesas" ON despesas;
CREATE POLICY "Leitura pública de despesas"
    ON despesas FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Escrita pública de despesas" ON despesas;
CREATE POLICY "Escrita pública de despesas"
    ON despesas FOR ALL
    USING (true)
    WITH CHECK (true);

-- PAGAMENTOS: Leitura e escrita públicas
DROP POLICY IF EXISTS "Leitura pública de pagamentos" ON pagamentos;
CREATE POLICY "Leitura pública de pagamentos"
    ON pagamentos FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Escrita pública de pagamentos" ON pagamentos;
CREATE POLICY "Escrita pública de pagamentos"
    ON pagamentos FOR ALL
    USING (true)
    WITH CHECK (true);

-- DESPESAS_PESOS: Leitura e escrita públicas
DROP POLICY IF EXISTS "Leitura pública de pesos" ON despesas_pesos;
CREATE POLICY "Leitura pública de pesos"
    ON despesas_pesos FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Escrita pública de pesos" ON despesas_pesos;
CREATE POLICY "Escrita pública de pesos"
    ON despesas_pesos FOR ALL
    USING (true)
    WITH CHECK (true);

-- ==============================================
-- 8. DADOS DE EXEMPLO (OPCIONAL)
-- ==============================================
-- Descomente as linhas abaixo para inserir dados de teste

/*
INSERT INTO pessoas (nome) VALUES 
    ('João Silva'),
    ('Maria Santos'),
    ('Pedro Oliveira'),
    ('Ana Costa');

INSERT INTO despesas (descricao, valor) VALUES 
    ('Aluguel', 0.0),
    ('Conta de Luz', 0.0),
    ('Conta de Água', 0.0),
    ('Internet', 0.0),
    ('Mercado', 0.0);
*/

-- ==============================================
-- 9. ÍNDICES PARA MELHORAR PERFORMANCE
-- ==============================================
CREATE INDEX IF NOT EXISTS idx_pagamentos_pagador ON pagamentos(pagador_id);
CREATE INDEX IF NOT EXISTS idx_pagamentos_recebedor ON pagamentos(recebedor_id);
CREATE INDEX IF NOT EXISTS idx_pagamentos_despesa ON pagamentos(despesa_id);
CREATE INDEX IF NOT EXISTS idx_pagamentos_data ON pagamentos(data_pagamento DESC);
CREATE INDEX IF NOT EXISTS idx_despesas_pesos_despesa ON despesas_pesos(despesa_id);
CREATE INDEX IF NOT EXISTS idx_despesas_pesos_pessoa ON despesas_pesos(pessoa_id);

-- ==============================================
-- FIM DO SCHEMA
-- ==============================================
