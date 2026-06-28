-- Script para corrigir as constraints CASCADE
-- Execute este script no SQL Editor do Supabase

-- 1. Remover constraints antigas da tabela pagamentos
ALTER TABLE pagamentos
DROP CONSTRAINT IF EXISTS pagamentos_pagador_id_fkey,
DROP CONSTRAINT IF EXISTS pagamentos_recebedor_id_fkey,
DROP CONSTRAINT IF EXISTS pagamentos_despesa_id_fkey;

-- 2. Adicionar novas constraints com CASCADE
ALTER TABLE pagamentos
ADD CONSTRAINT pagamentos_pagador_id_fkey 
    FOREIGN KEY (pagador_id) REFERENCES pessoas(id) ON DELETE CASCADE,
ADD CONSTRAINT pagamentos_recebedor_id_fkey 
    FOREIGN KEY (recebedor_id) REFERENCES pessoas(id) ON DELETE CASCADE,
ADD CONSTRAINT pagamentos_despesa_id_fkey 
    FOREIGN KEY (despesa_id) REFERENCES despesas(id) ON DELETE CASCADE;

-- 3. Verificar se despesas_pesos já tem CASCADE (deve ter)
-- Se não tiver, executar:
ALTER TABLE despesas_pesos
DROP CONSTRAINT IF EXISTS despesas_pesos_pessoa_id_fkey,
DROP CONSTRAINT IF EXISTS despesas_pesos_despesa_id_fkey;

ALTER TABLE despesas_pesos
ADD CONSTRAINT despesas_pesos_pessoa_id_fkey 
    FOREIGN KEY (pessoa_id) REFERENCES pessoas(id) ON DELETE CASCADE,
ADD CONSTRAINT despesas_pesos_despesa_id_fkey 
    FOREIGN KEY (despesa_id) REFERENCES despesas(id) ON DELETE CASCADE;

-- 4. Limpar possíveis registros órfãos existentes
DELETE FROM despesas_pesos
WHERE pessoa_id NOT IN (SELECT id FROM pessoas);

DELETE FROM pagamentos
WHERE pagador_id NOT IN (SELECT id FROM pessoas);

DELETE FROM pagamentos
WHERE recebedor_id IS NOT NULL 
AND recebedor_id NOT IN (SELECT id FROM pessoas);

-- Pronto! Agora está tudo configurado corretamente
