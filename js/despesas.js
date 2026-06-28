// Script da página de despesas (despesas.html)

// Variáveis globais
let despesas = [];
let pessoas = [];
let pesos = {}; // Armazena pesos: {despesa_id: {pessoa_id: peso}}

// Inicialização
document.addEventListener('DOMContentLoaded', async () => {
    // Aguardar um pouco para garantir que o Supabase foi inicializado
    await new Promise(resolve => setTimeout(resolve, 100));
    
    if (!supabaseClient) {
        mostrarErro('Erro ao conectar com o banco de dados');
        return;
    }
    
    await carregarPessoas();
    await carregarDespesas();
    configurarModal();
    configurarFormulario();
    atualizarBotoesAdmin();
    
    // Monitorar mudanças de autenticação
    supabaseClient.auth.onAuthStateChange((event, session) => {
        // Recarregar despesas quando login/logout ocorrer
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
            atualizarBotoesAdmin();
            carregarDespesas();
        }
    });
});

// Atualizar visibilidade dos botões de admin
function atualizarBotoesAdmin() {
    const btnNova = document.getElementById('btnNovaDespesa');
    if (btnNova) {
        btnNova.style.display = usuarioAtual ? '' : 'none';
    }
}

// Carregar todas as pessoas
async function carregarPessoas() {
    try {
        const { data, error } = await supabaseClient
            .from('pessoas')
            .select('*')
            .order('nome');
        
        if (error) throw error;
        
        pessoas = data || [];
    } catch (error) {
        console.error('Erro ao carregar pessoas:', error);
        mostrarErro('Erro ao carregar pessoas: ' + error.message);
    }
}

// Carregar todos os pesos das despesas
async function carregarPesos() {
    try {
        const { data, error } = await supabaseClient
            .from('despesas_pesos')
            .select('*');
        
        if (error) throw error;
        
        // Organizar pesos por despesa e pessoa
        pesos = {};
        if (data) {
            data.forEach(item => {
                if (!pesos[item.despesa_id]) {
                    pesos[item.despesa_id] = {};
                }
                pesos[item.despesa_id][item.pessoa_id] = parseFloat(item.peso);
            });
        }
    } catch (error) {
        console.error('Erro ao carregar pesos:', error);
    }
}

// Carregar todas as despesas
async function carregarDespesas() {
    const container = document.getElementById('despesasContainer');
    const loadingMessage = document.getElementById('loadingMessage');
    const errorMessage = document.getElementById('errorMessage');
    
    try {
        await carregarPesos();
        
        const { data: despesas, error } = await supabaseClient
            .from('despesas')
            .select('*')
            .order('descricao');
        
        if (error) throw error;
        
        loadingMessage.classList.add('d-none');
        
        if (!despesas || despesas.length === 0) {
            container.innerHTML = '<div class="col-12"><div class="alert alert-info">Nenhuma despesa cadastrada ainda. Clique em "Nova Despesa" para adicionar.</div></div>';
            return;
        }
        
        // Limpar container
        container.innerHTML = '';
        
        // Criar itens de despesas
        despesas.forEach(despesa => {
            const item = criarItemDespesa(despesa);
            container.appendChild(item);
        });
        
    } catch (error) {
        console.error('Erro ao carregar despesas:', error);
        loadingMessage.classList.add('d-none');
        errorMessage.textContent = `Erro ao carregar despesas: ${error.message}`;
        errorMessage.classList.remove('d-none');
    }
}

// Criar item de despesa
function criarItemDespesa(despesa) {
    const col = document.createElement('div');
    col.className = 'col-12';
    col.dataset.id = despesa.id;
    
    const valor = parseFloat(despesa.valor || 0).toFixed(2);
    
    // Criar campos de peso para cada pessoa
    let camposPesos = '';
    if (pessoas.length > 0) {
        camposPesos = `
            <div class="col-12 mt-3">
                <div class="card bg-light">
                    <div class="card-body">
                        <h6 class="card-subtitle mb-3 text-muted">
                            <i class="bi bi-percent"></i> Divisão por Peso (ex: 0.5 para criança)
                        </h6>
                        <div class="row g-2">
                            ${pessoas.map(pessoa => {
                                const pesoAtual = pesos[despesa.id]?.[pessoa.id] ?? 1.0;
                                return `
                                    <div class="col-6 col-md-4 col-lg-3">
                                        <label class="form-label small">${pessoa.nome}:</label>
                                        <input 
                                            type="number" 
                                            class="form-control form-control-sm input-peso"
                                            step="0.1" 
                                            min="0"
                                            value="${pesoAtual}"
                                            data-despesa-id="${despesa.id}"
                                            data-pessoa-id="${pessoa.id}"
                                        >
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
    
    col.innerHTML = `
        <div class="card shadow-sm mb-3">
            <div class="card-body">
                <div class="row align-items-center g-3">
                    <div class="col-12 col-md-5">
                        <h5 class="card-title mb-0">
                            <i class="bi bi-receipt"></i> ${despesa.descricao}
                        </h5>
                    </div>
                    <div class="col-6 col-md-4">
                        <div class="input-group">
                            <span class="input-group-text">R$</span>
                            <input 
                                type="number" 
                                class="form-control input-valor"
                                step="0.01" 
                                min="0"
                                value="${valor}"
                                data-id="${despesa.id}"
                                ${!usuarioAtual ? 'readonly' : ''}
                                ${!usuarioAtual ? 'title="Apenas admin pode editar o valor"' : ''}
                            >
                            ${!usuarioAtual ? '<span class="input-group-text bg-light" title="Apenas admin pode editar"><i class="bi bi-lock-fill text-muted"></i></span>' : ''}
                        </div>
                    </div>
                    <div class="col-6 col-md-3">
                        <div class="d-flex gap-2">
                            <button class="btn btn-success btn-salvar flex-fill" data-id="${despesa.id}">
                                <i class="bi bi-check-lg"></i> Salvar
                            </button>
                            ${usuarioAtual ? `
                            <button class="btn btn-danger btn-excluir" data-id="${despesa.id}">
                                <i class="bi bi-trash"></i>
                            </button>
                            ` : ''}
                        </div>
                    </div>
                    ${camposPesos}
                </div>
            </div>
        </div>
    `;
    
    // Adicionar event listeners
    const inputValor = col.querySelector('.input-valor');
    const btnSalvar = col.querySelector('.btn-salvar');
    const btnExcluir = col.querySelector('.btn-excluir');
    
    // Salvar ao pressionar Enter
    inputValor.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            salvarDespesaCompleta(despesa.id);
        }
    });
    
    // Salvar ao clicar no botão
    btnSalvar.addEventListener('click', () => {
        salvarDespesaCompleta(despesa.id);
    });
    
    // Excluir despesa (apenas se o botão existir)
    if (btnExcluir) {
        btnExcluir.addEventListener('click', () => {
            excluirDespesa(despesa.id);
        });
    }
    
    return col;
}

// Salvar despesa completa (valor + pesos)
async function salvarDespesaCompleta(id) {
    const errorMessage = document.getElementById('errorMessage');
    
    try {
        // Se NÃO estiver logado, salvar APENAS os pesos
        if (!usuarioAtual) {
            await salvarPesos(id);
            
            // Feedback visual
            const btnSalvar = document.querySelector(`.btn-salvar[data-id="${id}"]`);
            if (btnSalvar) {
                const textoOriginal = btnSalvar.innerHTML;
                btnSalvar.innerHTML = '<i class="bi bi-check-circle-fill"></i> Pesos salvos!';
                btnSalvar.classList.add('border-success');
                
                setTimeout(() => {
                    btnSalvar.innerHTML = textoOriginal;
                    btnSalvar.classList.remove('border-success');
                }, 1500);
            }
            
            errorMessage.classList.add('d-none');
            return;
        }
        
        // Se estiver logado (admin), salvar valor + pesos
        // Pegar o valor
        const inputValor = document.querySelector(`input.input-valor[data-id="${id}"]`);
        let valor = parseFloat(inputValor.value);
        
        if (isNaN(valor) || valor < 0) {
            throw new Error('Valor inválido');
        }
        
        // Arredondar para 2 casas decimais
        valor = Math.round(valor * 100) / 100;
        
        // Atualizar valor da despesa
        const { error: valorError } = await supabaseClient
            .from('despesas')
            .update({ valor: valor })
            .eq('id', id);
        
        if (valorError) throw valorError;
        
        // Salvar pesos
        await salvarPesos(id);
        
        // Feedback visual
        const btnSalvar = document.querySelector(`.btn-salvar[data-id="${id}"]`);
        if (btnSalvar) {
            const textoOriginal = btnSalvar.innerHTML;
            btnSalvar.innerHTML = '<i class="bi bi-check-circle-fill"></i> Salvo!';
            btnSalvar.classList.add('border-success');
            
            setTimeout(() => {
                btnSalvar.innerHTML = textoOriginal;
                btnSalvar.classList.remove('border-success');
            }, 1500);
        }
        
        errorMessage.classList.add('d-none');
        
    } catch (error) {
        console.error('Erro ao atualizar despesa:', error);
        errorMessage.textContent = `Erro ao salvar: ${error.message}`;
        errorMessage.classList.remove('d-none');
    }
}

// Excluir despesa
async function excluirDespesa(id) {
    if (!confirm('Tem certeza que deseja excluir esta despesa?')) {
        return;
    }
    
    const errorMessage = document.getElementById('errorMessage');
    
    try {
        const { error } = await supabaseClient
            .from('despesas')
            .delete()
            .eq('id', id);
        
        if (error) throw error;
        
        // Remover item da interface
        const item = document.querySelector(`[data-id="${id}"]`);
        if (item) {
            item.remove();
        }
        
        errorMessage.classList.add('d-none');
        
    } catch (error) {
        console.error('Erro ao excluir despesa:', error);
        errorMessage.textContent = `Erro ao excluir: ${error.message}`;
        errorMessage.classList.remove('d-none');
    }
}

// Configurar modal de nova despesa
function configurarModal() {
    const modalElement = document.getElementById('modalNovaDespesa');
    const modal = new bootstrap.Modal(modalElement);
    const btnNova = document.getElementById('btnNovaDespesa');
    
    btnNova.addEventListener('click', () => {
        modal.show();
    });
}

// Salvar pesos de uma despesa
async function salvarPesos(despesaId) {
    const errorMessage = document.getElementById('errorMessage');
    
    try {
        // Recarregar lista de pessoas para garantir que está atualizada
        await carregarPessoas();
        
        // Coletar todos os inputs de peso desta despesa
        const inputsPeso = document.querySelectorAll(`input.input-peso[data-despesa-id="${despesaId}"]`);
        
        // Preparar dados para salvar - apenas para pessoas que ainda existem
        const pesosParaSalvar = [];
        inputsPeso.forEach(input => {
            const pessoaId = input.dataset.pessoaId;
            const pesoValue = input.value.trim();
            
            // Permitir valor vazio ou números >= 0 (incluindo 0)
            const peso = pesoValue === '' ? 0 : parseFloat(pesoValue);
            
            // Verificar se a pessoa ainda existe na lista
            const pessoaExiste = pessoas.some(p => p.id === pessoaId);
            
            // Aceitar qualquer peso >= 0, incluindo 0
            if (pessoaExiste && !isNaN(peso) && peso >= 0) {
                pesosParaSalvar.push({
                    despesa_id: despesaId,
                    pessoa_id: pessoaId,
                    peso: peso
                });
            }
        });
        
        if (pesosParaSalvar.length === 0) {
            throw new Error('Nenhuma pessoa válida para salvar');
        }
        
        // Validar que pelo menos uma pessoa tem peso > 0
        const somaPesos = pesosParaSalvar.reduce((sum, p) => sum + p.peso, 0);
        if (somaPesos <= 0) {
            throw new Error('Pelo menos uma pessoa deve ter peso maior que 0');
        }
        
        // Primeiro, deletar pesos existentes desta despesa
        const { error: deleteError } = await supabaseClient
            .from('despesas_pesos')
            .delete()
            .eq('despesa_id', despesaId);
        
        if (deleteError) throw deleteError;
        
        // Inserir novos pesos
        const { error: insertError } = await supabaseClient
            .from('despesas_pesos')
            .insert(pesosParaSalvar);
        
        if (insertError) throw insertError;
        
        // Atualizar cache local
        if (!pesos[despesaId]) {
            pesos[despesaId] = {};
        }
        pesosParaSalvar.forEach(item => {
            pesos[despesaId][item.pessoa_id] = item.peso;
        });
        
    } catch (error) {
        console.error('Erro ao salvar pesos:', error);
        errorMessage.textContent = `Erro ao salvar pesos: ${error.message}`;
        errorMessage.classList.remove('d-none');
    }
}

// Configurar formulário de nova despesa
function configurarFormulario() {
    const form = document.getElementById('formNovaDespesa');
    const errorMessage = document.getElementById('errorMessage');
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const descricao = document.getElementById('descricaoNova').value;
        let valor = parseFloat(document.getElementById('valorNova').value);
        
        // Arredondar para 2 casas decimais
        valor = Math.round(valor * 100) / 100;
        
        try {
            // Criar a despesa
            const { data, error } = await supabaseClient
                .from('despesas')
                .insert([
                    { descricao: descricao, valor: valor }
                ])
                .select();
            
            if (error) throw error;
            
            const despesaId = data[0].id;
            
            // Criar pesos com valor 1.0 para todas as pessoas automaticamente
            if (pessoas.length > 0) {
                const pesosIniciais = pessoas.map(pessoa => ({
                    despesa_id: despesaId,
                    pessoa_id: pessoa.id,
                    peso: 1.0
                }));
                
                const { error: pesosError } = await supabaseClient
                    .from('despesas_pesos')
                    .insert(pesosIniciais);
                
                if (pesosError) {
                    console.error('Erro ao criar pesos iniciais:', pesosError);
                }
            }
            
            // Fechar modal
            const modalElement = document.getElementById('modalNovaDespesa');
            const modal = bootstrap.Modal.getInstance(modalElement);
            modal.hide();
            
            // Limpar formulário
            form.reset();
            
            // Recarregar lista
            await carregarDespesas();
            
            errorMessage.classList.add('d-none');
            
        } catch (error) {
            console.error('Erro ao adicionar despesa:', error);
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
