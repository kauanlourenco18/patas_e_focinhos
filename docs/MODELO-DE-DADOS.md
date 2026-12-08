# Modelo de dados (Firestore)

Datas são strings `AAAA-MM-DD` e horas `HH:MM`, sempre no horário de Brasília. Assim não há confusão de fuso entre servidor, navegador e WhatsApp.

| Coleção | ID | Campos principais | Quem escreve |
| --- | --- | --- | --- |
| `usuarios` | UID do Auth | `nome`, `email`, `papel` (`doutora`/`secretaria`), `crmv` | doutora |
| `config` | `clinica` | `nome`, `endereco`, `telefone`, `intervaloMin`, `diasAgendaveis`, `antecedenciaMinHoras`, `funcionamento` (0=dom…6=sáb → faixas), `servicos[]`, `lembretes { ativo, diasAntes[], hora }` | doutora |
| `tutores` | auto | `nome`, `telefone` (55+DDD+número), `email`, `cpf`, `endereco`, `observacoes`, `origem` | equipe, api |
| `pets` | auto | `tutorId`, `nome`, `especie`, `raca`, `sexo`, `nascimento`, `peso`, `castrado`, `pelagem`, `microchip`, `alergias`, `observacoes`, `ativo` | equipe, api |
| `agendamentos` | auto | `tutorId`, `tutorNome`, `tutorTelefone`, `petId`, `petNome`, `petEspecie`, `servicoId`, `servicoNome`, `duracaoMin`, `data`, `hora`, `status`, `origem`, `encaixe`, `observacoes`, `slots[]`, `lembretesEnviados {7: true}`, `resumo`, `orientacoes`, `retornoSugerido`, `resumoEnviado`, `tokenPublico` | equipe, api |
| `slots` | `AAAA-MM-DD_HH:MM` | `agendamentoId` | equipe, api (em transação) |
| `bloqueios` | auto | `dataInicio`, `dataFim`, `periodo` (`dia`/`manha`/`tarde`/`horario`), `horaInicio`, `horaFim`, `motivo` | doutora |
| `prontuarios` | auto | `petId`, `tutorId`, `agendamentoId`, `data`, `peso`, `temperatura`, `anamnese`, `exameFisico`, `diagnostico`, `tratamento`, `observacoes`, `autorNome` | doutora |
| `documentos` | auto | `petId`, `tutorId`, `tipo` (receita, atestado, vacinação, termo, outro), `conteudo`, `data`, `autorNome`, `autorCrmv` | doutora |
| `solicitacoes` | auto | `telefone`, `tutorNome`, `motivo`, `status` (`aberta`/`concluida`), `concluidoPor` | api, equipe |
| `conversas` | telefone | `etapa`, `dados`, `atualizadoEm` (estado do chatbot) | api, equipe |

## Status do agendamento

`agendado` → `confirmado` (tutor tocou no lembrete ou a equipe confirmou) → `em_atendimento` → `concluido`.
Fora do kanban: `cancelado` (libera o horário) e `faltou`.

## Por que existem os `slots`

Cada bloco de 30 min ocupado vira um documento `slots/2026-12-10_09:00`. A reserva é uma transação que só grava se nenhum desses documentos existir. Um serviço de 60 min ocupa dois slots. Cancelar ou remarcar apaga os slots antigos.
