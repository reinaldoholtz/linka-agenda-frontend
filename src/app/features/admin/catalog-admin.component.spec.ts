import { TestBed } from '@angular/core/testing';
import { NgForm } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { AdminApiService } from './admin-api.service';
import { CatalogAdminComponent } from './catalog-admin.component';

describe('CatalogAdminComponent weekly periods', () => {
  let component: CatalogAdminComponent;
  let api: jasmine.SpyObj<AdminApiService>;

  beforeEach(() => {
    api = jasmine.createSpyObj<AdminApiService>('AdminApiService', ['createService', 'updateService']);
    api.createService.and.returnValue(of({} as any));
    api.updateService.and.returnValue(of({} as any));
    TestBed.configureTestingModule({ providers: [
      { provide: AdminApiService, useValue: api },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'tenant-1' } } } },
      { provide: Router, useValue: {} },
    ] });
    component = TestBed.runInInjectionContext(() => new CatalogAdminComponent());
  });

  it('recarrega segundo período isolado na segunda coluna', () => {
    component.weeklyDays = component['toWeeklyDays']([
      { dayOfWeek: 3, periodNumber: 2, startTime: '14:00', endTime: '18:00' },
    ]);
    const wednesday = component.weeklyDays.find((day) => day.dayOfWeek === 3)!;
    expect(wednesday.open).toBeTrue();
    expect(wednesday.firstStart).toBe('');
    expect(wednesday.secondStart).toBe('14:00');
    expect(component['toWeeklyIntervals']()).toEqual([
      { dayOfWeek: 3, periodNumber: 2, startTime: '14:00', endTime: '18:00' },
    ]);
  });

  it('rejeita período parcial e sobreposição e ignora dia fechado', () => {
    const monday = component.weeklyDays[0];
    monday.open = true;
    monday.secondStart = '14:00';
    expect(() => component['toWeeklyIntervals']()).toThrowError(/preencha início e fim/);
    monday.secondEnd = '18:00';
    monday.firstStart = '09:00';
    monday.firstEnd = '15:00';
    expect(() => component['toWeeklyIntervals']()).toThrowError(/1º período/);
    component.setDayOpen(monday, false);
    expect(component['toWeeklyIntervals']()).toEqual([]);
  });
  it('cadastra e edita preços com vírgula e duas casas', () => {
    spyOn(component, 'reload').and.stub();
    const validForm = { invalid: false } as NgForm;
    component.newService();
    expect(component.serviceDraft.currency).toBe('EUR');
    component.serviceDraft.name = 'Consulta';
    component.serviceDraft.requiresAppointment = false;
    component.serviceDraft.requiresPayment = true;
    component.serviceDraft.durationMinutes = null;
    component.priceInput = '250,50';
    component.saveService(validForm);
    expect(api.createService).toHaveBeenCalledWith('tenant-1', jasmine.objectContaining({ price: 250.5, currency: 'EUR' }));

    component.editService({ id: 5, tenantConfigId: 1, name: 'Consulta', description: null,
      durationMinutes: null, locationType: 'ONLINE', price: 250.5, requiresAppointment: false,
      requiresPayment: true, active: true, currency: 'BRL', professionalIds: [] });
    component.priceInput = '99,99';
    expect(component.serviceDraft.currency).toBe('BRL');
    component.saveService(validForm);
    expect(api.updateService).toHaveBeenCalledWith('tenant-1', 5,
      jasmine.objectContaining({ price: 99.99, currency: 'BRL' }));
    expect(component.formatPrice(250.5)).toBe('250,50');
  });

  it('rejeita preço negativo e mais de duas casas', () => {
    const validForm = { invalid: false } as NgForm;
    component.newService();
    component.serviceDraft.name = 'Consulta';
    component.serviceDraft.requiresPayment = true;
    component.priceInput = '-1,00';
    component.saveService(validForm);
    component.priceInput = '99,999';
    component.saveService(validForm);
    expect(api.createService).not.toHaveBeenCalled();
  });
});
