import { ConfirmationComponent } from './confirmation.component';
import { ActivatedRoute } from '@angular/router';
import { PaymentsApiService } from '../../features/booking/services/payments-api.service';
import { of } from 'rxjs';

describe('ConfirmationComponent timezone presentation', () => {
  const create = () => new ConfirmationComponent({} as ActivatedRoute, {} as PaymentsApiService);

  it('does not show success when confirmation response is unpaid', () => {
    const route = { snapshot: { queryParamMap: { get: () => 'cs_test' } } } as unknown as ActivatedRoute;
    const api = { confirmStripePayment: () => of({ success: true, data: { paid: false } }) } as unknown as PaymentsApiService;
    const component = new ConfirmationComponent(route, api);
    component.ngOnInit();
    expect(component.confirmation).toBeNull();
    expect(component.errorMessage).toBeTruthy();
  });

  it('shows official São Paulo time and Paris local time from one instant', () => {
    const component = create();
    component.confirmation = {
      paid: true, paymentStatus: 'paid', service: 'Consulta', professional: 'Médica',
      date: '2026-11-30', time: '09:00', phoneNumberChannel: '',
      startInstant: '2026-11-30T12:00:00Z', timeZone: 'America/Sao_Paulo',
    };
    spyOn(component, 'browserTimeZone').and.returnValue('Europe/Paris');

    expect(component.officialSchedule).toBe('30/11/2026, 09:00 — horário de Brasília');
    expect(component.showLocalSchedule).toBeTrue();
    expect(component.localSchedule).toBe('30/11/2026, 13:00 — horário da França (metropolitana)');
  });

  it('hides local time when browser and appointment zones match', () => {
    const component = create();
    component.confirmation = {
      paid: true, paymentStatus: 'paid', service: 'Consulta', professional: 'Médica',
      date: '2026-11-30', time: '09:00', phoneNumberChannel: '',
      startInstant: '2026-11-30T12:00:00Z', timeZone: 'America/Sao_Paulo',
    };
    spyOn(component, 'browserTimeZone').and.returnValue('America/Sao_Paulo');

    expect(component.officialSchedule).toBe('30/11/2026, 09:00 — horário de Brasília');
    expect(component.showLocalSchedule).toBeFalse();
  });

  it('shows both dates when local time falls on the next day in Japan', () => {
    const component = create();
    component.confirmation = {
      paid: true, paymentStatus: 'paid', service: 'Consulta', professional: 'Médica',
      date: '2026-07-01', time: '23:30', phoneNumberChannel: '',
      startInstant: '2026-07-02T02:30:00Z', timeZone: 'America/Sao_Paulo',
    };
    spyOn(component, 'browserTimeZone').and.returnValue('Asia/Tokyo');

    expect(component.officialSchedule).toBe('01/07/2026, 23:30 — horário de Brasília');
    expect(component.showLocalSchedule).toBeTrue();
    expect(component.localSchedule).toBe('02/07/2026, 11:30 — Horário Padrão do Japão');
  });

  it('hides local time for distinct zones with the same converted date and time', () => {
    const component = create();
    component.confirmation = {
      paid: true, paymentStatus: 'paid', service: 'Consulta', professional: 'Médica',
      date: '2026-11-30', time: '09:00', phoneNumberChannel: '',
      startInstant: '2026-11-30T12:00:00Z', timeZone: 'America/Sao_Paulo',
    };
    spyOn(component, 'browserTimeZone').and.returnValue('America/Argentina/Buenos_Aires');

    expect(component.officialSchedule).toBe('30/11/2026, 09:00 — horário de Brasília');
    expect(component.showLocalSchedule).toBeFalse();
  });

  it('uses daylight saving for France and a friendly local label for Berlin', () => {
    const component = create();
    component.confirmation = {
      paid: true, paymentStatus: 'paid', service: 'Consulta', professional: 'Médica',
      date: '2026-07-01', time: '09:00', phoneNumberChannel: '',
      startInstant: '2026-07-01T12:00:00Z', timeZone: 'America/Sao_Paulo',
    };
    const browserZone = spyOn(component, 'browserTimeZone').and.returnValue('Europe/Paris');

    expect(component.showLocalSchedule).toBeTrue();
    expect(component.localSchedule).toBe('01/07/2026, 14:00 — horário da França (metropolitana)');

    browserZone.and.returnValue('Europe/Berlin');
    expect(component.localSchedule).toBe('01/07/2026, 14:00 — Horário da Europa Central');
    expect(component.localSchedule).not.toContain('Europe/Berlin');
  });
});
