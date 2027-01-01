-- Script para adicionar suporte a anexos nos pagamentos
-- Execute este script no SQL Editor do Supabase

-- 1. Adicionar colunas de anexo na tabela pagamentos
ALTER TABLE pagamentos 
ADD COLUMN IF NOT EXISTS anexo_url TEXT,
ADD COLUMN IF NOT EXISTS anexo_nome TEXT;

-- 2. Criar bucket de storage para anexos (se não existir)
-- Nota: Este comando deve ser executado no SQL Editor do Supabase
-- ou você pode criar o bucket manualmente na interface de Storage

INSERT INTO storage.buckets (id, name, public)
VALUES ('pagamentos-anexos', 'pagamentos-anexos', true)
ON CONFLICT (id) DO NOTHING;

-- 3. Regras de acesso aos anexos: execute database/seguranca.sql em seguida
