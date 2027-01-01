// Script da página de pagamentos (pagamentos.html)

// Variáveis globais
let pessoas = [];
let pagamentosCarregados = [];
const pessoasAbertas = new Set(); // Grupos abertos, para continuarem abertos na atualização automática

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
    configurarOrganizacao();
    await carregarPagamentos();
    configurarFormulario();
    
    // Monitorar mudanças de autenticação
    supabaseClient.auth.onAuthStateChange((event, session) => {
        // Recarregar pagamentos quando login/logout ocorrer
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
            carregarPagamentos();
        }
    });
});

// Carregar lista de pessoas
async function carregarPessoas() {
    try {
        const { data: pessoasDb, error } = await supabaseClient
            .from('pessoas')
            .select('*')
            .order('nome');
        
        if (error) throw error;
        
        pessoas = pessoasDb; // Armazenar pessoas na variável global
        
        const pagadorSelect = document.getElementById('pagadorSelect');
        const recebedorSelect = document.getElementById('recebedorSelect');
        
        // Limpar e preencher selects
        pagadorSelect.innerHTML = '<option value="">Selecione...</option>';
        recebedorSelect.innerHTML = '<option value="">Selecione...</option>';
        
        pessoas.forEach(pessoa => {
            const option1 = document.createElement('option');
            option1.value = pessoa.id;
            option1.textContent = pessoa.nome;
            pagadorSelect.appendChild(option1);
            
            const option2 = document.createElement('option');
            option2.value = pessoa.id;
            option2.textContent = pessoa.nome;
            recebedorSelect.appendChild(option2);
        });
        
    } catch (error) {
        console.error('Erro ao carregar pessoas:', error);
    }
}

// Carregar lista de despesas
async function carregarDespesas() {
    try {
        const { data: despesas, error } = await supabaseClient
            .from('despesas')
            .select('*')
            .order('descricao');
        
        if (error) throw error;
        
        const despesaSelect = document.getElementById('despesaSelect');
        despesaSelect.innerHTML = '<option value="">Selecione...</option>';
        
        despesas.forEach(despesa => {
            const option = document.createElement('option');
            option.value = despesa.id;
            option.textContent = `${despesa.descricao} (R$ ${parseFloat(despesa.valor).toFixed(2)})`;
            despesaSelect.appendChild(option);
        });
        
    } catch (error) {
        console.error('Erro ao carregar despesas:', error);
    }
}

// Configurar formulário
function configurarFormulario() {
    const form = document.getElementById('formPagamento');
    const tipoPagamento = document.getElementById('tipoPagamento');
    const despesaGroup = document.getElementById('despesaGroup');
    const recebedorGroup = document.getElementById('recebedorGroup');
    
    // Mostrar/ocultar campos baseado no tipo
    tipoPagamento.addEventListener('change', (e) => {
        if (e.target.value === 'despesa') {
            despesaGroup.classList.remove('d-none');
            recebedorGroup.classList.add('d-none');
            document.getElementById('despesaSelect').required = true;
            document.getElementById('recebedorSelect').required = false;
        } else if (e.target.value === 'pessoa') {
            despesaGroup.classList.add('d-none');
            recebedorGroup.classList.remove('d-none');
            document.getElementById('despesaSelect').required = false;
            document.getElementById('recebedorSelect').required = true;
        } else {
            despesaGroup.classList.add('d-none');
            recebedorGroup.classList.add('d-none');
        }
    });
    
    // Submeter formulário
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await registrarPagamento();
    });
}

// Registrar novo pagamento
async function registrarPagamento() {
    const errorMessage = document.getElementById('errorMessage');
    const successMessage = document.getElementById('successMessage');
    
    try {
        const pagadorId = document.getElementById('pagadorSelect').value;
        let valor = parseFloat(document.getElementById('valorPagamento').value);
        const tipoPagamento = document.getElementById('tipoPagamento').value;
        const observacao = document.getElementById('observacao').value;
        const anexoInput = document.getElementById('anexoPagamento');
        
        // Arredondar para 2 casas decimais
        valor = Math.round(valor * 100) / 100;
        
        if (!pagadorId || !valor || valor <= 0) {
            throw new Error('Preencha todos os campos obrigatórios corretamente');
        }
        
        let recebedorId = null;
        let despesaId = null;
        
        if (tipoPagamento === 'despesa') {
            despesaId = document.getElementById('despesaSelect').value;
            if (!despesaId) {
                throw new Error('Selecione uma despesa');
            }
        } else if (tipoPagamento === 'pessoa') {
            recebedorId = document.getElementById('recebedorSelect').value;
            if (!recebedorId) {
                throw new Error('Selecione quem recebeu');
            }
            if (recebedorId === pagadorId) {
                throw new Error('Pagador e recebedor não podem ser a mesma pessoa');
            }
        }
        
        let anexoUrl = null;
        let anexoNome = null;
        
        // Upload do anexo se existir
        if (anexoInput.files && anexoInput.files[0]) {
            const arquivo = anexoInput.files[0];
            
            // Validar tamanho (5MB)
            if (arquivo.size > 5 * 1024 * 1024) {
                throw new Error('Arquivo muito grande. Máximo 5MB.');
            }
            
            try {
                // Gerar nome único
                const timestamp = Date.now();
                const extensao = arquivo.name.split('.').pop();
                const nomeArquivo = `${timestamp}.${extensao}`;
                
                // Upload para Supabase Storage
                const { data: uploadData, error: uploadError } = await supabaseClient.storage
                    .from('pagamentos-anexos')
                    .upload(nomeArquivo, arquivo, {
                        cacheControl: '3600',
                        upsert: false
                    });
                
                if (uploadError) {
                    console.error('Erro detalhado do upload:', uploadError);
                    throw uploadError;
                }
                
                // Obter URL pública
                const { data: urlData } = supabaseClient.storage
                    .from('pagamentos-anexos')
                    .getPublicUrl(nomeArquivo);
                
                anexoUrl = urlData.publicUrl;
                anexoNome = arquivo.name;
                
                console.log('Anexo enviado com sucesso:', anexoUrl);
            } catch (uploadError) {
                console.error('Erro ao fazer upload do anexo:', uploadError);
                // Mostrar erro específico
                const msgErro = uploadError.message || 'Erro desconhecido';
                if (msgErro.includes('not found') || msgErro.includes('Bucket')) {
                    alert('ERRO: O bucket de storage não está configurado. Execute o script update_anexos.sql no Supabase primeiro.');
                } else {
                    alert(`Erro ao fazer upload: ${msgErro}. O pagamento será registrado sem anexo.`);
                }
                // Não lançar erro, continuar sem anexo
            }
        }
        
        // Inserir pagamento
        const { error } = await supabaseClient
            .from('pagamentos')
            .insert([{
                pagador_id: pagadorId,
                recebedor_id: recebedorId,
                despesa_id: despesaId,
                valor: valor,
                observacao: observacao,
                anexo_url: anexoUrl,
                anexo_nome: anexoNome
            }]);
        
        if (error) throw error;
        
        // Limpar formulário
        document.getElementById('formPagamento').reset();
        despesaGroup.classList.add('d-none');
        recebedorGroup.classList.add('d-none');
        
        // Mostrar mensagem de sucesso
        successMessage.textContent = 'Pagamento registrado com sucesso!';
        successMessage.classList.remove('d-none');
        errorMessage.classList.add('d-none');
        
        setTimeout(() => {
            successMessage.classList.add('d-none');
        }, 3000);
        
        // Recarregar lista de pagamentos
        await carregarPagamentos();
        
    } catch (error) {
        console.error('Erro ao registrar pagamento:', error);
        errorMessage.textContent = `Erro: ${error.message}`;
        errorMessage.classList.remove('d-none');
        successMessage.classList.add('d-none');
    }
}

// Buscar todos os pagamentos, do mais recente ao mais antigo
// O Supabase devolve no máximo 1000 registros por consulta, então busca em blocos
async function buscarTodosPagamentos() {
    const TAMANHO_BLOCO = 1000;
    const todos = [];
    
    while (true) {
        const { data, error } = await supabaseClient
            .from('pagamentos')
            .select(`
                *,
                pagador:pessoas!pagador_id(nome),
                recebedor:pessoas!recebedor_id(nome),
                despesa:despesas(descricao)
            `)
            .order('data_pagamento', { ascending: false })
            .order('id')
            .range(todos.length, todos.length + TAMANHO_BLOCO - 1);
        
        if (error) throw error;
        
        todos.push(...data);
        
        if (data.length < TAMANHO_BLOCO) return todos;
    }
}

// Carregar lista de pagamentos
async function carregarPagamentos() {
    const container = document.getElementById('pagamentosContainer');
    const loadingMessage = document.getElementById('loadingMessage');
    
    try {
        // Buscar pagamentos com informações de pessoas e despesas
        const pagamentos = await buscarTodosPagamentos();
        pagamentosCarregados = pagamentos;
        document.getElementById('totalPagamentos').textContent = `(${pagamentos.length})`;
        
        loadingMessage.classList.add('d-none');
        
        if (!pagamentos || pagamentos.length === 0) {
            container.innerHTML = '<div class="alert alert-info">Nenhum pagamento registrado ainda.</div>';
            return;
        }
        
        mostrarPagamentos();
        
    } catch (error) {
        console.error('Erro ao carregar pagamentos:', error);
        loadingMessage.classList.add('d-none');
    }
}

// Configurar a escolha entre organizar por data ou por pessoa (lembrada no navegador)
function configurarOrganizacao() {
    const select = document.getElementById('organizarPagamentos');
    
    try {
        if (localStorage.getItem('organizarPagamentos') === 'pessoa') select.value = 'pessoa';
    } catch (error) {
        // Armazenamento indisponível: usa a opção padrão
    }
    
    select.addEventListener('change', () => {
        try {
            localStorage.setItem('organizarPagamentos', select.value);
        } catch (error) {
            // Armazenamento indisponível: a escolha vale só até sair da página
        }
        mostrarPagamentos();
    });
}

// Mostrar os pagamentos já carregados, na organização escolhida
function mostrarPagamentos() {
    if (pagamentosCarregados.length === 0) return;
    
    const container = document.getElementById('pagamentosContainer');
    container.innerHTML = '';
    
    if (document.getElementById('organizarPagamentos').value !== 'pessoa') {
        pagamentosCarregados.forEach(pagamento => container.appendChild(criarItemPagamento(pagamento)));
        return;
    }
    
    // Agrupar por quem pagou
    const grupos = new Map();
    pagamentosCarregados.forEach(pagamento => {
        const id = pagamento.pagador_id;
        if (!grupos.has(id)) {
            grupos.set(id, { id: id, nome: pagamento.pagador.nome, pagamentos: [] });
        }
        grupos.get(id).pagamentos.push(pagamento);
    });
    
    [...grupos.values()]
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .forEach(grupo => container.appendChild(criarGrupoPessoa(grupo)));
}

// Criar grupo com os pagamentos de uma pessoa (clicar no nome abre e fecha)
function criarGrupoPessoa(grupo) {
    const centavos = grupo.pagamentos.reduce((soma, p) => soma + Math.round(parseFloat(p.valor) * 100), 0);
    const quantidade = grupo.pagamentos.length;
    
    const detalhes = document.createElement('details');
    detalhes.className = 'card mb-3 shadow-sm';
    detalhes.open = pessoasAbertas.has(grupo.id);
    detalhes.innerHTML = `
        <summary class="card-header d-flex justify-content-between align-items-center gap-2" style="cursor: pointer">
            <span>
                <i class="bi bi-chevron-expand text-muted"></i>
                <strong class="nome-pessoa"></strong>
                <small class="text-muted">(${quantidade} ${quantidade === 1 ? 'pagamento' : 'pagamentos'})</small>
            </span>
            <span class="h5 text-success mb-0 text-nowrap">R$ ${(centavos / 100).toFixed(2)}</span>
        </summary>
        <div class="card-body pb-0"></div>
    `;
    detalhes.querySelector('.nome-pessoa').textContent = grupo.nome;
    
    const corpo = detalhes.querySelector('.card-body');
    grupo.pagamentos.forEach(pagamento => corpo.appendChild(criarItemPagamento(pagamento)));
    
    detalhes.addEventListener('toggle', () => {
        if (detalhes.open) {
            pessoasAbertas.add(grupo.id);
        } else {
            pessoasAbertas.delete(grupo.id);
        }
    });
    
    return detalhes;
}

// Criar item de pagamento
function criarItemPagamento(pagamento) {
    const item = document.createElement('div');
    item.className = 'card mb-3 shadow-sm';
    
    const valor = parseFloat(pagamento.valor).toFixed(2);
    const data = new Date(pagamento.data_pagamento).toLocaleDateString('pt-BR');
    
    let detalhes = '';
    let icone = 'bi-receipt';
    if (pagamento.despesa) {
        detalhes = `Despesa: ${pagamento.despesa.descricao}`;
        icone = 'bi-receipt-cutoff';
    } else if (pagamento.recebedor) {
        detalhes = `Pagamento direto para: ${pagamento.recebedor.nome}`;
        icone = 'bi-arrow-right-circle';
    }
    
    const observacao = pagamento.observacao ? `<div class="text-muted"><small><i class="bi bi-chat-left-text"></i> ${pagamento.observacao}</small></div>` : '';
    
    const anexo = pagamento.anexo_url ? `
        <div class="mt-2">
            <a href="${pagamento.anexo_url}" target="_blank" class="btn btn-sm btn-outline-primary" download="${pagamento.anexo_nome || 'anexo'}">
                <i class="bi bi-download"></i> Baixar Anexo
            </a>
        </div>
    ` : '';
    
    const btnExcluir = usuarioAtual ? `
        <button class="btn btn-sm btn-outline-danger btn-excluir-pagamento" data-id="${pagamento.id}">
            <i class="bi bi-trash"></i>
        </button>
    ` : '';
    
    item.innerHTML = `
        <div class="card-body">
            <div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
                <div class="flex-grow-1">
                    <h6 class="card-subtitle mb-1">
                        <i class="bi bi-person-fill text-primary"></i>
                        <strong>${pagamento.pagador.nome}</strong> pagou
                    </h6>
                    <div class="text-muted">
                        <i class="${icone}"></i> ${detalhes}
                    </div>
                    ${observacao}
                    ${anexo}
                </div>
                <div class="text-end">
                    <div class="d-flex align-items-center gap-2">
                        <div>
                            <div class="h5 text-success mb-0">R$ ${valor}</div>
                            <small class="text-muted">
                                <i class="bi bi-calendar3"></i> ${data}
                            </small>
                        </div>
                        ${btnExcluir}
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // Adicionar event listener para excluir
    if (usuarioAtual) {
        const btnExcluirEl = item.querySelector('.btn-excluir-pagamento');
        if (btnExcluirEl) {
            btnExcluirEl.addEventListener('click', () => {
                excluirPagamento(pagamento.id, pagamento.anexo_url);
            });
        }
    }
    
    return item;
}

// Excluir pagamento
async function excluirPagamento(id, anexoUrl) {
    if (!confirm('Tem certeza que deseja excluir este pagamento?')) {
        return;
    }
    
    const errorMessage = document.getElementById('errorMessage');
    
    try {
        // Se houver anexo, deletar do Storage
        if (anexoUrl) {
            try {
                // Extrair o caminho do arquivo da URL
                const urlParts = anexoUrl.split('/');
                const bucketIndex = urlParts.findIndex(part => part === 'pagamentos-anexos');
                if (bucketIndex !== -1) {
                    const filePath = urlParts.slice(bucketIndex + 1).join('/');
                    
                    // Deletar arquivo do Storage
                    const { error: storageError } = await supabaseClient.storage
                        .from('pagamentos-anexos')
                        .remove([filePath]);
                    
                    if (storageError) {
                        console.warn('Erro ao deletar anexo do Storage:', storageError);
                    }
                }
            } catch (storageErr) {
                console.warn('Erro ao processar exclusão do anexo:', storageErr);
            }
        }
        
        // Deletar o registro do banco de dados
        const { error } = await supabaseClient
            .from('pagamentos')
            .delete()
            .eq('id', id);
        
        if (error) throw error;
        
        // Recarregar lista de pagamentos
        await carregarPagamentos();
        
        errorMessage.classList.add('d-none');
        
    } catch (error) {
        console.error('Erro ao excluir pagamento:', error);
        errorMessage.textContent = `Erro ao excluir: ${error.message}`;
        errorMessage.classList.remove('d-none');
    }
}

// Atualização automática a cada 5 segundos
setInterval(() => {
    carregarPagamentos();
}, 5000);
