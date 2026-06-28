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

-- 3. Configurar políticas de acesso ao storage
-- Permitir leitura pública
DROP POLICY IF EXISTS "Leitura pública de anexos" ON storage.objects;
CREATE POLICY "Leitura pública de anexos"
ON storage.objects FOR SELECT
USING (bucket_id = 'pagamentos-anexos');

-- Permitir upload público
DROP POLICY IF EXISTS "Upload público de anexos" ON storage.objects;
CREATE POLICY "Upload público de anexos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'pagamentos-anexos');

-- Permitir exclusão pública (opcional, pode restringir apenas para admins)
DROP POLICY IF EXISTS "Exclusão pública de anexos" ON storage.objects;
CREATE POLICY "Exclusão pública de anexos"
ON storage.objects FOR DELETE
USING (bucket_id = 'pagamentos-anexos');
