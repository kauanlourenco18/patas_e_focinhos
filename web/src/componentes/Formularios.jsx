import { useState } from 'react';
import { ESPECIES } from '@shared/constantes.js';
import Modal, { Campo } from './Modal.jsx';
import { dados } from '../dados/index.js';
import { useAviso } from '../contexto.jsx';
import { normalizaTelefone, formataTelefone } from '../util.js';

export function TutorModal({ tutor, aoFechar, aoSalvar }) {
  const avisar = useAviso();
  const [f, setF] = useState({
    nome: tutor?.nome || '',
    telefone: tutor ? formataTelefone(tutor.telefone) : '',
    email: tutor?.email || '',
    cpf: tutor?.cpf || '',
    endereco: tutor?.endereco || '',
    observacoes: tutor?.observacoes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const telefone = normalizaTelefone(f.telefone);
  const ok = f.nome.trim() && telefone.length >= 12;

  async function salvar() {
    const registro = { ...f, nome: f.nome.trim(), telefone };
    try {
      if (tutor) {
        await dados.atualizar('tutores', tutor.id, registro);
        avisar('Tutor atualizado');
        aoFechar();
      } else {
        const existentes = await dados.listar('tutores', [['telefone', '==', telefone]]);
        if (existentes.length) return avisar(`Já existe um tutor com esse WhatsApp: ${existentes[0].nome}`, 'erro');
        const id = await dados.criar('tutores', { ...registro, origem: 'painel' });
        avisar('Tutor cadastrado');
        aoSalvar?.(id);
        aoFechar();
      }
    } catch (e) {
      avisar(e.message, 'erro');
    }
  }

  return (
    <Modal
      titulo={tutor ? 'Editar tutor' : 'Novo tutor'}
      aoFechar={aoFechar}
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn-primario" disabled={!ok} onClick={salvar}>Salvar</button>
        </>
      }
    >
      <div className="grade-form">
        <Campo rotulo="Nome completo *" inteiro>
          <input value={f.nome} onChange={set('nome')} autoFocus />
        </Campo>
        <Campo rotulo="WhatsApp (com DDD) *">
          <input value={f.telefone} onChange={set('telefone')} placeholder="(17) 99999-0000" />
        </Campo>
        <Campo rotulo="E-mail">
          <input type="email" value={f.email} onChange={set('email')} />
        </Campo>
        <Campo rotulo="CPF">
          <input value={f.cpf} onChange={set('cpf')} />
        </Campo>
        <Campo rotulo="Endereço">
          <input value={f.endereco} onChange={set('endereco')} />
        </Campo>
        <Campo rotulo="Observações" inteiro>
          <textarea value={f.observacoes} onChange={set('observacoes')} />
        </Campo>
      </div>
      <p style={{ fontSize: '0.8rem', color: 'var(--texto-3)', marginTop: 12 }}>
        O WhatsApp identifica o tutor no chatbot: use o mesmo número que ele usa para falar com a clínica.
      </p>
    </Modal>
  );
}

export function PetModal({ pet, tutorId, aoFechar }) {
  const avisar = useAviso();
  const [f, setF] = useState({
    nome: pet?.nome || '',
    especie: pet?.especie || 'Cão',
    raca: pet?.raca || '',
    sexo: pet?.sexo || '',
    nascimento: pet?.nascimento || '',
    peso: pet?.peso || '',
    pelagem: pet?.pelagem || '',
    castrado: pet?.castrado || false,
    microchip: pet?.microchip || '',
    alergias: pet?.alergias || '',
    observacoes: pet?.observacoes || '',
  });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function salvar() {
    try {
      if (pet) await dados.atualizar('pets', pet.id, f);
      else await dados.criar('pets', { ...f, tutorId, ativo: true, origem: 'painel' });
      avisar(pet ? 'Pet atualizado' : 'Pet cadastrado');
      aoFechar();
    } catch (e) {
      avisar(e.message, 'erro');
    }
  }

  return (
    <Modal
      titulo={pet ? `Editar ${pet.nome}` : 'Novo pet'}
      aoFechar={aoFechar}
      largo
      rodape={
        <>
          <button className="btn" onClick={aoFechar}>Cancelar</button>
          <button className="btn btn-primario" disabled={!f.nome.trim()} onClick={salvar}>Salvar</button>
        </>
      }
    >
      <div className="grade-form">
        <Campo rotulo="Nome *">
          <input value={f.nome} onChange={set('nome')} autoFocus />
        </Campo>
        <Campo rotulo="Espécie">
          <select value={f.especie} onChange={set('especie')}>
            {ESPECIES.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Raça">
          <input value={f.raca} onChange={set('raca')} />
        </Campo>
        <Campo rotulo="Sexo">
          <select value={f.sexo} onChange={set('sexo')}>
            <option value="">—</option>
            <option>Macho</option>
            <option>Fêmea</option>
          </select>
        </Campo>
        <Campo rotulo="Nascimento">
          <input type="date" value={f.nascimento} onChange={set('nascimento')} />
        </Campo>
        <Campo rotulo="Peso (kg)">
          <input value={f.peso} onChange={set('peso')} inputMode="decimal" />
        </Campo>
        <Campo rotulo="Pelagem / cor">
          <input value={f.pelagem} onChange={set('pelagem')} />
        </Campo>
        <Campo rotulo="Microchip">
          <input value={f.microchip} onChange={set('microchip')} />
        </Campo>
        <label className="campo campo-check" style={{ alignSelf: 'end' }}>
          <input type="checkbox" checked={f.castrado} onChange={set('castrado')} /> Castrado(a)
        </label>
        <Campo rotulo="Alergias" inteiro>
          <input value={f.alergias} onChange={set('alergias')} placeholder="Medicamentos, alimentos…" />
        </Campo>
        <Campo rotulo="Observações" inteiro>
          <textarea value={f.observacoes} onChange={set('observacoes')} placeholder="Comportamento, condições crônicas…" />
        </Campo>
      </div>
    </Modal>
  );
}
