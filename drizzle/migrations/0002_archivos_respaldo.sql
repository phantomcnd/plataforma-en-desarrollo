ALTER TABLE public.solicitudes ADD COLUMN IF NOT EXISTS archivo_path text;
CREATE POLICY "TH lee respaldos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'respaldos' AND public.has_role(auth.uid(),'talento_humano'));
CREATE POLICY "TH sube respaldos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'respaldos' AND public.has_role(auth.uid(),'talento_humano'));
CREATE POLICY "TH borra respaldos" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'respaldos' AND public.has_role(auth.uid(),'talento_humano'));