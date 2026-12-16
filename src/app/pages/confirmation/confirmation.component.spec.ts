import { ConfirmationComponent } from './confirmation.component';
import { ActivatedRoute } from '@angular/router';
import { PaymentsApiService } from '../../features/booking/services/payments-api.service';
import { of, Subject, throwError } from 'rxjs';
import { fakeAsync, tick } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { TimeoutError } from 'rxjs';
import { environment } from '../../../environments/environment';

const confirmed = (hasAppointment: boolean) => ({
  success: true, message: null, data: {
    paid: true, paymentStatus: 'paid', confirmationStatus: 'CONFIRMED' as const,
    hasAppointment, service: hasAppointment ? 'Consulta' : null,
    professional: hasAppointment ? 'Médica' : null,
    date: hasAppointment ? '2026-11-30' : null,
    time: hasAppointment ? '09:00' : null, phoneNumberChannel: '',
    startInstant: hasAppointment ? '2026-11-30T12:00:00Z' : null,
    timeZone: 'America/Sao_Paulo',
  },
});

const pending = (hasAppointment: boolean) => ({
  success: true, message: null, data: { ...confirmed(hasAppointment).data,
    confirmationStatus: 'CONFIRMATION_PENDING' as const },
});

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
      paid: true, paymentStatus: 'paid', confirmationStatus: 'CONFIRMED', hasAppointment: true, service: 'Consulta', professional: 'Médica',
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
      paid: true, paymentStatus: 'paid', confirmationStatus: 'CONFIRMED', hasAppointment: true, service: 'Consulta', professional: 'Médica',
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
      paid: true, paymentStatus: 'paid', confirmationStatus: 'CONFIRMED', hasAppointment: true, service: 'Consulta', professional: 'Médica',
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
      paid: true, paymentStatus: 'paid', confirmationStatus: 'CONFIRMED', hasAppointment: true, service: 'Consulta', professional: 'Médica',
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
      paid: true, paymentStatus: 'paid', confirmationStatus: 'CONFIRMED', hasAppointment: true, service: 'Consulta', professional: 'Médica',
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

describe('ConfirmationComponent Stripe return', () => {
  const route = { snapshot: { queryParamMap: { get: () => 'cs_test' } } } as unknown as ActivatedRoute;

  it('limits each HTTP request to 10 seconds and cancels it', fakeAsync(() => {
    const waiting = new Subject<ReturnType<typeof pending>>();
    const http = { get: () => waiting.asObservable() } as unknown as HttpClient;
    const api = new PaymentsApiService(http);
    let error: unknown;
    api.confirmStripePayment('cs_test').subscribe({ error: received => error = received });
    tick(environment.stripeConfirmation.requestTimeoutMs);
    expect(error instanceof TimeoutError).toBeTrue();
    expect(waiting.observed).toBeFalse();
  }));

  it('polls pending booking and shows success after webhook', fakeAsync(() => {
    const api = jasmine.createSpyObj<PaymentsApiService>('PaymentsApiService', ['confirmStripePayment']);
    api.confirmStripePayment.and.returnValues(of(pending(true)), of(confirmed(true)));
    const component = new ConfirmationComponent(route, api);
    component.ngOnInit();
    expect(component.pending).toBeTrue();
    expect(component.pendingMessage).toContain('confirmando seu agendamento');
    expect(api.confirmStripePayment).toHaveBeenCalledTimes(1);
    tick(1999);
    expect(api.confirmStripePayment).toHaveBeenCalledTimes(1);
    tick(1);
    expect(component.confirmation?.confirmationStatus).toBe('CONFIRMED');
    expect(component.pending).toBeFalse();
    component.ngOnDestroy();
  }));

  it('confirms direct payment immediately', fakeAsync(() => {
    const api = jasmine.createSpyObj<PaymentsApiService>('PaymentsApiService', ['confirmStripePayment']);
    api.confirmStripePayment.and.returnValue(of(confirmed(false)));
    const component = new ConfirmationComponent(route, api);
    component.ngOnInit();
    expect(component.confirmation?.hasAppointment).toBeFalse();
    expect(component.pending).toBeFalse();
    tick(20_000);
    expect(api.confirmStripePayment).toHaveBeenCalledTimes(1);
    component.ngOnDestroy();
  }));

  it('keeps received payment pending after timeout', fakeAsync(() => {
    const api = jasmine.createSpyObj<PaymentsApiService>('PaymentsApiService', ['confirmStripePayment']);
    api.confirmStripePayment.and.returnValue(of(pending(false)));
    const component = new ConfirmationComponent(route, api);
    component.ngOnInit();
    tick(20_000);
    expect(component.timedOut).toBeTrue();
    expect(component.errorMessage).toBeNull();
    expect(component.pendingMessage).toContain('A confirmação permanece pendente');
    expect(api.confirmStripePayment).toHaveBeenCalledTimes(10);
    component.ngOnDestroy();
  }));

  it('keeps real errors outside polling', fakeAsync(() => {
    const api = jasmine.createSpyObj<PaymentsApiService>('PaymentsApiService', ['confirmStripePayment']);
    api.confirmStripePayment.and.returnValue(of({ success: false, data: null, message: 'Cobrança inválida' }));
    const component = new ConfirmationComponent(route, api);
    component.ngOnInit();
    expect(component.errorMessage).toBe('Cobrança inválida');
    tick(20_000);
    expect(api.confirmStripePayment).toHaveBeenCalledTimes(1);
    component.ngOnDestroy();
  }));

  it('does not overlap requests while Stripe query is running', fakeAsync(() => {
    const waiting = new Subject<ReturnType<typeof pending>>();
    const api = jasmine.createSpyObj<PaymentsApiService>('PaymentsApiService', ['confirmStripePayment']);
    api.confirmStripePayment.and.returnValue(waiting.asObservable());
    const component = new ConfirmationComponent(route, api);
    component.ngOnInit();
    tick(4_000);
    expect(api.confirmStripePayment).toHaveBeenCalledTimes(1);
    waiting.next(pending(true));
    tick(2_000);
    expect(api.confirmStripePayment).toHaveBeenCalledTimes(2);
    component.ngOnDestroy();
  }));

  it('does not poll generic HTTP 409', fakeAsync(() => {
    const api = jasmine.createSpyObj<PaymentsApiService>('PaymentsApiService', ['confirmStripePayment']);
    api.confirmStripePayment.and.returnValue(throwError(() => ({ status: 409, error: { message: 'Conflito' } })));
    const component = new ConfirmationComponent(route, api);
    component.ngOnInit();
    tick(20_000);
    expect(api.confirmStripePayment).toHaveBeenCalledTimes(1);
    expect(component.errorMessage).toBe('Conflito');
    component.ngOnDestroy();
  }));

  it('cancels a request that never responds at the global deadline', fakeAsync(() => {
    const waiting = new Subject<ReturnType<typeof pending>>();
    const api = jasmine.createSpyObj<PaymentsApiService>('PaymentsApiService', ['confirmStripePayment']);
    api.confirmStripePayment.and.returnValue(waiting.asObservable());
    const component = new ConfirmationComponent(route, api);
    component.ngOnInit();
    tick(20_000);
    expect(component.unverified).toBeTrue();
    expect(component.errorMessage).toBeNull();
    expect(waiting.observed).toBeFalse();
    expect(api.confirmStripePayment).toHaveBeenCalledTimes(1);
    component.ngOnDestroy();
  }));

  it('retries transient communication failure and recovers within deadline', fakeAsync(() => {
    const api = jasmine.createSpyObj<PaymentsApiService>('PaymentsApiService', ['confirmStripePayment']);
    api.confirmStripePayment.and.returnValues(
      throwError(() => ({ status: 503 })), of(pending(true)), of(confirmed(true)));
    const component = new ConfirmationComponent(route, api);
    component.ngOnInit();
    expect(component.errorMessage).toBeNull();
    tick(2_000);
    expect(component.pending).toBeTrue();
    tick(2_000);
    expect(component.confirmation?.confirmationStatus).toBe('CONFIRMED');
    expect(api.confirmStripePayment).toHaveBeenCalledTimes(3);
    component.ngOnDestroy();
  }));

  it('cancels a pending request when component is destroyed', fakeAsync(() => {
    const waiting = new Subject<ReturnType<typeof pending>>();
    const api = jasmine.createSpyObj<PaymentsApiService>('PaymentsApiService', ['confirmStripePayment']);
    api.confirmStripePayment.and.returnValue(waiting.asObservable());
    const component = new ConfirmationComponent(route, api);
    component.ngOnInit();
    component.ngOnDestroy();
    expect(waiting.observed).toBeFalse();
    tick(20_000);
    expect(api.confirmStripePayment).toHaveBeenCalledTimes(1);
  }));
});
