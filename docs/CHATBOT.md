# Fluxo do chatbot

O tutor só toca em botões e listas. Os únicos textos digitados são **o nome do tutor** (se ele não aceitar o nome do perfil do WhatsApp) e **o nome do pet** no primeiro cadastro. Qualquer outra coisa digitada reapresenta as opções da etapa atual.

```mermaid
flowchart TD
    A[Mensagem do tutor] --> M{Menu}
    M -->|Agendar consulta| N{Tutor cadastrado?}
    N -->|Não| N1[Confirmar nome do perfil<br/>ou digitar nome] --> P
    N -->|Sim| P{Tem pets?}
    P -->|Não| P1[Digitar nome do pet] --> P2[Lista: Cão / Gato / Outro] --> S
    P -->|Sim| P3[Lista de pets + Cadastrar outro] --> S
    S[Lista de serviços + Emergência] --> D[Lista de dias com horário livre]
    D --> H[Lista de horários<br/>7 por página + Mais horários + Outro dia]
    H --> C[Resumo + Confirmar / Trocar horário]
    C -->|Confirmar| R[(Reserva com transação)]
    R -->|Ok| OK[✅ Confirmado]
    R -->|Ocupado| H
    M -->|Meus agendamentos| L[Lista dos próximos] --> G[Remarcar / Cancelar]
    G -->|Remarcar| D
    G -->|Cancelar| X[Confirmar cancelamento]
    S -->|Emergência| AT
    M -->|Falar c/ atendente| AT[Solicitação no painel<br/>bot fica em silêncio]
```

## Regras

| Situação | Comportamento |
| --- | --- |
| Botão “Falar com atendente” | Presente em todas as etapas. Cria uma solicitação na tela **Atendimento** do painel e o bot para de responder esse número. |
| Emergência | Igual ao atendente, com prioridade na fila e orientação para ir direto à clínica em caso grave. |
| Atendimento humano terminado | A equipe clica em **Concluir e devolver ao bot**. Se ninguém concluir, o bot volta sozinho depois de 12 h. |
| Conversa parada no meio | Depois de 2 h, a próxima mensagem volta ao menu. |
| Dois tutores no mesmo horário | O primeiro a confirmar fica com ele; o segundo recebe a lista atualizada. |
| Áudio, foto ou figurinha | Aviso de que o bot não entende e reapresenta as opções. |
| Botões dos lembretes | “Confirmar presença” muda o status para **Confirmado** no painel. “Remarcar ou cancelar” abre as opções do agendamento. |

## Lembretes

O workflow do n8n consulta a api a cada 5 minutos. A partir do horário configurado (padrão 09:00), saem os lembretes das consultas daqui a X dias (padrão 7 e 1). Agendamentos feitos em cima da hora pulam os lembretes que já não fazem sentido (quem marcou para amanhã não recebe o de 1 dia, porque acabou de receber a confirmação).

## Limites do WhatsApp respeitados
- Até 3 botões por mensagem, com até 20 caracteres.
- Listas com até 10 opções e títulos de até 24 caracteres (por isso no máximo 8 serviços e 8 pets na lista).
