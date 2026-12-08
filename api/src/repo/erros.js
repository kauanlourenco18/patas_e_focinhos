export class HorarioOcupado extends Error {
  constructor(msg = 'Horário já ocupado') {
    super(msg);
    this.name = 'HorarioOcupado';
  }
}
