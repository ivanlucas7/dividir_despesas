// Script de autenticação compartilhado entre todas as páginas

// Estado do usuário autenticado
let usuarioAtual = null;
let modalLogin = null;

// Inicializar autenticação ao carregar a página
document.addEventListener('DOMContentLoaded', async () => {
    // Inicializar modal
    const modalElement = document.getElementById('modalLogin');
    if (modalElement) {
        modalLogin = new bootstrap.Modal(modalElement);
    }
    
    // Verificar sessão de login
    await verificarSessaoAuth();
    
    // Configurar botão de login na navbar
    configurarBotaoNavLogin();
    
    // Configurar formulário de login
    configurarFormularioLogin();
});

// Verificar se há usuário logado
async function verificarSessaoAuth() {
    try {
        const { data: { session } } = await supabaseClient.auth.getSession();
        
        if (session) {
            usuarioAtual = session.user;
            atualizarNavbarLogin(true);
        } else {
            usuarioAtual = null;
            atualizarNavbarLogin(false);
        }
    } catch (error) {
        console.error('Erro ao verificar sessão:', error);
    }
}

// Atualizar navbar com estado de login
function atualizarNavbarLogin(logado) {
    const btnNavLogin = document.getElementById('btnNavLogin');
    const navLoginText = document.getElementById('navLoginText');
    const navPessoasItem = document.getElementById('navPessoasItem');
    
    if (!btnNavLogin || !navLoginText) return;
    
    // Mostrar/ocultar link "Pessoas" baseado no login
    if (navPessoasItem) {
        if (logado) {
            navPessoasItem.classList.remove('d-none');
        } else {
            navPessoasItem.classList.add('d-none');
        }
    }
    
    if (logado && usuarioAtual) {
        navLoginText.textContent = usuarioAtual.email.split('@')[0];
        btnNavLogin.innerHTML = `
            <i class="bi bi-person-check-fill"></i> 
            <span id="navLoginText">${escaparHtml(usuarioAtual.email.split('@')[0])}</span>
        `;
        
        // Adicionar dropdown
        const navItem = document.getElementById('navLoginItem');
        navItem.className = 'nav-item dropdown';
        btnNavLogin.className = 'nav-link dropdown-toggle';
        btnNavLogin.setAttribute('data-bs-toggle', 'dropdown');
        btnNavLogin.removeAttribute('href');
        
        // Criar menu dropdown se não existir
        let dropdown = navItem.querySelector('.dropdown-menu');
        if (!dropdown) {
            dropdown = document.createElement('ul');
            dropdown.className = 'dropdown-menu dropdown-menu-end';
            dropdown.innerHTML = `
                <li><span class="dropdown-item-text"><small>${escaparHtml(usuarioAtual.email)}</small></span></li>
                <li><hr class="dropdown-divider"></li>
                <li><a class="dropdown-item" href="#" id="btnLogoutNav"><i class="bi bi-box-arrow-right"></i> Sair</a></li>
            `;
            navItem.appendChild(dropdown);
            
            // Configurar logout
            document.getElementById('btnLogoutNav').addEventListener('click', (e) => {
                e.preventDefault();
                fazerLogoutAuth();
            });
        }
    } else {
        navLoginText.textContent = 'Entrar';
        btnNavLogin.innerHTML = `
            <i class="bi bi-person-circle"></i> 
            <span id="navLoginText">Entrar</span>
        `;
        
        // Remover dropdown
        const navItem = document.getElementById('navLoginItem');
        navItem.className = 'nav-item';
        btnNavLogin.className = 'nav-link';
        btnNavLogin.removeAttribute('data-bs-toggle');
        btnNavLogin.setAttribute('href', '#');
        
        // Remover menu dropdown
        const dropdown = navItem.querySelector('.dropdown-menu');
        if (dropdown) {
            dropdown.remove();
        }
    }
}

// Configurar botão de login na navbar
function configurarBotaoNavLogin() {
    const btnNavLogin = document.getElementById('btnNavLogin');
    
    if (btnNavLogin) {
        btnNavLogin.addEventListener('click', (e) => {
            if (!usuarioAtual) {
                e.preventDefault();
                if (modalLogin) {
                    modalLogin.show();
                }
            }
        });
    }
}

// Configurar formulário de login
function configurarFormularioLogin() {
    const loginForm = document.getElementById('loginForm');
    const loginError = document.getElementById('loginError');
    
    if (!loginForm) return;
    
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('emailInput').value;
        const password = document.getElementById('passwordInput').value;
        
        try {
            const { data, error } = await supabaseClient.auth.signInWithPassword({
                email: email,
                password: password
            });
            
            if (error) throw error;
            
            usuarioAtual = data.user;
            loginError.classList.add('d-none');
            
            // Fechar modal
            if (modalLogin) {
                modalLogin.hide();
            }
            
            // Atualizar navbar
            atualizarNavbarLogin(true);
            
            // Limpar formulário
            loginForm.reset();
            
        } catch (error) {
            loginError.textContent = `Erro ao fazer login: ${error.message}`;
            loginError.classList.remove('d-none');
        }
    });
}

// Fazer logout
async function fazerLogoutAuth() {
    try {
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;
        
        usuarioAtual = null;
        atualizarNavbarLogin(false);
        
    } catch (error) {
        console.error('Erro ao fazer logout:', error);
        alert('Erro ao fazer logout');
    }
}
