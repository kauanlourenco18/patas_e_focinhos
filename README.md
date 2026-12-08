# 🐾 Patas e Focinhos — SaaS para clínica veterinária (v0.1)

Sistema da clínica **Patas e Focinhos** com duas frentes que trabalham juntas:

- **Chatbot no WhatsApp (API oficial da Meta):** o tutor agenda, remarca e cancela consultas só tocando em botões. O botão **“Falar com atendente”** aparece em todas as etapas, e **“Emergência”** chama a equipe na hora.
- **Painel web (doutora e secretária):** agenda semanal, kanban da semana, bloqueios de agenda, cadastro de tutores e pets, prontuário, documentos para imprimir e a fila de atendimento humano.

Depois do atendimento, a doutora escreve um resumo no painel e o tutor recebe pelo WhatsApp um link para uma **página com o resumo e as orientações**.

## Arquitetura

```
Tutor (WhatsApp)
     │
     ▼
Meta Cloud API ──webhook──► n8n ──HTTP──► api (Node) ──► Firestore ◄── Painel web (React)
     ▲                       │                                         (doutora/secretária)
     └──── mensagens ◄───────┘
```

| Pasta | O que é |
| --- | --- |
| `web/` | Painel em React + Vite (glassmorphism branco fosco). Também tem a página pública do tutor (`/a/:token`). |
| `api/` | Serviço Node pequeno que **substitui o Cloud Functions**. Guarda a lógica do chatbot, grava no Firestore com transação e monta lembretes e resumos. Roda no mesmo Docker do n8n. |
| `shared/` | Regras de horários livres, usadas pela api e pelo painel. |
| `n8n/workflows/` | Workflows para importar no n8n: entrada do WhatsApp e envios automáticos. |
| `firebase/` | Regras de segurança e índices do Firestore. |
| `infra/` | Caddyfile (HTTPS) do servidor. |
| `docs/` | Implantação passo a passo, modelo de dados e fluxo do chatbot. |

**Por que uma api em vez de Cloud Functions?** Cloud Functions exige o plano pago (Blaze). A api roda de graça no mesmo servidor do n8n, tem testes automáticos e faz as reservas com transação: cada horário vira um documento em `slots/`, então dois tutores nunca ficam com o mesmo horário.

## Rodar no seu computador (modo demo, sem Firebase)

Precisa do Node 20 ou mais novo.

```bash
cd web
npm install
npm run dev
```

Abra http://localhost:5173 e entre com:

- Doutora: `doutora@demo.com` / `123456`
- Secretária: `secretaria@demo.com` / `123456`

No modo demo os dados ficam salvos só no navegador. O link “Restaurar exemplo” no menu volta aos dados iniciais.

## Testar o chatbot no terminal

```bash
cd api
npm install
npm test        # 21 testes: horários, fluxo do bot, lembretes, resumo
npm run simular # converse com o bot digitando o número das opções
```

## Colocar no ar

Siga o passo a passo em [`docs/IMPLANTACAO.md`](docs/IMPLANTACAO.md): Firebase → VPS com Docker → n8n → Meta (WhatsApp) → templates.

## O que está na v0.1

- [x] Chatbot de agendamento só com botões e listas (cadastro do tutor e do pet, serviço, dia, horário, confirmação)
- [x] Meus agendamentos: remarcar e cancelar pelo WhatsApp
- [x] Falar com atendente e Emergência em todas as etapas; o bot fica em silêncio durante o atendimento humano
- [x] Lembretes automáticos (dias e horário configuráveis) com botões “Confirmar presença” e “Remarcar/cancelar”
- [x] Resumo pós-atendimento por WhatsApp + página do tutor
- [x] Painel: login da doutora e da secretária, agenda semanal, kanban com arrastar e soltar, encaixe de emergência
- [x] Bloqueio de dias, turnos ou intervalos (só a doutora)
- [x] Cadastro completo de tutores e pets, prontuário (RF21) e documentos para imprimir (RF22)
- [x] Configurações: horários de funcionamento, serviços, lembretes e equipe

**Fora desta versão:** controle de estoque, vacinas como módulo, caixa de entrada de conversas dentro do painel e anexos (exames em PDF/imagem) no prontuário.
