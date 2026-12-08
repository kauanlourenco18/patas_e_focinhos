// Tradução entre o formato da WhatsApp Cloud API (Meta) e o formato neutro do bot.

const corta = (s, n) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : s);

// Webhook da Meta -> lista de entradas para o bot.
export function lerWebhook(corpo) {
  const entradas = [];
  for (const entry of corpo?.entry || []) {
    for (const change of entry.changes || []) {
      const v = change.value || {};
      const nomes = Object.fromEntries((v.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']));
      for (const m of v.messages || []) {
        const base = { telefone: m.from, nomePerfil: nomes[m.from] || '', mensagemId: m.id };
        if (m.type === 'text') entradas.push({ ...base, tipo: 'texto', texto: m.text?.body || '' });
        else if (m.type === 'interactive' && m.interactive?.type === 'button_reply')
          entradas.push({ ...base, tipo: 'botao', id: m.interactive.button_reply.id, texto: m.interactive.button_reply.title });
        else if (m.type === 'interactive' && m.interactive?.type === 'list_reply')
          entradas.push({ ...base, tipo: 'lista', id: m.interactive.list_reply.id, texto: m.interactive.list_reply.title });
        else if (m.type === 'button')
          // botão "quick reply" de template (lembretes)
          entradas.push({ ...base, tipo: 'botao', id: m.button?.payload, texto: m.button?.text });
        else entradas.push({ ...base, tipo: 'outro' });
      }
    }
  }
  return entradas;
}

// Mensagem neutra -> corpo do POST /{phone-number-id}/messages
export function paraMeta(to, msg) {
  const base = { messaging_product: 'whatsapp', recipient_type: 'individual', to };
  if (msg.tipo === 'texto') return { ...base, type: 'text', text: { body: msg.texto, preview_url: false } };
  if (msg.tipo === 'botoes') {
    return {
      ...base,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: corta(msg.texto, 1024) },
        action: { buttons: msg.botoes.slice(0, 3).map((b) => ({ type: 'reply', reply: { id: b.id, title: corta(b.titulo, 20) } })) },
      },
    };
  }
  if (msg.tipo === 'lista') {
    return {
      ...base,
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: corta(msg.texto, 4096) },
        action: {
          button: corta(msg.botao || 'Ver opções', 20),
          sections: [
            {
              title: 'Opções',
              rows: msg.linhas.slice(0, 10).map((l) => ({
                id: corta(l.id, 200),
                title: corta(l.titulo, 24),
                ...(l.descricao ? { description: corta(l.descricao, 72) } : {}),
              })),
            },
          ],
        },
      },
    };
  }
  if (msg.tipo === 'template') {
    const components = [];
    if (msg.parametros?.length) {
      components.push({ type: 'body', parameters: msg.parametros.map((t) => ({ type: 'text', text: String(t) })) });
    }
    (msg.botoes || []).forEach((b, i) => {
      if (b.tipo === 'quick_reply') {
        components.push({ type: 'button', sub_type: 'quick_reply', index: String(i), parameters: [{ type: 'payload', payload: b.payload }] });
      } else if (b.tipo === 'url') {
        components.push({ type: 'button', sub_type: 'url', index: String(i), parameters: [{ type: 'text', text: b.sufixo }] });
      }
    });
    return { ...base, type: 'template', template: { name: msg.nome, language: { code: msg.idioma || 'pt_BR' }, components } };
  }
  throw new Error(`Tipo de mensagem desconhecido: ${msg.tipo}`);
}
