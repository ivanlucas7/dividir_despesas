// Script da página de pessoas (pessoas.html)

// Variáveis globais
let pessoas = [];

// Inicialização
document.addEventListener('DOMContentLoaded', async () => {
    // Aguardar um pouco para garantir que o Supabase foi inicializado
    await new Promise(resolve => setTimeout(resolve, 100));
    
    if (!supabaseClient) {
        mostrarErro('Erro ao conectar com o banco de dados');
        return;
    }
    
    // Verificar se usuário está autenticado
    await verificarAutenticacao();
    
    await carregarPessoas();
    configurarModal();
    configurarFormulario();
});

// Verificar se usuário está autenticado
async function verificarAutenticacao() {
    try {
        const { data: { session } } = await supabaseClient.auth.getSession();
        
        if (!session) {
            // Redirecionar para a página inicial se não estiver logado
            alert('Acesso restrito! Faça login como administrador.');
            window.location.href = 'index.html';
        }
    } catch (error) {
        console.error('Erro ao verificar autenticação:', error);
        window.location.href = 'index.html';
    }
}

// Carregar todas as pessoas
async function carregarPessoas() {
    const container = document.getElementById('pessoasContainer');
    const loadingMessage = document.getElementById('loadingMessage');
    const errorMessage = document.getElementById('errorMessage');
    
    try {
        const { data: pessoasDb, error } = await supabaseClient
            .from('pessoas')
            .select('*')
            .order('nome');
        
        if (error) throw error;
        
        loadingMessage.classList.add('d-none');
        
        if (!pessoasDb || pessoasDb.length === 0) {
            container.innerHTML = '<div class="col-12"><div class="alert alert-info">Nenhuma pessoa cadastrada ainda. Clique em "Nova Pessoa" para adicionar.</div></div>';
            return;
        }
        
        pessoas = pessoasDb;
        
        // Limpar container
        container.innerHTML = '';
        
        // Criar cards de pessoas
        pessoas.forEach(pessoa => {
            const card = criarCardPessoa(pessoa);
            container.appendChild(card);
        });
        
    } catch (error) {
        console.error('Erro ao carregar pessoas:', error);
        loadingMessage.classList.add('d-none');
        errorMessage.textContent = `Erro ao carregar pessoas: ${error.message}`;
        errorMessage.classList.remove('d-none');
    }
}

// Criar card de pessoa
function criarCardPessoa(pessoa) {
    const col = document.createElement('div');
    col.className = 'col-12 col-sm-6 col-lg-4';
    col.dataset.id = pessoa.id;
    
    col.innerHTML = `
        <div class="card h-100 shadow-sm">
            <div class="card-body">
                <div class="d-flex justify-content-between align-items-start">
                    <h5 class="card-title">
                        <i class="bi bi-person-circle"></i> ${escaparHtml(pessoa.nome)}
                    </h5>
                    <button class="btn btn-sm btn-outline-danger btn-excluir" data-id="${pessoa.id}">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>
                <hr>
                <small class="text-muted">
                    <i class="bi bi-calendar-plus"></i> 
                    Adicionado em: ${new Date(pessoa.created_at).toLocaleDateString('pt-BR')}
                </small>
            </div>
        </div>
    `;
    
    // Adicionar event listener para excluir
    const btnExcluir = col.querySelector('.btn-excluir');
    btnExcluir.addEventListener('click', () => {
        excluirPessoa(pessoa.id, pessoa.nome);
    });
    
    return col;
}

// Excluir pessoa
async function excluirPessoa(id, nome) {
    if (!confirm(`Tem certeza que deseja excluir "${nome}"?\n\nAVISO: A pessoa será removida de todas as despesas e os valores serão recalculados automaticamente!`)) {
        return;
    }
    
    const errorMessage = document.getElementById('errorMessage');
    const successMessage = document.getElementById('successMessage');
    
    try {
        // Deletar pesos da pessoa (se CASCADE não funcionar)
        await supabaseClient
            .from('despesas_pesos')
            .delete()
            .eq('pessoa_id', id);
        
        // Deletar pessoa
        const { error } = await supabaseClient
            .from('pessoas')
            .delete()
            .eq('id', id);
        
        if (error) throw error;
        
        // Remover card da interface
        const card = document.querySelector(`[data-id="${id}"]`);
        if (card) {
            card.remove();
        }
        
        successMessage.textContent = 'Pessoa excluída com sucesso!';
        successMessage.classList.remove('d-none');
        errorMessage.classList.add('d-none');
        
        setTimeout(() => {
            successMessage.classList.add('d-none');
        }, 3000);
        
    } catch (error) {
        console.error('Erro ao excluir pessoa:', error);
        errorMessage.textContent = `Erro ao excluir: ${error.message}`;
        errorMessage.classList.remove('d-none');
    }
}

// Configurar modal de nova pessoa
function configurarModal() {
    const modalElement = document.getElementById('modalNovaPessoa');
    const modal = new bootstrap.Modal(modalElement);
    const btnNova = document.getElementById('btnNovaPessoa');
    
    btnNova.addEventListener('click', () => {
        modal.show();
    });
}

// Configurar formulário de nova pessoa
function configurarFormulario() {
    const form = document.getElementById('formNovaPessoa');
    const errorMessage = document.getElementById('errorMessage');
    const successMessage = document.getElementById('successMessage');
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const nome = document.getElementById('nomeNova').value.trim();
        
        if (!nome) {
            errorMessage.textContent = 'Por favor, digite um nome válido.';
            errorMessage.classList.remove('d-none');
            return;
        }
        
        try {
            const { data, error } = await supabaseClient
                .from('pessoas')
                .insert([{ nome: nome }])
                .select();
            
            if (error) throw error;
            
            const pessoaId = data[0].id;
            
            // Buscar todas as despesas existentes
            const { data: despesas, error: despesasError } = await supabaseClient
                .from('despesas')
                .select('id');
            
            if (despesasError) throw despesasError;
            
            // Adicionar peso 1.0 para a nova pessoa em todas as despesas
            if (despesas && despesas.length > 0) {
                const pesos = despesas.map(d => ({
                    despesa_id: d.id,
                    pessoa_id: pessoaId,
                    peso: 1.0
                }));
                
                const { error: pesosError } = await supabaseClient
                    .from('despesas_pesos')
                    .insert(pesos);
                
                if (pesosError) {
                    console.error('Erro ao adicionar pesos:', pesosError);
                }
            }
            
            // Fechar modal
            const modalElement = document.getElementById('modalNovaPessoa');
            const modal = bootstrap.Modal.getInstance(modalElement);
            modal.hide();
            
            // Limpar formulário
            form.reset();
            
            // Recarregar lista
            await carregarPessoas();
            
            successMessage.textContent = `Pessoa "${nome}" adicionada com sucesso e incluída em todas as despesas!`;
            successMessage.classList.remove('d-none');
            errorMessage.classList.add('d-none');
            
            setTimeout(() => {
                successMessage.classList.add('d-none');
            }, 3000);
            
        } catch (error) {
            console.error('Erro ao adicionar pessoa:', error);
            errorMessage.textContent = `Erro ao adicionar: ${error.message}`;
            errorMessage.classList.remove('d-none');
        }
    });
}

// Função auxiliar para mostrar erros
function mostrarErro(mensagem) {
    const errorMessage = document.getElementById('errorMessage');
    if (errorMessage) {
        errorMessage.textContent = mensagem;
        errorMessage.classList.remove('d-none');
    }
}
