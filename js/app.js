// Script principal da página inicial (index.html)

// Inicialização
document.addEventListener('DOMContentLoaded', async () => {
    // Aguardar um pouco para garantir que auth.js inicializou
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Carregar totais e saldos
    carregarResumo();
    await carregarSaldos();
});

// Somar a coluna valor de uma consulta, em centavos para não acumular erro de arredondamento
// O Supabase devolve no máximo 1000 registros por consulta, então busca em blocos
async function somarValores(criarConsulta) {
    const TAMANHO_BLOCO = 1000;
    let centavos = 0;
    let inicio = 0;
    
    while (true) {
        const { data, error } = await criarConsulta()
            .order('id')
            .range(inicio, inicio + TAMANHO_BLOCO - 1);
        
        if (error) throw error;
        
        data.forEach(item => {
            centavos += Math.round(parseFloat(item.valor || 0) * 100);
        });
        
        if (data.length < TAMANHO_BLOCO) return centavos / 100;
        inicio += TAMANHO_BLOCO;
    }
}

// Carregar o total das despesas e o total já pago delas
async function carregarResumo() {
    try {
        const [totalDespesas, totalPago] = await Promise.all([
            somarValores(() => supabaseClient.from('despesas').select('valor')),
            // Só pagamentos de despesas: os diretos entre pessoas não têm despesa_id
            somarValores(() => supabaseClient.from('pagamentos').select('valor').not('despesa_id', 'is', null))
        ]);
        
        document.getElementById('totalDespesas').textContent = `R$ ${totalDespesas.toFixed(2)}`;
        document.getElementById('totalPagoDespesas').textContent = `R$ ${totalPago.toFixed(2)}`;
    } catch (error) {
        console.error('Erro ao carregar totais:', error);
        const errorMessage = document.getElementById('errorMessage');
        errorMessage.textContent = `Erro ao carregar totais: ${error.message}`;
        errorMessage.classList.remove('d-none');
    }
}

// Carregar saldos de todas as pessoas
async function carregarSaldos() {
    const container = document.getElementById('saldosContainer');
    const loadingMessage = document.getElementById('loadingMessage');
    const errorMessage = document.getElementById('errorMessage');
    
    try {
        // Buscar dados da view de saldos
        const { data: saldos, error } = await supabaseClient
            .from('view_saldos')
            .select('*')
            .order('nome');
        
        if (error) throw error;
        
        loadingMessage.classList.add('d-none');
        
        if (!saldos || saldos.length === 0) {
            container.innerHTML = '<div class="col-12"><div class="alert alert-info">Nenhuma pessoa cadastrada ainda.</div></div>';
            return;
        }
        
        // Limpar container
        container.innerHTML = '';
        
        // Criar cards de saldos
        saldos.forEach(pessoa => {
            const card = criarCardSaldo(pessoa);
            container.appendChild(card);
        });
        
        mostrarSomaSaldos(saldos);
        
    } catch (error) {
        console.error('Erro ao carregar saldos:', error);
        loadingMessage.classList.add('d-none');
        errorMessage.textContent = `Erro ao carregar dados: ${error.message}`;
        errorMessage.classList.remove('d-none');
    }
}

// Mostrar a soma dos valores a pagar e a receber de todas as pessoas
// Soma os saldos exatos e arredonda só o resultado, para não acumular diferença de centavos
function mostrarSomaSaldos(saldos) {
    let pagar = 0;
    let receber = 0;
    
    saldos.forEach(pessoa => {
        const saldo = parseFloat(pessoa.saldo_final || 0);
        if (saldo < 0) {
            pagar -= saldo;
        } else {
            receber += saldo;
        }
    });
    
    document.getElementById('somaPagar').textContent = `R$ ${pagar.toFixed(2)}`;
    document.getElementById('somaReceber').textContent = `R$ ${receber.toFixed(2)}`;
    
    const diferenca = Math.abs(pagar - receber);
    const iguais = diferenca < 0.005;
    const conferencia = document.getElementById('conferenciaSaldos');
    conferencia.textContent = iguais ? 'Os valores estão iguais' : `Diferença de R$ ${diferenca.toFixed(2)}`;
    conferencia.classList.toggle('text-success', iguais);
    conferencia.classList.toggle('text-danger', !iguais);
    
    document.getElementById('somaSaldos').classList.remove('d-none');
}

// Criar card de saldo para uma pessoa
function criarCardSaldo(pessoa) {
    const col = document.createElement('div');
    col.className = 'col-12 col-sm-6 col-lg-4';
    
    // Determinar classe baseada no saldo
    const saldoFinal = parseFloat(pessoa.saldo_final || 0);
    let classeStatus = 'primary';
    let icone = 'bi-dash-circle';
    if (saldoFinal > 0) {
        classeStatus = 'success';
        icone = 'bi-arrow-up-circle-fill';
    } else if (saldoFinal < 0) {
        classeStatus = 'danger';
        icone = 'bi-arrow-down-circle-fill';
    }
    
    // Formatar valores
    const totalPago = parseFloat(pessoa.total_pago || 0).toFixed(2);
    const totalRecebido = parseFloat(pessoa.total_recebido || 0).toFixed(2);
    const totalDeve = parseFloat(pessoa.total_deve || 0).toFixed(2);
    const saldo = Math.abs(saldoFinal).toFixed(2);
    
    // Status textual
    let statusTexto = '';
    if (saldoFinal > 0) {
        statusTexto = 'A RECEBER';
    } else if (saldoFinal < 0) {
        statusTexto = 'A PAGAR';
    } else {
        statusTexto = 'QUITADO';
    }
    
    col.innerHTML = `
        <div class="card h-100 border-${classeStatus} shadow-sm">
            <div class="card-body">
                <h5 class="card-title d-flex align-items-center gap-2">
                    <i class="bi ${icone} text-${classeStatus}"></i>
                    ${escaparHtml(pessoa.nome)}
                </h5>
                <hr>
                <div class="mb-2">
                    <small class="text-muted"><i class="bi bi-arrow-up"></i> Pagou:</small>
                    <div class="fw-bold">R$ ${totalPago}</div>
                </div>
                <div class="mb-2">
                    <small class="text-muted"><i class="bi bi-arrow-down"></i> Recebeu:</small>
                    <div class="fw-bold">R$ ${totalRecebido}</div>
                </div>
                <div class="mb-2">
                    <small class="text-muted"><i class="bi bi-receipt"></i> Deve (despesas):</small>
                    <div class="fw-bold text-warning">R$ ${totalDeve}</div>
                </div>
                <hr>
                <div class="text-center">
                    <div class="badge bg-${classeStatus} mb-2">${statusTexto}</div>
                    <div class="display-6 text-${classeStatus}">R$ ${saldo}</div>
                </div>
            </div>
        </div>
    `;
    
    return col;
}

// Configurar atualização automática (polling a cada 5 segundos)
setInterval(() => {
    carregarResumo();
    carregarSaldos();
}, 5000);
