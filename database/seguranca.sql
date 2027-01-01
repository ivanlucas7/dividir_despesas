-- Regras de segurança do banco
-- Execute no SQL Editor do Supabase, DEPOIS de schema.sql e update_anexos.sql
--
-- Como fica:
--   Qualquer visitante: vê tudo e registra pagamentos (com anexo)
--   Administrador:      altera e exclui pessoas, despesas, pesos, pagamentos e anexos
--
-- ANTES DE EXECUTAR: troque EMAIL_DO_ADMIN (logo abaixo) pelo email usado para entrar no site.
-- Se o email não existir, nada é alterado.

BEGIN;

-- 1. Lista de administradores (ter uma conta no Supabase não basta para ser admin)
CREATE TABLE IF NOT EXISTS public.admins (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admins FROM anon, authenticated;

DO $$
DECLARE
    email_admin TEXT := 'EMAIL_DO_ADMIN';  -- <<< TROQUE AQUI
BEGIN
    INSERT INTO public.admins (user_id)
    SELECT id FROM auth.users WHERE lower(email) = lower(trim(email_admin))
    ON CONFLICT DO NOTHING;
    
    IF NOT EXISTS (
        SELECT 1 FROM public.admins a JOIN auth.users u ON u.id = a.user_id
        WHERE lower(u.email) = lower(trim(email_admin))
    ) THEN
        RAISE EXCEPTION 'Nenhum usuário com o email "%". Confira em Authentication > Users. Nada foi alterado.', email_admin;
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.eh_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid()) $$;

-- 2. Remover todas as regras antigas das tabelas (uma regra aberta esquecida anularia as novas)
DO $$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT policyname, tablename FROM pg_policies
        WHERE schemaname = 'public' AND tablename IN ('pessoas', 'despesas', 'despesas_pesos', 'pagamentos')
    LOOP
        EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
    END LOOP;
END $$;

ALTER TABLE public.pessoas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.despesas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.despesas_pesos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagamentos ENABLE ROW LEVEL SECURITY;

-- 3. Leitura pública
CREATE POLICY "Leitura pública" ON public.pessoas FOR SELECT USING (true);
CREATE POLICY "Leitura pública" ON public.despesas FOR SELECT USING (true);
CREATE POLICY "Leitura pública" ON public.despesas_pesos FOR SELECT USING (true);
CREATE POLICY "Leitura pública" ON public.pagamentos FOR SELECT USING (true);

-- 4. Alterações: só o administrador
CREATE POLICY "Admin altera" ON public.pessoas FOR ALL USING (public.eh_admin()) WITH CHECK (public.eh_admin());
CREATE POLICY "Admin altera" ON public.despesas FOR ALL USING (public.eh_admin()) WITH CHECK (public.eh_admin());
CREATE POLICY "Admin altera" ON public.despesas_pesos FOR ALL USING (public.eh_admin()) WITH CHECK (public.eh_admin());
CREATE POLICY "Admin altera" ON public.pagamentos FOR ALL USING (public.eh_admin()) WITH CHECK (public.eh_admin());

-- 5. Visitantes podem registrar pagamentos, desde que válidos
CREATE POLICY "Visitante registra pagamento" ON public.pagamentos FOR INSERT
WITH CHECK (
    (recebedor_id IS NULL) <> (despesa_id IS NULL)
    AND recebedor_id IS DISTINCT FROM pagador_id
    AND length(coalesce(observacao, '')) <= 1000
    AND length(coalesce(anexo_nome, '')) <= 255
    AND (anexo_url IS NULL OR anexo_url LIKE
        'https://jshpzmsdqybjyegjlfot.supabase.co/storage/v1/object/public/pagamentos-anexos/%')
);

-- 6. Anexos: até 5 MB, só imagens e PDF
UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'application/pdf']
WHERE id = 'pagamentos-anexos';

-- O link de cada anexo continua funcionando; só listar e excluir ficam restritos ao admin
DROP POLICY IF EXISTS "Leitura pública de anexos" ON storage.objects;
DROP POLICY IF EXISTS "Upload público de anexos" ON storage.objects;
DROP POLICY IF EXISTS "Exclusão pública de anexos" ON storage.objects;
DROP POLICY IF EXISTS "Admin lista anexos" ON storage.objects;
DROP POLICY IF EXISTS "Admin exclui anexos" ON storage.objects;
CREATE POLICY "Upload público de anexos" ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'pagamentos-anexos');
CREATE POLICY "Admin lista anexos" ON storage.objects FOR SELECT
    USING (bucket_id = 'pagamentos-anexos' AND public.eh_admin());
CREATE POLICY "Admin exclui anexos" ON storage.objects FOR DELETE
    USING (bucket_id = 'pagamentos-anexos' AND public.eh_admin());

COMMIT;

-- Conferência: lista as regras em vigor
SELECT schemaname, tablename, policyname, cmd
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
ORDER BY schemaname, tablename, policyname;
