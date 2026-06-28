// Configuração do Supabase
const SUPABASE_URL = 'https://jshpzmsdqybjyegjlfot.supabase.co'; 
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpzaHB6bXNkcXlianllZ2psZm90Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY1MTA4NDEsImV4cCI6MjA4MjA4Njg0MX0.ocB6cBRIadKRzo2oUbAQ-ubLue-TPV4D1SnEmUDzmN4';

// Criar cliente Supabase imediatamente
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

console.log('Supabase inicializado:', supabaseClient);
