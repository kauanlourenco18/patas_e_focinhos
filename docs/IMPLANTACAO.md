# Implantação passo a passo

Ordem: **Firebase → servidor (VPS) → n8n → Meta/WhatsApp → templates → teste**.
Tudo cabe no plano gratuito do Firebase (Spark). O custo fixo é só a VPS; as mensagens de template da Meta são cobradas por envio.

---

## 1. Firebase

### 1.1 Criar o projeto
1. Acesse https://console.firebase.google.com e clique em **Criar projeto** (pode desativar o Google Analytics).
2. Menu **Firestore Database → Criar banco de dados** → local `southamerica-east1 (São Paulo)` → **modo de produção**.
3. Menu **Authentication → Começar → E-mail/senha → Ativar**.

### 1.2 Ligar o painel ao Firebase
1. **Configurações do projeto (engrenagem) → Seus apps → ícone `</>`** e registre um app da Web (sem Hosting por enquanto).
2. Copie os valores do `firebaseConfig` e crie o arquivo de ambiente do painel:

```bash
cd web
cp .env.example .env
nano .env
```

Preencha as linhas `VITE_FIREBASE_...` e `VITE_API_URL=https://api.seudominio.com.br`. Com isso preenchido, o painel sai do modo demo.

### 1.3 Criar o acesso da doutora (só a primeira vez)
1. **Authentication → Usuários → Adicionar usuário** com o e-mail e uma senha da doutora. Copie o **UID** que aparece na lista.
2. **Firestore → Iniciar coleção** `usuarios` → ID do documento = o UID copiado → campos (todos do tipo string):
   - `nome`: Dra. Fulana
   - `email`: o mesmo e-mail
   - `papel`: `doutora`
   - `crmv`: CRMV-SP 00000
3. A partir daí, a doutora cria o acesso da secretária pelo próprio painel em **Configurações → Equipe**.

### 1.4 Chave da api (conta de serviço)
**Configurações do projeto → Contas de serviço → Gerar nova chave privada.** Guarde o arquivo `.json` (ele vai para o servidor no passo 2). **Nunca suba esse arquivo para o GitHub** (o `.gitignore` já bloqueia).

### 1.5 Publicar regras, índices e o painel
```bash
npm install -g firebase-tools
firebase login
cp .firebaserc.example .firebaserc
nano .firebaserc          # troque pelo ID do projeto
cd web && npm install && npm run build && cd ..
firebase deploy
```
O painel fica em `https://ID-DO-PROJETO.web.app`.

---

## 2. Servidor (VPS) com n8n + api

Qualquer VPS Linux com 1 GB de RAM serve (Hostinger, Contabo, DigitalOcean, Oracle Free Tier…).

1. Crie dois registros DNS **tipo A** apontando para o IP da VPS: `n8n.seudominio.com.br` e `api.seudominio.com.br`.
2. Instale o Docker: https://docs.docker.com/engine/install/ubuntu/
3. No servidor:

```bash
git clone https://github.com/SEU-USUARIO/patas-e-focinhos.git
cd patas-e-focinhos
cp .env.example .env
nano .env
```

Preencha os domínios e gere as chaves com `openssl rand -hex 32` (uma para `N8N_ENCRYPTION_KEY`, outra para `API_KEY`). Os campos do WhatsApp você preenche no passo 4.

4. Envie a chave do Firebase (passo 1.4) do seu computador para o servidor:

```bash
scp caminho/da/chave.json usuario@IP-DA-VPS:~/patas-e-focinhos/infra/firebase-service-account.json
```

5. Suba tudo:

```bash
docker compose up -d --build
docker compose logs -f api     # deve aparecer "API Patas e Focinhos ouvindo na porta 3000"
```

Teste: `https://api.seudominio.com.br/saude` deve responder `{"ok":true}`.

---

## 3. n8n

1. Abra `https://n8n.seudominio.com.br` e crie a conta de dono.
2. **Workflows → Import from File** e importe os dois arquivos de `n8n/workflows/`.
3. Abra cada workflow e clique em **Active** (canto superior direito).

As chaves e o endereço da api chegam aos workflows por variáveis de ambiente (`$env`), definidas no `docker-compose.yml`. Não precisa criar credenciais no n8n.

O endereço do webhook para a Meta é: `https://n8n.seudominio.com.br/webhook/whatsapp`

---

## 4. Meta (WhatsApp Cloud API)

1. Em https://business.facebook.com crie (ou use) o portfólio empresarial da clínica.
2. Em https://developers.facebook.com → **Meus apps → Criar app** → caso de uso **WhatsApp** (conectar-se com clientes) → vincule ao portfólio.
3. **WhatsApp → Configuração da API**: adicione o número da clínica e copie o **Phone number ID** para `WHATSAPP_PHONE_NUMBER_ID` no `.env`.
4. Token permanente: em **business.facebook.com → Configurações → Usuários do sistema**, crie um usuário do sistema (admin), atribua o app e gere um token com as permissões `whatsapp_business_messaging` e `whatsapp_business_management`. Coloque em `WHATSAPP_TOKEN`.
5. **WhatsApp → Configuração → Webhook**:
   - URL de callback: `https://n8n.seudominio.com.br/webhook/whatsapp`
   - Token de verificação: o mesmo valor de `WHATSAPP_VERIFY_TOKEN`
   - Clique em **Verificar e salvar** e depois **assine o campo `messages`**.
6. Recarregue as variáveis: `docker compose up -d`.

> Enquanto o app estiver em modo de desenvolvimento, o bot só responde aos números cadastrados como destinatários de teste.

---

## 5. Templates (WhatsApp Manager → Modelos de mensagem)

Lembretes e resumos saem fora da janela de 24 h, então precisam de template aprovado. Crie os dois com **categoria Utilidade** e **idioma Português (BR)**. Os nomes precisam ser exatamente estes (ou mude `TEMPLATE_LEMBRETE` e `TEMPLATE_RESUMO` no `.env`).

### `lembrete_consulta`
**Corpo:**
```
Olá, {{1}}! 🐾 Passando para lembrar: {{2}} tem {{3}} marcado(a) para {{4}} às {{5}} na {{6}}. Você confirma a presença?
```
Exemplos para a Meta: `Maria`, `Rex`, `consulta`, `qui 10/12`, `09:00`, `Clínica Patas e Focinhos`.

**Botões (Resposta rápida), nesta ordem:**
1. `Confirmar presença`
2. `Remarcar ou cancelar`

### `resumo_atendimento`
**Corpo:**
```
Olá, {{1}}! O atendimento de {{2}} na {{3}} foi concluído. Toque no botão abaixo para ver o resumo e as orientações da doutora.
```
Exemplos: `Maria`, `Rex`, `Clínica Patas e Focinhos`.

**Botão (Visitar site, URL dinâmica):** texto `Ver resumo`, URL `https://ID-DO-PROJETO.web.app/a/{{1}}` (exemplo do sufixo: `3f2a9c0d1e4b5a6978c0d1e2f3a4b5c6`).

---

## 6. Teste final

1. Mande “oi” para o número da clínica: o menu com **Agendar consulta / Meus agendamentos / Falar c/ atendente** deve aparecer.
2. Faça um agendamento e confira se ele aparece na agenda do painel.
3. No painel, inicie e conclua o atendimento com um resumo. Em até 5 minutos o tutor recebe o template com o link.

## Pendências para produção
- **Validar a assinatura do webhook** (`X-Hub-Signature-256`) para garantir que só a Meta chama o webhook do n8n.
- Backups automáticos do Firestore (exportação agendada exige o plano Blaze).
- Política de privacidade e termos (LGPD) publicados, exigidos pela Meta para o app sair do modo de desenvolvimento.
