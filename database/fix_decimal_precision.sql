-- Script para alterar precisão decimal de 1 para 2 casas
-- Execute este script no SQL Editor do Supabase

-- 1. Dropar a view temporariamente
DROP VIEW IF EXISTS view_saldos;

-- 2. Alterar coluna valor na tabela despesas
ALTER TABLE despesas 
ALTER COLUMN valor TYPE NUMERIC(10, 2);

-- 3. Alterar coluna valor na tabela pagamentos
ALTER TABLE pagamentos 
ALTER COLUMN valor TYPE NUMERIC(10, 2);

-- 4. Recriar a view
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

-- 5. Verificar as alterações
SELECT column_name, data_type, numeric_precision, numeric_scale
FROM information_schema.columns
WHERE table_name IN ('despesas', 'pagamentos')
AND column_name = 'valor';
